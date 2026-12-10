import { describe, expect, it } from 'vitest';
import { expectedOf, expectedSlots, simulate, slotChance, craftChance, craftsFor, chanceWithin, rarityFloor, statChance, type CraftStat } from '../../src/engine/craft.ts';

const stats: CraftStat[] = [
  { stat: 'Physical Damage', min: 73.2, max: 146, type: 'Primary', chance: 'Always' },
  { stat: 'Crit Rate', min: 12, max: 24, type: 'Secondary', chance: '20%' },
  { stat: 'Max MP', min: 72, max: 144, type: 'Secondary', chance: '40%' },
];
describe('craft', () => {
  it('slot chance', () => { expect(slotChance(0)).toBe(1); expect(slotChance(1)).toBeCloseTo(0.11); expect(slotChance(2)).toBeCloseTo(0.01); });
  it('expected + simulate', () => {
    const e = expectedOf(stats, 100);
    expect(e[1].appear).toBeCloseTo(20);
    expect(e[1].byRarity!.Legendary).toBeCloseTo(4);
    expect(expectedSlots(100)[1]).toBeCloseTo(10);
    let x = 0; const rng = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
    const ps = simulate(stats, { 'Crit Rate': 'has' }, 0, 2000, rng);
    const hit = ps.filter((p) => p.ok).length / 2000;
    expect(hit).toBeGreaterThan(0.15); expect(hit).toBeLessThan(0.25);
  });
  it('rarity floors', () => { expect(rarityFloor('Common')).toBe(0); expect(rarityFloor('Epic')).toBe(60); expect(rarityFloor('Legendary')).toBe(80); });
  it('stat chance', () => {
    expect(statChance(stats[1], 'has')).toBeCloseTo(0.2);
    expect(statChance(stats[1], 80)).toBeCloseTo(0.04);
    expect(statChance(stats[0], 80)).toBeCloseTo(0.2);
    expect(statChance(stats[2], 'any')).toBe(1);
  });
  it('combined + crafts', () => {
    const p = craftChance(stats, { 'Physical Damage': 80, 'Crit Rate': 'has' });
    expect(p).toBeCloseTo(0.04);
    expect(craftsFor(p, 0.5)).toBe(17);
    expect(craftsFor(1, 0.9)).toBe(1);
    expect(craftsFor(0, 0.9)).toBe(Infinity);
    expect(chanceWithin(p, 17)).toBeGreaterThanOrEqual(0.5);
  });
});
