/**
 * Codex (โบนัสจากการล่ามอนครบตามสมุด) — ในเกมแสดงเป็น "Codex vs <เผ่า/ขนาด/all>: +x%"
 * วิธีรวม (ยังไม่ยืนยัน): ค่าที่ตรงกับเป้า (all + เผ่า + ขนาด) บวกกัน แล้วเป็นตัวคูณเดียวในขั้น 13 ของ pipeline
 */
export const CODEX_RACES = ['Demi-Human', 'Plant', 'Brute', 'Undead', 'Formless', 'Insect', 'Demon', 'Angel'] as const;
export const CODEX_SIZES = ['Small', 'Medium', 'Large'] as const;

export interface Codex { all: number; race: Record<string, number>; size: Record<string, number> }
export const emptyCodex = (): Codex => ({ all: 0, race: {}, size: {} });

/** "Demi-Human" / "DemiHuman" / "demi human" → "demihuman" */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** % Codex ที่ใช้กับเป้านี้ */
export function codexPctFor(c: Codex | null | undefined, race: string | null | undefined, size: string | null | undefined): number {
  if (!c) return 0;
  let pct = num(c.all);
  if (race) for (const [k, v] of Object.entries(c.race ?? {})) if (norm(k) === norm(race)) pct += num(v);
  if (size) for (const [k, v] of Object.entries(c.size ?? {})) if (norm(k) === norm(size)) pct += num(v);
  return pct;
}

/** ทำความสะอาดค่าจาก localStorage/ลิงก์ (ค่าเสีย = 0, จำกัด 0–100) */
export function sanitizeCodex(x: unknown): Codex {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Codex>;
  const clean = (v: unknown) => Math.min(100, Math.max(0, num(v)));
  const pick = (rec: unknown, keys: readonly string[]) => {
    const r = (rec && typeof rec === 'object' ? rec : {}) as Record<string, unknown>;
    return Object.fromEntries(keys.filter((k) => clean(r[k]) > 0).map((k) => [k, clean(r[k])]));
  };
  return { all: clean(o.all), race: pick(o.race, CODEX_RACES), size: pick(o.size, CODEX_SIZES) };
}
export const codexIsEmpty = (c: Codex) => !c.all && !Object.keys(c.race).length && !Object.keys(c.size).length;
