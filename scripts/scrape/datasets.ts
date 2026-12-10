/**
 * นิยามชุดข้อมูลทั้งหมดใน /data — แต่ละชุดบอกว่าดึงหน้าไหน แปลงอย่างไร และตรวจด้วย schema ไหน
 * ทุกการอ่านตารางใช้ "ชื่อหัวคอลัมน์" (col/kvTable/findTable) ไม่อิงลำดับคอลัมน์
 */
import type { z } from 'zod';
import * as S from '../../src/data/schemas.ts';
import { WikiClient, pageUrl, type ParsedPage } from './lib/api.ts';
import { parsePage, findTable, findTables, kvTable, col, type PageData, type WikiTable } from './lib/page.ts';
import { num, pct, range, seconds, list, isDash } from './lib/num.ts';

export interface Dataset {
  name: string;
  kind: 'list' | 'single';
  schema: z.ZodTypeAny;
  build: (c: WikiClient, log: (m: string) => void) => Promise<unknown>;
}

const STATS = ['STR', 'VIT', 'AGI', 'DEX', 'INT', 'WIS'] as const;
const src = (p: ParsedPage) => ({ title: p.title, url: pageUrl(p.title), fetchedAt: p.fetchedAt });
const nul = (v: string | undefined) => (isDash(v) ? null : v!.trim());
const rawTables = (d: PageData) => d.tables.map((t) => ({ heading: t.heading, headers: t.headers, rows: t.rows }));

function obtain(d: PageData) {
  const t = findTable(d, ['Source', 'Details']);
  return (t?.rows ?? []).map((r) => ({ source: col(r, 'Source') ?? '', details: col(r, 'Details') ?? '' }));
}
function materials(t: WikiTable | undefined) {
  return (t?.rows ?? []).map((r) => ({ item: col(r, 'Material', 'Item') ?? '', qty: num(col(r, 'Qty', 'Quantity', 'Amount')) })).filter((m) => m.item);
}
/** "Wood x12 · Scrap Metal x6" → [{item, qty}] */
function materialList(s: string | undefined) {
  return list(s?.replace(/,/g, ' ·')).map((x) => {
    const m = /^(.*?)\s*[x×]\s*([\d,]+)$/i.exec(x);
    return m ? { item: m[1].trim(), qty: num(m[2]) } : { item: x, qty: 1 };
  });
}
function statBlock(rows: Record<string, string>[] | undefined, info: Record<string, string> = {}) {
  const out = Object.fromEntries(STATS.map((k) => [k, null as number | null])) as Record<(typeof STATS)[number], number | null>;
  for (const r of rows ?? []) {
    const k = (col(r, 'Stat') ?? '').toUpperCase() as (typeof STATS)[number];
    if (k in out) out[k] = num(col(r, 'Value'));
  }
  for (const k of STATS) if (out[k] == null && info[k] != null) out[k] = num(info[k]);
  return out;
}

/** ดึงทุกหน้าในหมวด (เรียงชื่อ, ทีละหน้า) */
async function pages(c: WikiClient, category: string, log: (m: string) => void) {
  const titles = (await c.categoryMembers(category)).sort();
  const out: { p: ParsedPage; d: PageData }[] = [];
  const skipped: string[] = [];
  for (const [i, t] of titles.entries()) {
    const p = await c.parse(t);
    const d = parsePage(p.html);
    // หน้ารวม/หน้าหมวด (ไม่มี infobox) ไม่ใช่รายการจริง → ข้ามและแจ้งใน log
    if (!Object.keys(d.infobox).length) { skipped.push(t); continue; }
    out.push({ p, d });
    if ((i + 1) % 20 === 0) log(`    ${category}: ${i + 1}/${titles.length}`);
  }
  if (skipped.length) log(`    ข้ามหน้าที่ไม่มี infobox (${skipped.length}): ${skipped.join(', ')}`);
  return out;
}
async function page(c: WikiClient, title: string) {
  const p = await c.parse(title);
  return { p, d: parsePage(p.html) };
}

const CATEGORY_MAP: Record<string, 'Normal' | 'Elite' | 'MiniBoss' | 'Boss'> = { normal: 'Normal', elite: 'Elite', 'mini boss': 'MiniBoss', miniboss: 'MiniBoss', boss: 'Boss' };
const sizeOf = (v: string | undefined) => (v && /^(Small|Medium|Large)$/i.test(v.trim()) ? (v.trim()[0].toUpperCase() + v.trim().slice(1).toLowerCase()) as 'Small' | 'Medium' | 'Large' : null);
const rateRows = (t: WikiTable | undefined) => (t?.rows ?? []).map((r) => ({ item: col(r, 'Item') ?? '', rate: col(r, 'Rate') ?? '', ratePct: pct(col(r, 'Rate')) }));

/**
 * ผลของ Codex มอนตัวนี้: "all" (ดาเมจใส่ทุกอย่าง) / "race:<เผ่า>" / "size:<ขนาด>" / "stat:<ชื่อสเตตัส>" (หัวคอลัมน์ เช่น Block, P.Dmg Taken)
 * อ่านจากหัวคอลัมน์ที่ 2 ของตาราง + ประโยค "raises your damage against X monsters" เหนือตาราง
 */
function codexEffect(t: WikiTable | undefined, text: string): string | null {
  const h = t?.headers[1]?.trim();
  if (!h) return null;
  if (!/damage bonus/i.test(h)) return `stat:${h}`;
  const m = /against (every|all) monster|against ([A-Za-z-]+) monsters/i.exec(text);
  if (!m) return null;
  if (m[1]) return 'all';
  return /^(small|medium|large)$/i.test(m[2]) ? `size:${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : `race:${m[2]}`;
}

export const monsters: Dataset = {
  name: 'monsters', kind: 'list', schema: S.Monster,
  async build(c, log) {
    return (await pages(c, 'Monsters', log)).map(({ p, d }) => {
      const i = d.infobox;
      const codexT = findTable(d, ['Kills'], /codex/i);
      const active = (i['Active'] ?? '').trim();
      return {
        name: p.title,
        category: CATEGORY_MAP[(i['Type'] ?? '').toLowerCase()] ?? (() => { throw new Error(`${p.title}: ไม่รู้จักประเภทมอน "${i['Type']}"`); })(),
        zone: nul(i['Zone']), level: num(i['Level']), maxHp: num(i['Max HP']),
        exp: num(i['EXP']), tria: num(i['Tria']), race: nul(i['Race']), size: sizeOf(i['Size']),
        attackElement: nul(i['Attack Element']), defenceElement: nul(i['Defence Element']),
        active: /day/i.test(active) ? 'Day' : /night/i.test(active) ? 'Night' : 'Always',
        respawnSec: seconds(i['Respawn']),
        stats: statBlock(findTable(d, ['Stat', 'Value'], /combat stats/i)?.rows, i),
        attackPattern: findTable(d, ['Attack'], /attack pattern/i)?.rows ?? [],
        drops: rateRows(findTable(d, ['Item', 'Rate'], /^drops/i)),
        dropSlots: (findTable(d, ['Chance'], /slots/i)?.rows ?? []).map((r) => ({ slots: num(Object.values(r)[0]), chancePct: pct(col(r, 'Chance')) })),
        everyKillRolls: rateRows(findTable(d, ['Item', 'Rate'], /every kill/i)),
        codex: (codexT?.rows ?? []).map((r) => ({ kills: num(col(r, 'Kills')), bonus: r[codexT!.headers[1]] ?? '' })),
        codexEffect: codexEffect(codexT, d.sectionText[codexT?.heading ?? ''] ?? ''),
        source: src(p),
      };
    });
  },
};

const LEVEL_KEYS: Record<string, string> = { level: 'level', tier: 'tier', cooldown: 'cooldown', 'mp cost': 'mpCost' };
export const skills: Dataset = {
  name: 'skills', kind: 'list', schema: S.Skill,
  async build(c, log) {
    return (await pages(c, 'Skills', log)).map(({ p, d }) => {
      const i = d.infobox, cats = p.categories.join('|');
      // หมวด "Equipment Skills" ในวิกิ = สกิลจากปีก (หน้า Skill เรียก Wing Skills)
      const group = /Mastery Skills/.test(cats) ? 'Mastery' : /General Skills/.test(cats) ? 'General' : /Wing|Equipment Skills/.test(cats) ? 'Wing' : 'Job';
      const jm = /(Enchanter|Cleric|Defender|Warrior|Archer) Skills/.exec(cats);
      const prog = findTable(d, ['Level', 'Tier'], /progression/i);
      const levels = (prog?.rows ?? []).map((r) => {
        const out: any = { level: num(col(r, 'Level')), tier: col(r, 'Tier') ?? '', statRequired: null, cooldown: null, damagePct: null, mpCost: null, projectiles: null, extra: {} };
        for (const [k, v] of Object.entries(r)) {
          const lk = k.toLowerCase();
          if (LEVEL_KEYS[lk]) { if (lk !== 'level' && lk !== 'tier') out[LEVEL_KEYS[lk]] = num(v); continue; }
          if (/ required$/i.test(k)) { out.statRequired = num(v); continue; }
          if (/^(damage|dmg)( per (projectile|hit))?$/i.test(k)) { out.damagePct = num(v); continue; }
          if (/projectiles/i.test(k)) { out.projectiles = num(v); continue; }
          const nv = num(v); out.extra[k] = nv != null && String(nv) === v.replace(/[,%+]/g, '').trim() ? nv : v;
        }
        return out;
      });
      const scaling = (i['Scaling Stat'] ?? '').toUpperCase().trim();
      const type = /passive/i.test(i['Type'] ?? '') || /Passive Skills/.test(cats) ? 'Passive' : 'Active';
      return {
        name: p.title, group, job: jm ? jm[1] : null, availableTo: nul(i['Available to']), type,
        scalingStat: (STATS as readonly string[]).includes(scaling) ? scaling : null,
        damageType: nul(i['Damage Type']), element: nul(i['Element']), castType: nul(i['Cast Type']),
        range: num(i['Range']), attack: nul(i['Attack']),
        weaponRequired: nul(i['Weapon Required'] ?? kvTable(findTable(d, ['Field', 'Value'], /extra details/i))['Weapon Required']),
        description: d.intro,
        books: (findTable(d, ['Book', 'Tier'])?.rows ?? []).map((r) => ({ book: col(r, 'Book') ?? '', tier: col(r, 'Tier') ?? '', levels: col(r, 'Skill Levels', 'Levels') ?? '' })),
        levels, source: src(p),
      };
    });
  },
};

export const jobs: Dataset = {
  name: 'jobs', kind: 'list', schema: S.Job,
  async build(c, log) {
    return (await pages(c, 'Jobs', log)).map(({ p, d }) => {
      const st = (d.infobox['Primary Stat'] ?? '').toUpperCase().trim();
      return {
        name: p.title, role: nul(d.infobox['Role']), primaryStat: (STATS as readonly string[]).includes(st) ? st : null,
        innateSkills: list(d.infobox['Innate Skills']),
        skills: (findTable(d, ['Skill', 'Type'])?.rows ?? []).map((r) => ({ name: col(r, 'Skill') ?? '', type: col(r, 'Type') ?? '', scales: col(r, 'Scales') ?? '', description: col(r, 'Description') ?? '' })),
        source: src(p),
      };
    });
  },
};

/** แถวที่ค่าไม่ใช่ตัวเลข (เช่น Armor Weight = Light) แยกไปเป็น attributes */
function gearAttributes(t: WikiTable | undefined) {
  return Object.fromEntries((t?.rows ?? []).filter((r) => !/\d/.test(col(r, 'Value') ?? '')).map((r) => [col(r, 'Stat') ?? '', col(r, 'Value') ?? '']));
}
function gearStats(t: WikiTable | undefined) {
  return (t?.rows ?? []).filter((r) => /\d/.test(col(r, 'Value') ?? '')).map((r) => {
    const v = col(r, 'Value') ?? '';
    const rg = range(v.replace(/^\+/, ''));
    if (!rg) throw new Error(`อ่านค่าสเตตัสไอเท็มไม่ได้: "${v}"`);
    const type = (col(r, 'Type') ?? 'Fixed').trim();
    return {
      stat: col(r, 'Stat') ?? '', min: rg.min, max: rg.max, isPercent: v.includes('%'),
      type: (['Primary', 'Secondary', 'Fixed'].includes(type) ? type : rg.min === rg.max ? 'Fixed' : 'Secondary') as 'Primary' | 'Secondary' | 'Fixed',
      chance: col(r, 'Chance to appear', 'Chance') ?? 'Always',
    };
  });
}
export const equipment: Dataset = {
  name: 'equipment', kind: 'list', schema: S.Equipment,
  async build(c, log) {
    return (await pages(c, 'Equipment', log)).map(({ p, d }) => {
      const i = d.infobox;
      const req = /([\d.]+)\s*(STR|VIT|AGI|DEX|INT|WIS)/i.exec(i['Stat Requirement'] ?? '');
      return {
        name: p.title, tier: nul(i['Tier']), type: nul(i['Type']), slot: nul(i['Slot']), weaponType: nul(i['Weapon Type']), handType: nul(i['Hand Type']),
        statRequirement: req ? { stat: req[2].toUpperCase(), value: Number(req[1]) } : null,
        stats: gearStats(findTable(d, ['Stat', 'Value'], /stats/i)),
        attributes: gearAttributes(findTable(d, ['Stat', 'Value'], /stats/i)),
        transmute: (findTable(d, ['Result', 'Heart'])?.rows ?? []).map((r) => ({ result: col(r, 'Result') ?? '', heart: col(r, 'Heart') ?? '' })),
        recipe: materials(findTable(d, ['Material'], /recipe/i)), sources: obtain(d), categories: p.categories, source: src(p),
      };
    });
  },
};

export const spiritStones: Dataset = {
  name: 'spirit-stones', kind: 'list', schema: S.SpiritStone,
  async build(c, log) {
    return (await pages(c, 'Spirit Stones', log)).map(({ p, d }) => {
      const eff = kvTable(findTable(d, ['Field', 'Value'], /effect/i));
      const procT = findTables(d, /proc|trigger/i)[0];
      const passive: { stat: string; value: number | null; text: string }[] = [];
      const procFields: Record<string, string> = {};
      let vsRace: { race: string; pct: number } | null = null, vsSize: { size: string; pct: number } | null = null, grantsElement: string | null = null;
      for (const [k, v] of Object.entries(eff)) {
        if (/^equip slot$/i.test(k)) continue;
        if (/^proc\b/i.test(k)) { (procFields[k.replace(/^proc\s*/i, '') || 'Name'] = v); continue; }
        const race = /^Damage against (.+?) targets$/i.exec(k);
        const value = pct(v);
        if (race && value != null) {
          if (/^(Small|Medium|Large)$/i.test(race[1])) vsSize = { size: race[1], pct: value }; else vsRace = { race: race[1], pct: value };
          continue;
        }
        if (/element/i.test(k)) { grantsElement = v; continue; }
        passive.push({ stat: k, value, text: v });
      }
      // ตาราง "Passives" แยก (Passive | Value) เช่น P.ATK +20, MP/s +10%
      for (const r of findTable(d, ['Passive', 'Value'])?.rows ?? []) {
        passive.push({ stat: col(r, 'Passive') ?? '', value: pct(col(r, 'Value')), text: col(r, 'Value') ?? '' });
      }
      if (!passive.length && !vsRace && !vsSize && !grantsElement && !Object.keys(procFields).length && !procT) {
        throw new Error(`${p.title}: อ่านผลของหินไม่ได้เลย — หน้าวิกิอาจเปลี่ยนโครงสร้าง`);
      }
      return {
        name: p.title.replace(/^(SS|Spirit Stone):\s*/, ''), tier: nul(d.infobox['Tier']), rarity: nul(d.infobox['Rarity']),
        equipSlot: nul(eff['Equip Slot']), passive, vsRace, vsSize, grantsElement,
        proc: Object.keys(procFields).length ? procFields : procT ? kvTable(procT) : null, sources: obtain(d), source: src(p),
      };
    });
  },
};

export const pets: Dataset = {
  name: 'pets', kind: 'list', schema: S.Pet,
  async build(c, log) {
    return (await pages(c, 'Pets', log)).map(({ p, d }) => {
      const bonusT = findTable(d, ['Pet Level'], /bonus to you/i);
      const farm = findTables(d, /^farm skill/i);
      const bonusStat = bonusT ? bonusT.headers.find((h) => h !== 'Pet Level') ?? null : null;
      return {
        name: p.title, rarity: nul(d.infobox['Rarity']),
        data: kvTable(findTable(d, ['Field', 'Value'], /pet data/i)),
        stats: findTable(d, ['Stat'], /pet stats/i)?.rows ?? [],
        bonusStat,
        bonusTable: (bonusT?.rows ?? []).map((r) => ({ level: num(col(r, 'Pet Level'))!, value: bonusStat ? pct(r[bonusStat]) : null, text: bonusStat ? r[bonusStat] : '' })),
        // โบนัสทุกคอลัมน์ (บางตัวให้ 2 ค่า เช่น Bandit Chick = Crit Rate + Crit Damage)
        bonuses: (bonusT?.headers ?? []).filter((h) => h !== 'Pet Level').map((h) => ({
          stat: h, table: bonusT!.rows.map((r) => ({ level: num(col(r, 'Pet Level'))!, value: pct(r[h]), text: r[h] ?? '' })),
        })),
        farmSkill: farm.length ? {
          name: farm[0].heading.replace(/^farm skill:\s*/i, ''),
          info: kvTable(farm.find((t) => t.headers[0] === 'Field')),
          table: farm.find((t) => t.headers[0] !== 'Field')?.rows ?? [],
        } : null,
        sources: obtain(d), source: src(p),
      };
    });
  },
};

export const mounts: Dataset = {
  name: 'mounts', kind: 'list', schema: S.Mount,
  async build(c, log) {
    return (await pages(c, 'Mounts', log)).map(({ p, d }) => {
      const stats = findTable(d, ['Stat', 'Value'])?.rows ?? [];
      const ms = stats.find((r) => /move sp/i.test(col(r, 'Stat') ?? ''));
      const flyText = [d.intro, ...d.tables.flatMap((t) => t.rows.map((r) => Object.values(r).join(' ')))].join(' ');
      return {
        name: p.title, rarity: nul(d.infobox['Rarity']), tier: nul(d.infobox['Tier']), mountType: nul(d.infobox['Mount Type']),
        moveSpeed: num(ms ? col(ms, 'Value') : undefined),
        canFly: /\bfl(y|ies|ying)\b/i.test(flyText) ? true : null, // วิกิไม่ระบุตรงๆ → null = ไม่รู้
        stats, sources: obtain(d), source: src(p),
      };
    });
  },
};

export const recipes: Dataset = {
  name: 'recipes', kind: 'list', schema: S.Recipe,
  async build(c) {
    const out: unknown[] = [];
    for (const station of ['Smelting', 'Crafting Bench', 'Blacksmith', 'Cooking Station']) {
      const { p, d } = await page(c, station);
      for (const t of d.tables.filter((t) => t.headers.includes('Result') && t.headers.includes('Materials'))) {
        for (const r of t.rows) out.push({
          station, section: t.heading.replace(/\s*\(\d+\)$/, ''), result: col(r, 'Result') ?? '', tier: nul(col(r, 'Tier')),
          materials: materialList(col(r, 'Materials')), makes: num(col(r, 'Makes')), time: nul(col(r, 'Time')), source: src(p),
        });
      }
    }
    return out;
  },
};

export const crops: Dataset = {
  name: 'crops', kind: 'list', schema: S.Crop,
  async build(c) {
    const { p, d } = await page(c, 'Crops');
    const t = findTable(d, ['Crop', 'Seasons']);
    if (!t) throw new Error('ไม่พบตาราง Every Crop');
    const prices: Record<string, number | null> = {};
    for (const r of t.rows) {
      const name = col(r, 'Crop') ?? '';
      try { const cp = await page(c, name); prices[name] = num(cp.d.infobox['Sell Price']); } catch { prices[name] = null; }
    }
    return t.rows.map((r) => {
      const g = col(r, 'Growth time at 1 kg', 'Growth time');
      return {
        name: col(r, 'Crop') ?? '', harvestRange: range(col(r, 'Harvest per crop')),
        growthHours: g ? (seconds(g) ?? 0) / 3600 : null, regrows: col(r, 'Regrows') ?? '', harvestExp: num(col(r, 'Harvest EXP')),
        seasons: list(col(r, 'Seasons')), sellPrice: prices[col(r, 'Crop') ?? ''] ?? num(col(r, 'Sell Price', 'Base sell price')), source: src(p),
      };
    });
  },
};

export const buffFoods: Dataset = {
  name: 'buff-foods', kind: 'list', schema: S.BuffFood,
  async build(c, log) {
    return (await pages(c, 'Buff Foods', log)).map(({ p, d }) => {
      const e = kvTable(findTable(d, ['Field', 'Value'], /effect/i));
      return {
        name: p.title, tier: nul(d.infobox['Tier']), rarity: nul(d.infobox['Rarity']), effect: nul(e['Effect']),
        affects: list(e['Affects']), durationSec: num(e['Duration (sec)'] ?? e['Duration']),
        recipe: materials(findTable(d, ['Material'], /recipe/i)), sources: obtain(d), source: src(p),
      };
    });
  },
};

/** ลูกศร (Ammo) — ใส่เป็นลูกศรที่ใช้อยู่ → +Physical Damage เมื่อถือธนู */
export const ammo: Dataset = {
  name: 'ammo', kind: 'list', schema: S.Ammo,
  async build(c, log) {
    return (await pages(c, 'Ammos', log)).map(({ p, d }) => {
      const dmgText = d.infobox['Physical Damage'] ?? '';
      const m = /([+-]?[\d.]+)/.exec(dmgText);
      const buy = /([\d,]+)\s*Tria/i.exec(d.infobox['Buy Price'] ?? '');
      return {
        name: p.title, tier: nul(d.infobox['Tier']), rarity: nul(d.infobox['Rarity']),
        physDmg: m ? Number(m[1]) : 0, weapon: /bow/i.test(dmgText) ? 'Bow' : null,
        buyTria: buy ? Number(buy[1].replace(/,/g, '')) : null, sources: obtain(d), source: src(p),
      };
    });
  },
};

export const titles: Dataset = {
  name: 'titles', kind: 'list', schema: S.Title,
  async build(c) {
    const { p, d } = await page(c, 'Title');
    const t = findTable(d, ['Title', 'Rarity']);
    if (!t) throw new Error('ไม่พบตาราง All Titles');
    return t.rows.map((r) => {
      const b = nul(col(r, 'Stat Bonus'));
      const bonus = list(b).map((x) => /^([+-]?[\d.]+)%?\s+(.+)$/.exec(x)).filter(Boolean).map((m) => ({ stat: m![2], value: Number(m![1]) }));
      return { name: col(r, 'Title') ?? '', rarity: nul(col(r, 'Rarity')), condition: col(r, 'How to get') ?? '', statBonus: b, bonus, source: src(p) };
    });
  },
};

export const races: Dataset = {
  name: 'races', kind: 'list', schema: S.Race,
  async build(c, log) {
    const rare = new Set(await c.categoryMembers('Rare Races'));
    return (await pages(c, 'Races', log)).map(({ p, d }) => ({
      name: p.title, family: nul(d.infobox['Family']), subrace: nul(d.infobox['Subrace']), rollChance: pct(d.infobox['Roll Chance']),
      rare: rare.has(p.title), stats: statBlock([], d.infobox), source: src(p),
    }));
  },
};

export const weather: Dataset = {
  name: 'weather', kind: 'single', schema: S.Weather,
  async build(c) {
    const { p, d } = await page(c, 'Weather');
    const probability: Record<string, Record<string, Record<string, number | null>>> = {};
    for (const t of d.tables.filter((t) => t.headers.includes('Weather') && t.headers.some((h) => /^Day \d/.test(h)))) {
      probability[t.heading] = Object.fromEntries(t.rows.map((r) => [col(r, 'Weather')!, Object.fromEntries(t.headers.filter((h) => /^Day/.test(h)).map((h) => [h, pct(r[h])]))]));
    }
    const eff = findTable(d, ['Weather', 'Effects'], /^effects$/i), sp = findTable(d, ['Weather', 'Effects', 'When']);
    return {
      source: src(p), tables: rawTables(d), probability,
      normal: (eff?.rows ?? []).map((r) => ({ name: col(r, 'Weather')!, effects: list(col(r, 'Effects')) })),
      special: (sp?.rows ?? []).map((r) => ({ name: col(r, 'Weather')!, effects: list(col(r, 'Effects')), when: col(r, 'When') ?? '' })),
    };
  },
};

export const identify: Dataset = {
  name: 'identify', kind: 'single', schema: S.Identify,
  async build(c) {
    const { p, d } = await page(c, 'Identify');
    const vbr = findTable(d, ['Stat', 'Common', 'Legendary']);
    return {
      source: src(p), tables: rawTables(d),
      statChance: (findTable(d, ['Stat', 'Chance'])?.rows ?? []).map((r) => ({ stat: col(r, 'Stat')!, pct: pct(col(r, 'Chance'))! })),
      rarityChance: (findTable(d, ['Rarity', 'Chance'])?.rows ?? []).map((r) => ({ rarity: col(r, 'Rarity')!, pct: pct(col(r, 'Chance'))! })),
      slots: (findTable(d, ['Slot'])?.rows ?? []).map((r) => col(r, 'Slot')!),
      valueByRarity: Object.fromEntries((vbr?.rows ?? []).map((r) => [col(r, 'Stat')!, Object.fromEntries(vbr!.headers.slice(1).map((h) => [h, range(r[h])!]))])),
    };
  },
};

export const upgrade: Dataset = {
  name: 'upgrade', kind: 'single', schema: S.Upgrade,
  async build(c) {
    const { p, d } = await page(c, 'Upgrade');
    const lv = findTable(d, ['Level', 'Stat multiplier']);
    // วิกิเขียนเป็นย่อหน้าตัวหนา: "The multiplier skips <b>Atk Spd</b>, ..."
    const notKey = Object.keys(d.sectionBold).find((k) => /does not touch/i.test(k));
    const notList = notKey ? d.sectionBold[notKey] : [];
    if (!notList.length) throw new Error('ไม่พบรายการสเตตัสที่ตีบวกไม่คูณ (หัวข้อ What Upgrading Does Not Touch)');
    return {
      source: src(p), tables: rawTables(d),
      levels: (lv?.rows ?? []).map((r) => ({
        level: num(col(r, 'Level')), multiplier: num(col(r, 'Stat multiplier')), stones: num(col(r, 'Stones needed')),
        successBySolite: pct(col(r, 'Solite success')), successByLumite: pct(col(r, 'Lumite success')), successByAurorite: pct(col(r, 'Aurorite success')),
        bonusSlot: !isDash(col(r, 'Bonus slot')), risk: col(r, 'Risk on failure') ?? '',
      })),
      tierBaseCost: Object.fromEntries((findTable(d, ['Tier', 'Base cost'])?.rows ?? []).map((r) => [col(r, 'Tier')!, num(col(r, 'Base cost'))!])),
      downChance: (() => {
        const f = kvTable(findTable(d, ['Field', 'Value'], /failure/i));
        const get = (st: string) => pct(Object.entries(f).find(([k]) => new RegExp(`downgrade chance with\\s*${st}`, 'i').test(k))?.[1]);
        return { Solite: get('Solite'), Lumite: get('Lumite'), Aurorite: get('Aurorite') };
      })(),
      notMultiplied: notList,
      stoneSlotChance: (() => {
        const rows = (findTable(d, ['Chance'], /slot/i)?.rows ?? []).map((r) => ({ slots: num(Object.values(r)[0])!, pct: pct(col(r, 'Chance')), text: col(r, 'Chance') ?? '' }));
        const known = rows.reduce((a, r) => a + (r.pct ?? 0), 0);
        // "the rest of the time" = 100 − ที่เหลือ (มีได้แถวเดียว)
        const rest = rows.filter((r) => r.pct == null);
        if (rest.length === 1 && /rest/i.test(rest[0].text)) rest[0].pct = Math.round((100 - known) * 1e6) / 1e6;
        return rows.map(({ slots, pct: p }) => ({ slots, pct: p! }));
      })(),
    };
  },
};

export const transmute: Dataset = {
  name: 'transmute', kind: 'single', schema: S.Transmute,
  async build(c) {
    const { p, d } = await page(c, 'Transmute');
    const res = findTable(d, ['Item', 'Azrael']);
    return {
      source: src(p), tables: rawTables(d),
      eligibleItems: (findTable(d, ['Item', 'Kind'])?.rows ?? []).map((r) => ({ item: col(r, 'Item')!, kind: col(r, 'Kind')!, heartsNeeded: num(col(r, 'Hearts needed')) })),
      forms: (findTable(d, ['Form', 'Heart'])?.rows ?? []).map((r) => ({ form: col(r, 'Form')!, heart: col(r, 'Heart')!, weaponBonus: col(r, 'Weapon bonus') ?? '', shieldBonus: col(r, 'Shield bonus') ?? '' })),
      results: Object.fromEntries((res?.rows ?? []).map((r) => [col(r, 'Item')!, Object.fromEntries(res!.headers.slice(1).map((h) => [h, r[h]]))])),
    };
  },
};

export const abyss: Dataset = {
  name: 'abyss', kind: 'single', schema: S.Abyss,
  async build(c) {
    const { p, d } = await page(c, 'Timeless Abyss');
    return {
      source: src(p), tables: rawTables(d),
      rules: kvTable(findTable(d, ['Field', 'Value'], /how a run works/i)),
      requirements: kvTable(findTable(d, ['Requirement', 'Details'])),
      bossGates: (findTable(d, ['Gate', 'Boss'])?.rows ?? []).map((r) => ({ gate: num(col(r, 'Gate'))!, boss: col(r, 'Boss')! })),
      monsterPools: (findTable(d, ['Gates', 'Monsters'])?.rows ?? []).map((r) => ({ gates: range(col(r, 'Gates'))!, monsters: list(col(r, 'Monsters')) })),
      affixes: findTables(d, /affix/i).flatMap((t) => t.rows),
      drops: findTable(d, ['Killed'])?.rows ?? [],
    };
  },
};

export const skillBooks: Dataset = {
  name: 'skill-books', kind: 'list', schema: S.SkillBook,
  async build(c, log) {
    return (await pages(c, 'Skill Books', log)).map(({ p, d }) => {
      const det = kvTable(findTable(d, ['Field', 'Value'], /book details/i));
      const src0 = obtain(d);
      const lv = range(det['Skill Levels']);
      if (!det['Teaches'] || !lv) throw new Error(`${p.title}: ไม่พบ Teaches/Skill Levels`);
      return {
        name: p.title, teaches: det['Teaches'], tier: nul(d.infobox['Tier']) ?? '', rarity: nul(d.infobox['Rarity']),
        job: nul(det['Job']), levels: lv, buyPrice: nul(d.infobox['Buy Price']) === 'Not sold' ? null : nul(d.infobox['Buy Price']),
        drops: src0.filter((x) => /drop/i.test(x.source)).map((x) => {
          const m = /^(.+?),\s*(1 in [\d,.]+)/.exec(x.details);
          return { monster: m ? m[1].trim() : x.details, ratePct: m ? pct(m[2]) : null, text: x.details };
        }),
        sources: src0, source: src(p),
      };
    });
  },
};

export const cropRules: Dataset = {
  name: 'crop-rules', kind: 'single', schema: S.CropRules,
  async build(c) {
    const { p, d } = await page(c, 'Crops');
    const w = findTable(d, ['Chance', 'Sell price']);
    const m = findTable(d, ['Element', 'Value multiplier']);
    return {
      source: src(p), tables: rawTables(d),
      weights: (w?.rows ?? []).map((r) => ({ kg: num(Object.values(r)[0])!, chancePct: pct(col(r, 'Chance'))!, priceMult: num(col(r, 'Sell price'))!, growthMult: num(col(r, 'Growth time')) })),
      mutations: (m?.rows ?? []).map((r) => ({ element: col(r, 'Element')!, tier: col(r, 'Tier') ?? '', multiplier: num(col(r, 'Value multiplier'))!, adds: num(col(r, 'Adds to the total')) ?? 0 })),
      watering: kvTable(findTable(d, ['Field', 'Value'], /watering/i)),
    };
  },
};

export const electricals: Dataset = {
  name: 'electricals', kind: 'list', schema: S.Electrical,
  async build(c, log) {
    return (await pages(c, 'Electricals', log)).map(({ p, d }) => {
      const pl = kvTable(findTable(d, ['Field', 'Value'], /placement/i));
      const f = pl['Function'] ?? '';
      const w = /([\d,.]+)\s*W\b/.exec(f), wh = /([\d,.]+)\s*Wh\b/.exec(f);
      const kind = wh ? 'store' : /to electricity/i.test(f) ? 'generate' : w ? 'consume' : 'other';
      return { name: p.title, func: f, watts: w && !wh ? num(w[1]) : null, storageWh: wh ? num(wh[1]) : null, kind, maxPerPlot: num(pl['Max per plot']), note: f.replace(/^[^(]*\(?/, '').replace(/\)$/, ''), source: src(p) };
    });
  },
};

export const smeltingRules: Dataset = {
  name: 'smelting-rules', kind: 'single', schema: S.SmeltingRules,
  async build(c) {
    const { p, d } = await page(c, 'Smelting');
    const how = kvTable(findTable(d, ['Field', 'Value'], /how it works/i));
    const fuel = findTable(d, ['Fuel', 'Burn time per item']);
    const hrs = (t: string | undefined) => (seconds(t) ?? 0) / 3600;
    const v = { crucibles: num(how['Crucibles per Smelter']), fuelTankHours: num(how['Fuel tank']?.replace(/^\D*/, '')), noBlowerMult: num(/(\d+)x/.exec(how['Without a working Blower'] ?? '')?.[1]) };
    if (v.crucibles == null || v.fuelTankHours == null || v.noBlowerMult == null) throw new Error('อ่านกฎ Smelting ไม่ครบ');
    return { source: src(p), tables: rawTables(d), ...v, fuels: (fuel?.rows ?? []).map((r) => ({ name: col(r, 'Fuel')!, burnHours: hrs(col(r, 'Burn time per item')) })) };
  },
};

/** URL ภาพย่อของทุกหน้าที่ใช้ในเว็บ (ไอเท็ม/หิน/สัตว์/สกิล/มอน/หนังสือ/อาหาร/พืช) — เก็บแค่ลิงก์ */
export const images: Dataset = {
  name: 'images', kind: 'single', schema: S.Images,
  async build(c, log) {
    const { readFileSync, existsSync } = await import('node:fs');
    const titles = new Set<string>();
    for (const f of ['equipment', 'spirit-stones', 'pets', 'mounts', 'buff-foods', 'skills', 'monsters', 'skill-books', 'electricals']) {
      const path = `data/${f}.json`;
      if (!existsSync(path)) continue;
      for (const it of JSON.parse(readFileSync(path, 'utf8')).items) titles.add(it.source.title);
    }
    for (const it of JSON.parse(readFileSync('data/crops.json', 'utf8')).items) titles.add(it.name);
    // อาชีพ/เผ่า + ของดรอป/วัตถุดิบ/เชื้อเพลิง/หินตีบวก — ทุกชื่อที่เว็บแสดง ถ้าวิกิมีภาพ
    const read = (f: string) => (existsSync(`data/${f}.json`) ? JSON.parse(readFileSync(`data/${f}.json`, 'utf8')) : null);
    for (const f of ['jobs', 'races']) for (const it of read(f)?.items ?? []) titles.add(it.source?.title ?? it.name);
    for (const m of read('monsters')?.items ?? []) for (const d of [...(m.drops ?? []), ...(m.everyKillRolls ?? [])]) if (d.item) titles.add(d.item);
    for (const r of read('recipes')?.items ?? []) { if (r.result) titles.add(r.result); for (const x of r.materials ?? []) if (x.item) titles.add(x.item); }
    for (const fu of read('smelting-rules')?.data?.fuels ?? []) if (fu.name) titles.add(fu.name);
    for (const t of ['Solite', 'Lumite', 'Aurorite', 'Magnifying Glass']) titles.add(t);
    const all = [...titles].sort(), map: Record<string, string> = {};
    for (let i = 0; i < all.length; i += 50) {
      const batch = all.slice(i, i + 50);
      const j = await c.call({ action: 'query', prop: 'pageimages', titles: batch.join('|'), piprop: 'thumbnail', pithumbsize: '96', redirects: '1' });
      const redir = new Map<string, string>((j.query.redirects ?? []).map((r: any) => [r.to, r.from]));
      for (const pg of j.query.pages ?? []) {
        const url = pg.thumbnail?.source;
        if (!url || !/^https:\/\/static\.wikia\.nocookie\.net\//.test(url)) continue;
        map[pg.title] = url;
        const from = redir.get(pg.title); if (from) map[from] = url;
      }
      log(`    images: ${Math.min(i + 50, all.length)}/${all.length}`);
    }
    // สำรอง: หน้าที่ไม่มี page image → ใช้ภาพแรกของหน้า (infobox) จาก HTML ที่ดึงไว้แล้ว (แคช)
    const missing = all.filter((t) => !map[t]);
    for (const t of missing) {
      try {
        const html = (await c.parse(t)).html;
        const m = /<img[^>]+(?:data-src|src)="(https:\/\/static\.wikia\.nocookie\.net\/roblox-the-portal\/images\/[^"]+)"/.exec(html);
        if (m) map[t] = m[1].replace(/&amp;/g, '&').replace(/\/revision\/latest(\/scale-to-width-down\/\d+)?\?/, '/revision/latest/scale-to-width-down/96?');
      } catch { /* ไม่มีภาพ = แสดงไอคอนแทน */ }
    }
    log(`    images: สำรองจาก HTML ${missing.filter((t) => map[t]).length}/${missing.length}`);
    return { map, source: { title: 'Special:ListFiles', url: 'https://roblox-the-portal.fandom.com/wiki/Special:ListFiles', fetchedAt: new Date().toISOString() } };
  },
};

export const ALL: Dataset[] = [skillBooks, cropRules, electricals, smeltingRules, monsters, skills, jobs, equipment, spiritStones, pets, mounts, recipes, crops, weather, identify, upgrade, transmute, buffFoods, ammo, abyss, titles, races, images];
