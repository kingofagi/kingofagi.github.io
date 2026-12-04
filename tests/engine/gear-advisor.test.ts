/** M6: จำลองตีบวก / แตกวัตถุดิบ / Identify — ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { simulateUpgrade, successPct, riskOf, breakdown, identifyOdds, identifyExpected, rarityOfIdentify, type UpgradeRules } from '../../src/engine/gear-advisor.ts';
import { loadList } from './data.ts';

const up = JSON.parse(readFileSync('data/upgrade.json', 'utf8')).data;
const rules: UpgradeRules = { levels: up.levels, downChance: up.downChance };
const idf = JSON.parse(readFileSync('data/identify.json', 'utf8')).data;
const recipes = loadList('recipes') as any[];

describe('upgrade rules จากวิกิ', () => {
  it('ความเสี่ยง + โอกาส', () => {
    expect(up.levels.map((l: any) => riskOf(l.risk))).toEqual(['safe', 'safe', 'safe', 'safe', 'safe', 'safe', 'drop', 'drop', 'break', 'break']);
    expect(rules.downChance).toEqual({ Solite: 70, Lumite: 60, Aurorite: 50 });
    expect(successPct(up.levels[9], 'Aurorite', { erenna: true, northernLights: true })).toBe(50);
    expect(successPct(up.levels[0], 'Solite', { erenna: true })).toBe(100);
  });
});

describe('simulateUpgrade', () => {
  it('+0 → +5 ด้วย Aurorite: ปลอดภัย สำเร็จ 100%, หินคาดหมาย = Σ หิน/โอกาส', () => {
    const r = simulateUpgrade(rules, 0, 5, 'Aurorite');
    expect(r.successProb).toBeCloseTo(1, 9);
    expect(r.expectedStones).toBeCloseTo(1 + 2 + 3 + 4 / 0.95 + 5 / 0.85, 6);
    expect(r.expectedAttempts).toBeCloseTo(3 + 1 / 0.95 + 1 / 0.85, 6);
  });
  it('Monte Carlo ใกล้ค่าคาดหมาย (ช่วงไม่แตก)', () => {
    const r = simulateUpgrade(rules, 0, 6, 'Solite', {}, 20000, 7);
    expect(r.stonesP50).toBeGreaterThan(0);
    expect(r.stonesP90).toBeGreaterThanOrEqual(r.stonesP50);
    expect(r.expectedStones).toBeGreaterThan(21); // อย่างน้อยเท่ากับสำเร็จทุกครั้ง 1+…+6
  });
  it('+5 → +10 ด้วย Solite: มีโอกาสแตก, Aurorite ปลอดภัยกว่า', () => {
    const s = simulateUpgrade(rules, 5, 10, 'Solite'), a = simulateUpgrade(rules, 5, 10, 'Aurorite');
    expect(s.breakProb).toBeGreaterThan(0.5);
    expect(a.successProb).toBeGreaterThan(s.successProb);
    expect(s.successProb + s.breakProb).toBeCloseTo(1, 9);
  });
  it('ลดระดับต่ำกว่าจุดเริ่มได้ (+7 → +8 พลาดตกไป +6)', () => {
    const r = simulateUpgrade(rules, 7, 8, 'Solite');
    expect(r.successProb).toBeCloseTo(1, 6);
    expect(r.expectedStones).toBeGreaterThan(8 / 0.2); // ต้องเสียหินตีกลับจาก +6 ด้วย
  });
  it('ของติดดาวตีระดับที่แตกได้ไม่ได้ / ค่าขอบ', () => {
    expect(simulateUpgrade(rules, 8, 9, 'Solite', { starred: true }).blockedByStar).toBe(true);
    expect(simulateUpgrade(rules, 10, 10, 'Solite').successProb).toBe(1);
    expect(simulateUpgrade(rules, 12, -3, 'Solite').to).toBe(10);
  });
});

describe('breakdown', () => {
  it('Wraith Heart ×6 → Stone/Core + ชั่วโมงหลอม', () => {
    const r = breakdown('Wraith Heart', 6, recipes);
    expect(r.raw.get('Wraith Stone')).toBe(6 * 2 * 2 * 8);
    expect(r.raw.get('Wraith Core')).toBe(6 * 2 * 4);
    expect(r.raw.get('Wraith Crystal')).toBe(6 * 2);
    expect(r.steps.get('Wraith Heart')).toMatchObject({ qty: 6, hours: 48 });
    expect(r.steps.get('Wraith Gem')!.hours).toBe(12 * 4);
  });
  it('ของที่ไม่มีสูตร = วัตถุดิบดิบ', () => expect(breakdown('Wood', 5, recipes).raw.get('Wood')).toBe(5));
});

describe('identify', () => {
  it('โอกาส/จำนวนแว่น', () => {
    const o = identifyOdds(idf, 'DEF', 'Legendary');
    expect(o.p).toBeCloseTo(0.0833 * 0.01, 6);
    expect(o.mean).toBeCloseTo(1 / (0.0833 * 0.01), 0);
    expect(o.p90).toBeGreaterThan(o.p50);
    expect(identifyOdds(idf, 'Nope', 'Common').mean).toBe(Infinity);
  });
  it('ค่าเฉลี่ย / ระดับของค่า', () => {
    expect(identifyExpected(idf, () => 1)).toBeCloseTo(1, 2);
    expect(rarityOfIdentify(idf, 'Atk Spd', 0.035)).toBe('Legendary');
    expect(rarityOfIdentify(idf, 'Atk Spd', 0.012)).toBe('Common');
  });
});
