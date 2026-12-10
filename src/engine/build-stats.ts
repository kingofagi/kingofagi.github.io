/**
 * รวมสเตตัสของ build จากเผ่า + แต้ม + ของใส่ (ตีบวก/หิน/Identify/ร่าง Transmute) + สัตว์เลี้ยง + พาหนะ + ฉายา → Stat sheet
 * pure function: ข้อมูลไอเท็ม/หิน/สัตว์มาจาก /data
 */
import { codexTotals, type Codex } from './codex.ts';
import { CAPS, DUAL_WIELD_TYPES, STAT_KEYS, TRANSMUTE_FORMS, UPGRADE, type StatKey, type TransmuteForm } from './constants.ts';
import { baseFromUpgraded, rarityOf, rollPct, stoneSlots, upgradedValue } from './gear.ts';
import { deriveStats, emptyStats, checkPoints, type DerivedKey, type DerivedStats, type StatBlock } from './stats.ts';
import { checkSkillRequirement } from './skills.ts';

/* ---------- ชื่อสเตตัสในวิกิ → ค่าใน Stat sheet ---------- */
const NAME_TO_KEY: Record<string, DerivedKey> = {
  'Physical Damage': 'P.ATK', 'P.ATK': 'P.ATK', 'Magic Damage': 'M.ATK', 'M.ATK': 'M.ATK',
  'Physical Defense': 'DEF', 'Physical Defence': 'DEF', DEF: 'DEF', 'Magic Defense': 'MDEF', 'Magic Defence': 'MDEF', MDEF: 'MDEF',
  'Max HP': 'Max HP', 'Max MP': 'Max MP', 'HP Regen': 'HP/s', 'HP/s': 'HP/s', 'MP Regen': 'MP/s', 'MP/s': 'MP/s',
  'Attack Speed': 'Atk Spd', 'Atk Spd': 'Atk Spd', 'Cast Speed': 'Cast Spd', 'Cast Spd': 'Cast Spd', 'Move Speed': 'Move Spd', 'Move Spd': 'Move Spd',
  'Ignore DEF': 'Ign DEF', 'Ign DEF': 'Ign DEF', 'Damage Bonus': 'Dmg Up', 'Dmg Up': 'Dmg Up',
  'Block Chance': 'Block', Block: 'Block', 'Perfect Block': 'P.Block', 'P.Block': 'P.Block',
  'Crit Rate': 'Crit Rate', 'Crit Damage': 'Crit Dmg', 'Crit DMG': 'Crit Dmg', 'Crit Dmg': 'Crit Dmg',
  Pierce: 'Pierce', 'PvE Dmg': 'PvE Dmg', 'PvE Damage': 'PvE Dmg', 'PvE Resist': 'PvE Resist', 'PvP Dmg': 'PvP Dmg', 'PvP Damage': 'PvP Dmg', 'PvP Resist': 'PvP Resist',
};
/** ค่าที่เป็นตัวเลขฐาน (ไม่ใช่ %): ถ้าหิน/โบนัสเขียนเป็น "+10%" = เพิ่ม 10% ของค่ารวม */
const BASE_VALUE_KEYS: DerivedKey[] = ['Max HP', 'Max MP', 'HP/s', 'MP/s', 'DEF', 'MDEF', 'P.ATK', 'M.ATK'];

export interface Bonus { key: DerivedKey | StatKey | null; name: string; value: number; asPct: boolean }
/** แปลงชื่อ + ข้อความค่าเป็นโบนัส · ไม่รู้จัก = key null (แสดงใน "อื่นๆ") */
export function toBonus(name: string, value: number, text = ''): Bonus {
  const n = name.trim();
  if ((STAT_KEYS as readonly string[]).includes(n.toUpperCase())) return { key: n.toUpperCase() as StatKey, name: n, value, asPct: false };
  const key = NAME_TO_KEY[n] ?? null;
  const asPct = !!key && BASE_VALUE_KEYS.includes(key) && /%/.test(text);
  return { key, name: n, value, asPct };
}

/* ---------- อินพุต ---------- */
export interface ItemStat { stat: string; min: number; max: number; isPercent: boolean; type: 'Primary' | 'Secondary' | 'Fixed'; chance: string }
export interface ItemData { name: string; slot: string | null; type: string | null; tier: string | null; weaponType: string | null; handType: string | null; statRequirement: { stat: StatKey; value: number } | null; stats: ItemStat[] }
export interface StonePassive { stat: string; value: number | null; text: string }
export interface StoneData { name: string; equipSlot: string | null; passive: StonePassive[]; vsRace: { race: string; pct: number } | null; vsSize: { size: string; pct: number } | null; grantsElement: string | null }
export interface PetBonusRow { level: number; value: number | null; text: string }
export interface PetData { name: string; bonusStat: string | null; bonusTable: PetBonusRow[]; bonuses?: { stat: string; table: PetBonusRow[] }[] }
/** โบนัสทุกค่าของสัตว์เลี้ยงที่เลเวลนี้ (ข้อมูลเก่าไม่มี bonuses → ใช้ bonusStat ตัวเดียว) */
export function petBonusesAt(pet: PetData | undefined, level: number): { stat: string; row: PetBonusRow | undefined }[] {
  if (!pet) return [];
  const lv = Math.min(Math.max(Math.floor(level || 1), 1), 20);
  const list = pet.bonuses?.length ? pet.bonuses : pet.bonusStat ? [{ stat: pet.bonusStat, table: pet.bonusTable }] : [];
  return list.map((b) => ({ stat: b.stat, row: b.table.find((r) => r.level === lv) }));
}
export interface MountData { name: string; moveSpeed: number | null }
export interface TitleData { name: string; bonus: { stat: string; value: number }[] }

export interface PieceInput {
  item: string;
  upgrade: number;
  /** ค่าที่เห็นในเกม (หลังตีบวก) ต่อสเตตัส — ไม่มี key = ไม่มีค่านี้ (Secondary ที่ไม่ออก) */
  shown: Record<string, number>;
  initialSlots: number;
  stones: string[];
  identify?: { stat: string; value: number } | null;
}
export interface BuildInput {
  race: StatBlock;
  level: number;
  /** แต้มที่แจกเอง (ไม่รวมเผ่า) */
  alloc: StatBlock;
  gear: Partial<Record<string, PieceInput>>;
  pet?: { name: string; level: number } | null;
  mount?: string | null;
  title?: string | null;
  mountIgnoresCap?: boolean;
  /** เลเวลสกิล (ใช้เฉพาะสกิล passive ในการรวมสเตตัส) */
  skillLevels?: Record<string, number>;
  /** บัฟที่เปิดอยู่: อาหาร (ชื่อ) + สกิลบัฟ (ชื่อ → เลเวล, override = ค่าบัฟที่ผู้ใช้แก้เอง) */
  buffs?: BuffInput;
  /** Codex (ส่งต่อให้ damage calc) */
  codex?: Codex | null;
}
export interface BuffInput { foods: string[]; skills: Record<string, { level: number; override?: number | null }>; /** ลูกศรที่ใช้อยู่ (Ammo) — +P.ATK เมื่อถือธนู */ arrow?: string | null }
export interface AmmoData { name: string; tier: string | null; physDmg: number; weapon: string | null; buyTria: number | null }
export interface BuffFoodData { name: string; effect: string | null; affects: string[] }
export interface BuffSkillData { name: string; levels: { level: number; extra: Record<string, number | string> }[] }

/**
 * ความหมายของค่า "Buff"/"Stat Bonus" ของสกิลบัฟ — วิกิไม่ระบุหน่วย (ยังไม่ยืนยัน)
 * Battle Cry / Enchant Weapon = Dmg Up % (บวกเข้า Dmg Up ตัวเดียวกับของใส่ — cap 150 รวมกัน, ตามที่ผู้เล่นเห็นในเกม) · Iron Wall = DEF/MDEF +ค่า · Bless = สเตตัสหลักทุกตัว +ค่า
 */
export const BUFF_SKILL_RULES: Record<string, { key: string; key2?: string; kind: 'dmgUp' | 'atk' | 'def' | 'allStats' | 'crit'; label: string; label2?: string; unit?: string }> = {
  'Battle Cry': { key: 'Buff', kind: 'dmgUp', label: 'Dmg Up +', unit: '%' },
  'Enchant Weapon': { key: 'Buff', kind: 'dmgUp', label: 'Dmg Up +', unit: '%' },
  'Iron Wall': { key: 'Buff', kind: 'def', label: 'DEF/MDEF +' },
  Bless: { key: 'Stat Bonus', kind: 'allStats', label: 'สเตตัสหลักทุกตัว +' },
  // Archer (1.7.32): บัฟปาร์ตี้ Crit Rate + Crit DMG
  'Keen Eye': { key: 'Crit Rate', key2: 'Crit DMG', kind: 'crit', label: 'Crit Rate +', label2: 'Crit Dmg +' },
};
/** "+0.3x Atk Spd" / "+10% Crit Rate" / "+30 M.ATK" → { stat, value } */
export function parseBuffEffect(s: string): { stat: string; value: number } | null {
  const m = /^\s*([+-]?[\d.]+)\s*(x|%)?\s+(.+?)\s*$/i.exec(s);
  return m ? { stat: m[3], value: Number(m[1]) } : null;
}
export interface PassiveSkillData {
  name: string; group: string; type: string; weaponRequired: string | null;
  levels: { level: number; damagePct: number | null; extra: Record<string, number | string> }[];
}
export interface BuildData { items: ItemData[]; stones: StoneData[]; pets: PetData[]; mounts: MountData[]; titles: TitleData[]; skills?: PassiveSkillData[]; buffFoods?: BuffFoodData[]; buffSkills?: BuffSkillData[]; ammo?: AmmoData[] }

export interface PieceReport {
  slot: string; item: ItemData; upgrade: number; maxSlots: number; form: TransmuteForm | null;
  stats: { stat: string; shown: number; base: number; rollPct: number | null; rarity: string | null; type: string }[];
  stones: StoneData[]; warnings: string[];
}
export interface BuildStats {
  permanent: StatBlock;
  bonusPoints: StatBlock;
  derived: DerivedStats;
  points: ReturnType<typeof checkPoints>;
  pieces: PieceReport[];
  other: { name: string; value: number; source: string }[];
  /** หินทุกก้อนที่ใส่ (ส่งต่อให้ damage calc: เผ่า/ขนาด/ธาตุ) */
  stones: StoneData[];
  weaponType: string | null;
  /** อาวุธมือรอง (dual wield) */
  offWeaponType: string | null;
  dualWield: boolean;
  /** ผลของสกิล passive ที่ทำงาน/ไม่ทำงาน */
  passives: { name: string; level: number; active: boolean; effects: string[]; reason?: string }[];
  /** บัฟที่นับแล้ว (ใช้แสดงผล) */
  buffs: { name: string; effects: string[] }[];
  /** Size DMG จากอาหาร (%) */
  foodSizePct: number;
  codex: Codex | null;
  warnings: string[];
}

const FORM_NAMES = Object.keys(TRANSMUTE_FORMS) as TransmuteForm[];
export const formOf = (itemName: string): TransmuteForm | null => FORM_NAMES.find((f) => itemName.startsWith(f + ' ')) ?? null;
/** "Two handed (2H)" + "Staff" → "2H Staff" */
export function weaponTypeOf(i: Pick<ItemData, 'weaponType' | 'handType'> | null | undefined): string | null {
  if (!i?.weaponType) return null;
  const h = /2H|two/i.test(i.handType ?? '') ? '2H' : /1H|one/i.test(i.handType ?? '') ? '1H' : '';
  return /fist/i.test(i.weaponType) ? 'Fist' : `${h ? h + ' ' : ''}${i.weaponType}`;
}
/** หมวดช่องของหิน (equipSlot ของหิน) ที่ใส่กับช่องนี้ได้ */
export function stoneCategoryFor(slot: string): string | null {
  if (slot === 'Main Hand') return 'Weapon';
  if (slot === 'Off Hand') return 'Shield';
  if (/Head/.test(slot)) return 'Head';
  if (slot === 'Chest') return 'Chest';
  if (slot === 'Legs') return 'Legs';
  return null;
}

export function computeBuild(b: BuildInput, d: BuildData): BuildStats {
  const warnings: string[] = [];
  const permanent = emptyStats();
  for (const k of STAT_KEYS) permanent[k] = Math.max(0, (b.race[k] ?? 0) + (b.alloc[k] ?? 0));
  const bonusPoints = emptyStats();
  const flat: Partial<Record<DerivedKey, number>> = {};
  const pct: Partial<Record<DerivedKey, number>> = {};
  const other: BuildStats['other'] = [];
  const add = (bn: Bonus, source: string) => {
    if (!Number.isFinite(bn.value) || bn.value === 0) return;
    if (bn.key && (STAT_KEYS as readonly string[]).includes(bn.key)) { bonusPoints[bn.key as StatKey] += bn.value; return; }
    if (!bn.key) { other.push({ name: bn.name, value: bn.value, source }); return; }
    const k = bn.key as DerivedKey;
    if (bn.asPct) pct[k] = (pct[k] ?? 0) + bn.value; else flat[k] = (flat[k] ?? 0) + bn.value;
  };

  const pieces: PieceReport[] = [];
  const allStones: StoneData[] = [];
  let weaponType: string | null = null;
  // Dual wield (หน้า Weapon Rules): มือรองใส่อาวุธมือเดียวได้ — ค่าสุ่มของอาวุธ 2 ชิ้นเอามาเฉลี่ย, หินได้เต็ม
  const itemOf = (p?: PieceInput) => (p?.item ? d.items.find((i) => i.name === p.item) : undefined);
  const mainItem = itemOf(b.gear['Main Hand']), offItem = itemOf(b.gear['Off Hand']);
  const offIsWeapon = offItem?.type === 'Weapon';
  const dualWield = !!(offIsWeapon && mainItem?.type === 'Weapon');
  const offWeaponType = offIsWeapon ? weaponTypeOf(offItem) : null;
  if (offIsWeapon) {
    const allowed = (w: string | null) => !!w && (DUAL_WIELD_TYPES as readonly string[]).includes(w);
    if (!allowed(offWeaponType)) warnings.push(`มือรอง: ${offItem!.name} (${offWeaponType}) ถือคู่ไม่ได้ — ได้เฉพาะ Blunt/Dagger/Staff/Sword มือเดียว`);
    if (mainItem && mainItem.type === 'Weapon' && !allowed(weaponTypeOf(mainItem))) warnings.push(`มือหลัก ${mainItem.name} (${weaponTypeOf(mainItem)}) ถือคู่ไม่ได้ — ต้องเป็นอาวุธมือเดียว`);
    if (!mainItem) warnings.push('มีอาวุธมือรองแต่ไม่มีอาวุธมือหลัก');
  }
  if (offItem && !offIsWeapon && mainItem && /2H|two/i.test(mainItem.handType ?? '')) warnings.push(`${mainItem.name} เป็นอาวุธสองมือ — ใส่ ${offItem.name} ที่มือรองไม่ได้`);
  for (const [slot, p0] of Object.entries(b.gear)) {
    if (!p0?.item || typeof p0.item !== 'string') continue;
    // ข้อมูลจากที่เก็บอาจไม่ครบ (ชุดของเก่า) → เติมค่าเริ่มต้น
    const p: PieceInput = { ...p0, shown: p0.shown && typeof p0.shown === 'object' ? p0.shown : {}, stones: Array.isArray(p0.stones) ? p0.stones : [], initialSlots: Number(p0.initialSlots) || 0, upgrade: Number(p0.upgrade) || 0 };
    const item = d.items.find((i) => i.name === p.item);
    if (!item) { warnings.push(`${slot}: ไม่พบไอเท็ม "${p.item}" ในข้อมูล`); continue; }
    const pw: string[] = [];
    const upgrade = Math.min(Math.max(Math.floor(p.upgrade || 0), 0), UPGRADE.maxLevel);
    if (slot === 'Main Hand' && item.type === 'Weapon') weaponType = weaponTypeOf(item); // ดูจากช่องที่ใส่จริง (ในวิกิอาวุธทุกชิ้นช่อง = Main Hand)
    if (item.statRequirement && permanent[item.statRequirement.stat] < item.statRequirement.value) {
      pw.push(`ต้องมี ${item.statRequirement.stat} ${item.statRequirement.value} (แต้มถาวร) — ตอนนี้ ${permanent[item.statRequirement.stat]}`);
    }
    const stats: PieceReport['stats'] = [];
    for (const s of item.stats) {
      const has = s.type !== 'Secondary' || p.shown[s.stat] != null;
      if (!has) continue;
      // ค่าตายตัว (Fixed/min=max) ใช้ค่าจากวิกิ; ไม่งั้นใช้ค่าที่ผู้ใช้กรอก (ถ้าไม่กรอก = กลางเรนจ์)
      const fallback = upgradedValue(s.stat, (s.min + s.max) / 2, upgrade);
      const shown = s.min === s.max ? upgradedValue(s.stat, s.min, upgrade) : Number.isFinite(p.shown[s.stat]) ? p.shown[s.stat] : fallback;
      const base = baseFromUpgraded(s.stat, shown, upgrade);
      const rp = rollPct(base, s.min, s.max);
      if (s.min !== s.max && (base < s.min - 1e-6 || base > s.max + 1e-6)) pw.push(`${s.stat} ${shown} อยู่นอกเรนจ์ ${s.min}–${s.max} ที่ +${upgrade} (ตรวจระดับตีบวก)`);
      stats.push({ stat: s.stat, shown, base, rollPct: rp, rarity: rarityOf(rp), type: s.type });
      const factor = dualWield && (slot === 'Main Hand' || slot === 'Off Hand') ? 0.5 : 1; // ถือคู่: เฉลี่ยค่าของ 2 อาวุธ
      add(toBonus(s.stat, shown * factor, s.isPercent ? '%' : ''), item.name);
    }
    // ร่าง Transmute: บวกหลังตัวคูณ (ไม่ถูกคูณ)
    const form = formOf(item.name);
    if (form) {
      const kind = item.type === 'Weapon' ? 'weapon' : 'shield';
      for (const [k, v] of Object.entries(TRANSMUTE_FORMS[form][kind] as Record<string, number>)) {
        const isPctOfBase = /%$/.test(k);
        add(toBonus(k.replace(/%$/, ''), v, isPctOfBase ? '%' : ''), `${item.name} (ร่าง ${form})`);
      }
    }
    if (p.identify?.stat && Number.isFinite(p.identify.value)) add(toBonus(p.identify.stat, p.identify.value), `${item.name} (Identify)`);
    const maxSlots = stoneSlots(p.initialSlots ?? 0, upgrade);
    const cat = stoneCategoryFor(item.slot ?? slot);
    // นับหินทุกก้อนที่ผู้ใช้ใส่ (ตามที่เห็นในเกม) แม้จะเกินจำนวนช่องตามกฎตีบวก — แค่เตือนให้ตรวจ
    const stones = (p.stones ?? []).map((n) => d.stones.find((s) => s.name === n)).filter((s): s is StoneData => !!s);
    const nStones = (p.stones ?? []).filter(Boolean).length;
    if (nStones > maxSlots) pw.push(`ใส่หิน ${nStones} ก้อน เกิน ${maxSlots} ช่องตามกฎตีบวก — ยังนับให้ทุกก้อน (ตรวจช่องเริ่มต้นของไอเท็ม)`);
    for (const st of stones) {
      if (cat && st.equipSlot && st.equipSlot !== cat) pw.push(`หิน ${st.name} ใส่ช่อง ${st.equipSlot} ไม่ใช่ ${cat}`);
      for (const ps of st.passive) if (ps.value != null) add(toBonus(ps.stat, ps.value, ps.text), `หิน ${st.name}`);
      allStones.push(st);
    }
    pieces.push({ slot, item, upgrade, maxSlots, form, stats, stones, warnings: pw });
    warnings.push(...pw.map((w) => `${item.name}: ${w}`));
  }

  if (b.pet?.name) {
    const pet = d.pets.find((x) => x.name === b.pet!.name);
    for (const { stat, row } of petBonusesAt(pet, b.pet.level)) {
      if (row?.value != null) add(toBonus(stat, row.value, /%/.test(row.text) ? '%' : ''), `สัตว์เลี้ยง ${pet!.name} Lv.${row.level}`);
    }
  }
  if (b.title) {
    const tt = d.titles.find((x) => x.name === b.title);
    for (const bn of tt?.bonus ?? []) add(toBonus(bn.stat, bn.value), `ฉายา ${tt!.name}`);
  }
  const mount = b.mount ? d.mounts.find((m) => m.name === b.mount) : null;
  // Codex: โบนัสสเตตัส (Block, DEF %, Max HP % ฯลฯ) บวกเหมือนของใส่ — โบนัสดาเมจ (all/เผ่า/ขนาด) ไปคิดใน damage calc
  for (const [stat, v] of Object.entries(codexTotals(b.codex).stats)) add(toBonus(stat, v, '%'), 'Codex');

  // สกิล passive (Mastery): ทำงานเมื่อถืออาวุธที่ตรง (นับทั้ง 2 มือ) · คอลัมน์ Damage = Dmg Up % (ตามที่ผู้เล่นเห็นในเกม; วิกิไม่ระบุหน่วย)
  const passives: BuildStats['passives'] = [];
  const PASSIVE_MAP: Record<string, string> = { Pierce: 'Pierce', 'Crit DMG': 'Crit Dmg', 'Crit Rate': 'Crit Rate', 'Ignore DEF': 'Ign DEF', 'MP Regen': 'MP/s', 'HP Regen': 'HP/s' };
  for (const sk of d.skills ?? []) {
    const lv = Math.min(Math.max(Math.floor(b.skillLevels?.[sk.name] ?? 0), 0), 24);
    if (!lv || sk.type !== 'Passive') continue;
    const row = sk.levels.find((l) => l.level === lv);
    if (!row) continue;
    const req = sk.weaponRequired;
    const holds = (w: string | null) => !!w && !!req && w.toLowerCase().includes(req.toLowerCase());
    const active = !req || holds(weaponType) || holds(offWeaponType);
    const effects: string[] = [];
    if (row.damagePct != null) {
      effects.push(`Dmg Up +${row.damagePct}%`);
      if (active) add({ key: 'Dmg Up', name: 'Dmg Up', value: row.damagePct, asPct: false }, `${sk.name} Lv.${lv}`);
    }
    for (const [k, v] of Object.entries(row.extra)) {
      if (typeof v !== 'number') continue;
      const target = PASSIVE_MAP[k];
      if (!target) { effects.push(`${k} ${v} (ยังไม่นำมาคิด)`); continue; }
      effects.push(`${target} +${v}`);
      if (active) add(toBonus(target, v), `${sk.name} Lv.${lv}`);
    }
    passives.push({ name: sk.name, level: lv, active, effects, reason: active ? undefined : `ต้องถือ ${req}` });
  }
  // ---------- บัฟอาหาร + สกิลบัฟ ----------
  const buffs: BuildStats['buffs'] = [];
  let foodSizePct = 0;
  for (const name of b.buffs?.foods ?? []) {
    const f = d.buffFoods?.find((x) => x.name === name);
    if (!f) continue;
    const eff: string[] = [];
    for (const a of f.affects) {
      const p = parseBuffEffect(a);
      if (!p) continue;
      if (/size dmg/i.test(p.stat)) { foodSizePct += p.value; eff.push(a); continue; }
      add(toBonus(p.stat, p.value), `อาหาร ${f.name}`); eff.push(a);
    }
    buffs.push({ name: f.name, effects: eff });
  }
  for (const [name, cfg] of Object.entries(b.buffs?.skills ?? {})) {
    const rule = BUFF_SKILL_RULES[name], sk = d.buffSkills?.find((x) => x.name === name);
    if (!rule || !cfg || !(cfg.level > 0)) continue;
    const row = sk?.levels.find((l) => l.level === Math.min(24, Math.floor(cfg.level)));
    const raw = cfg.override != null && Number.isFinite(cfg.override) ? cfg.override : row?.extra[rule.key];
    const v = typeof raw === 'number' ? raw : NaN;
    if (!Number.isFinite(v)) continue;
    if (rule.kind === 'dmgUp') add({ key: 'Dmg Up', name: 'Dmg Up', value: v, asPct: false }, name);
    else if (rule.kind === 'atk') { add({ key: 'P.ATK', name: 'P.ATK', value: v, asPct: false }, name); add({ key: 'M.ATK', name: 'M.ATK', value: v, asPct: false }, name); }
    else if (rule.kind === 'def') { add({ key: 'DEF', name: 'DEF', value: v, asPct: false }, name); add({ key: 'MDEF', name: 'MDEF', value: v, asPct: false }, name); }
    else if (rule.kind === 'crit') {
      add(toBonus('Crit Rate', v), name);
      const v2 = row?.extra[rule.key2 ?? ''];
      if (typeof v2 === 'number') { add(toBonus('Crit Dmg', v2), name); buffs.push({ name: `${name} Lv.${cfg.level}`, effects: [`${rule.label}${v}`, `${rule.label2}${v2}`] }); continue; }
    }
    else for (const k of STAT_KEYS) bonusPoints[k] += v;
    buffs.push({ name: `${name} Lv.${cfg.level}`, effects: [`${rule.label}${v}${rule.unit ?? ''}`] });
  }

  // ลูกศร: +Physical Damage ทุกการโจมตีเมื่อถืออาวุธที่ตรง (ธนู)
  if (b.buffs?.arrow) {
    const am = d.ammo?.find((x) => x.name === b.buffs!.arrow);
    if (am) {
      const ok = !am.weapon || (!!weaponType && weaponType.toLowerCase().includes(am.weapon.toLowerCase()));
      if (ok && am.physDmg) add({ key: 'P.ATK', name: 'P.ATK', value: am.physDmg, asPct: false }, `ลูกศร ${am.name}`);
      buffs.push({ name: am.name, effects: ok ? [`P.ATK +${am.physDmg}`] : [`ต้องถือ${am.weapon === 'Bow' ? 'ธนู' : am.weapon}`] });
      if (!ok) warnings.push(`ใส่ ${am.name} แต่ไม่ได้ถือ${am.weapon === 'Bow' ? 'ธนู' : am.weapon} — ไม่ได้ P.ATK`);
    }
  }

  if (dualWield) {
    const els = new Set(allStones.filter((s) => s.grantsElement).map((s) => s.grantsElement));
    if (els.size > 1) warnings.push(`อาวุธ 2 มือมีธาตุต่างกัน (${[...els].join(' / ')}) — ถือคู่ไม่ได้`);
  }

  // Dmg Up/Crit ฯลฯ ที่เป็น % อยู่แล้ว: flat = จุดเปอร์เซ็นต์
  const derived = deriveStats({ basePoints: permanent, bonusPoints, flat, pct, mountMoveSpd: mount?.moveSpeed ?? 0, mountIgnoresCap: b.mountIgnoresCap });
  const points = checkPoints(b.level, b.race, permanent);
  if (points.left < 0) warnings.unshift(`แจกแต้มเกิน ${-points.left} แต้ม (มี ${points.total})`);
  if (points.overCap.length) warnings.unshift(`แต้มถาวรเกิน 99: ${points.overCap.join(', ')}`);
  for (const k of Object.keys(derived) as DerivedKey[]) if (derived[k].lost > 0) warnings.push(`${k} เกิน cap ${derived[k].cap} — เสีย ${Math.round(derived[k].lost * 100) / 100}`);
  return { permanent, bonusPoints, derived, points, pieces, other, stones: allStones, weaponType, offWeaponType, dualWield, passives, buffs, foodSizePct, codex: b.codex ?? null, warnings };
}

/** เช็กสเตตัสถาวรพอสำหรับเลเวลสกิลไหม */
export function skillRequirementIssues(levels: Record<string, number>, scaling: Record<string, string | null>, permanent: StatBlock) {
  const out: { skill: string; stat: string; required: number; have: number }[] = [];
  for (const [skill, lv] of Object.entries(levels)) {
    const st = scaling[skill] as StatKey | null;
    if (!st || !lv) continue;
    const c = checkSkillRequirement(lv, permanent[st] ?? 0);
    if (!c.ok) out.push({ skill, stat: st, required: c.required, have: c.have });
  }
  return out;
}

/** เทียบดาเมจที่เห็นในเกมกับที่คำนวณ → % ต่าง */
export function compareHit(calculated: number, inGame: number) {
  if (!(calculated > 0) || !(inGame > 0)) return null;
  return { diff: inGame - calculated, pct: ((inGame - calculated) / calculated) * 100 };
}
