/**
 * Codex (สมุดมอน) — ฆ่ามอนครบตามขั้นได้โบนัสถาวร (วิกิ: Monster Codex)
 * - ขั้นใหม่ "แทนที่" ขั้นเก่า (ไม่บวกซ้อน) · มอนต่างตัวที่ให้โบนัสเดียวกัน "บวกกัน"
 * - โบนัสดาเมจ (all / เผ่า / ขนาด) → ตัวคูณขั้นเผ่า/ขนาดของ pipeline · โบนัสสเตตัส (Block, DEF ฯลฯ) → บวกเข้าสเตตัสเหมือนของใส่ (ยังติด cap)
 * ผู้ใช้เลือก "ขั้นที่ผ่านแล้ว" ต่อมอน (tiers) + ช่องกรอกเอง all/race/size (สำหรับมอนใหม่ที่วิกิยังไม่มี / ค่าจากเวอร์ชันเก่า)
 */
import { CODEX_TABLE, type CodexEntry } from './codex-table.ts';

export { CODEX_TABLE, type CodexEntry };
export const CODEX_RACES = ['Demi-Human', 'Plant', 'Brute', 'Undead', 'Formless', 'Insect', 'Demon', 'Angel'] as const;
export const CODEX_SIZES = ['Small', 'Medium', 'Large'] as const;

export interface Codex {
  /** กรอกเอง: ดาเมจใส่ทุกอย่าง (%) */
  all: number;
  /** กรอกเอง: ดาเมจใส่เผ่า (%) */
  race: Record<string, number>;
  /** กรอกเอง: ดาเมจใส่ขนาด (%) */
  size: Record<string, number>;
  /** ชื่อมอน → ขั้นที่ผ่านแล้ว (1..3) · ไม่มี key = ยังไม่ผ่าน */
  tiers?: Record<string, number>;
}
export const emptyCodex = (): Codex => ({ all: 0, race: {}, size: {}, tiers: {} });

/** "Demi-Human" / "DemiHuman" / "demi human" → "demihuman" */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const BY_NAME = new Map(CODEX_TABLE.map((e) => [e.monster, e]));

/** ค่า % ของมอนตัวนี้ที่ขั้น tier (0 = ยังไม่ผ่าน) */
export const codexStepValue = (e: CodexEntry, tier: number) => (tier > 0 ? e.steps[Math.min(tier, e.steps.length) - 1]?.[1] ?? 0 : 0);
export const splitEffect = (effect: string): [string, string] => {
  const i = effect.indexOf(':');
  return i < 0 ? [effect, ''] : [effect.slice(0, i), effect.slice(i + 1)];
};

export interface CodexTotals {
  all: number;
  race: Record<string, number>;
  size: Record<string, number>;
  /** โบนัสสเตตัส (ชื่อตามวิกิ เช่น Block, DEF, P.Dmg Taken) รวมจากทุกมอน */
  stats: Record<string, number>;
}

/** รวมโบนัส Codex ทั้งหมด (ขั้นที่ติ๊ก + ค่าที่กรอกเอง) */
export function codexTotals(c: Codex | null | undefined): CodexTotals {
  const t: CodexTotals = { all: 0, race: {}, size: {}, stats: {} };
  if (!c) return t;
  t.all = num(c.all);
  for (const [k, v] of Object.entries(c.race ?? {})) t.race[k] = (t.race[k] ?? 0) + num(v);
  for (const [k, v] of Object.entries(c.size ?? {})) t.size[k] = (t.size[k] ?? 0) + num(v);
  for (const [name, tier] of Object.entries(c.tiers ?? {})) {
    const e = BY_NAME.get(name);
    const v = e ? codexStepValue(e, num(tier)) : 0;
    if (!e || !v) continue;
    const [kind, arg] = splitEffect(e.effect);
    if (kind === 'all') t.all += v;
    else if (kind === 'race') t.race[arg] = (t.race[arg] ?? 0) + v;
    else if (kind === 'size') t.size[arg] = (t.size[arg] ?? 0) + v;
    else if (kind === 'stat') t.stats[arg] = (t.stats[arg] ?? 0) + v;
  }
  return t;
}

/** % Codex ที่ใช้กับเป้านี้ (all + เผ่าที่ตรง + ขนาดที่ตรง) */
export function codexPctFor(c: Codex | null | undefined, race: string | null | undefined, size: string | null | undefined): number {
  if (!c) return 0;
  const t = codexTotals(c);
  let pct = t.all;
  if (race) for (const [k, v] of Object.entries(t.race)) if (norm(k) === norm(race)) pct += v;
  if (size) for (const [k, v] of Object.entries(t.size)) if (norm(k) === norm(size)) pct += v;
  return pct;
}

/** ทำความสะอาดค่าจาก localStorage/ลิงก์ (ค่าเสีย = 0, จำกัด 0–100, ขั้นเฉพาะมอนที่มีในตาราง) */
export function sanitizeCodex(x: unknown): Codex {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Codex>;
  const clean = (v: unknown) => Math.min(100, Math.max(0, num(v)));
  const pick = (rec: unknown, keys: readonly string[]) => {
    const r = (rec && typeof rec === 'object' ? rec : {}) as Record<string, unknown>;
    return Object.fromEntries(keys.filter((k) => clean(r[k]) > 0).map((k) => [k, clean(r[k])]));
  };
  const tiers: Record<string, number> = {};
  const tr = (o.tiers && typeof o.tiers === 'object' ? o.tiers : {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(tr)) {
    const e = BY_NAME.get(k), n = Math.floor(num(v));
    if (e && n > 0) tiers[k] = Math.min(n, e.steps.length);
  }
  return { all: clean(o.all), race: pick(o.race, CODEX_RACES), size: pick(o.size, CODEX_SIZES), tiers };
}
/** มีค่าที่กรอกเอง (แบบเก่า) ไหม */
export const codexHasManual = (c: Codex) => !!c.all || Object.keys(c.race ?? {}).length > 0 || Object.keys(c.size ?? {}).length > 0;
export const codexIsEmpty = (c: Codex) => !codexHasManual(c) && !Object.keys(c.tiers ?? {}).length;
