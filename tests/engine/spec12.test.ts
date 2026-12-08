/**
 * Test Cases ตามสเปกหัวข้อ 12 — ต้องผ่านทั้งหมด
 * ข้อที่อิงข้อมูลเกม (5, 10, 11, 14, 2) อ่านจาก /data ที่ดึงจากวิกิ ไม่ฮาร์ดโค้ดค่าเกม
 */
import { describe, it, expect } from 'vitest';
import { shareRemoved, effectiveDefence, elementPct, stoneMultiplier } from '../../src/engine/defence.ts';
import { computeDamage, critMultiplier, totalDmgUp, castMultiplier } from '../../src/engine/damage.ts';
import { upgradedValue, rollPct, rarityOf, transmute } from '../../src/engine/gear.ts';
import { statRequiredFor } from '../../src/engine/skills.ts';
import { pointsFromLevel, totalStatPoints } from '../../src/engine/stats.ts';
import { nbMean, nbQuantile } from '../../src/engine/prob.ts';
import { loadList } from './data.ts';

const monsters = loadList('monsters');
const skills = loadList('skills');
const equipment = loadList('equipment');
const stones = loadList('spirit-stones');
const pets = loadList('pets');
const byName = <T extends { name: string }>(arr: T[], n: string) => {
  const x = arr.find((a) => a.name === n);
  if (!x) throw new Error(`ไม่พบ "${n}" ใน data`);
  return x;
};

describe('1. Defence curve', () => {
  const after = (def: number) => 1000 * (1 - shareRemoved(def));
  it.each([[60, 667], [120, 500], [240, 333], [480, 200], [1080, 100]])('def %i → %i จาก 1000', (def, want) => {
    expect(Math.round(after(def))).toBe(want);
  });
  it('cap 90%', () => { expect(shareRemoved(1080)).toBeCloseTo(0.9, 10); expect(shareRemoved(1e9)).toBe(0.9); });
  it('ใน pipeline ปัดลงทุกขั้น: def 60 → 666 (ตารางวิกิปัดเป็น 667)', () => {
    expect(computeDamage({ atk: 1000, damageType: 'physical', targetDef: 60 }).damage).toBe(666);
  });
});

describe('2. MDEF + Ign DEF (Queen Bakung)', () => {
  const qb = byName(monsters, 'Queen Bakung');
  it('WIS ของ Queen Bakung = 113 จากวิกิ', () => expect(qb.stats.WIS).toBe(113));
  it('Ign DEF 0% → ≈65.3%', () => {
    const def = effectiveDefence({ def: 0, mdef: qb.stats.WIS!, magic: true, ignDefPct: 0 });
    expect(def).toBe(226);
    expect(shareRemoved(def)).toBeCloseTo(226 / 346, 10);
    expect(shareRemoved(def) * 100).toBeCloseTo(65.3, 1);
  });
  it('Ign DEF 70% → def 67.8 → ≈36.1%', () => {
    const def = effectiveDefence({ def: 0, mdef: 113, magic: true, ignDefPct: 70 });
    expect(def).toBeCloseTo(67.8, 10);
    expect(shareRemoved(def) * 100).toBeCloseTo(36.1, 1);
  });
  it('Ign DEF เกิน 70 ถูก cap', () => expect(effectiveDefence({ def: 0, mdef: 113, magic: true, ignDefPct: 100 })).toBeCloseTo(67.8, 10));
});

describe('3. ธาตุ', () => {
  it.each([['Water', 'Fire', 150], ['Water', 'Water', 25], ['Holy', 'Holy', 0], ['Poison', 'Undead', -25]] as const)('%s→%s = %i', (a, d, v) => {
    expect(elementPct(a, d)).toBe(v);
  });
  it('Holy→Holy = 0 ไม่ใช้ดาเมจขั้นต่ำ', () => {
    expect(computeDamage({ atk: 500, damageType: 'magic', attackElement: 'Holy', defenceElement: 'Holy' }).damage).toBe(0);
  });
  it('Poison→Undead เป็นฮีล (ติดลบ) ไม่ใช้ขั้นต่ำ', () => {
    const r = computeDamage({ atk: 500, damageType: 'magic', attackElement: 'Poison', defenceElement: 'Undead' });
    expect(r.heal).toBe(true);
    expect(r.damage).toBeLessThan(0);
  });
  it('ดาเมจน้อยมากแต่ธาตุปกติ → ขั้นต่ำ 1', () => {
    expect(computeDamage({ atk: 1, damageType: 'physical', targetDef: 5000 }).damage).toBe(1);
  });
});

describe('4. Upgrade', () => {
  it('M.ATK 80 ที่ +10 → 160', () => expect(upgradedValue('M.ATK', 80, 10)).toBe(160));
  it('Magic Damage (ชื่อในวิกิ) ก็คูณเหมือนกัน', () => expect(upgradedValue('Magic Damage', 80, 10)).toBe(160));
  it('Cast Spd +0.18 ที่ +10 → ยัง +0.18', () => expect(upgradedValue('Cast Spd', 0.18, 10)).toBe(0.18));
  it('Cast Speed (ชื่อยาว) ไม่คูณ', () => expect(upgradedValue('Cast Speed', 0.18, 10)).toBe(0.18));
});

describe('5. Transmute Electrum Orrery +10 → Behemoth Staff +10', () => {
  const eo = byName(equipment, 'Electrum Orrery');
  const bs = byName(equipment, 'Behemoth Staff');
  const r = transmute({
    oldRanges: eo.stats, newRanges: bs.stats, upgradeLevel: 10, form: 'Behemoth', kind: 'weapon',
    shown: { 'Magic Damage': 160, 'Damage Up': 36, 'Max MP': 236, 'MP Regen': 18 },
  });
  const want: [string, number, number][] = [['Magic Damage', 192, 1], ['Damage Up', 43, 1], ['Max MP', 283, 1], ['MP Regen', 21.7, 0.15]];
  it.each(want)('%s ≈ %d', (stat, v, tol) => {
    expect(r.stats[stat], `ไม่พบ ${stat} ในเรนจ์ของไอเท็ม (ดู data/equipment.json)`).toBeDefined();
    expect(Math.abs(r.stats[stat].after - v)).toBeLessThanOrEqual(tol);
  });
  // สเปกระบุ P.ATK 76 → 91 แต่วิกิ (ธ.ค. 2026) ไม่มี Physical Damage ในเรนจ์ของ Electrum Orrery/Behemoth Staff
  // → คำนวณจากข้อมูลไม่ได้ (ห้ามเดา) — ถ้าวิกิเพิ่มเรนจ์เมื่อไหร่ test นี้จะตรวจค่าให้อัตโนมัติ
  it('Physical Damage 76 → ≈91 (เฉพาะเมื่อวิกิมีเรนจ์)', () => {
    const has = eo.stats.some((x) => x.stat === 'Physical Damage') && bs.stats.some((x) => x.stat === 'Physical Damage');
    const r2 = transmute({ oldRanges: eo.stats, newRanges: bs.stats, upgradeLevel: 10, form: 'Behemoth', kind: 'weapon', shown: { 'Physical Damage': 76 } });
    if (has) expect(Math.abs(r2.stats['Physical Damage'].after - 91)).toBeLessThanOrEqual(1);
    else expect(r2.stats['Physical Damage']).toBeUndefined();
  });
  it('สูตรเดียวกันใช้กับ P.ATK เมื่อมีเรนจ์ (เรนจ์สมมติ ×1.2 ตามสัดส่วนสเตตัสอื่น)', () => {
    const r3 = transmute({ oldRanges: [{ stat: 'P.ATK', min: 30, max: 60 }], newRanges: [{ stat: 'P.ATK', min: 36, max: 72 }], upgradeLevel: 10, form: 'Behemoth', kind: 'weapon', shown: { 'P.ATK': 76 } });
    expect(r3.stats['P.ATK'].after).toBeCloseTo(91.2, 6);
  });
  it('โบนัสร่าง PvE Dmg +20% ไม่ถูกคูณ', () => expect(r.formBonus).toEqual({ 'PvE Dmg': 20 }));
});

describe('6. Roll %', () => {
  const eo = byName(equipment, 'Electrum Orrery');
  const md = eo.stats.find((s) => s.stat === 'Magic Damage')!;
  it('เรนจ์ M.ATK จากวิกิ = 68–136', () => expect([md.min, md.max]).toEqual([68, 136]));
  it('126 → ≈85.3% → Legendary', () => {
    const p = rollPct(126, md.min, md.max)!;
    expect(p).toBeCloseTo(85.3, 1);
    expect(rarityOf(p)).toBe('Legendary');
  });
  it('ขอบ rarity', () => {
    expect(rarityOf(0)).toBe('Common'); expect(rarityOf(19.99)).toBe('Common'); expect(rarityOf(20)).toBe('Uncommon');
    expect(rarityOf(80)).toBe('Legendary'); expect(rarityOf(100)).toBe('Legendary'); expect(rarityOf(null)).toBeNull();
    expect(rollPct(5, 5, 5)).toBeNull();
  });
});

describe('7. คริเฉลี่ย', () => {
  it('Crit Rate 44%, Crit Dmg 206% → 1.4664', () => expect(critMultiplier(44, 206)).toBeCloseTo(1.4664, 10));
  it('เกิน cap ถูกตัด (85%/300%)', () => expect(critMultiplier(100, 400)).toBeCloseTo(1 + 0.85 * 2, 10));
});

describe('8. Dmg Up cap', () => {
  it('96 + 54 → 150', () => expect(totalDmgUp(96, 54)).toEqual({ value: 150, lost: 0 }));
  it('96 + 80 → 150 (เสีย 26)', () => expect(totalDmgUp(96, 80)).toEqual({ value: 150, lost: 26 }));
});

describe('9. สกิล requirement', () => {
  it('Critical Mastery Lv24 → DEX 72', () => expect(statRequiredFor(24)).toBe(72));
  it('Aqua Bloom Lv18 → INT 54', () => expect(statRequiredFor(18)).toBe(54));
  it('ตรงกับตารางวิกิ', () => {
    const cm = byName(skills, 'Critical Mastery'), ab = byName(skills, 'Aqua Bloom');
    expect(cm.scalingStat).toBe('DEX'); expect(ab.scalingStat).toBe('INT');
    expect(cm.levels.find((l) => l.level === 24)!.statRequired).toBe(72);
    expect(ab.levels.find((l) => l.level === 18)!.statRequired).toBe(54);
    for (const s of skills) for (const l of s.levels) if (l.statRequired != null) expect(l.statRequired, `${s.name} Lv${l.level}`).toBe(statRequiredFor(l.level));
  });
});

describe('10. Meteor Shower Lv18', () => {
  const ms = byName(skills, 'Meteor Shower');
  const l18 = ms.levels.find((l) => l.level === 18)!;
  it('ข้อมูลวิกิ: damage 384%, 21 ลูก', () => { expect(l18.damagePct).toBe(384); expect(l18.projectiles).toBe(21); });
  it('→ 80.64 × M.ATK ต่อการร่าย', () => expect(castMultiplier(l18.damagePct!, l18.projectiles!)).toBe(80.64));
});

describe('11. หินเผ่า × ขนาด', () => {
  const qb = byName(monsters, 'Queen Bakung');
  const sage = byName(stones, 'Sagefrog'), spl = byName(stones, 'Splinter');
  it('ข้อมูลวิกิ: Sagefrog = Demon +20%, Splinter = Large +20%, Queen Bakung = Demon/Large', () => {
    expect(sage.vsRace).toEqual({ race: 'Demon', pct: 20 }); expect(spl.vsSize).toEqual({ size: 'Large', pct: 20 });
    expect(qb.race).toBe('Demon'); expect(qb.size).toBe('Large');
  });
  it('Sagefrog + Splinter → ×1.44', () => {
    expect(stoneMultiplier({ stones: [sage, spl], targetRace: qb.race, targetSize: qb.size }).total).toBeCloseTo(1.44, 10);
  });
  it('Splinter ×2 → ×1.40', () => {
    expect(stoneMultiplier({ stones: [spl, spl], targetRace: qb.race, targetSize: qb.size }).total).toBeCloseTo(1.4, 10);
  });
  it('Size DMG จากอาหารตันที่ 50% แล้วบวกกับหินขนาด', () => {
    expect(stoneMultiplier({ stones: [spl], targetSize: 'Large', foodSizePct: 80 }).size).toBeCloseTo(1.7, 10);
  });
});

describe('12. Stat points', () => {
  it('เลเวล 42 → 123 แต้มจากเลเวล', () => expect(pointsFromLevel(42)).toBe(123));
  it('รวมแต้มเริ่มต้นเผ่า', () => expect(totalStatPoints(42, { STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 3, WIS: 3 })).toBe(133));
  it('เลเวล 1 → 0', () => expect(pointsFromLevel(1)).toBe(0));
});

describe('13. Negative binomial', () => {
  it('1.45% ต้องการ 7 ชิ้น → เฉลี่ย ~483', () => expect(Math.round(nbMean(0.0145, 7))).toBe(483));
  it('50% ~460', () => expect(Math.abs(nbQuantile(0.5, 0.0145, 7) - 460)).toBeLessThanOrEqual(3));
  it('90% ~725', () => expect(Math.abs(nbQuantile(0.9, 0.0145, 7) - 725)).toBeLessThanOrEqual(3));
  it('ค่าขอบ', () => { expect(nbQuantile(0.5, 0, 1)).toBe(Infinity); expect(nbQuantile(0.9, 1, 3)).toBe(3); });
});

describe('14. สัตว์เลี้ยง Lv20', () => {
  it('Snowcracker Lv20 → Pierce +20%', () => {
    const p = byName(pets, 'Snowcracker');
    expect(p.bonusStat).toBe('Pierce');
    expect(p.bonusTable.find((r) => r.level === 20)!.value).toBe(20);
  });
  it('Biker Cow Lv20 → Move Speed +3.99', () => {
    const p = byName(pets, 'Biker Cow');
    expect(p.bonusStat).toMatch(/Move Speed/i);
    expect(p.bonusTable.find((r) => r.level === 20)!.value).toBe(3.99);
  });
  it('สัตว์เลี้ยงทุกตัว: bonuses ครบ 20 เลเวลทุกค่า, ค่าแรกตรงกับ bonusStat', () => {
    for (const p of pets as any[]) {
      expect(p.bonuses?.length, p.name).toBeGreaterThan(0);
      expect(p.bonuses[0].stat, p.name).toBe(p.bonusStat);
      for (const b of p.bonuses) expect(b.table.filter((r: any) => r.value != null).length, `${p.name} ${b.stat}`).toBe(20);
    }
  });
  it('Bandit Chick Lv20 → Crit Rate +5.01 และ Crit Dmg +20.01 (เดิมขาด Crit Dmg)', async () => {
    const { computeBuild } = await import('../../src/engine/build-stats.ts');
    const z = { STR: 0, AGI: 0, VIT: 0, INT: 0, DEX: 0, WIS: 0 } as never;
    const race = { STR: 10, AGI: 10, VIT: 10, INT: 10, DEX: 10, WIS: 10 } as never;
    const d = { items: [], stones: [], pets: pets as never, mounts: [], titles: [] };
    const base = computeBuild({ race, level: 10, alloc: z, gear: {} }, d);
    const withPet = computeBuild({ race, level: 10, alloc: z, gear: {}, pet: { name: 'Bandit Chick', level: 20 } }, d);
    expect(withPet.derived['Crit Rate'].value - base.derived['Crit Rate'].value).toBeCloseTo(5.01, 2);
    expect(withPet.derived['Crit Dmg'].value - base.derived['Crit Dmg'].value).toBeCloseTo(20.01, 2);
    // ตัวที่ให้สเตตัสหลัก: Clawsader = Block 10% + VIT +10
    const cs = computeBuild({ race, level: 10, alloc: z, gear: {}, pet: { name: 'Clawsader', level: 20 } }, d);
    expect(cs.bonusPoints.VIT).toBe(10);
    expect(cs.derived.Block.value - base.derived.Block.value).toBeCloseTo(10, 2);
  });
});
