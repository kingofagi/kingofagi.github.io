/**
 * สร้าง src/engine/codex-table.ts จาก data/monsters.json (ตาราง Codex ของมอนทุกตัว — เล็ก ใช้ฝั่งเว็บได้โดยไม่ต้องโหลดข้อมูลมอนทั้งไฟล์)
 * เรียกอัตโนมัติท้าย `npm run scrape` · รันเองได้: npx tsx scripts/scrape/codex-table.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ORDER = ['Normal', 'Elite', 'MiniBoss', 'Boss'];

export function codexTableSource(monsters: { name: string; category: string; codex: { kills: number; bonus: string }[]; codexEffect?: string | null }[]): string {
  const rows = monsters
    .filter((m) => m.codexEffect && m.codex.length)
    .sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || a.name.localeCompare(b.name))
    .map((m) => {
      const steps = m.codex.map((c) => [c.kills, Number(String(c.bonus).replace(/[^\d.+-]/g, ''))]).filter(([k, v]) => k > 0 && Number.isFinite(v));
      return `  { monster: ${JSON.stringify(m.name)}, category: ${JSON.stringify(m.category)}, effect: ${JSON.stringify(m.codexEffect)}, steps: ${JSON.stringify(steps)} },`;
    });
  return `/** ⚠️ ไฟล์นี้สร้างอัตโนมัติจาก data/monsters.json (scripts/scrape/codex-table.ts) — ห้ามแก้มือ
 * effect: all = ดาเมจใส่ทุกอย่าง · race:X / size:X = ดาเมจใส่เผ่า/ขนาด X · stat:X = เพิ่มสเตตัส X ของเรา
 * steps: [จำนวนที่ฆ่า, ค่า %] ของแต่ละขั้น — ขั้นใหม่ "แทนที่" ขั้นเก่า (ไม่บวกซ้อน)
 */
export interface CodexEntry { monster: string; category: 'Normal' | 'Elite' | 'MiniBoss' | 'Boss'; effect: string; steps: [number, number][] }
export const CODEX_TABLE: readonly CodexEntry[] = [
${rows.join('\n')}
];
`;
}

export function writeCodexTable(root = process.cwd()) {
  const items = JSON.parse(readFileSync(join(root, 'data', 'monsters.json'), 'utf8')).items;
  writeFileSync(join(root, 'src', 'engine', 'codex-table.ts'), codexTableSource(items));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeCodexTable();
