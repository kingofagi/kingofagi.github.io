import { WikiClient } from '../scrape/lib/api.ts';
const p = await new WikiClient().parse(process.argv[2]);
console.log([...p.html.matchAll(/<img[^>]+>/g)].slice(0, 4).map((m) => m[0].slice(0, 400)).join('\n\n'));
