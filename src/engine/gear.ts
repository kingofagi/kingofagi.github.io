/** ไอเท็ม: roll %, rarity, ตีบวก, Transmute, Identify (สเปก 3.9) */
import { NOT_MULTIPLIED_BY_UPGRADE, RARITY_BANDS, STAT_ALIASES, TRANSMUTE_FORMS, UPGRADE, IDENTIFY_SLOTS, type Rarity, type TransmuteForm } from './constants.ts';
import { clamp } from './defence.ts';

export const normStat = (s: string) => STAT_ALIASES[s.trim()] ?? s.trim();

export function upgradeMultiplier(level: number): number {
  const l = clamp(Math.floor(level), 0, UPGRADE.maxLevel);
  return Math.round((1 + UPGRADE.multiplierPerLevel * l) * 100) / 100;
}
export const isMultipliedByUpgrade = (stat: string) => !(NOT_MULTIPLIED_BY_UPGRADE as readonly string[]).includes(normStat(stat));

/** ค่าหลังตีบวกจากค่าที่สุ่มได้ (ก่อนตีบวก) */
export function upgradedValue(stat: string, baseValue: number, level: number): number {
  return isMultipliedByUpgrade(stat) ? baseValue * upgradeMultiplier(level) : baseValue;
}
/** ย้อนคำนวณค่าก่อนตีบวกจากค่าที่เห็นในเกม */
export function baseFromUpgraded(stat: string, shown: number, level: number): number {
  return isMultipliedByUpgrade(stat) ? shown / upgradeMultiplier(level) : shown;
}

/** rollPct 0–100 ; min==max (ค่าตายตัว) → null */
export function rollPct(value: number, min: number, max: number): number | null {
  if (max === min) return null;
  return clamp(((value - min) / (max - min)) * 100, 0, 100);
}
export function rarityOf(pct: number | null): Rarity | null {
  if (pct == null) return null;
  for (const [r, upper] of RARITY_BANDS) if (pct < upper) return r;
  return 'Legendary';
}
export const valueAtRoll = (pct: number, min: number, max: number) => min + (clamp(pct, 0, 100) / 100) * (max - min);

/** ช่องหินหลังตีบวก (+1 ที่ +5 และ +10, สูงสุด 4) */
export function stoneSlots(initialSlots: number, upgradeLevel: number): number {
  const bonus = UPGRADE.bonusSlotAt.filter((l) => upgradeLevel >= l).length;
  return Math.min(UPGRADE.maxStoneSlots, Math.max(0, initialSlots) + bonus);
}

/** โอกาสตีบวกสำเร็จ (%) รวมโบนัสเตา Erenna/Northern Lights ไม่เกิน 100 */
export function upgradeSuccessPct(basePct: number, o: { erenna?: boolean; northernLights?: boolean } = {}) {
  const fb = UPGRADE.forgeBonus;
  return Math.min(fb.maxSuccessPct, basePct + (o.erenna ? fb.erennaPct : 0) + (o.northernLights ? fb.northernLightsPct : 0));
}
export const upgradeTriaCost = (baseCost: number, o: { erenna?: boolean } = {}) => baseCost * (o.erenna ? UPGRADE.forgeBonus.erennaTriaMult : 1);

export interface GearStatRange { stat: string; min: number; max: number }
/**
 * Transmute: เก็บระดับตีบวก + rollPct เดิม → คิดค่าบนเรนจ์ของร่างใหม่ แล้วคูณ upgrade
 * โบนัสของร่างบวกหลังตัวคูณ (ไม่ถูกคูณ)
 */
export function transmute(o: {
  oldRanges: GearStatRange[];
  newRanges: GearStatRange[];
  /** ค่าที่เห็นในเกม (หลังตีบวก) ของไอเท็มเดิม */
  shown: Record<string, number>;
  upgradeLevel: number;
  form: TransmuteForm;
  kind: 'weapon' | 'shield';
}) {
  const stats: Record<string, { before: number; rollPct: number | null; after: number }> = {};
  for (const [stat, shownVal] of Object.entries(o.shown)) {
    const oldR = o.oldRanges.find((r) => normStat(r.stat) === normStat(stat));
    const newR = o.newRanges.find((r) => normStat(r.stat) === normStat(stat));
    if (!oldR || !newR) continue;
    const base = baseFromUpgraded(stat, shownVal, o.upgradeLevel);
    const rp = rollPct(base, oldR.min, oldR.max);
    const newBase = rp == null ? newR.min : valueAtRoll(rp, newR.min, newR.max);
    stats[stat] = { before: shownVal, rollPct: rp, after: upgradedValue(stat, newBase, o.upgradeLevel) };
  }
  const bonus = TRANSMUTE_FORMS[o.form][o.kind] as Record<string, number>;
  return { stats, formBonus: { ...bonus } };
}

export const isIdentifiable = (slot: string) => (IDENTIFY_SLOTS as readonly string[]).includes(slot);

/** สุ่มช่องหินตอนดรอป/คราฟต์: คืนการกระจายความน่าจะเป็น */
export function dropSlotDistribution() {
  const two = UPGRADE.dropSlotChance.find((x) => x.slots === 2)!.pct, one = UPGRADE.dropSlotChance.find((x) => x.slots === 1)!.pct;
  return { 2: two, 1: one, 0: 100 - two - one };
}
