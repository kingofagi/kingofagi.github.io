/**
 * แปลข้อความ UI ไทย → อังกฤษ (โหมด EN) ด้วยพจนานุกรม EN
 * - หั่นข้อความเป็น "ท่อนภาษาไทย" (SEG ต้องตรงกับ scripts/i18n/extract.py) แล้วแปลทีละท่อน — ตัวเลข/ชื่อไอเท็ม (อังกฤษ) อยู่ที่เดิม
 * - ท่อนที่ไม่มีในพจนานุกรม: ลองจับคำยาวสุดจากซ้ายไปขวา (กรณีข้อความไทยถูกต่อกันตอนรัน เช่น "ออก"+"กลางวัน")
 * - วันที่แบบไทย (8 ธ.ค. 2569) → Dec 8, 2026
 * pure function — ทดสอบใน tests/engine/i18n.test.ts
 */
import { EN } from './en.ts';

export const SEG = /[฀-๿](?:[฀-๿ ]*[฀-๿])?/g;
const HAS_THAI = /[฀-๿]/;
export const hasThai = (s: string) => HAS_THAI.test(s);

const MONTHS: Record<string, string> = {
  'ม.ค.': 'Jan', 'ก.พ.': 'Feb', 'มี.ค.': 'Mar', 'เม.ย.': 'Apr', 'พ.ค.': 'May', 'มิ.ย.': 'Jun',
  'ก.ค.': 'Jul', 'ส.ค.': 'Aug', 'ก.ย.': 'Sep', 'ต.ค.': 'Oct', 'พ.ย.': 'Nov', 'ธ.ค.': 'Dec',
};
const DATE_RE = new RegExp(`(\\d{1,2}) (${Object.keys(MONTHS).map((m) => m.replace(/\./g, '\\.')).join('|')}) (\\d{4})`, 'g');

let keys: string[] | null = null;
const sortedKeys = () => (keys ??= Object.keys(EN).sort((a, b) => b.length - a.length));
const cache = new Map<string, string>();

function segment(seg: string, dict: Record<string, string>): string {
  const hit = dict[seg];
  if (hit != null) return hit;
  // ตัดช่องว่างหัว/ท้ายแล้วลองใหม่ / ลองทีละคำ (คั่นด้วยเว้นวรรค)
  if (seg.includes(' ')) {
    const words = seg.split(' ');
    if (words.every((w) => dict[w] != null)) return words.map((w) => dict[w]).join(' ');
  }
  // จับคำยาวสุดจากซ้าย (ใช้เฉพาะคีย์ยาว ≥ 2 ตัวอักษร กันแปลมั่ว)
  const out: string[] = [];
  let i = 0, rest = '';
  const ks = sortedKeys();
  while (i < seg.length) {
    if (seg[i] === ' ') { if (rest) { out.push(rest); rest = ''; } i++; continue; }
    const k = ks.find((x) => x.length >= 2 && seg.startsWith(x, i));
    if (k) { if (rest) { out.push(rest); rest = ''; } out.push(dict[k]); i += k.length; }
    else { rest += seg[i]; i++; }
  }
  if (rest) out.push(rest);
  return out.join(' ');
}

/** แปลข้อความทั้งก้อน (ไม่มีอักษรไทย = คืนเดิม) */
export function translate(text: string, dict: Record<string, string> = EN): string {
  if (!text || !HAS_THAI.test(text)) return text;
  const c = dict === EN ? cache.get(text) : undefined;
  if (c != null) return c;
  let s = text.replace(DATE_RE, (_, d, m, y) => `${MONTHS[m]} ${d}, ${Number(y) - 543}`);
  // ท่อนแรกของข้อความ → ตัวพิมพ์ใหญ่ (ถ้ามีช่องว่างนำหน้า = ท่อนกลางประโยคที่ React แยก node → ไม่ทำ)
  // ไทยเขียนติดตัวเลข/อังกฤษได้ ("5แต้ม") แต่อังกฤษต้องเว้นวรรค → เติมช่องว่างเฉพาะรอบท่อนที่แปล
  s = s.replace(SEG, (seg: string, off: number, all: string) => {
    let en = segment(seg, dict);
    if (!en) return '';
    if (/^[(\[—–•·:-]*$/.test(all.slice(0, off))) en = en.charAt(0).toUpperCase() + en.slice(1);
    const pre = /[0-9A-Za-z%)]/.test(all[off - 1] ?? '') ? ' ' : '';
    const post = /[0-9A-Za-z(]/.test(all[off + seg.length] ?? '') ? ' ' : '';
    return pre + en + post;
  });
  if (dict === EN) { if (cache.size > 5000) cache.clear(); cache.set(text, s); }
  return s;
}
