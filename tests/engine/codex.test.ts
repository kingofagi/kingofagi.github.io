/** Codex แยกเผ่า/ขนาด/all */
import { describe, it, expect } from 'vitest';
import { codexPctFor, sanitizeCodex, emptyCodex, codexIsEmpty } from '../../src/engine/codex.ts';
import { defaultAttacker, evaluate, type Target } from '../../src/engine/combat.ts';

const codex = { all: 5, race: { 'Demi-Human': 3, Plant: 5, Demon: 2 }, size: { Small: 3, Medium: 3, Large: 3 } };
const target = (race: string | null, size: 'Small' | 'Medium' | 'Large' | null): Target => ({
  kind: 'custom', name: 't', def: 0, mdef: 0, hp: 1e6, defenceElement: 'Neutral', race, size,
  raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0,
});

describe('codexPctFor', () => {
  it('all + เผ่าที่ตรง + ขนาดที่ตรง', () => {
    expect(codexPctFor(codex, 'Plant', 'Large')).toBe(5 + 5 + 3);
    expect(codexPctFor(codex, 'Demi-Human', 'Medium')).toBe(5 + 3 + 3);
  });
  it('ชื่อเผ่าเขียนต่างกันก็จับได้ (DemiHuman / demi human)', () => {
    expect(codexPctFor(codex, 'DemiHuman', null)).toBe(8);
    expect(codexPctFor(codex, 'demi human', null)).toBe(8);
  });
  it('ไม่มี codex / เผ่าไม่ตรง = เหลือแค่ all', () => {
    expect(codexPctFor(null, 'Plant', 'Large')).toBe(0);
    expect(codexPctFor(codex, 'Undead', null)).toBe(5);
  });
});

describe('sanitizeCodex', () => {
  it('ค่าเสีย/ติดลบ/เกิน 100/คีย์แปลก ถูกกรอง', () => {
    const c = sanitizeCodex({ all: -3, race: { Plant: 250, Fake: 9, Brute: 'x' }, size: { Small: 4 } });
    expect(c).toEqual({ all: 0, race: { Plant: 100 }, size: { Small: 4 } });
    expect(sanitizeCodex(null)).toEqual(emptyCodex());
    expect(codexIsEmpty(emptyCodex())).toBe(true);
  });
});

describe('codex ใน evaluate', () => {
  it('Codex +13% กับเป้า Plant/Large → ดาเมจ ×1.13 (ปัดเศษ)', () => {
    const a0 = { ...defaultAttacker(), mAtk: 1000, pAtk: 1000 };
    const plain = evaluate(a0, target('Plant', 'Large'), { kind: 'basic' });
    const withC = evaluate({ ...a0, codex }, target('Plant', 'Large'), { kind: 'basic' });
    expect(withC.perHit.avg / plain.perHit.avg).toBeCloseTo(1.13, 2);
    // เป้าเผ่าอื่น ได้แค่ all + ขนาด
    const other = evaluate({ ...a0, codex }, target('Undead', 'Large'), { kind: 'basic' });
    expect(other.perHit.avg / plain.perHit.avg).toBeCloseTo(1.08, 2);
  });
});
