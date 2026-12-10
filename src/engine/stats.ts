/** สเตตัสตัวละคร (สเปก 3.1–3.3, 5) — pure functions */
import { BASE, BASE_STAT_CAP, CAPS, PER_POINT, POINTS_PER_LEVEL, STAT_KEYS, SYMMETRIC_CAPS, type CapKey, type StatKey } from './constants.ts';

export type StatBlock = Record<StatKey, number>;
export const emptyStats = (): StatBlock => ({ STR: 0, VIT: 0, AGI: 0, DEX: 0, INT: 0, WIS: 0 });

/** แต้มที่ได้จากเลเวล (ไม่รวมแต้มเริ่มต้นของเผ่า) */
export const pointsFromLevel = (level: number) => POINTS_PER_LEVEL * Math.max(0, Math.floor(level) - 1);
/** แต้มทั้งหมดที่แจกได้ = แต้มเริ่มต้นเผ่า + 3×(เลเวล−1) */
export const totalStatPoints = (level: number, raceStart: StatBlock | number = 0) =>
  pointsFromLevel(level) + (typeof raceStart === 'number' ? raceStart : STAT_KEYS.reduce((s, k) => s + (raceStart[k] ?? 0), 0));

export interface PointCheck { total: number; used: number; left: number; overCap: StatKey[] }
/** ตรวจการแจกแต้ม: basePoints = แต้มถาวรทั้งหมดต่อสเตตัส (รวมของเผ่า) */
export function checkPoints(level: number, race: StatBlock, basePoints: StatBlock): PointCheck {
  const total = totalStatPoints(level, race);
  const used = STAT_KEYS.reduce((s, k) => s + Math.max(0, basePoints[k] ?? 0), 0);
  return { total, used, left: total - used, overCap: STAT_KEYS.filter((k) => (basePoints[k] ?? 0) > BASE_STAT_CAP) };
}

/** ชื่อค่าใน Stat sheet (เรียงตามหน้า Profile ในเกม) */
export const DERIVED_KEYS = [
  'Max HP', 'Max MP', 'HP/s', 'MP/s', 'DEF', 'MDEF', 'P.ATK', 'M.ATK', 'Crit Rate', 'Crit Dmg', 'Dmg Up', 'Ign DEF',
  'Cast Spd', 'Atk Spd', 'Move Spd', 'Block', 'P.Block', 'Pierce', 'PvE Dmg', 'PvE Resist', 'PvP Dmg', 'PvP Resist',
] as const;
export type DerivedKey = (typeof DERIVED_KEYS)[number];
const CAP_OF: Partial<Record<DerivedKey, CapKey>> = {
  'Crit Rate': 'critRate', 'Crit Dmg': 'critDmg', 'Dmg Up': 'dmgUp', 'Ign DEF': 'ignDef', 'Cast Spd': 'castSpd', 'Atk Spd': 'atkSpd',
  'Move Spd': 'moveSpd', Block: 'block', 'P.Block': 'pBlock', Pierce: 'pierce', 'PvE Dmg': 'pveDmg', 'PvE Resist': 'pveResist',
  'PvP Dmg': 'pvpDmg', 'PvP Resist': 'pvpResist',
};

export interface DerivedValue { base: number; bonus: number; raw: number; value: number; cap: number | null; lost: number }
export type DerivedStats = Record<DerivedKey, DerivedValue>;

export interface DeriveInput {
  /** แต้มถาวร (เผ่า + ที่แจก) */
  basePoints: StatBlock;
  /** สเตตัสหลักที่ได้เพิ่มจากของใส่/บัฟ (ไม่นับเป็นแต้มถาวร แต่มีผลกับค่าคำนวณ) */
  bonusPoints?: Partial<StatBlock>;
  /** โบนัสตรงๆ ต่อค่า เช่น { 'M.ATK': 160, 'Dmg Up': 36 } */
  flat?: Partial<Record<DerivedKey, number>>;
  /** โบนัส % ของค่ารวม เช่น { 'Max HP': 10 } (ร่าง Transmute โล่) */
  pct?: Partial<Record<DerivedKey, number>>;
  /** Mount: ไม่โดน cap Move Spd (ยังไม่ยืนยัน) */
  mountMoveSpd?: number;
  mountIgnoresCap?: boolean;
}

/** คำนวณ Stat sheet: base = จากแต้มถาวร+ค่าตั้งต้น, bonus = ส่วนที่มาจากของใส่/บัฟ */
export function deriveStats(i: DeriveInput): DerivedStats {
  const calc = (p: StatBlock) => {
    const cap = (k: StatKey) => Math.min(Math.max(p[k] ?? 0, 0), Number.MAX_SAFE_INTEGER);
    const S = cap('STR'), V = cap('VIT'), A = cap('AGI'), D = cap('DEX'), I = cap('INT'), W = cap('WIS');
    return {
      'Max HP': BASE.maxHp + V * PER_POINT.VIT.maxHp,
      'Max MP': BASE.maxMp + I * PER_POINT.INT.maxMp,
      'HP/s': BASE.hpRegen + V * PER_POINT.VIT.hpRegen,
      'MP/s': BASE.mpRegen + I * PER_POINT.INT.mpRegen + W * PER_POINT.WIS.mpRegen,
      DEF: V * PER_POINT.VIT.def,
      MDEF: W * PER_POINT.WIS.mdef,
      'P.ATK': S * PER_POINT.STR.pAtk,
      'M.ATK': I * PER_POINT.INT.mAtk + W * PER_POINT.WIS.mAtk,
      'Crit Rate': BASE.critRate + A * PER_POINT.AGI.critRate + D * PER_POINT.DEX.critRate,
      'Crit Dmg': BASE.critDmg + D * PER_POINT.DEX.critDmg,
      'Dmg Up': 0, 'Ign DEF': 0,
      'Cast Spd': BASE.castSpd * (1 + (D * PER_POINT.DEX.castSpdPctOfBase) / 100),
      'Atk Spd': BASE.atkSpd * (1 + (A * PER_POINT.AGI.atkSpdPctOfBase) / 100),
      'Move Spd': BASE.moveSpd * (1 + (A * PER_POINT.AGI.moveSpdPctOfBase) / 100),
      Block: 0, 'P.Block': 0, Pierce: A * PER_POINT.AGI.pierce, 'PvE Dmg': 0, 'PvE Resist': 0, 'PvP Dmg': 0, 'PvP Resist': 0,
    } as Record<DerivedKey, number>;
  };
  // สเตตัสจากแต้มถาวรสูงสุด 99 (ของใส่ไม่ถูก cap นี้)
  const perm = Object.fromEntries(STAT_KEYS.map((k) => [k, Math.min(i.basePoints[k] ?? 0, BASE_STAT_CAP)])) as StatBlock;
  const withBonus = Object.fromEntries(STAT_KEYS.map((k) => [k, perm[k] + (i.bonusPoints?.[k] ?? 0)])) as StatBlock;
  const base = calc(perm), total = calc(withBonus);
  const out = {} as DerivedStats;
  for (const k of DERIVED_KEYS) {
    let raw = total[k] + (i.flat?.[k] ?? 0);
    raw *= 1 + (i.pct?.[k] ?? 0) / 100;
    if (k === 'Move Spd' && i.mountMoveSpd) raw += i.mountMoveSpd;
    const ck = CAP_OF[k];
    let cap: number | null = ck ? CAPS[ck] : null;
    if (k === 'Move Spd' && i.mountMoveSpd && i.mountIgnoresCap) cap = null;
    const lo = ck && SYMMETRIC_CAPS.includes(ck) ? -CAPS[ck] : -Infinity;
    const value = cap == null ? raw : Math.min(Math.max(raw, lo), cap);
    out[k] = { base: base[k], bonus: raw - base[k], raw, value, cap, lost: Math.max(0, raw - value) };
  }
  return out;
}

/** เทียบกับค่าที่ผู้เล่นกรอกจากเกม → ส่วนต่าง */
export function compareWithGame(calc: DerivedStats, inGame: Partial<Record<DerivedKey, number>>) {
  return Object.entries(inGame).map(([k, v]) => {
    const mine = calc[k as DerivedKey]?.value ?? NaN;
    return { key: k as DerivedKey, ours: mine, game: v!, diff: v! - mine };
  });
}
