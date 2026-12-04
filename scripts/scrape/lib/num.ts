/** ตัวแปลงตัวเลขจากข้อความในวิกิ — คืน null เมื่ออ่านไม่ได้ (ห้ามเดา) */
export function num(s: string | undefined | null): number | null {
  if (s == null) return null;
  const t = String(s).replace(/,/g, '').replace(/−/g, '-').trim();
  const m = /^[+x×]?\s*(-?\d+(?:\.\d+)?)/i.exec(t);
  return m ? Number(m[1]) : null;
}
/** "35%" → 35 · "1 in 50" → 2 · "-" → null */
export function pct(s: string | undefined | null): number | null {
  if (s == null) return null;
  const t = String(s).trim();
  const one = /^1\s*in\s*([\d,.]+)/i.exec(t);
  if (one) return 100 / Number(one[1].replace(/,/g, ''));
  return num(t.replace('%', ''));
}
/** "+68 ~ 136" / "1-6" / "10 to 20" → {min,max} ; ค่าเดียว → min=max */
export function range(s: string | undefined | null): { min: number; max: number } | null {
  if (s == null) return null;
  const t = String(s).replace(/,/g, '').replace(/−/g, '-').replace(/%/g, '');
  const m = /(-?\d+(?:\.\d+)?)\s*(?:~|–|—|to|-(?=\s*\d))\s*(-?\d+(?:\.\d+)?)/i.exec(t);
  if (m) return { min: Number(m[1]), max: Number(m[2]) };
  const v = num(t.replace(/^\+/, ''));
  return v == null ? null : { min: v, max: v };
}
/** "900 sec" / "15 min" / "2 hours" → วินาที */
export function seconds(s: string | undefined | null): number | null {
  if (s == null) return null;
  const v = num(s);
  if (v == null) return null;
  if (/hour|hr|ชม/i.test(s)) return v * 3600;
  if (/min/i.test(s)) return v * 60;
  return v;
}
/** แยกรายการด้วย · , หรือ ; */
export function list(s: string | undefined | null): string[] {
  if (!s || /^[-–—]$/.test(s.trim())) return [];
  return s.split(/\s*[·;,]\s*/).map((x) => x.trim()).filter(Boolean);
}
export const isDash = (s: string | undefined | null) => !s || /^[-–—]?$/.test(s.trim()) || /^none$/i.test(s.trim());
