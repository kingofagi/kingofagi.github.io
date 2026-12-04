/** M8: เครื่องคำนวณเสริม */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { perKillChance, dropPlan, moveSpeed, parseSpeedEffect, cropValue, cropIncome, smeltPlan, powerBalance, miningYield } from '../../src/engine/tools.ts';
import { loadList } from './data.ts';

const monsters = loadList('monsters') as any[];
const recipes = (loadList('recipes') as any[]).filter((r) => r.station === 'Smelting');
const smelt = JSON.parse(readFileSync('data/smelting-rules.json', 'utf8')).data;
const cropRules = JSON.parse(readFileSync('data/crop-rules.json', 'utf8')).data;
const elec = loadList('electricals' as any) as any[];

describe('ดรอป', () => {
  it('ต่อการฆ่า: Junk King Aurorite 10%/ช่อง, 2–6 ช่อง', () => {
    const jk = monsters.find((m) => m.name === 'Junk King');
    const p = perKillChance(10, jk.dropSlots);
    const want = 0.1 * (1 - 0.9 ** 2) + 0.2 * (1 - 0.9 ** 3) + 0.4 * (1 - 0.9 ** 4) + 0.2 * (1 - 0.9 ** 5) + 0.1 * (1 - 0.9 ** 6);
    expect(p).toBeCloseTo(want, 10);
    expect(perKillChance(10, [{ slots: 0, chancePct: 100 }])).toBe(0);
    expect(perKillChance(10, [])).toBe(0.1);
    expect(perKillChance(80, [{ slots: 1, chancePct: 100 }], 50)).toBe(1);
  });
  it('แผน + ค่าใช้จ่าย (สเปกข้อ 13: 1.45% × 7 ชิ้น)', () => {
    const d = dropPlan(0.0145, 7, { costPerTry: 10, currency: 'Lumen', rates: [{ name: 'Lumen', bahtPerUnit: 0.5 }], triesPerHour: 100 });
    expect(Math.round(d.mean)).toBe(483);
    const p50 = d.rows.find((r) => r.q === 0.5)!;
    expect(p50.cost).toBe(p50.tries * 10);
    expect(p50.baht).toBe(p50.tries * 5);
    expect(p50.hours).toBeCloseTo(p50.tries / 100, 9);
  });
});

describe('ความเร็วเดิน', () => {
  it('รวมแหล่ง + cap 32 + mount', () => {
    expect(parseSpeedEffect('Energizer Juice', '+2 Move Spd')).toEqual({ name: 'Energizer Juice', flat: 2 });
    expect(parseSpeedEffect('Snow', 'Move Speed -10%')).toEqual({ name: 'Snow', pct: -10 });
    expect(parseSpeedEffect('x', 'Damage +10%')).toBeNull();
    expect(moveSpeed(20, [{ name: 'a', flat: 2 }, { name: 'w', pct: -10 }]).value).toBeCloseTo(19.8, 9);
    const r = moveSpeed(30, [{ name: 'a', flat: 5 }]);
    expect(r).toMatchObject({ value: 32, lost: 3 });
    expect(moveSpeed(30, [{ name: 'm', flat: 44, mount: true }], true).value).toBe(74);
    expect(moveSpeed(30, [{ name: 'm', flat: 44, mount: true }], false).value).toBe(32);
  });
});

describe('พืช', () => {
  it('ราคาเฉลี่ยตามน้ำหนัก + กลายพันธุ์ จากตารางวิกิ', () => {
    const v0 = cropValue(10, cropRules.weights, cropRules.mutations, []);
    expect(v0.perUnitMin).toBe(10);
    expect(v0.weightMult).toBeGreaterThan(1);
    const v1 = cropValue(10, cropRules.weights, cropRules.mutations, ['Fire', 'Water']);
    expect(v1.mutationMult).toBeCloseTo(1.5, 9);
    expect(cropIncome({ perUnit: 10, harvestMin: 3, harvestMax: 5, growthHours: 1, growthMult: 1, plots: 2, regrows: true })).toEqual({ perHarvest: 80, hours: 1, perHour: 80 });
  });
});

describe('หลอมแร่', () => {
  it('Steel Ingot 16 อัน: มี Blower ครบเร็วกว่าไม่มี 2 เท่า, เชื้อเพลิงพอ', () => {
    const fast = smeltPlan('Steel Ingot', 16, recipes, smelt, { blowers: 4, fuel: 'Charcoal' });
    const slow = smeltPlan('Steel Ingot', 16, recipes, smelt, { blowers: 0, fuel: 'Charcoal' });
    expect(slow.wallHours).toBeCloseTo(fast.wallHours * 2, 9);
    expect(fast.fuelItems).toBe(Math.ceil(fast.crucibleHours / 1));
    expect(fast.raw.length).toBeGreaterThan(0);
  });
});

describe('ไฟฟ้า', () => {
  it('Solar กลางวัน + Battery สำรองกลางคืน', () => {
    const r = powerBalance({ devices: elec, counts: { 'Solar Panel': 2, Battery: 1, Blower: 2 }, dayHours: 6, nightHours: 6, solarEfficiency: 1, genRpm: 0, useHours: { Blower: 12 } });
    expect(r.dayGen).toBe(2 * 420 * 6);
    expect(r.use).toBe(2 * 60 * 12);
    expect(r.nightNeed).toBe(720);
    expect(r.batteryOk).toBe(true);
    const g = powerBalance({ devices: elec, counts: { Generator: 1 }, dayHours: 6, nightHours: 6, solarEfficiency: 1, genRpm: 48, useHours: {} });
    expect(g.dayGen + g.nightGen).toBe(55 * 12);
  });
});

describe('ขุดแร่', () => {
  it('โอกาส + โบนัส (Northern Lights +20%)', () => {
    const r = miningYield({ swingsPerMin: 30, baseChancePct: 5, bonusPct: [20], valuePerMineral: 10, hoursPerDay: 2 });
    expect(r.chancePct).toBeCloseTo(6, 9);
    expect(r.perHour).toBeCloseTo(108, 9);
    expect(r.valuePerDay).toBeCloseTo(2160, 9);
  });
});
