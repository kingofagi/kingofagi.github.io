import { CAPS, DEFENCE, ELEMENT_TABLE, ELEMENTS, SIZE_TABLE, SIZES, DEFAULT_TARGET_SIZE, type Element, type Size, type WeaponType } from './constants.ts';

export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** ค่าป้องกันที่ใช้จริง: เวทใช้ MDEF×2, หักด้วย Ign DEF (cap 70%) */
export function effectiveDefence(o: { def: number; mdef: number; magic: boolean; ignDefPct?: number }): number {
  const raw = o.magic ? o.mdef * DEFENCE.magicDefMultiplier : o.def;
  return Math.max(0, raw) * (1 - clamp(o.ignDefPct ?? 0, 0, CAPS.ignDef) / 100);
}

/** สัดส่วนดาเมจที่ถูกตัด = def/(def+120) สูงสุด 90% */
export function shareRemoved(def: number): number {
  if (!(def > 0)) return 0;
  return Math.min(def / (def + DEFENCE.constant), DEFENCE.maxShareRemoved);
}

/** % ดาเมจตามธาตุ (อาจเป็น 0 หรือติดลบ = ฮีล) */
export function elementPct(attack: Element, defence: Element): number {
  const a = ELEMENT_TABLE[attack], d = ELEMENTS.indexOf(defence);
  if (!a || d < 0) throw new Error(`ไม่รู้จักธาตุ ${attack} → ${defence}`);
  return a[d];
}

/** % ดาเมจตามขนาด — dual wield ใช้ค่าเฉลี่ยของ 2 อาวุธ */
export function sizePct(weapon: WeaponType | null | undefined, target: Size | null | undefined, offHand?: WeaponType | null): number {
  const idx = SIZES.indexOf(target ?? DEFAULT_TARGET_SIZE);
  const one = (w: WeaponType | null | undefined) => (w && SIZE_TABLE[w] ? SIZE_TABLE[w][idx] : 100);
  return offHand ? (one(weapon) + one(offHand)) / 2 : one(weapon);
}

/**
 * ตัวคูณจากหิน Spirit Stone + Codex (สเปก 3.4)
 * หินเผ่าเดียวกันบวกกัน, หินขนาดเดียวกันบวกกัน (ไม่มี cap) แล้ว race × size × codex
 * Size DMG จากอาหารบวกรวมกับหินขนาด แต่ส่วนของอาหารตันที่ 50%
 */
export function stoneMultiplier(o: {
  stones: { vsRace?: { race: string; pct: number } | null; vsSize?: { size: string; pct: number } | null }[];
  targetRace?: string | null;
  targetSize?: Size | null;
  foodSizePct?: number;
  codexPct?: number;
  raceResistPct?: number;
}): { race: number; size: number; codex: number; raceResist: number; total: number } {
  const size = o.targetSize ?? DEFAULT_TARGET_SIZE;
  let racePct = 0, sizeP = 0;
  for (const s of o.stones) {
    if (s.vsRace && o.targetRace && s.vsRace.race.toLowerCase() === o.targetRace.toLowerCase()) racePct += s.vsRace.pct;
    if (s.vsSize && s.vsSize.size.toLowerCase() === size.toLowerCase()) sizeP += s.vsSize.pct;
  }
  sizeP += clamp(o.foodSizePct ?? 0, 0, CAPS.foodSizeDmg);
  const race = 1 + racePct / 100, sz = 1 + sizeP / 100, codex = 1 + (o.codexPct ?? 0) / 100;
  const raceResist = 1 - clamp(o.raceResistPct ?? 0, 0, CAPS.raceResist) / 100;
  return { race, size: sz, codex, raceResist, total: race * sz * raceResist * codex };
}
