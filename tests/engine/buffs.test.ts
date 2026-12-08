/** บัฟอาหาร + สกิลบัฟ — ใช้ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import { computeBuild, parseBuffEffect, type BuildData } from '../../src/engine/build-stats.ts';
import { attackerFromStats } from '../../src/engine/planner.ts';
import { encodeWebBuild, decodeWebBuild } from '../../src/engine/build-share.ts';
import { emptyStats } from '../../src/engine/stats.ts';
import { loadList } from './data.ts';

const skills = loadList('skills') as any[];
const data: BuildData = {
  items: loadList('equipment') as any, stones: loadList('spirit-stones') as any, pets: loadList('pets') as any,
  mounts: loadList('mounts') as any, titles: loadList('titles') as any,
  buffFoods: loadList('buff-foods') as any,
  buffSkills: skills.filter((s) => s.levels.some((l: any) => 'Buff' in l.extra || 'Stat Bonus' in l.extra)),
};
const race = { STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 3, WIS: 3 };
const base = (over: any = {}) => ({ race, level: 50, alloc: { ...emptyStats(), INT: 60, DEX: 20 }, gear: {}, ...over });

describe('parseBuffEffect', () => {
  it('แยกค่า/สเตตัส', () => {
    expect(parseBuffEffect('+30 M.ATK')).toEqual({ stat: 'M.ATK', value: 30 });
    expect(parseBuffEffect('+10% Crit Rate')).toEqual({ stat: 'Crit Rate', value: 10 });
    expect(parseBuffEffect('+0.3x Atk Spd')).toEqual({ stat: 'Atk Spd', value: 0.3 });
    expect(parseBuffEffect('ข้อความแปลก')).toBeNull();
  });
});

describe('บัฟใน computeBuild', () => {
  const plain = computeBuild(base(), data);
  it('ไม่มีบัฟ = เท่าเดิม', () => {
    const r = computeBuild(base({ buffs: { foods: [], skills: {} } }), data);
    expect(r.derived['M.ATK'].value).toBe(plain.derived['M.ATK'].value);
    expect(r.derived['Dmg Up'].value).toBe(plain.derived['Dmg Up'].value); expect(r.buffs).toEqual([]);
  });
  it('Berry Cheesecake: M.ATK +30, Crit Rate +10, Crit Dmg +20, Ign DEF +5', () => {
    const r = computeBuild(base({ buffs: { foods: ['Berry Cheesecake'], skills: {} } }), data);
    expect(r.derived['M.ATK'].value).toBe(plain.derived['M.ATK'].value + 30);
    expect(r.derived['Crit Rate'].value).toBeCloseTo(plain.derived['Crit Rate'].value + 10, 6);
    expect(r.derived['Crit Dmg'].value).toBeCloseTo(plain.derived['Crit Dmg'].value + 20, 6);
    expect(r.derived['Ign DEF'].value).toBeCloseTo(plain.derived['Ign DEF'].value + 5, 6);
  });
  it('Nectar Pie: Dmg Up +25 และ Size DMG ไปที่ foodSizePct', () => {
    const r = computeBuild(base({ buffs: { foods: ['Nectar Pie'], skills: {} } }), data);
    expect(r.derived['Dmg Up'].value).toBeCloseTo(plain.derived['Dmg Up'].value + 25, 6);
    expect(r.foodSizePct).toBe(10);
    expect(attackerFromStats(r).foodSizePct).toBe(10);
  });
  it('อาหารที่ไม่รู้จัก = ข้าม ไม่พัง', () => {
    const r = computeBuild(base({ buffs: { foods: ['ไม่มีอยู่จริง'], skills: {} } }), data);
    expect(r.derived['M.ATK'].value).toBe(plain.derived['M.ATK'].value);
  });
  it('Battle Cry Lv24 = Dmg Up +30% (ช่องเดียวกับ Dmg Up ของของใส่)', () => {
    const r = computeBuild(base({ buffs: { foods: [], skills: { 'Battle Cry': { level: 24 } } } }), data);
    expect(r.derived['Dmg Up'].value - plain.derived['Dmg Up'].value).toBeCloseTo(30, 6);
    expect(attackerFromStats(r).dmgUp).toBeCloseTo(plain.derived['Dmg Up'].value + 30, 6);
    expect(attackerFromStats(r).buffPct).toBe(0);
  });
  it('แก้ค่าเอง (override) มาก่อนตารางวิกิ · เลเวล 0 = ปิด', () => {
    const up = (sk: any) => computeBuild(base({ buffs: { foods: [], skills: sk } }), data).derived['Dmg Up'].value - plain.derived['Dmg Up'].value;
    expect(up({ 'Battle Cry': { level: 24, override: 12 } })).toBeCloseTo(12, 6);
    expect(up({ 'Battle Cry': { level: 0 } })).toBe(0);
  });
  it('Enchant Weapon Lv24 = Dmg Up +54% (ไม่เพิ่ม ATK) · รวมกับ Battle Cry · Iron Wall Lv24 = DEF/MDEF +54', () => {
    const r = computeBuild(base({ buffs: { foods: [], skills: { 'Enchant Weapon': { level: 24 }, 'Iron Wall': { level: 24 } } } }), data);
    expect(r.derived['Dmg Up'].value - plain.derived['Dmg Up'].value).toBeCloseTo(54, 6);
    expect(r.derived['M.ATK'].value).toBe(plain.derived['M.ATK'].value);
    expect(r.derived.DEF.value).toBe(plain.derived.DEF.value + 54);
    expect(computeBuild(base({ buffs: { foods: [], skills: { 'Enchant Weapon': { level: 24 }, 'Battle Cry': { level: 24 } } } }), data).derived['Dmg Up'].value - plain.derived['Dmg Up'].value).toBeCloseTo(84, 6);
  });
  it('Bless Lv24 = สเตตัสหลักทุกตัว +25 (ไม่นับเป็นแต้มถาวร)', () => {
    const r = computeBuild(base({ buffs: { foods: [], skills: { Bless: { level: 24 } } } }), data);
    expect(r.bonusPoints.INT).toBe(plain.bonusPoints.INT + 25);
    expect(r.permanent.INT).toBe(plain.permanent.INT);
    expect(r.derived['M.ATK'].value).toBeGreaterThan(plain.derived['M.ATK'].value);
  });
  it('Dmg Up รวมบัฟเกิน cap 150 → ตัดที่ cap และบอกส่วนที่เสีย', () => {
    const r = computeBuild(base({ buffs: { foods: ['Power Roast'], skills: { 'Battle Cry': { level: 24, override: 140 } } } }), data);
    expect(r.derived['Dmg Up'].value).toBe(150);
    expect(r.derived['Dmg Up'].lost).toBeGreaterThan(0);
  });
});

describe('แชร์ build พร้อมบัฟ', () => {
  it('encode → decode ได้บัฟเดิม', () => {
    const w: any = { name: 'x', race: 'Human', job: 'Enchanter', level: 50, alloc: { ...emptyStats(), INT: 10 }, gear: {}, pet: null, mount: '', title: '', skillLevels: {}, target: '__dummy',
      buffs: { foods: ['Lucky Pie', 'Iron Stew'], skills: { 'Battle Cry': { level: 20, override: null }, Bless: { level: 5, override: 7.5 } } } };
    const code = encodeWebBuild(w, emptyStats());
    const r: any = decodeWebBuild(code, () => emptyStats());
    expect(r.ok).toBe(true);
    expect(r.build.buffs.foods).toEqual(['Lucky Pie', 'Iron Stew']);
    expect(r.build.buffs.skills['Battle Cry']).toEqual({ level: 20, override: null });
    expect(r.build.buffs.skills.Bless).toEqual({ level: 5, override: 7.5 });
  });
});
