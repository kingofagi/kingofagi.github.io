/** สรุปการเปลี่ยนแปลงของ /data เทียบกับ git HEAD → Markdown (ใช้เป็นเนื้อหา PR รายวัน) */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const strip = (o: any) => JSON.stringify(o, (k, v) => (k === 'fetchedAt' || k === 'generatedAt' ? undefined : v));
const lines: string[] = ['## สรุปการเปลี่ยนแปลงข้อมูลจากวิกิ', ''];
let changed = 0;
for (const f of readdirSync('data').filter((x) => x.endsWith('.json')).sort()) {
  const now = JSON.parse(readFileSync(`data/${f}`, 'utf8'));
  let before: any = null;
  try { before = JSON.parse(execFileSync('git', ['show', `HEAD:data/${f}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch { /* ไฟล์ใหม่ */ }
  if (before && strip(before) === strip(now)) continue;
  changed++;
  if (!before) { lines.push(`- **${f}**: ไฟล์ใหม่`); continue; }
  if (Array.isArray(now.items)) {
    const map = (arr: any[]) => new Map(arr.map((i) => [i.name ?? i.result ?? JSON.stringify(i), strip(i)]));
    const a = map(before.items), b = map(now.items);
    const added = [...b.keys()].filter((k) => !a.has(k)), removed = [...a.keys()].filter((k) => !b.has(k));
    const modified = [...b.keys()].filter((k) => a.has(k) && a.get(k) !== b.get(k));
    lines.push(`- **${f}**: ${before.items.length} → ${now.items.length} รายการ · เพิ่ม ${added.length} · ลบ ${removed.length} · แก้ ${modified.length}`);
    const show = (label: string, xs: string[]) => xs.length && lines.push(`  - ${label}: ${xs.slice(0, 20).join(', ')}${xs.length > 20 ? ` …(+${xs.length - 20})` : ''}`);
    show('เพิ่ม', added); show('ลบ', removed); show('แก้', modified);
  } else lines.push(`- **${f}**: เนื้อหาเปลี่ยน`);
}
if (!changed) lines.push('ไม่มีการเปลี่ยนแปลง');
if (existsSync('.cache/rules-check.txt')) lines.push('', '## ตรวจกฎ constants.ts กับวิกิ', '', readFileSync('.cache/rules-check.txt', 'utf8'));
lines.push('', '_ข้อมูลจาก The Portal Wiki (CC BY-SA 3.0)_');
writeFileSync('.cache/diff-summary.md', lines.join('\n'));
console.log(lines.join('\n'));
