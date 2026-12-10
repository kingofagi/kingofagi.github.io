import { describe, expect, it } from 'vitest';
import { stoneEffects } from '../../src/lib/stone-text.ts';
import stones from '../../data/spirit-stones.json';

describe('stoneEffects', () => {
  it('Patch Hound แสดงทั้ง P.ATK +5 และดาเมจ vs Small +15%', () => {
    const ph = stones.items.find((s) => s.name === 'Patch Hound')!;
    expect(stoneEffects(ph as never)).toEqual(['P.ATK +5', 'ดาเมจ vs Small +15%']);
  });
  it('หินทุกก้อนมีความสามารถอย่างน้อย 1 อย่าง และไม่ทิ้งข้อมูลส่วนไหน', () => {
    for (const s of stones.items) {
      const n = s.passive.length + (s.vsRace ? 1 : 0) + (s.vsSize ? 1 : 0) + (s.grantsElement ? 1 : 0) + (s.proc ? 1 : 0);
      expect(stoneEffects(s as never).length, s.name).toBe(n);
      expect(n, s.name).toBeGreaterThan(0);
    }
  });
});
