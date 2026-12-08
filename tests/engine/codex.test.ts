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
    expect(c).toEqual({ all: 0, race: { Plant: 100 }, size: { Small: 4 }, tiers: {} });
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

describe('Codex ตามมอน (tiers)', () => {
  it('ตารางครบตามวิกิ: 31 ตัว, ทุกตัวมี 3 ขั้น, Normal 21 / Elite 5 / MiniBoss 4 / Boss 1', async () => {
    const { CODEX_TABLE } = await import('../../src/engine/codex.ts');
    expect(CODEX_TABLE.length).toBe(31);
    expect(CODEX_TABLE.every((e) => e.steps.length === 3)).toBe(true);
    const n = (c: string) => CODEX_TABLE.filter((e) => e.category === c).length;
    expect([n('Normal'), n('Elite'), n('MiniBoss'), n('Boss')]).toEqual([21, 5, 4, 1]);
  });
  it('ตาราง codex-table.ts ตรงกับ data/monsters.json (ถ้าไม่ตรง: npx tsx scripts/scrape/codex-table.ts)', async () => {
    const { readFileSync } = await import('node:fs');
    const { codexTableSource } = await import('../../scripts/scrape/codex-table.ts');
    const items = JSON.parse(readFileSync('data/monsters.json', 'utf8')).items;
    expect(readFileSync('src/engine/codex-table.ts', 'utf8').replace(/\r\n/g, '\n')).toBe(codexTableSource(items));
  });
  it('ขั้นแทนที่กัน ไม่บวกซ้อน · มอนต่างตัวบวกกัน', () => {
    const c = { ...emptyCodex(), tiers: { 'Junk King': 3, Lycaros: 2, Duskcap: 3, Mosscap: 1, 'Critter Goblin': 2 } };
    expect(codexPctFor(c, 'Brute', 'Large')).toBe(3 + 2); // all: Junk King MAX 3 + Lycaros ขั้น 2 = 2
    expect(codexPctFor(c, 'Plant', 'Small')).toBe(5 + 5 + 1 + 2);
  });
  it('รวมกับค่าที่กรอกเอง', () => {
    expect(codexPctFor({ all: 2, race: {}, size: {}, tiers: { Lycaros: 3 } }, null, null)).toBe(5);
  });
  it('โบนัสสเตตัส: Parasol MAX = Block +3, Ghostfrog = P.Dmg Taken −5', async () => {
    const { codexTotals } = await import('../../src/engine/codex.ts');
    const t = codexTotals({ ...emptyCodex(), tiers: { Parasol: 3, Ghostfrog: 3, Rootlash: 1 } });
    expect(t.stats).toEqual({ Block: 3, 'P.Dmg Taken': -5, DEF: 1 });
  });
  it('sanitize: ตัดมอนที่ไม่มี / ขั้นเกิน / ค่าเสีย', () => {
    const c = sanitizeCodex({ all: 0, tiers: { Parasol: 9, Fake: 2, Lilac: 'x', Spigot: 0, Nocturne: 1.7 } });
    expect(c.tiers).toEqual({ Parasol: 3, Nocturne: 1 });
    expect(codexIsEmpty(c)).toBe(false);
  });
});

describe('Codex สเตตัสเข้า computeBuild', () => {
  it('Block +3, Crit Rate +3, DEF +5% (ของค่ารวม)', async () => {
    const { computeBuild } = await import('../../src/engine/build-stats.ts');
    const z = { STR: 0, AGI: 0, VIT: 0, INT: 0, DEX: 0, WIS: 0 } as never;
    const race = { STR: 10, AGI: 10, VIT: 10, INT: 10, DEX: 10, WIS: 10 } as never;
    const d = { items: [], stones: [], pets: [], mounts: [], titles: [] };
    const base = computeBuild({ race, level: 10, alloc: z, gear: {} }, d);
    const withC = computeBuild({ race, level: 10, alloc: z, gear: {}, codex: { ...emptyCodex(), tiers: { Parasol: 3, Clinker: 3, Rootlash: 3, 'Queen Bakung': 2 } } }, d);
    expect(withC.derived.Block.value - base.derived.Block.value).toBeCloseTo(3, 5);
    expect(withC.derived['Crit Rate'].value - base.derived['Crit Rate'].value).toBeCloseTo(3, 5);
    expect(withC.derived.DEF.value).toBeCloseTo(base.derived.DEF.value * 1.05, 1);
    expect(withC.other.find((o) => o.name === 'CC Resist')?.value).toBe(2);
  });
});
