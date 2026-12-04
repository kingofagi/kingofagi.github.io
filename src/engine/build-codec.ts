/** Build ↔ share code (JSON → lz-string → URL-safe) — ตรวจด้วย zod ทุกครั้งที่ decode เพราะโค้ดมาจากคนอื่น */
import LZString from 'lz-string';
import { BuildSchema, BUILD_VERSION, type Build } from './types.ts';

const MAX_CODE = 20_000;
const MAX_JSON = 200_000;

export function encodeBuild(b: Build): string {
  const parsed = BuildSchema.parse({ ...b, version: b.version ?? BUILD_VERSION });
  return LZString.compressToEncodedURIComponent(JSON.stringify(parsed));
}

export type DecodeResult = { ok: true; build: Build } | { ok: false; error: string };
export function decodeBuild(code: string): DecodeResult {
  if (typeof code !== 'string' || !code.trim()) return { ok: false, error: 'โค้ดว่าง' };
  const c = code.trim().replace(/^.*\/b\//, '').replace(/[#?].*$/, '');
  if (c.length > MAX_CODE) return { ok: false, error: 'โค้ดยาวเกินไป' };
  const json = LZString.decompressFromEncodedURIComponent(c);
  if (!json) return { ok: false, error: 'โค้ดเสียหรือคัดลอกไม่ครบ' };
  if (json.length > MAX_JSON) return { ok: false, error: 'ข้อมูลในโค้ดใหญ่เกินไป' };
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return { ok: false, error: 'โค้ดเสีย (JSON ไม่ถูกต้อง)' }; }
  const migrated = migrate(raw);
  const r = BuildSchema.safeParse(migrated);
  if (!r.success) return { ok: false, error: 'ข้อมูล build ไม่ถูกต้อง: ' + r.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join('; ') };
  return { ok: true, build: r.data };
}

/** อัปเกรดโค้ดเวอร์ชันเก่า (ตอนนี้มีแค่ v1) */
function migrate(raw: unknown): unknown {
  if (raw && typeof raw === 'object' && !('version' in raw)) return { ...(raw as object), version: BUILD_VERSION };
  return raw;
}
