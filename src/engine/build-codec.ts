/**
 * Build ↔ share code — ตรวจด้วย zod ทุกครั้งที่ decode เพราะโค้ดมาจากคนอื่น
 * - v2 (ปัจจุบัน): "2." + lz-string(JSON แบบอาร์เรย์ย่อ) — ไม่มีชื่อ key, ชื่อสเตตัสที่พบบ่อยเป็นเลข, ตัดค่าว่าง/ค่าเริ่มต้น → สั้นกว่า v1 ราวครึ่งหนึ่ง
 * - v1 (ลิงก์เก่า): lz-string(JSON ของ Build ตรงๆ) — ยังเปิดได้เสมอ
 * ชื่อของ/มอน/หิน ยังเป็นชื่อจริง (ไม่ใช้ลำดับในรายการ) → ข้อมูลวิกิอัปเดตแล้วลิงก์ไม่เพี้ยน
 */
import LZString from 'lz-string';
import { STAT_KEYS } from './constants.ts';
import { BuildSchema, BUILD_VERSION, JOBS, SLOTS, type Build, type GearPiece } from './types.ts';

const MAX_CODE = 20_000;
const MAX_JSON = 200_000;
const V2 = '2.';

/** ⚠️ เพิ่มต่อท้ายได้อย่างเดียว ห้ามลบ/สลับลำดับ — ลิงก์ที่แชร์ไปแล้วอ้างเลขเหล่านี้ */
const STAT_DICT = [
  'MP Regen', 'Max MP', 'Physical Defense', 'Magic Defense', 'Attack Speed', 'Physical Damage', 'Max HP', 'Move Speed',
  'HP Regen', 'Magic Damage', 'Cast Speed', 'Ignore DEF', 'Damage Bonus', 'Block Chance', 'Crit Rate', 'Crit Damage',
  'Perfect Block', 'Extra Bag Slots', 'EXP Bonus', 'Mining Speed', 'PvP Resist', 'PvE Resist', 'Process Speed', 'Glide Speed',
  'Glide Sink Rate', 'Mineral Chance', 'Crop Speed', 'Produce Speed', 'PvP Damage', 'PvE Damage', 'Pierce', 'CC Resist', 'CC Reduction',
];
const FORMS = ['Azrael', 'Behemoth', 'Leviathan', 'Seraph'] as const;
const KINDS = ['monster', 'custom', 'player'] as const;
const SIZES = ['Small', 'Medium', 'Large'] as const;

type J = unknown;
const statIdx = new Map(STAT_DICT.map((s, i) => [s, i]));
const st = (s: string): J => statIdx.get(s) ?? s;
const unSt = (v: J): string => (typeof v === 'number' ? STAT_DICT[v] ?? '?' : String(v));
const flat = (r: Record<string, number> | undefined) => Object.entries(r ?? {}).flatMap(([k, v]) => [st(k), v]);
const unflat = (a: J): Record<string, number> => {
  const o: Record<string, number> = {};
  if (Array.isArray(a)) for (let i = 0; i + 1 < a.length; i += 2) o[unSt(a[i])] = a[i + 1] as number;
  return o;
};
const flatNames = (r: Record<string, number>) => Object.entries(r).flat();
const unflatNames = (a: J): Record<string, number> => {
  const o: Record<string, number> = {};
  if (Array.isArray(a)) for (let i = 0; i + 1 < a.length; i += 2) o[String(a[i])] = a[i + 1] as number;
  return o;
};
const idx = <T,>(list: readonly T[], v: T | undefined) => (v === undefined ? null : list.indexOf(v));
const at = <T,>(list: readonly T[], v: J): T | undefined => (typeof v === 'number' ? list[v] : undefined);
/** ตัด null ท้ายอาร์เรย์ (ฟิลด์ที่ไม่มี) */
const trim = (a: J[]) => { while (a.length && a[a.length - 1] == null) a.pop(); return a; };
const opt = <T,>(v: J, f: (x: J) => T): T | undefined => (v == null ? undefined : f(v));

function packPiece(p: GearPiece): J[] {
  return trim([p.item, p.upgrade || 0, flat(p.rolls), p.stones.length ? p.stones : 0, p.slots ?? null,
    idx(FORMS, p.transmuteForm), p.identify ? [st(p.identify.stat), p.identify.value] : null, p.starred == null ? null : p.starred ? 1 : 0]);
}
function unpackPiece(a: J): J {
  if (!Array.isArray(a)) return a;
  return {
    item: a[0], upgrade: a[1] ?? 0, rolls: unflat(a[2]), stones: Array.isArray(a[3]) ? a[3] : [],
    slots: opt(a[4], (x) => x), transmuteForm: opt(a[5], (x) => at(FORMS, x)),
    identify: opt(a[6], (x) => (Array.isArray(x) ? { stat: unSt(x[0]), value: x[1] } : x)), starred: opt(a[7], (x) => x === 1),
  };
}

function pack(b: Build): J[] {
  const gear: J[] = [];
  for (const s of SLOTS) { const p = b.gear[s]; if (p) gear.push(SLOTS.indexOf(s), packPiece(p)); }
  const t = b.target;
  return trim([
    b.version, b.name, b.race, JOBS.indexOf(b.job), b.level, STAT_KEYS.map((k) => b.basePoints[k]), flatNames(b.skills), gear,
    b.pet ? [b.pet.name, b.pet.level] : null, b.mount ?? null, b.titles.length ? b.titles : null, b.buffs.length ? b.buffs : null,
    b.weather ?? null,
    t ? trim([KINDS.indexOf(t.kind), t.monster ?? null, t.def ?? null, t.mdef ?? null, t.hp ?? null, t.element ?? null, t.race ?? null, idx(SIZES, t.size)]) : null,
    b.overrides ? flat(b.overrides) : null, b.skillRunes ?? null, b.skillPtsPerLevel ?? null,
  ]);
}

function unpack(a: J): J {
  if (!Array.isArray(a)) return null;
  const gear: Record<string, J> = {};
  if (Array.isArray(a[7])) for (let i = 0; i + 1 < a[7].length; i += 2) { const s = at(SLOTS, a[7][i]); if (s) gear[s] = unpackPiece(a[7][i + 1]); }
  const bp = Array.isArray(a[5]) ? a[5] : [];
  const t = a[13];
  return {
    version: a[0], name: a[1], race: a[2], job: at(JOBS, a[3]), level: a[4],
    basePoints: Object.fromEntries(STAT_KEYS.map((k, i) => [k, bp[i]])), skills: unflatNames(a[6]), gear,
    pet: opt(a[8], (x) => (Array.isArray(x) ? { name: x[0], level: x[1] } : x)), mount: opt(a[9], (x) => x),
    titles: a[10] ?? [], buffs: a[11] ?? [], weather: opt(a[12], (x) => x),
    target: opt(t, (x) => (Array.isArray(x) ? {
      kind: at(KINDS, x[0]), monster: opt(x[1], String), def: opt(x[2], Number), mdef: opt(x[3], Number), hp: opt(x[4], Number),
      element: opt(x[5], String), race: opt(x[6], String), size: opt(x[7], (y) => at(SIZES, y)),
    } : x)),
    overrides: opt(a[14], unflat), skillRunes: opt(a[15], (x) => x), skillPtsPerLevel: opt(a[16], (x) => x),
  };
}

/** ลบ key ที่ค่าเป็น undefined (ให้ผล decode หน้าตาเหมือน Build ต้นฉบับ) */
function clean(o: J): J {
  if (Array.isArray(o)) return o.map(clean);
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, clean(v)]));
  return o;
}

export function encodeBuild(b: Build): string {
  const parsed = BuildSchema.parse({ ...b, version: b.version ?? BUILD_VERSION });
  return V2 + LZString.compressToEncodedURIComponent(JSON.stringify(pack(parsed)));
}

/** โค้ดแบบเก่า v1 (ใช้ในเทสต์/ความเข้ากันได้) */
export function encodeBuildV1(b: Build): string {
  return LZString.compressToEncodedURIComponent(JSON.stringify(BuildSchema.parse({ ...b, version: b.version ?? BUILD_VERSION })));
}

export type DecodeResult = { ok: true; build: Build } | { ok: false; error: string };
export function decodeBuild(code: string): DecodeResult {
  if (typeof code !== 'string' || !code.trim()) return { ok: false, error: 'โค้ดว่าง' };
  let c = code.trim().replace(/^.*\/b\/#?/, '').replace(/[#?].*$/, '');
  if (c.length > MAX_CODE) return { ok: false, error: 'โค้ดยาวเกินไป' };
  const v2 = c.startsWith(V2);
  if (v2) c = c.slice(V2.length);
  const json = LZString.decompressFromEncodedURIComponent(c);
  if (!json) return { ok: false, error: 'โค้ดเสียหรือคัดลอกไม่ครบ' };
  if (json.length > MAX_JSON) return { ok: false, error: 'ข้อมูลในโค้ดใหญ่เกินไป' };
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return { ok: false, error: 'โค้ดเสีย (JSON ไม่ถูกต้อง)' }; }
  let data: unknown;
  try { data = v2 ? clean(unpack(raw)) : migrate(raw); } catch { return { ok: false, error: 'โค้ดเสีย' }; }
  const r = BuildSchema.safeParse(data);
  if (!r.success) return { ok: false, error: 'ข้อมูลบิลด์ไม่ถูกต้อง: ' + r.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join('; ') };
  return { ok: true, build: r.data };
}

/** อัปเกรดโค้ดเวอร์ชันเก่า (v1 ที่ไม่มี version) */
function migrate(raw: unknown): unknown {
  if (raw && typeof raw === 'object' && !('version' in raw)) return { ...(raw as object), version: BUILD_VERSION };
  return raw;
}
