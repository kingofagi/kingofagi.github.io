/**
 * โหลด /data ตอน build (ฝั่ง server เท่านั้น) + validate ด้วย zod แล้วตัดให้เหลือเฉพาะฟิลด์ที่หน้าเว็บใช้ (ลดขนาด JS ที่ส่งไปมือถือ)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import * as S from '@/data/schemas.ts';
import { isAttackSkill } from '@/engine/combat.ts';

function list<T extends z.ZodTypeAny>(name: string, schema: T): z.infer<T>[] {
  const raw = JSON.parse(readFileSync(join(process.cwd(), 'data', `${name}.json`), 'utf8'));
  return S.Envelope(schema).parse(raw).items as z.infer<T>[];
}

export interface SourceRef { title: string; url: string; fetchedAt: string }

export function getCombatData() {
  const monsters = list('monsters', S.Monster).map((m) => ({
    name: m.name, category: m.category, zone: m.zone, level: m.level, maxHp: m.maxHp, exp: m.exp, tria: m.tria, respawnSec: m.respawnSec, race: m.race, size: m.size,
    defenceElement: m.defenceElement, attackElement: m.attackElement, active: m.active, stats: m.stats, source: m.source as SourceRef,
  }));
  const skills = list('skills', S.Skill).filter(isAttackSkill).map((s) => ({
    name: s.name, group: s.group, job: s.job, type: s.type, damageType: s.damageType, element: s.element, scalingStat: s.scalingStat,
    levels: s.levels.map((l) => ({ level: l.level, statRequired: l.statRequired, cooldown: l.cooldown, damagePct: l.damagePct, mpCost: l.mpCost, projectiles: l.projectiles, extra: l.extra })),
    source: s.source as SourceRef,
  }));
  const stones = list('spirit-stones', S.SpiritStone).map((s) => ({
    name: s.name, equipSlot: s.equipSlot, vsRace: s.vsRace, vsSize: s.vsSize, grantsElement: s.grantsElement, passive: s.passive, proc: s.proc, source: s.source as SourceRef,
  }));
  const jobs = list('jobs', S.Job).map((j) => ({ name: j.name, primaryStat: j.primaryStat, role: j.role, source: j.source as SourceRef }));
  return { monsters, skills, stones, jobs, images: getImageMap() };
}
export type CombatData = ReturnType<typeof getCombatData>;
export type MonsterRow = CombatData['monsters'][number];
export type SkillRow = CombatData['skills'][number];
export type StoneRow = CombatData['stones'][number];

/** หน้ากฎที่ engine ใช้ (เครดิตสูตร) */
export const RULE_PAGES: SourceRef[] = ['Derived Stats', 'Elements and Races', 'Weapon Rules'].map((t) => ({
  title: t, url: `https://roblox-the-portal.fandom.com/wiki/${t.replace(/ /g, '_')}`, fetchedAt: '',
}));

/** ช่องที่หน้าจัดชุดตัวละคร ใช้ (ชื่อตามวิกิ) */
export const GEAR_SLOTS = ['Upper Headgear', 'Middle Headgear', 'Lower Headgear', 'Head', 'Hands', 'Chest', 'Legs', 'Feet', 'Necklace', 'Bracelet', 'Main Hand', 'Off Hand', 'Bag', 'Wing'] as const;

export function getBuildData() {
  const slots = new Set<string>(GEAR_SLOTS);
  const items = list('equipment', S.Equipment).filter((i) => i.slot && slots.has(i.slot) && i.type !== 'Tool').map((i) => ({
    name: i.name, slot: i.slot, type: i.type, tier: i.tier, weaponType: i.weaponType, handType: i.handType, statRequirement: i.statRequirement, stats: i.stats, source: i.source as SourceRef,
  }));
  const pets = list('pets', S.Pet).map((p) => ({ name: p.name, rarity: p.rarity, bonusStat: p.bonusStat, bonusTable: p.bonusTable, bonuses: p.bonuses, source: p.source as SourceRef }));
  const mounts = list('mounts', S.Mount).map((m) => ({ name: m.name, rarity: m.rarity, moveSpeed: m.moveSpeed, source: m.source as SourceRef }));
  const titles = list('titles', S.Title).filter((x) => x.bonus.length).map((x) => ({ name: x.name, rarity: x.rarity, bonus: x.bonus }));
  const races = list('races', S.Race).map((r) => ({ name: r.name, stats: r.stats, source: r.source as SourceRef }));
  // สกิล passive (Mastery) สำหรับรวมสเตตัส
  const passiveSkills = list('skills', S.Skill).filter((s) => s.type === 'Passive').map((s) => ({
    name: s.name, group: s.group, type: s.type, weaponRequired: s.weaponRequired, scalingStat: s.scalingStat,
    levels: s.levels.map((l) => ({ level: l.level, damagePct: l.damagePct, extra: l.extra })), source: s.source as SourceRef,
  }));
  const images = getImageMap();
  const idRaw = JSON.parse(readFileSync(join(process.cwd(), 'data', 'identify.json'), 'utf8'));
  const identify = S.SingleEnvelope(S.Identify).parse(idRaw).data;
  // บัฟ: อาหาร (หมวด ATK/DEF/Speed) + สกิลบัฟ (มีค่า Buff/Stat Bonus ในตาราง)
  const buffFoods = list('buff-foods', S.BuffFood).map((f) => ({ name: f.name, effect: f.effect, affects: f.affects, durationSec: f.durationSec, source: f.source as SourceRef }));
  const ammo = list('ammo', S.Ammo).filter((a) => a.weapon).map((a) => ({ name: a.name, tier: a.tier, physDmg: a.physDmg, weapon: a.weapon, buyTria: a.buyTria }))
    .sort((x, y) => y.physDmg - x.physDmg || x.name.localeCompare(y.name));
  const buffSkills = list('skills', S.Skill).filter((s) => s.levels.some((l) => 'Buff' in l.extra || 'Stat Bonus' in l.extra) || s.name === 'Keen Eye')
    .map((s) => ({ name: s.name, job: s.job, group: s.group, scalingStat: s.scalingStat, levels: s.levels.map((l) => ({ level: l.level, extra: l.extra })), source: s.source as SourceRef }));
  // สกิลกดใช้ที่ไม่ใช่สกิลโจมตี (บัฟ/ฮีล/ซัพพอร์ต + สกิลติดตัวอาชีพ) — ให้เลือกอัปในหน้าจัดชุดตัวละคร ได้ครบทุกสกิลของสาย
  const supportSkills = list('skills', S.Skill).filter((s) => s.type === 'Active' && s.group !== 'Wing' && !isAttackSkill(s as never))
    .map((s) => ({ name: s.name, group: s.group, job: s.job, scalingStat: s.scalingStat, description: s.description, levels: s.levels.map((l) => ({ level: l.level, cooldown: l.cooldown, mpCost: l.mpCost, extra: l.extra })), source: s.source as SourceRef }));
  return {
    items, pets, mounts, titles, races, passiveSkills, images, buffFoods, buffSkills, ammo, supportSkills,
    identify: { slots: identify.slots, stats: identify.statChance.map((x) => x.stat), valueByRarity: identify.valueByRarity, source: identify.source as SourceRef },
    titleSource: { title: 'Title', url: 'https://roblox-the-portal.fandom.com/wiki/Title', fetchedAt: '' } as SourceRef,
  };
}
export type BuildPageData = ReturnType<typeof getBuildData>;

export function getBossData() {
  const single = <T extends z.ZodTypeAny>(name: string, schema: T) =>
    (S.SingleEnvelope(schema).parse(JSON.parse(readFileSync(join(process.cwd(), 'data', `${name}.json`), 'utf8'))) as { data: z.infer<T> }).data;
  // จับเวลาเฉพาะมินิบอส (user ขอ 2026-12-03)
  const bosses = list('monsters', S.Monster).filter((m) => m.category === 'MiniBoss').map((m) => ({
    name: m.name, respawnSec: m.respawnSec, active: m.active, zone: m.zone, category: m.category, level: m.level, source: m.source as SourceRef,
  }));
  return { images: getImageMap(), bosses };
}
export type BossPageData = ReturnType<typeof getBossData>;

export function getPlannerData() {
  const skills = list('skills', S.Skill).map((s) => ({
    name: s.name, group: s.group, job: s.job, type: s.type, damageType: s.damageType, element: s.element, scalingStat: s.scalingStat,
    levels: s.levels.map((l) => ({ level: l.level, statRequired: l.statRequired, cooldown: l.cooldown, damagePct: l.damagePct, mpCost: l.mpCost, projectiles: l.projectiles, extra: l.extra })),
    source: s.source as SourceRef,
  }));
  const books = list('skill-books', S.SkillBook).map((b) => ({ name: b.name, tier: b.tier, teaches: b.teaches, buyPrice: b.buyPrice, drops: b.drops.map((d) => ({ monster: d.monster, ratePct: d.ratePct })), sources: b.sources, source: b.source as SourceRef }));
  return { skills, books };
}
export type PlannerData = ReturnType<typeof getPlannerData>;

export function getGearData() {
  const single = <T extends z.ZodTypeAny>(name: string, schema: T) =>
    (S.SingleEnvelope(schema).parse(JSON.parse(readFileSync(join(process.cwd(), 'data', `${name}.json`), 'utf8'))) as { data: z.infer<T> }).data;
  const up = single('upgrade', S.Upgrade), tm = single('transmute', S.Transmute), idf = single('identify', S.Identify), ab = single('abyss', S.Abyss);
  const recipes = list('recipes', S.Recipe).filter((r) => r.station === 'Smelting').map((r) => ({ station: r.station, result: r.result, materials: r.materials, makes: r.makes, time: r.time }));
  return {
    upgrade: { levels: up.levels, downChance: up.downChance, tierBaseCost: up.tierBaseCost, source: up.source as SourceRef },
    transmute: { eligible: tm.eligibleItems, results: tm.results, forms: tm.forms, source: tm.source as SourceRef },
    identify: { statChance: idf.statChance, rarityChance: idf.rarityChance, valueByRarity: idf.valueByRarity, slots: idf.slots, source: idf.source as SourceRef },
    abyss: { pools: ab.monsterPools, bossGates: ab.bossGates, source: ab.source as SourceRef },
    recipes,
  };
}
export type GearData = ReturnType<typeof getGearData>;

/** แผนที่ภาพแบบย่อ: ชื่อหน้า → "a/ab/File.png|cb" (ItemIcon ประกอบ URL เต็มเอง) */
let imageCache: Record<string, string> | null = null;
export function getImageMap(): Record<string, string> {
  if (imageCache) return imageCache;
  const raw = (S.SingleEnvelope(S.Images).parse(JSON.parse(readFileSync(join(process.cwd(), 'data', 'images.json'), 'utf8'))) as { data: { map: Record<string, string> } }).data.map;
  const out: Record<string, string> = {};
  for (const [k, url] of Object.entries(raw)) {
    const m = /\/roblox-the-portal\/images\/(.+?)\/revision\/latest(?:\/scale-to-width-down\/\d+)?(?:\?cb=(\d+))?/.exec(url);
    if (m) out[k] = m[2] ? `${m[1]}|${m[2]}` : m[1];
  }
  return (imageCache = out);
}

export function getToolsData() {
  const single = <T extends z.ZodTypeAny>(name: string, schema: T) =>
    (S.SingleEnvelope(schema).parse(JSON.parse(readFileSync(join(process.cwd(), 'data', `${name}.json`), 'utf8'))) as { data: z.infer<T> }).data;
  const monsters = list('monsters', S.Monster).map((m) => ({
    name: m.name, level: m.level, dropSlots: m.dropSlots.filter((d): d is { slots: number; chancePct: number } => d.slots != null && d.chancePct != null), drops: m.drops.filter((d) => d.ratePct != null), everyKillRolls: m.everyKillRolls.filter((d) => d.ratePct != null), source: m.source as SourceRef,
  }));
  const crops = list('crops', S.Crop).map((c) => ({ name: c.name, harvestRange: c.harvestRange, growthHours: c.growthHours, regrows: c.regrows, seasons: c.seasons, sellPrice: c.sellPrice, source: c.source as SourceRef }));
  const cr = single('crop-rules', S.CropRules);
  const sm = single('smelting-rules', S.SmeltingRules);
  const w = single('weather', S.Weather);
  const recipes = list('recipes', S.Recipe).filter((r) => r.station === 'Smelting').map((r) => ({ station: r.station, result: r.result, materials: r.materials, makes: r.makes, time: r.time }));
  const electricals = list('electricals', S.Electrical).map((e) => ({ name: e.name, kind: e.kind, watts: e.watts, storageWh: e.storageWh, maxPerPlot: e.maxPerPlot, func: e.func, source: e.source as SourceRef }));
  const buffFoods = list('buff-foods', S.BuffFood).map((b) => ({ name: b.name, affects: b.affects, durationSec: b.durationSec }));
  const TIER_ORDER = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
  const allEq = list('equipment', S.Equipment);
  const recipeOf = new Map(allEq.map((e) => [e.name, e.recipe.map((m) => ({ item: m.item, qty: m.qty ?? 1 }))]));
  const fromBase = new Map<string, { base: string; heart: string; qty: number; baseRecipe: { item: string; qty: number }[] }>();
  for (const e of allEq) for (const t of e.transmute ?? []) {
    const m = /^(.*?)\s*x\s*(\d+)$/i.exec(t.heart ?? '');
    if (t.result) fromBase.set(t.result, { base: e.name, heart: m ? m[1] : (t.heart ?? ''), qty: m ? Number(m[2]) : 1, baseRecipe: recipeOf.get(e.name) ?? [] });
  }
  const craftables = allEq
    .filter((e) => e.stats.some((x) => x.type !== 'Fixed' && x.max > x.min))
    .map((e) => ({ name: e.name, tier: e.tier ?? '', slot: e.slot ?? '', stats: e.stats.map((x) => ({ stat: x.stat, min: x.min, max: x.max, type: x.type as 'Primary' | 'Secondary' | 'Fixed', chance: x.chance })), recipe: e.recipe.map((m) => ({ item: m.item, qty: m.qty ?? 1 })), via: [...new Set(e.sources.map((x) => x.source))].slice(0, 3), transmuteFrom: fromBase.get(e.name) ?? null, source: e.source as SourceRef }))
    .sort((a, b) => TIER_ORDER.indexOf(b.tier) - TIER_ORDER.indexOf(a.tier) || a.slot.localeCompare(b.slot) || a.name.localeCompare(b.name));
  return {
    craftables,
    images: getImageMap(), monsters, crops, cropRules: { weights: cr.weights, mutations: cr.mutations, source: cr.source as SourceRef },
    smelting: { crucibles: sm.crucibles, fuelTankHours: sm.fuelTankHours, noBlowerMult: sm.noBlowerMult, fuels: sm.fuels, source: sm.source as SourceRef }, recipes,
    electricals, buffFoods, weather: [...w.normal, ...w.special.map((x) => ({ name: x.name, effects: x.effects }))], weatherSource: w.source as SourceRef,
  };
}
export type ToolsData = ReturnType<typeof getToolsData>;

/** วันที่ดึงข้อมูลวิกิล่าสุด (จาก meta ของ monsters.json) — ใช้ในเครดิต footer */
export function getDataDate(): string {
  try { return JSON.parse(readFileSync(join(process.cwd(), 'data', 'monsters.json'), 'utf8')).meta.generatedAt as string; } catch { return ''; }
}
/** ช่วงวันที่ของชุดข้อมูลทั้งหมดใน /data (meta.generatedAt) — ใช้ใน footer ให้ตรงความจริง ไม่อ้างว่าอัปเดตทุกชุดพร้อมกัน */
export function getDataDateRange(): { newest: string; oldest: string } {
  try {
    const dates = readdirSync(join(process.cwd(), 'data')).filter((f) => f.endsWith('.json')).map((f) => {
      try { return JSON.parse(readFileSync(join(process.cwd(), 'data', f), 'utf8'))?.meta?.generatedAt as string | undefined; } catch { return undefined; }
    }).filter((d): d is string => !!d && !Number.isNaN(Date.parse(d))).sort();
    return { newest: dates.at(-1) ?? '', oldest: dates[0] ?? '' };
  } catch { return { newest: '', oldest: '' }; }
}

/** หมวดของในเกม (ใช้ในตัวเลือกไอเท็มของหน้ากิลด์) */
export type ItemCat = 'weapon' | 'armor' | 'acc' | 'fashion' | 'tool' | 'material' | 'food' | 'stone' | 'book' | 'pet' | 'mount' | 'device' | 'boss';
export interface CatalogItem { n: string; c: ItemCat }
/** รายการของทั้งหมดที่มีรูปในวิกิ พร้อมหมวด — ของหน้ากิลด์ (คลัง/แบ่งของ/ของที่ต้องการ) */
export function getItemCatalog(): CatalogItem[] {
  const img = getImageMap();
  const has = (n: string) => !!(img[n] || img[`SS: ${n}`]);
  const out = new Map<string, ItemCat>();
  const add = (n: string | null | undefined, c: ItemCat) => { if (n && !out.has(n) && has(n)) out.set(n, c); };
  const slotCat = (slot: string, type: string): ItemCat =>
    type === 'Tool' || slot === 'Lantern' ? 'tool'
      : slot === 'Main Hand' || slot === 'Off Hand' ? 'weapon'
        : ['Head', 'Chest', 'Hands', 'Legs', 'Feet'].includes(slot) ? 'armor'
          : ['Necklace', 'Bracelet', 'Bag'].includes(slot) ? 'acc' : 'fashion';
  for (const e of list('equipment', S.Equipment)) add(e.name, slotCat(e.slot ?? '', e.type ?? ''));
  for (const x of list('spirit-stones', S.SpiritStone)) add(x.name, 'stone');
  for (const x of list('pets', S.Pet)) add(x.name, 'pet');
  for (const x of list('mounts', S.Mount)) add(x.name, 'mount');
  const raw = (f: string) => (JSON.parse(readFileSync(join(process.cwd(), 'data', `${f}.json`), 'utf8')).items ?? []) as Record<string, unknown>[];
  for (const x of raw('buff-foods')) add(x.name as string, 'food');
  for (const x of raw('crops')) add(x.name as string, 'food');
  for (const x of raw('skill-books')) add(x.name as string, 'book');
  for (const x of raw('electricals')) add(x.name as string, 'device');
  for (const r of raw('recipes')) {
    for (const m of (r.materials as { item?: string }[] | undefined) ?? []) add(m.item, 'material');
    add(r.result as string, 'material');
  }
  for (const mo of raw('monsters')) {
    if (/Boss/.test(String(mo.category))) add(mo.name as string, 'boss');
    for (const d of (mo.drops as (string | { item?: string; name?: string })[] | undefined) ?? []) add(typeof d === 'string' ? d : d.item ?? d.name, 'material');
  }
  return [...out].map(([n, c]) => ({ n, c })).sort((a, b) => a.n.localeCompare(b.n));
}
