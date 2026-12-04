/** คำเรียกการโดนต้องตรงกับกลไกสกิล (ลูก/ฟัน/ครั้ง) — ใช้ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import { skillAtLevel, evaluate, defaultAttacker, isAttackSkill, HIT_WORDS, type Target } from '../../src/engine/combat.ts';
import { loadList } from './data.ts';

const skills = loadList('skills') as any[];
const sk = (n: string) => skills.find((s) => s.name === n);
const t: Target = { kind: 'custom', name: 't', def: 0, mdef: 0, hp: 1e6, defenceElement: 'Neutral', race: null, size: null,
  raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };

describe('ชนิดการโดนต่อสกิล', () => {
  it('Blade Circuit Lv18 = ฟัน 21 ครั้ง (ไม่ใช่ลูก)', () => {
    const l = skillAtLevel(sk('Blade Circuit'), 18)!;
    expect(l.hits).toBe(21); expect(l.hitUnit).toBe('slash');
    const r = evaluate({ ...defaultAttacker(), pAtk: 1000 }, t, { kind: 'skill', skill: sk('Blade Circuit'), level: 18 });
    expect(r.hitUnit).toBe('slash');
    expect(r.notes.join(' ')).toContain('ฟัน 21 ครั้ง');
    expect(r.notes.join(' ')).not.toContain('ลูก');
  });
  it('Meteor Shower Lv18 = 21 ลูก', () => {
    const l = skillAtLevel(sk('Meteor Shower'), 18)!;
    expect(l.hits).toBe(21); expect(l.hitUnit).toBe('projectile');
    expect(HIT_WORDS[l.hitUnit].count(21)).toBe('21 ลูก');
  });
  it('สกิลที่มี projectiles = ลูก · Slashes = ฟัน · นอกนั้น = ครั้ง (1 ครั้ง)', () => {
    for (const s of skills.filter(isAttackSkill)) {
      for (const lv of s.levels) {
        const l = skillAtLevel(s, lv.level)!;
        if (lv.projectiles != null) { expect(l.hitUnit).toBe('projectile'); expect(l.hits).toBe(Math.max(1, lv.projectiles)); }
        else if (typeof lv.extra.Slashes === 'number') { expect(l.hitUnit).toBe('slash'); expect(l.hits).toBe(lv.extra.Slashes); }
        else { expect(l.hitUnit).toBe('hit'); expect(l.hits).toBe(1); }
      }
    }
  });
  it('โจมตีปกติถือคู่ = ฟัน 2 ครั้ง', () => {
    const r = evaluate({ ...defaultAttacker(), pAtk: 1000, dualWield: true }, t, { kind: 'basic' });
    expect(r.hits).toBe(2); expect(r.hitUnit).toBe('slash');
  });
});
