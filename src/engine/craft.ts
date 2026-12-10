/** คราฟ/สุ่มของ: โอกาสได้สเตตัสที่ต้องการต่อ 1 ชิ้น และจำนวนชิ้นที่ต้องทำ
 *  สมมติฐาน: Secondary แต่ละตัวออกแยกกันตาม chance · ค่าสุ่มกระจายเท่ากันในช่วง min–max */
import { RARITY_BANDS, UPGRADE } from './constants.ts';
import { clamp } from './defence.ts';

export interface CraftStat { stat: string; min: number; max: number; type: 'Primary' | 'Secondary' | 'Fixed'; chance: string }
/** any = ไม่สน · has = ต้องออก (ค่าเท่าไหร่ก็ได้) · ตัวเลข = ต้องสุ่มได้อย่างน้อย x% ของช่วง */
export type CraftNeed = 'any' | 'has' | number;

export const chanceOf = (s: CraftStat) => (s.type === 'Secondary' ? clamp((parseFloat(s.chance) || 0) / 100, 0, 1) : 1);
/** roll% ขั้นต่ำของแต่ละระดับ: Common 0, Uncommon 20, … Legendary 80 */
export const rarityFloor = (r: string) => { let lo = 0; for (const [name, upper] of RARITY_BANDS) { if (name === r) return lo; lo = upper; } return 0; };
export const minValueAt = (s: CraftStat, pct: number) => s.min + (clamp(pct, 0, 100) / 100) * (s.max - s.min);

/** โอกาสที่สเตตัสนี้ผ่านเงื่อนไข */
export function statChance(s: CraftStat, need: CraftNeed): number {
  if (need === 'any') return 1;
  const appear = chanceOf(s);
  if (need === 'has' || s.max === s.min) return appear;
  return appear * (1 - clamp(need, 0, 100) / 100);
}
/** โอกาสต่อ 1 ชิ้นที่ทุกเงื่อนไขผ่านพร้อมกัน */
export const craftChance = (stats: CraftStat[], needs: Record<string, CraftNeed>) =>
  stats.reduce((p, s) => p * statChance(s, needs[s.stat] ?? 'any'), 1);
/** ต้องทำกี่ชิ้นให้มีโอกาสได้อย่างน้อย 1 ชิ้น ≥ q */
export function craftsFor(p: number, q: number): number {
  if (p >= 1) return 1;
  if (p <= 0) return Infinity;
  return Math.max(1, Math.ceil(Math.log(1 - q) / Math.log(1 - p)));
}
/** โอกาสได้อย่างน้อย 1 ชิ้นเมื่อทำ n ชิ้น */
export const chanceWithin = (p: number, n: number) => 1 - Math.pow(1 - clamp(p, 0, 1), Math.max(0, n));

/** โอกาสได้ช่องหิน (รู) ≥ k ตอนคราฟ/ดรอป */
export function slotChance(k: number): number {
  if (k <= 0) return 1;
  return UPGRADE.dropSlotChance.filter((x) => x.slots >= k).reduce((a, x) => a + x.pct / 100, 0);
}

/* ---------- คราฟ N ชิ้นจะได้อะไรบ้าง ---------- */
export const RARITY_NAMES = RARITY_BANDS.map(([r]) => r);
/** ส่วนแบ่งของแต่ละระดับเมื่อสเตตัสออก (ค่ากระจายเท่ากัน → ตามความกว้างช่วง) */
export const rarityShare = () => { let lo = 0; return RARITY_BANDS.map(([r, up]) => { const w = (up - lo) / 100; lo = up; return [r, w] as const; }); };
export interface ExpectedRow { stat: string; appear: number; byRarity: Record<string, number> | null }
/** ค่าคาดหมายจำนวนชิ้นต่อสเตตัส/ระดับ เมื่อคราฟ n ชิ้น */
export function expectedOf(stats: CraftStat[], n: number): ExpectedRow[] {
  return stats.map((s) => {
    const appear = n * chanceOf(s);
    const byRarity = s.max > s.min ? Object.fromEntries(rarityShare().map(([r, w]) => [r, appear * w])) : null;
    return { stat: s.stat, appear, byRarity };
  });
}
export const expectedSlots = (n: number) => ({ 2: n * slotChance(2), 1: n * (slotChance(1) - slotChance(2)), 0: n * (1 - slotChance(1)) });

export interface Piece { rolls: Record<string, number | null>; slots: number; ok: boolean }
/** สุ่มจริง n ชิ้น (rng คืน 0..1) · rolls[stat] = roll% หรือ null ถ้าไม่ออก */
export function simulate(stats: CraftStat[], needs: Record<string, CraftNeed>, minSlots: number, n: number, rng: () => number = Math.random): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < n; i++) {
    const rolls: Record<string, number | null> = {};
    for (const s of stats) rolls[s.stat] = rng() < chanceOf(s) ? (s.max > s.min ? rng() * 100 : 100) : null;
    const u = rng();
    const slots = u < slotChance(2) ? 2 : u < slotChance(1) ? 1 : 0;
    const ok = slots >= minSlots && stats.every((s) => {
      const need = needs[s.stat] ?? 'any', r = rolls[s.stat];
      if (need === 'any') return true;
      if (r == null) return false;
      return need === 'has' || s.max === s.min || r >= need;
    });
    out.push({ rolls, slots, ok });
  }
  return out;
}
