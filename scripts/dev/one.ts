// dev: build ชุดข้อมูลเดียวแล้วพิมพ์รายการตามชื่อ  ใช้: npx tsx scripts/dev/one.ts spirit-stones Bellrope
import { WikiClient } from '../scrape/lib/api.ts'; import { ALL } from '../scrape/datasets.ts';
const [ds, name] = process.argv.slice(2); const d = ALL.find((x) => x.name === ds)!;
const out = (await d.build(new WikiClient(), () => {})) as any[];
console.log(JSON.stringify(Array.isArray(out) ? out.find((x) => x.name === name) : out, null, 1).slice(0, 1500));
