/** test ของ data pipeline: ตัวแปลงตัวเลข, parser หน้า, API client (rate limit/retry/UA), และไฟล์ /data ทุกไฟล์ */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { num, pct, range, seconds, list } from '../../scripts/scrape/lib/num.ts';
import { parsePage, findTable, kvTable } from '../../scripts/scrape/lib/page.ts';
import { WikiClient, USER_AGENT, WikiError } from '../../scripts/scrape/lib/api.ts';
import * as S from '../../src/data/schemas.ts';

describe('num', () => {
  it('ตัวเลข', () => {
    expect(num('6,300,000')).toBe(6300000); expect(num('x1.1')).toBe(1.1); expect(num('+68')).toBe(68); expect(num('−5')).toBe(-5);
    expect(num('-')).toBeNull(); expect(num(undefined)).toBeNull(); expect(num('Night')).toBeNull();
  });
  it('เปอร์เซ็นต์ / 1 in N', () => { expect(pct('35%')).toBe(35); expect(pct('1 in 50')).toBe(2); expect(pct('1 in 2,523.4 per drop slot')).toBeCloseTo(100 / 2523.4); });
  it('ช่วง', () => {
    expect(range('+68 ~ 136')).toEqual({ min: 68, max: 136 }); expect(range('1-6')).toEqual({ min: 1, max: 6 });
    expect(range('3 to 5')).toEqual({ min: 3, max: 5 }); expect(range('-0.03')).toEqual({ min: -0.03, max: -0.03 });
    expect(range('0.01 ~ 0.015')).toEqual({ min: 0.01, max: 0.015 }); expect(range('Heavy')).toBeNull();
  });
  it('เวลา / รายการ', () => {
    expect(seconds('900 sec')).toBe(900); expect(seconds('15 min')).toBe(900); expect(seconds('2 hours')).toBe(7200);
    expect(list('Cog Crab · Cup Snail')).toEqual(['Cog Crab', 'Cup Snail']); expect(list('-')).toEqual([]);
  });
});

describe('parsePage', () => {
  const html = `<div class="mw-parser-output"><p>Intro text.</p>
    <table class="wikitable"><tr><th>Boss</th></tr><tr><th>Zone</th><td>Forest</td></tr><tr><th>Max HP</th><td>1,000</td></tr></table>
    <h2><span class="mw-headline">Combat Stats</span><span class="mw-editsection">[edit]</span></h2>
    <table class="wikitable"><tr><th>Value</th><th>Stat</th></tr><tr><td>27</td><td>AGI</td></tr></table>
    <h2><span class="mw-headline">Notes</span></h2><p>Skips <b>Atk Spd</b> and <b>P.Block</b>.</p>
    <table><tr><th>A</th><th>B</th></tr><tr><td colspan="2">wide</td></tr><tr><td>x<br>y</td><td><ul><li>p</li><li>q</li></ul></td></tr></table></div>`;
  const d = parsePage(html);
  it('infobox', () => expect(d.infobox).toEqual({ Zone: 'Forest', 'Max HP': '1,000' }));
  it('ตารางใช้หัวคอลัมน์เป็นคีย์ ไม่สนลำดับ', () => {
    const t = findTable(d, ['Stat', 'Value'], /combat/i)!;
    expect(t.heading).toBe('Combat Stats');
    expect(t.rows[0]).toEqual({ Value: '27', Stat: 'AGI' });
  });
  it('colspan / br / li', () => {
    const t = findTable(d, ['A', 'B'])!;
    expect(t.rows[0]).toEqual({ A: 'wide' });
    expect(t.rows[1]).toEqual({ A: 'x · y', B: 'p · q' });
  });
  it('intro + ตัวหนา', () => { expect(d.intro).toBe('Intro text.'); expect(d.sectionBold.Notes).toEqual(['Atk Spd', 'P.Block']); });
  it('kvTable', () => expect(kvTable({ heading: '', headers: ['Field', 'Value'], rows: [{ Field: 'a', Value: '1' }] })).toEqual({ a: '1' }));
  it('HTML ว่าง/เสียไม่พัง', () => { expect(parsePage('').tables).toEqual([]); expect(parsePage('<table><tr>').tables.length).toBeLessThanOrEqual(1); });
});

describe('WikiClient', () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  it('User-Agent ไม่มีอีเมล', () => {
    expect(USER_AGENT).not.toMatch(/@/);
    expect(USER_AGENT).toMatch(/^PortalToolkit\//);
  });
  it('หน่วง ≥ 500ms ระหว่างคำขอ + ส่ง UA', async () => {
    const times: number[] = [], uas: string[] = [];
    const c = new WikiClient({ cacheDir: null, delayMs: 100, fetchImpl: (async (_u: string, init: any) => { times.push(Date.now()); uas.push(init.headers['User-Agent']); return ok({ query: { allpages: [] } }); }) as any });
    await c.allPages('A'); await c.allPages('B');
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(490); // delayMs ต่ำกว่า 500 ถูกบังคับเป็น 500
    expect(uas.every((u) => u === USER_AGENT)).toBe(true);
  });
  it('retry เมื่อ 503 แล้วสำเร็จ', async () => {
    let n = 0;
    const c = new WikiClient({ cacheDir: null, retries: 3, fetchImpl: (async () => (++n < 2 ? new Response('busy', { status: 503 }) : ok({ query: { allpages: [{ title: 'X' }] } }))) as any });
    expect(await c.allPages('X')).toEqual(['X']);
    expect(n).toBe(2);
  }, 15000);
  it('error ของ API (เช่น missingtitle) ไม่ retry', async () => {
    let n = 0;
    const c = new WikiClient({ cacheDir: null, fetchImpl: (async () => { n++; return ok({ error: { code: 'missingtitle', info: 'nope' } }); }) as any });
    await expect(c.parse('Nope')).rejects.toBeInstanceOf(WikiError);
    expect(n).toBe(1);
  });
  it('ตาม continue จนครบ', async () => {
    const pagesSeen: string[] = [];
    const c = new WikiClient({ cacheDir: null, fetchImpl: (async (u: string) => {
      const cont = new URL(u).searchParams.get('cmcontinue');
      pagesSeen.push(cont ?? 'first');
      return ok(cont ? { query: { categorymembers: [{ title: 'B' }] } } : { continue: { cmcontinue: 'page|2' }, query: { categorymembers: [{ title: 'A' }] } });
    }) as any });
    expect(await c.categoryMembers('Pets')).toEqual(['A', 'B']);
    expect(pagesSeen).toEqual(['first', 'page|2']);
  });
});

describe('/data ทุกไฟล์ผ่าน schema และมีเครดิต', () => {
  const LIST: Record<string, any> = {
    monsters: S.Monster, skills: S.Skill, jobs: S.Job, equipment: S.Equipment, 'spirit-stones': S.SpiritStone, pets: S.Pet, mounts: S.Mount,
    recipes: S.Recipe, crops: S.Crop, 'buff-foods': S.BuffFood, titles: S.Title, races: S.Race, 'skill-books': S.SkillBook, electricals: S.Electrical, ammo: S.Ammo,
  };
  const SINGLE: Record<string, any> = { weather: S.Weather, identify: S.Identify, upgrade: S.Upgrade, transmute: S.Transmute, abyss: S.Abyss, 'crop-rules': S.CropRules, 'smelting-rules': S.SmeltingRules, images: S.Images };
  const files = readdirSync('data').filter((f) => f.endsWith('.json'));
  it('มีครบ 23 ชุด', () => expect(files.map((f) => f.replace('.json', '')).sort()).toEqual([...Object.keys(LIST), ...Object.keys(SINGLE)].sort()));
  it.each(files)('%s', (f) => {
    const name = f.replace('.json', '');
    const raw = JSON.parse(readFileSync(`data/${f}`, 'utf8'));
    const parsed = LIST[name] ? S.Envelope(LIST[name]).parse(raw) : S.SingleEnvelope(SINGLE[name]).parse(raw);
    expect(parsed.meta.license).toMatch(/CC BY-SA/);
    const items = 'items' in parsed ? parsed.items : [parsed.data];
    for (const it of items) expect(it.source.url).toMatch(/^https:\/\/roblox-the-portal\.fandom\.com\/wiki\//);
  });
  it('จำนวนสมเหตุสมผล (กันหน้าเปลี่ยนโครงสร้างแล้วได้ข้อมูลหาย)', () => {
    const count = (n: string) => JSON.parse(readFileSync(`data/${n}.json`, 'utf8')).items.length;
    expect(count('monsters')).toBeGreaterThanOrEqual(30);
    expect(count('skills')).toBeGreaterThanOrEqual(30);
    expect(count('equipment')).toBeGreaterThanOrEqual(200);
    expect(count('jobs')).toBe(5);
    expect(count('ammo')).toBeGreaterThanOrEqual(5);
  });
});
