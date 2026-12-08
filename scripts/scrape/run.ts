/**
 * ดึงข้อมูลวิกิ → /data/*.json
 * ใช้: npm run scrape [-- --only monsters,skills] [--fresh]
 * ถ้าชุดไหน validate ไม่ผ่าน จะไม่เขียนไฟล์ชุดนั้น และจบด้วย exit code 1 (ไฟล์เดิมยังอยู่)
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { WikiClient, WIKI_BASE } from './lib/api.ts';
import { ALL } from './datasets.ts';
import { writeCodexTable } from './codex-table.ts';
import { Envelope, SingleEnvelope } from '../../src/data/schemas.ts';

const args = process.argv.slice(2);
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? new Set(args[onlyIdx + 1]?.split(',')) : null;
const fresh = args.includes('--fresh');
const DATA = join(process.cwd(), 'data');
mkdirSync(DATA, { recursive: true });
mkdirSync('.cache', { recursive: true });

const LICENSE = 'CC BY-SA 3.0';
const ATTRIBUTION = `ข้อมูลจาก The Portal Wiki (${WIKI_BASE}) โดยผู้ร่วมเขียนวิกิ — สัญญาอนุญาต CC BY-SA 3.0 · ดูลิงก์ต้นทางในฟิลด์ source ของแต่ละรายการ`;

const log = (m: string) => console.log(m);
const client = new WikiClient({ cacheDir: fresh ? null : '.cache/wiki', log });
const failed: string[] = [];
const summary: Record<string, { count?: number; ok: boolean; error?: string }> = {};

for (const ds of ALL) {
  if (only && !only.has(ds.name)) continue;
  const t0 = Date.now();
  log(`▶ ${ds.name}`);
  try {
    const built = await ds.build(client, log);
    const generatedAt = new Date().toISOString();
    const file = ds.kind === 'list'
      ? { meta: { dataset: ds.name, license: LICENSE, attribution: ATTRIBUTION, generatedAt, count: (built as unknown[]).length }, items: built }
      : { meta: { dataset: ds.name, license: LICENSE, attribution: ATTRIBUTION, generatedAt }, data: built };
    const schema = ds.kind === 'list' ? Envelope(ds.schema) : SingleEnvelope(ds.schema);
    const r = schema.safeParse(file);
    if (!r.success) {
      const issues = r.error.issues.slice(0, 15).map((i) => {
        const p = i.path;
        const item = p[0] === 'items' ? (built as any[])[p[1] as number] : null;
        return `   - ${p.join('.')}${item?.name ? ` (${item.name})` : ''}: ${i.message}`;
      });
      throw new Error(`validate ไม่ผ่าน ${r.error.issues.length} จุด:\n${issues.join('\n')}`);
    }
    if (ds.kind === 'list' && (built as unknown[]).length === 0) throw new Error('ได้ 0 รายการ — หน้าวิกิอาจเปลี่ยนโครงสร้าง');
    const path = join(DATA, `${ds.name}.json`);
    // ไม่เขียนทับถ้าเนื้อหาเหมือนเดิม (ยกเว้นเวลา) — ลด diff ใน PR รายวัน
    const strip = (o: any) => JSON.stringify({ ...o, meta: { ...o.meta, generatedAt: '' } }, (k, v) => (k === 'fetchedAt' ? '' : v));
    const prev = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
    if (prev && strip(prev) === strip(r.data)) log(`  = ไม่เปลี่ยน`);
    else writeFileSync(path, JSON.stringify(r.data, null, 1) + '\n');
    summary[ds.name] = { count: ds.kind === 'list' ? (built as unknown[]).length : undefined, ok: true };
    log(`  ✓ ${summary[ds.name].count ?? 'ok'} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    failed.push(ds.name);
    summary[ds.name] = { ok: false, error: (e as Error).message };
    console.error(`  ✗ ${ds.name}: ${(e as Error).message}`);
  }
}
log(`\nคำขอไปวิกิ ${client.requests} ครั้ง, ใช้แคช ${client.cacheHits} ครั้ง`);
writeFileSync(join(process.cwd(), '.cache', 'last-scrape.json'), JSON.stringify(summary, null, 2));
if (failed.length) { console.error(`ล้มเหลว: ${failed.join(', ')}`); process.exit(1); }
