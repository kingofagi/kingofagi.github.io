/** M5: optimizer / marginal / แผนรายเลเวล / skill planner — ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import { optimize, marginalValues, locksFromSkills, levelPlan, score, skillPlan, bookOrder, skillDamageTable, type PlanContext } from '../../src/engine/planner.ts';
import { monsterTarget, type SkillData } from '../../src/engine/combat.ts';
import { emptyStats } from '../../src/engine/stats.ts';
import type { BuildData } from '../../src/engine/build-stats.ts';
import { loadList } from './data.ts';

const data: BuildData = { items: loadList('equipment') as any, stones: loadList('spirit-stones') as any, pets: loadList('pets') as any, mounts: loadList('mounts') as any, titles: loadList('titles') as any };
const skills = loadList('skills') as unknown as SkillData[];
const monsters = loadList('monsters') as any[];
const books = loadList('skill-books') as any[];
const S = (n: string) => skills.find((s) => s.name === n)!;
const race = { STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 3, WIS: 3 };
const ctx = (over: Partial<PlanContext> = {}): PlanContext => ({
  build: { race, gear: { 'Main Hand': { item: 'Electrum Orrery', upgrade: 10, shown: { 'Magic Damage': 160 }, initialSlots: 0, stones: [] } } },
  data, target: monsterTarget(monsters.find((m) => m.name === 'Queen Bakung')), goal: 'dps',
  focus: [{ skill: S('Aqua Bloom'), level: 18, weight: 1 }], ...over,
});

describe('locks', () => {
  it('Critical Mastery Lv24 → DEX 72, Aqua Bloom Lv18 → INT 54', () => {
    const l = locksFromSkills([{ skill: S('Critical Mastery'), level: 24 }, { skill: S('Aqua Bloom'), level: 18 }]);
    expect(l.DEX).toBe(72); expect(l.INT).toBe(54);
  });
});

describe('optimizer', () => {
  it('เวทย์: ลง INT เยอะสุด, ใช้แต้มครบ, ไม่เกิน cap 99, คะแนนดีกว่าลงสุ่ม', () => {
    const r = optimize(ctx(), 60);
    expect(r.ok).toBe(true);
    const total = Object.values(r.alloc).reduce((a, b) => a + b, 0);
    expect(total + r.unspent).toBe(177);
    expect(r.alloc.INT + race.INT).toBeLessThanOrEqual(99);
    expect(r.alloc.INT).toBeGreaterThanOrEqual(Math.max(...Object.values(r.alloc).filter((_, i) => i !== 4)));
    const even = { STR: 29, VIT: 29, AGI: 29, DEX: 30, INT: 30, WIS: 30 };
    expect(r.score).toBeGreaterThan(score(ctx(), even, 60));
  });
  it('เคารพล็อก DEX 72 จาก Critical Mastery', () => {
    const r = optimize(ctx(), 60, locksFromSkills([{ skill: S('Critical Mastery'), level: 24 }]));
    expect(r.alloc.DEX + race.DEX).toBeGreaterThanOrEqual(72);
  });
  it('แต้มไม่พอสำหรับล็อก → ok=false บอกแต้มที่ขาด', () => {
    const r = optimize(ctx(), 5, locksFromSkills([{ skill: S('Critical Mastery'), level: 24 }]));
    expect(r.ok).toBe(false);
    expect(r.lockShortfall).toBe(71 - 12);
  });
  it('เลเวล 1 = ไม่มีแต้มให้แจก', () => expect(optimize(ctx(), 1).alloc).toEqual(emptyStats()));
});

describe('marginal', () => {
  it('เวทย์ที่ INT ยังน้อย: INT ได้มากสุด, สเตตัสที่ cap แล้วเป็น null', () => {
    const m = marginalValues(ctx(), { ...emptyStats(), DEX: 20, INT: 96 }, 60);
    expect(m.find((x) => x.stat === 'INT')!.capped).toBe(true);
    const m2 = marginalValues(ctx(), { ...emptyStats(), INT: 20 }, 60);
    expect(m2[0].stat).toBe('INT');
    expect(m2[0].gainPct).toBeGreaterThan(0);
  });
});

describe('levelPlan', () => {
  it('ทุกเลเวลได้ 3 แต้ม และเติมล็อกก่อน', () => {
    const p = levelPlan(ctx(), 10, 20, { ...emptyStats(), INT: 27 }, { ...emptyStats(), DEX: 30 });
    expect(p.steps).toHaveLength(10);
    for (const s of p.steps) expect(Object.values(s.adds).reduce((a, b) => a + b!, 0)).toBe(3);
    expect(p.steps[0].adds.DEX).toBe(3);
    expect(p.finalAlloc.DEX + 1).toBeGreaterThanOrEqual(30);
  });
  it('แต้มค้างตอนเริ่มถูกลงในเลเวลถัดไป', () => {
    const p = levelPlan(ctx(), 10, 11, emptyStats());
    expect(Object.values(p.steps[0].adds).reduce((a, b) => a + b!, 0)).toBe(30);
  });
});

describe('skill planner', () => {
  it('หนังสือ/สเตตัสที่ต้องมี/แหล่งดรอปจากวิกิ', () => {
    const rows = skillPlan(ctx(), { ...emptyStats(), INT: 60 }, 60, [{ skill: S('Aqua Bloom'), from: 5, to: 14 }], books);
    expect(rows[0].books).toEqual({ I: 1, II: 6, III: 2, IV: 0 });
    expect(rows[0].statNeeded).toBe(42);
    expect(rows[0].bookRefs.map((b) => b.tier).sort()).toEqual(['I', 'II', 'III']);
    expect(rows[0].gainPerBook).toBeGreaterThan(0);
  });
  it('ตาราง Lv1–24 ดาเมจเพิ่มตามเลเวล', () => {
    const t = skillDamageTable(ctx(), { ...emptyStats(), INT: 60 }, 60, S('Aqua Bloom'));
    expect(t).toHaveLength(24);
    expect(t[23].perCast).toBeGreaterThan(t[0].perCast);
  });
  it('ลำดับอ่านหนังสือไม่ข้ามข้อจำกัดสเตตัส', () => {
    const order = bookOrder(ctx(), { ...emptyStats(), INT: 15 }, 60, {}, [S('Aqua Bloom'), S('Meteor Shower')]);
    expect(order.length).toBeGreaterThan(0);
    for (const o of order) expect(o.level * 3).toBeLessThanOrEqual(18);
  });
});
