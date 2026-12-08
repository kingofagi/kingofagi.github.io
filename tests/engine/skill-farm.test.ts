/** แต้มสกิล + คำแนะนำฟาร์ม/ของชิ้นถัดไป + แชร์ Runestone ไป-กลับ */
import { describe, it, expect } from 'vitest';
import { clampSkillLevel, skillCostsPoints, skillPointsTotal, skillPointsUsed } from '../../src/engine/skill-points.ts';
import { nextFarmStops, nextGear, rankFarm, type FarmMonster } from '../../src/engine/farm-advice.ts';
import { encodeWebBuild, decodeWebBuild, type WebBuild } from '../../src/engine/build-share.ts';
import { loadList } from './data.ts';

const skills = loadList('skills') as any[];
const monsters = loadList('monsters') as unknown as FarmMonster[];
const items = loadList('equipment') as any[];
const races = loadList('races') as any[];
const raceOf = (n: string) => races.find((r) => r.name === n)?.stats ?? null;

describe('แต้มสกิล', () => {
  it('รวม = เลเวล × แต้ม/เลเวล + Runestone (ตัดที่ 40) · ค่าแปลกใช้ค่าเริ่มต้น', () => {
    // ในเกม: Lv.15 ไม่มี Runestone = 28 แต้ม
    expect(skillPointsTotal(15)).toBe(28);
    expect(skillPointsTotal(1)).toBe(0);
    expect(skillPointsTotal(2)).toBe(2);
    expect(skillPointsTotal(50, 10)).toBe(108);
    expect(skillPointsTotal(50, 99)).toBe(138);
    expect(skillPointsTotal(50, -5)).toBe(98);
    expect(skillPointsTotal(NaN, NaN)).toBe(0);
    expect(skillPointsTotal(0)).toBe(0);
    expect(skillPointsTotal(999)).toBe(198);
  });
  it('สกิลติดตัว/สกิลปีกไม่ใช้แต้ม · ไม่นับสกิลที่ไม่อยู่ในรายการ', () => {
    const by = (n: string) => skills.find((s) => s.name === n);
    expect(skillCostsPoints(by('Cripple'))).toBe(false);
    expect(skillCostsPoints(by('Warp'))).toBe(false);
    expect(skillCostsPoints(by('Blade Circuit'))).toBe(true);
    const r = skillPointsUsed({ 'Blade Circuit': 10, 'Sword Mastery': 5, 'Aqua Bloom': 24 }, [by('Blade Circuit'), by('Sword Mastery'), by('Cripple')]);
    expect(r.used).toBe(15);
  });
  it('เพิ่มเลเวลได้ไม่เกินแต้มที่เหลือ · ลดได้เสมอ · สกิลฟรีไม่ติด', () => {
    expect(clampSkillLevel(5, 10, 3, true)).toBe(8);
    expect(clampSkillLevel(5, 6, 0, true)).toBe(5);
    expect(clampSkillLevel(5, 2, -4, true)).toBe(2);
    expect(clampSkillLevel(0, 10, 0, false)).toBe(10);
  });
});

describe('แนะนำฟาร์ม', () => {
  const fast = () => 2;
  it('เลือกเฉพาะ Normal/Elite ในช่วงเลเวล เรียง EXP/นาที', () => {
    const r = rankFarm(40, monsters, fast);
    expect(r.length).toBeGreaterThan(0);
    for (const p of r) { expect(['Normal', 'Elite']).toContain(p.monster.category); expect(p.monster.level).toBeGreaterThanOrEqual(25); expect(p.monster.level).toBeLessThanOrEqual(48); }
    const safe = r.filter((p) => !p.risky);
    for (let i = 1; i < safe.length; i++) expect(safe[i - 1].expPerMin).toBeGreaterThanOrEqual(safe[i].expPerMin);
    expect(r.some((p) => p.risky)).toBe(true); // Lv.45+ ห่าง ≥5
    expect(r.findIndex((p) => p.risky)).toBeGreaterThanOrEqual(safe.length); // ตัวเสี่ยงอยู่ท้าย
  });
  it('ตีไม่เข้า (null/0) ไม่แนะนำ · ตีช้าเกินไปไปท้ายสุด', () => {
    expect(rankFarm(40, monsters, () => null)).toEqual([]);
    const r = rankFarm(40, monsters, (m) => (m.name === 'Bellrope' ? 999 : 5));
    expect(r.at(-1)!.monster.name).toBe('Bellrope');
  });
  it('เลเวลต่ำ/สูงสุด ไม่พัง · มอนถัดไปเลเวลสูงขึ้นเรื่อยๆ', () => {
    expect(() => rankFarm(1, monsters, fast)).not.toThrow();
    const n = nextFarmStops(20, monsters, fast);
    expect(n.length).toBeGreaterThan(0);
    for (let i = 1; i < n.length; i++) expect(n[i].monster.level).toBeGreaterThan(n[i - 1].monster.level);
    expect(n.every((x) => x.atLevel > 20)).toBe(true);
    expect(nextFarmStops(100, monsters, fast)).toEqual([]);
  });
});

describe('ของชิ้นถัดไป', () => {
  it('อาวุธ: tier ถัดไป ชนิด/มือเดียวกัน + บอกเลเวลที่ขาด', () => {
    const r = nextGear(['Main Hand'], { 'Main Hand': 'Iron Sword' }, items, { STR: 20, VIT: 0, AGI: 0, DEX: 0, INT: 0, WIS: 0 });
    expect(r[0].next.every((i) => i.tier === 'T2' && i.weaponType === 'Sword' && /1H/.test(i.handType ?? ''))).toBe(true);
    expect(r[0].need).toBe(25); expect(r[0].levelsAway).toBe(2);
  });
  it('ช่องว่างแนะนำ tier ต่ำสุดที่มี · ของ tier สูงสุดแล้วไม่แนะนำ', () => {
    expect(nextGear(['Chest'], {}, items, { STR: 0, VIT: 0, AGI: 0, DEX: 0, INT: 0, WIS: 0 }).length).toBe(1);
    const top = items.filter((i) => i.slot === 'Main Hand' && i.tier === 'T4')[0];
    expect(nextGear(['Main Hand'], { 'Main Hand': top.name }, items, {} as never)).toEqual([]);
  });
});

describe('แชร์ Runestone', () => {
  const w: WebBuild = { name: 'x', race: 'Elf', job: 'Warrior', level: 30, alloc: { STR: 10, VIT: 0, AGI: 0, DEX: 0, INT: 0, WIS: 0 }, gear: {}, pet: null, mount: '', title: '', skillLevels: { 'Blade Circuit': 5 }, target: '__dummy', skillRunes: 12 };
  it('ไป-กลับครบ · โค้ดเก่าไม่มี field = 0', () => {
    const back = decodeWebBuild(encodeWebBuild(w, raceOf('Elf')), raceOf);
    expect(back.ok && back.build.skillRunes).toBe(12);
    const old = decodeWebBuild(encodeWebBuild({ ...w, skillRunes: 0 }, raceOf('Elf')), raceOf);
    expect(old.ok && old.build.skillRunes).toBe(0);
  });
});
