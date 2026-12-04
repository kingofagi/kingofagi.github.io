// dev: ดูโครงสร้างหน้าวิกิหลังผ่าน parsePage  ใช้: npx tsx scripts/dev/dump.ts "Title" ["Title2" ...] [--rows N]
import { WikiClient } from '../scrape/lib/api.ts';
import { parsePage } from '../scrape/lib/page.ts';
const args = process.argv.slice(2); const ri = args.indexOf('--rows'); const N = ri >= 0 ? Number(args.splice(ri, 2)[1]) : 2;
const c = new WikiClient();
for (const t of args) {
  const p = await c.parse(t); const d = parsePage(p.html);
  console.log(`===== ${p.title} [${p.categories.join(', ')}]\n intro: ${d.intro.slice(0, 160)}\n infobox: ${JSON.stringify(d.infobox)}`);
  for (const tb of d.tables) { console.log(` [${tb.heading}] ${tb.headers.join(' | ')} (${tb.rows.length})`); tb.rows.slice(0, N).forEach((r) => console.log('    ', JSON.stringify(r).slice(0, 400))); }
  const links = Object.entries(d.sectionLinks).filter(([, v]) => v.length > 3).map(([k, v]) => `${k}: ${v.length}`); if (links.length) console.log(' links:', links.join(' ; '));
}
