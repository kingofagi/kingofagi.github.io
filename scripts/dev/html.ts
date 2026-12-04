// dev: แสดง HTML ดิบของหัวข้อหนึ่ง  ใช้: npx tsx scripts/dev/html.ts "Title" "Heading"
import { WikiClient } from '../scrape/lib/api.ts';
const [t, h] = process.argv.slice(2); const p = await new WikiClient().parse(t);
const i = p.html.indexOf(`id="${h.replace(/ /g, '_')}"`); console.log(p.html.slice(i, i + Number(process.argv[4] || 2500)).replace(/<span class="mw-editsection">.*?<\/span><\/span>/g, ''));
