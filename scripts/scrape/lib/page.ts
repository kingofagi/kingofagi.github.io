/**
 * แปลง HTML หน้าวิกิ → โครงสร้างกลาง
 * - infobox: ตาราง wikitable ตัวแรกที่แถวแรกเป็นหัวข้อเดียว (ชื่อหน้า) แล้วตามด้วยแถว th:td
 * - sections: ตารางทุกตัวผูกกับหัวข้อ h2/h3 ที่อยู่ก่อนหน้า — แถวเป็น object ที่ key = ข้อความหัวคอลัมน์ (ไม่อิงลำดับคอลัมน์)
 */
import * as cheerio from 'cheerio';
import type { AnyNode } from 'domhandler';

export interface WikiTable {
  heading: string;
  headers: string[];
  rows: Record<string, string>[];
}
export interface PageData {
  infobox: Record<string, string>;
  tables: WikiTable[];
  /** ข้อความย่อหน้าแรกของหน้า (คำอธิบาย) */
  intro: string;
  /** รายการลิงก์ในแต่ละหัวข้อ (ใช้กับหน้ารายชื่อ) */
  sectionLinks: Record<string, string[]>;
  /** ข้อความตัวหนาในย่อหน้าของแต่ละหัวข้อ (วิกิใช้แทนรายการในบางหน้า) */
  sectionBold: Record<string, string[]>;
  /** ย่อหน้าแรกของแต่ละหัวข้อ */
  sectionText: Record<string, string>;
}

export const clean = (s: string) => s.replace(/ /g, ' ').replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
const headingText = (s: string) => clean(s.replace(/\[\]$/, '').replace(/\[edit\]$/i, ''));

export function parsePage(html: string): PageData {
  const $ = cheerio.load(html);
  const root: cheerio.Cheerio<any> = $('.mw-parser-output').first().length ? $('.mw-parser-output').first() : $.root();
  root.find('.mw-editsection, style, script, .toc, sup.reference').remove();

  const infobox: Record<string, string> = {};
  const tables: WikiTable[] = [];
  const sectionLinks: Record<string, string[]> = {};
  const sectionBold: Record<string, string[]> = {};
  const sectionText: Record<string, string> = {};
  let heading = '';
  let intro = '';
  let infoboxDone = false;

  const cellText = (el: AnyNode) => {
    const c = $(el).clone();
    c.find('br').replaceWith(' · ');
    c.find('li').each((_, li) => { $(li).append(' · '); });
    return clean(c.text()).replace(/(\s·\s*)+$/, '').replace(/^·\s*/, '');
  };

  const walk = (els: cheerio.Cheerio<AnyNode>) => {
    els.each((_, el) => {
      const tag = (el as any).tagName?.toLowerCase();
      if (!tag) return;
      if (tag === 'h2' || tag === 'h3' || tag === 'h4') { heading = headingText($(el).text()); return; }
      if (tag === 'p' && !intro && !heading) { const t = clean($(el).text()); if (t) intro = t; }
      if (tag === 'p' && heading && !sectionText[heading]) { const t = clean($(el).text()); if (t) sectionText[heading] = t; }
      if (tag === 'p' || tag === 'ul' || tag === 'ol') {
        $(el).find('b').each((_, b) => { const t = clean($(b).text()); if (t) (sectionBold[heading] ??= []).push(t); });
      }
      if (tag === 'ul' || tag === 'ol' || tag === 'p' || tag === 'div') {
        $(el).find('a[href^="/wiki/"]').each((_, a) => {
          const href = decodeURIComponent($(a).attr('href')!.slice(6)).replace(/_/g, ' ');
          if (href.includes(':') && !/^Spirit Stone:/.test(href)) return;
          (sectionLinks[heading] ??= []).includes(href.split('#')[0]) || sectionLinks[heading].push(href.split('#')[0]);
        });
      }
      if (tag === 'table') { readTable(el); return; }
      if (tag === 'div' && $(el).find('table').length) walk($(el).children());
    });
  };

  const readTable = (el: AnyNode) => {
    const rows = $(el).find('> tbody > tr, > tr, > thead > tr').toArray();
    if (!rows.length) return;
    const first = $(rows[0]).children('th,td');
    // infobox: แถวแรกมีเซลล์ th เดียว และแถวถัดไปเป็น th + td
    if (!infoboxDone && first.length === 1 && first.is('th') && rows.slice(1).some((r) => $(r).children('th').length === 1 && $(r).children('td').length === 1)) {
      infoboxDone = true;
      for (const r of rows.slice(1)) {
        const th = $(r).children('th'), td = $(r).children('td');
        if (th.length === 1 && td.length === 1) infobox[clean(th.text())] = cellText(td[0]);
      }
      return;
    }
    infoboxDone = true;
    const headers = first.toArray().map((c) => clean($(c).text()));
    const out: Record<string, string>[] = [];
    for (const r of rows.slice(1)) {
      const cells = $(r).children('th,td').toArray();
      if (!cells.length) continue;
      const obj: Record<string, string> = {};
      let ci = 0;
      for (const c of cells) {
        const span = Number($(c).attr('colspan') || 1);
        const key = headers[ci] ?? `col${ci}`;
        obj[key] = cellText(c);
        ci += span;
      }
      out.push(obj);
    }
    tables.push({ heading, headers, rows: out });
  };

  walk(root.children());
  return { infobox, tables, intro, sectionLinks, sectionBold, sectionText };
}

/** หาตารางที่มีหัวคอลัมน์ครบตามที่ระบุ (ไม่สนลำดับ, ไม่สนตัวพิมพ์) */
export function findTable(p: PageData, required: string[], heading?: RegExp): WikiTable | undefined {
  const req = required.map((h) => h.toLowerCase());
  return p.tables.find((t) => {
    const hs = t.headers.map((h) => h.toLowerCase());
    return req.every((r) => hs.includes(r)) && (!heading || heading.test(t.heading));
  });
}
export function findTables(p: PageData, heading: RegExp): WikiTable[] {
  return p.tables.filter((t) => heading.test(t.heading));
}
/** ตาราง 2 คอลัมน์แบบ Field | Value → object */
export function kvTable(t: WikiTable | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!t || t.headers.length < 2) return out;
  for (const r of t.rows) out[r[t.headers[0]]] = r[t.headers[1]];
  return out;
}
/** อ่านค่าจาก row โดยไม่สนตัวพิมพ์ของ key */
export function col(row: Record<string, string>, ...names: string[]): string | undefined {
  for (const n of names) {
    const k = Object.keys(row).find((x) => x.toLowerCase() === n.toLowerCase());
    if (k !== undefined) return row[k];
  }
  return undefined;
}
