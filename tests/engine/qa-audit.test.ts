/** รายงาน QA 10 ธ.ค. 2569 — regression tests ของรายการที่ตรวจจากโค้ดได้ */
import { describe, it, expect } from 'vitest';
import { computeBuild, type BuildData } from '../../src/engine/build-stats.ts';
import { encodeWebBuild, decodeWebBuild, type WebBuild } from '../../src/engine/build-share.ts';
import { evaluate, defaultAttacker, monsterTarget, type SkillData } from '../../src/engine/combat.ts';
import { statsOf, dpsOf } from '../../src/lib/build-eval.ts';
import { loadList } from './data.ts';

const foods = loadList('buff-foods') as any[];
const data: BuildData = {
  items: loadList('equipment') as any, stones: loadList('spirit-stones') as any, pets: loadList('pets') as any, mounts: loadList('mounts') as any,
  titles: loadList('titles') as any, buffFoods: foods.map((f) => ({ name: f.name, effect: f.effect, affects: f.affects })),
};
const races = loadList('races') as any[];
const skills = loadList('skills') as any[] as SkillData[];
const raceOf = (n: string) => races.find((r) => r.name === n)?.stats ?? null;
const monsters = loadList('monsters') as any[];
const base: WebBuild = {
  name: 'A', race: 'Elf', job: 'Enchanter', level: 50, alloc: { STR: 0, VIT: 10, AGI: 0, DEX: 20, INT: 60, WIS: 5 },
  gear: {}, pet: null, mount: '', title: '', skillLevels: { 'Aqua Bloom': 10 }, target: '',
};

describe('CMP-01: หน้าเทียบบิลด์รวมบัฟที่เปิดในบิลด์', () => {
  it('บิลด์เหมือนกันทุกอย่าง ต่างแค่อาหารบัฟ 1 อย่าง → M.ATK และ DPS ต่างกัน', () => {
    const withBuff: WebBuild = { ...base, name: 'B', buffs: { foods: ['Berry Cheesecake'], skills: {} } };
    const a = statsOf(base, raceOf('Elf'), data), b = statsOf(withBuff, raceOf('Elf'), data);
    expect(b.derived['M.ATK'].value).toBeGreaterThan(a.derived['M.ATK'].value);
    const t = monsterTarget(monsters.find((m) => m.name === 'Queen Bakung'));
    expect(dpsOf(withBuff, b, skills, t).total).toBeGreaterThan(dpsOf(base, a, skills, t).total);
  });
  it('บัฟอาหารติดไปกับโค้ดแชร์ (คลังบิลด์ใช้โค้ดนี้)', () => {
    const withBuff: WebBuild = { ...base, buffs: { foods: ['Berry Cheesecake'], skills: {} } };
    const back = decodeWebBuild(encodeWebBuild(withBuff, raceOf('Elf')!), raceOf);
    expect(back.ok && back.build.buffs?.foods).toEqual(['Berry Cheesecake']);
  });
  it('บิลด์เหมือนกันทุกประการ → ผลต่างเป็น 0', () => {
    const t = monsterTarget(monsters[0]);
    const a = statsOf(base, raceOf('Elf'), data), b = statsOf({ ...base, name: 'copy' }, raceOf('Elf'), data);
    expect(dpsOf(base, a, skills, t)).toEqual(dpsOf({ ...base, name: 'copy' }, b, skills, t));
  });
});

describe('ENG-03: ไม่มี NaN/Infinity', () => {
  it('บิลด์ว่าง (ไม่มีของ/สกิล) → สเตตัสเป็นตัวเลขจริงทุกตัว', () => {
    const st = computeBuild({ race: raceOf('Elf')!, level: 1, alloc: { STR: 0, VIT: 0, AGI: 0, DEX: 0, INT: 0, WIS: 0 }, gear: {}, pet: null, mount: null, title: null }, data);
    for (const [k, v] of Object.entries(st.derived)) expect(Number.isFinite(v.value), k).toBe(true);
  });
  it('ดาเมจ 0 → TTK ไม่ใช่ 0 และไม่ใช่ NaN (null = ฆ่าไม่ได้)', () => {
    const t = monsterTarget(monsters[0]);
    const r = evaluate({ ...defaultAttacker(), pAtk: 0, mAtk: 0 }, t, { kind: 'basic' });
    expect(Number.isNaN(r.dps)).toBe(false);
    expect(r.ttkSec === null || r.ttkSec > 0).toBe(true);
  });
});
