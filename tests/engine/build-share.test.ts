/** M7: share code ไป-กลับ, ตรวจอัตโนมัติ, ส่วนต่าง — ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import LZString from 'lz-string';
import { toSpecBuild, fromSpecBuild, encodeWebBuild, decodeWebBuild, buildChecks, diffSummary, type WebBuild } from '../../src/engine/build-share.ts';
import { computeBuild, type BuildData } from '../../src/engine/build-stats.ts';
import { attackerFromStats } from '../../src/engine/planner.ts';
import { loadList } from './data.ts';

const data: BuildData = { items: loadList('equipment') as any, stones: loadList('spirit-stones') as any, pets: loadList('pets') as any, mounts: loadList('mounts') as any, titles: loadList('titles') as any };
const races = loadList('races') as any[];
const skills = loadList('skills') as any[];
const raceOf = (n: string) => races.find((r) => r.name === n)?.stats ?? null;
const web: WebBuild = {
  name: 'ทดสอบ', race: 'Elf', job: 'Enchanter', level: 50,
  alloc: { STR: 0, VIT: 10, AGI: 0, DEX: 20, INT: 60, WIS: 5 },
  gear: {
    'Main Hand': { item: 'Electrum Orrery', upgrade: 10, shown: { 'Magic Damage': 160, 'Damage Bonus': 36 }, initialSlots: 1, stones: ['Spore Deer', 'Sagefrog'], identify: null },
    Necklace: { item: 'Emerald Amulet', upgrade: 0, shown: {}, initialSlots: 0, stones: [], identify: { stat: 'M.ATK', value: 8 } },
    Wing: { item: 'Crystal Wings', upgrade: 0, shown: {}, initialSlots: 0, stones: [], identify: null },
  },
  pet: { name: 'Snowcracker', level: 20 }, mount: 'Frost Sleigh', title: 'All Grown Up',
  skillLevels: { 'Aqua Bloom': 18, 'Staff Mastery': 0 }, target: 'Queen Bakung',
};
const stats = (w: WebBuild) => computeBuild({ race: raceOf(w.race)!, level: w.level, alloc: w.alloc, gear: w.gear, pet: w.pet, mount: w.mount, title: w.title }, data);

describe('share code', () => {
  it('ไป-กลับแล้วตัวเลขเหมือนเดิม (สเปก 14: เปิดเครื่องอื่นได้ตัวเลขเหมือนกัน)', () => {
    const code = encodeWebBuild(web, raceOf('Elf')!);
    expect(code.length).toBeLessThan(1500);
    const back = decodeWebBuild(code, raceOf);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.warnings).toEqual([]);
    expect(back.build.alloc).toEqual(web.alloc);
    expect(back.build.gear['Main Hand'].shown['Magic Damage']).toBe(160);
    expect(back.build.target).toBe('Queen Bakung');
    const a = stats(web), b = stats(back.build);
    expect(b.derived).toEqual(a.derived);
    expect(attackerFromStats(b)).toEqual(attackerFromStats(a));
  });
  it('basePoints = เผ่า + แต้มที่แจก, rolls = ค่าก่อนตีบวก', () => {
    const s = toSpecBuild(web, raceOf('Elf')!);
    expect(s.basePoints.INT).toBe(63);
    expect(s.gear.MainHand!.rolls['Magic Damage']).toBe(80);
    expect(s.gear.Wing!.item).toBe('Crystal Wings');
    expect(s.skills).toEqual({ 'Aqua Bloom': 18 });
  });
  it('โค้ดเสีย / ข้อมูลผิด / เผ่าที่ไม่รู้จัก', () => {
    expect(decodeWebBuild('abc', raceOf).ok).toBe(false);
    const bad = LZString.compressToEncodedURIComponent(JSON.stringify({ ...toSpecBuild(web, raceOf('Elf')!), level: 500 }));
    expect(decodeWebBuild(bad, raceOf).ok).toBe(false);
    const unknown = fromSpecBuild({ ...toSpecBuild(web, raceOf('Elf')!), race: 'Alien' }, raceOf);
    expect(unknown.warnings[0]).toMatch(/ไม่รู้จักเผ่า/);
    expect(unknown.build.alloc.INT).toBe(63);
  });
});

describe('buildChecks', () => {
  it('สเตตัสไม่พอ / Mastery ไม่ตรงอาวุธ / Dmg Up ใกล้ cap', () => {
    const w = { ...web, alloc: { ...web.alloc, INT: 10 }, skillLevels: { 'Aqua Bloom': 18, 'Dagger Mastery': 5, 'Staff Mastery': 3 } };
    const c = buildChecks(stats(w), w.skillLevels, skills);
    expect(c.some((x) => /Aqua Bloom Lv.18 ต้องมี INT 54/.test(x.text))).toBe(true);
    expect(c.some((x) => /Dagger Mastery ใช้ได้เฉพาะถือ Dagger/.test(x.text))).toBe(true);
    expect(c.some((x) => /Staff Mastery ใช้ได้เฉพาะ/.test(x.text))).toBe(false);
    expect(c.some((x) => /Electrum Orrery: ต้องมี INT 47/.test(x.text))).toBe(true);
  });
});

describe('diffSummary', () => {
  it('บอกส่วนต่าง', () => {
    const a = stats(web), b = stats({ ...web, alloc: { ...web.alloc, VIT: 14 } });
    const d = diffSummary({ st: a, dps: 100 }, { st: b, dps: 103 });
    expect(d[0]).toBe('DPS +3.0%');
    expect(d).toContain('Max HP +40');
    expect(diffSummary({ st: a, dps: 100 }, { st: a, dps: 100 })).toEqual([]);
  });
});
