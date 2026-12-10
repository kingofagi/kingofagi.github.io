/** รวมสเตตัสจากของใส่ — ใช้ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import { computeBuild, toBonus, weaponTypeOf, formOf, compareHit, skillRequirementIssues, stoneCategoryFor, type BuildData } from '../../src/engine/build-stats.ts';
import { emptyStats } from '../../src/engine/stats.ts';
import { loadList } from './data.ts';

const data: BuildData = {
  items: loadList('equipment') as any, stones: loadList('spirit-stones') as any, pets: loadList('pets') as any,
  mounts: loadList('mounts') as any, titles: loadList('titles') as any,
};
const race = { STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 3, WIS: 3 };
const base = (over: any = {}) => ({ race, level: 50, alloc: { ...emptyStats(), INT: 60, DEX: 20 }, gear: {}, ...over });

describe('toBonus', () => {
  it('แปลงชื่อวิกิ', () => {
    expect(toBonus('Magic Damage', 80)).toMatchObject({ key: 'M.ATK', asPct: false });
    expect(toBonus('Damage Bonus', 18, '%')).toMatchObject({ key: 'Dmg Up', asPct: false });
    expect(toBonus('Max HP', 10, '+10%')).toMatchObject({ key: 'Max HP', asPct: true });
    expect(toBonus('int', 3)).toMatchObject({ key: 'INT' });
    expect(toBonus('Extra Bag Slots', 15).key).toBeNull();
  });
  it('ชนิดอาวุธ / ร่าง / หมวดหิน', () => {
    expect(weaponTypeOf({ weaponType: 'Staff', handType: 'Two handed (2H)' })).toBe('2H Staff');
    expect(formOf('Behemoth Staff')).toBe('Behemoth'); expect(formOf('Electrum Orrery')).toBeNull();
    expect(stoneCategoryFor('Main Hand')).toBe('Weapon'); expect(stoneCategoryFor('Upper Headgear')).toBe('Head'); expect(stoneCategoryFor('Feet')).toBeNull();
  });
});

describe('computeBuild', () => {
  it('ไม่มีของ = สเตตัสจากแต้มอย่างเดียว', () => {
    const r = computeBuild(base(), data);
    expect(r.permanent.INT).toBe(63);
    expect(r.derived['M.ATK'].value).toBe(63 * 2 + 3);
    expect(r.points.total).toBe(147 + 10);
  });
  it('Electrum Orrery +10 ตามสเปก 12.5 → M.ATK +160, Dmg Up 36, Cast Spd +0.3 ไม่คูณ', () => {
    const r = computeBuild(base({ gear: { 'Main Hand': { item: 'Electrum Orrery', upgrade: 10, shown: { 'Magic Damage': 160, 'Damage Bonus': 36, 'Max MP': 236, 'MP Regen': 18 }, initialSlots: 0, stones: [] } } }), data);
    expect(r.derived['M.ATK'].value).toBe(129 + 160);
    expect(r.derived['Dmg Up'].value).toBe(36);
    expect(r.derived['Cast Spd'].value).toBeCloseTo(1 * (1 + 0.02 * 21) + 0.3, 10);
    expect(r.derived['Atk Spd'].value).toBeCloseTo(1.5 * (1 + 0.008 * 1) - 0.03, 10);
    const piece = r.pieces[0];
    expect(piece.stats.find((s) => s.stat === 'Magic Damage')!.base).toBe(80);
    expect(r.weaponType).toBe('2H Staff');
    expect(r.warnings).toEqual([]); // INT 63 ≥ 47
  });
  it('Secondary ที่ไม่กรอก = ไม่มีค่านั้น · INT ไม่ถึง → เตือน', () => {
    const r = computeBuild(base({ alloc: emptyStats(), gear: { 'Main Hand': { item: 'Electrum Orrery', upgrade: 0, shown: {}, initialSlots: 0, stones: [] } } }), data);
    expect(r.pieces[0].stats.map((s) => s.stat)).not.toContain('Max MP');
    expect(r.warnings.some((w) => /INT 47/.test(w))).toBe(true);
  });
  it('ค่านอกเรนจ์ → เตือนให้ตรวจระดับตีบวก', () => {
    const r = computeBuild(base({ gear: { 'Main Hand': { item: 'Electrum Orrery', upgrade: 0, shown: { 'Magic Damage': 160 }, initialSlots: 0, stones: [] } } }), data);
    expect(r.warnings.some((w) => /นอกเรนจ์/.test(w))).toBe(true);
  });
  it('ร่าง Behemoth: PvE Dmg +20 ไม่ถูกคูณ', () => {
    const r = computeBuild(base({ gear: { 'Main Hand': { item: 'Behemoth Staff', upgrade: 10, shown: {}, initialSlots: 0, stones: [] } } }), data);
    expect(r.derived['PvE Dmg'].value).toBe(20);
  });
  it('หิน: เกินช่อง (+5 ได้ 1 ช่อง) ยังนับทุกก้อนแต่เตือน, passive เข้าสเตตัส, เผ่า/ขนาดส่งต่อ', () => {
    const r = computeBuild(base({ gear: { 'Main Hand': { item: 'Electrum Orrery', upgrade: 5, shown: {}, initialSlots: 0, stones: ['Spore Deer', 'Sagefrog'] } } }), data);
    expect(r.pieces[0].maxSlots).toBe(1);
    expect(r.stones.map((s) => s.name)).toEqual(['Spore Deer', 'Sagefrog']);
    expect(r.warnings.some((w) => /ใส่หิน 2 ก้อน เกิน 1 ช่อง/.test(w))).toBe(true);
    expect(r.derived['M.ATK'].bonus).toBeGreaterThan(20);
  });
  it('สัตว์เลี้ยง / พาหนะ / ฉายา', () => {
    const r = computeBuild(base({ pet: { name: 'Biker Cow', level: 20 }, mount: 'Frost Sleigh', mountIgnoresCap: true, title: 'All Grown Up' }), data);
    expect(r.bonusPoints.VIT).toBe(1);
    expect(r.derived['Move Spd'].value).toBeGreaterThan(44);
    const r2 = computeBuild(base({ pet: { name: 'Snowcracker', level: 20 } }), data);
    expect(r2.derived.Pierce.value).toBeCloseTo(20 + r2.permanent.AGI * 0.15); // AGI ให้ Pierce 0.15 ต่อแต้ม (1.7.32)
  });
  it('ไอเท็มไม่มีในข้อมูล/ค่าเสีย ไม่พัง', () => {
    const r = computeBuild(base({ gear: { X: { item: 'Nope', upgrade: 99, shown: { a: NaN }, initialSlots: 9, stones: ['zz'] } }, pet: { name: 'nope', level: 0 } }), data);
    expect(r.warnings[0]).toMatch(/ไม่พบไอเท็ม/);
  });
  it('แต้มเกิน / สกิลสเตตัสไม่พอ / เทียบดาเมจ', () => {
    const r = computeBuild(base({ level: 2, alloc: { ...emptyStats(), INT: 50 } }), data);
    expect(r.warnings[0]).toMatch(/แจกแต้มเกิน/);
    expect(skillRequirementIssues({ 'Aqua Bloom': 24 }, { 'Aqua Bloom': 'INT' }, r.permanent)).toEqual([{ skill: 'Aqua Bloom', stat: 'INT', required: 72, have: 53 }]);
    expect(compareHit(10000, 12000)).toEqual({ diff: 2000, pct: 20 });
    expect(compareHit(0, 5)).toBeNull();
  });
});

describe('สกิล passive + ถือคู่ (แก้ตาม user 2026-12-03)', () => {
  const skills = (loadList('skills') as any[]).filter((s) => s.type === 'Passive');
  const d2: BuildData = { ...data, skills };
  const daggerItems = (data.items as any[]).filter((i) => i.type === 'Weapon' && i.weaponType === 'Dagger' && /one|1H/i.test(i.handType ?? ''));
  const swordItems = (data.items as any[]).filter((i) => i.type === 'Weapon' && i.weaponType === 'Sword' && /one|1H/i.test(i.handType ?? ''));
  const piece = (item: string) => ({ item, upgrade: 0, shown: {}, initialSlots: 0, stones: [] });
  it('Critical Mastery Lv24 ทำงานทุกอาวุธ: Crit Rate/Crit Dmg เพิ่มตามตารางวิกิ', () => {
    const cm = skills.find((s) => s.name === 'Critical Mastery').levels.find((l: any) => l.level === 24).extra;
    const r0 = computeBuild(base(), d2), r = computeBuild(base({ skillLevels: { 'Critical Mastery': 24 } }), d2);
    expect(r.derived['Crit Rate'].value - r0.derived['Crit Rate'].value).toBeCloseTo(cm['Crit Rate'], 6);
    expect(r.derived['Crit Dmg'].value - r0.derived['Crit Dmg'].value).toBeCloseTo(cm['Crit DMG'], 6);
    expect(r.passives[0]).toMatchObject({ name: 'Critical Mastery', active: true });
  });
  it('Staff Mastery ทำงานเฉพาะถือ Staff', () => {
    const on = computeBuild(base({ skillLevels: { 'Staff Mastery': 10 }, gear: { 'Main Hand': piece('Electrum Orrery') } }), d2);
    const off = computeBuild(base({ skillLevels: { 'Staff Mastery': 10 }, gear: { 'Main Hand': piece(daggerItems[0].name) } }), d2);
    expect(on.passives[0].active).toBe(true);
    expect(off.passives[0]).toMatchObject({ active: false, reason: 'ต้องถือ Staff' });
    // คอลัมน์ Damage = Dmg Up % (Lv.10 = 19) ไม่ใช่ M.ATK
    expect(on.derived['Dmg Up'].bonus - off.derived['Dmg Up'].bonus).toBeCloseTo(19, 6);
    expect(on.passives[0].effects).toContain('Dmg Up +19%');
  });
  it('ถือคู่ Dagger + Sword: ค่าอาวุธเฉลี่ย, Mastery ได้ทั้ง 2 มือ, ไม่มีคำเตือน', () => {
    const a = daggerItems[0], s = swordItems[0];
    const r = computeBuild(base({ gear: { 'Main Hand': piece(a.name), 'Off Hand': piece(s.name) }, skillLevels: { 'Dagger Mastery': 5, 'Sword Mastery': 5 } }), d2);
    expect(r.dualWield).toBe(true);
    expect(r.offWeaponType).toBe('1H Sword');
    expect(r.passives.every((p) => p.active)).toBe(true);
    const pa = computeBuild(base({ gear: { 'Main Hand': piece(a.name) } }), data).derived['P.ATK'].bonus;
    const ps = computeBuild(base({ gear: { 'Main Hand': piece(s.name) } }), data).derived['P.ATK'].bonus;
    const dual = computeBuild(base({ gear: { 'Main Hand': piece(a.name), 'Off Hand': piece(s.name) } }), data).derived['P.ATK'].bonus;
    expect(dual).toBeCloseTo((pa + ps) / 2, 6);
    expect(r.warnings.filter((w) => /ถือคู่|สองมือ/.test(w))).toEqual([]);
  });
  it('อาวุธสองมือ + มือรอง → เตือน', () => {
    const r = computeBuild(base({ gear: { 'Main Hand': piece('Electrum Orrery'), 'Off Hand': piece(daggerItems[0].name) } }), d2);
    expect(r.warnings.some((w) => /ถือคู่ไม่ได้/.test(w))).toBe(true);
  });
});

describe('Archer (1.7.32)', () => {
  const ammo = loadList('ammo').filter((a: any) => a.weapon) as any;
  const bow = { 'Main Hand': { item: 'Tempered Longbow', upgrade: 0, shown: { 'Physical Damage': 100 }, initialSlots: 0, stones: [] } };
  it('ธนูเป็น 2H Bow · ลูกศรให้ P.ATK เมื่อถือธนูเท่านั้น', () => {
    const d = { ...data, ammo };
    const withArrow = computeBuild(base({ gear: bow, buffs: { foods: [], skills: {}, arrow: 'Tempered Arrows' } }), d);
    const noArrow = computeBuild(base({ gear: bow }), d);
    expect(withArrow.weaponType).toBe('2H Bow');
    expect(withArrow.derived['P.ATK'].value - noArrow.derived['P.ATK'].value).toBe(38);
    const noBow = computeBuild(base({ buffs: { foods: [], skills: {}, arrow: 'Tempered Arrows' } }), d);
    expect(noBow.derived['P.ATK'].value).toBe(computeBuild(base(), d).derived['P.ATK'].value);
    expect(noBow.warnings.some((w) => w.includes('Tempered Arrows'))).toBe(true);
  });
  it('Keen Eye ให้ Crit Rate + Crit Dmg', () => {
    const skills = loadList('skills') as any;
    const ke = skills.find((s: any) => s.name === 'Keen Eye');
    const d = { ...data, buffSkills: [{ name: 'Keen Eye', levels: ke.levels }] };
    const r = computeBuild(base({ buffs: { foods: [], skills: { 'Keen Eye': { level: 24 } } } }), d);
    const r0 = computeBuild(base(), d);
    expect(r.derived['Crit Rate'].value - r0.derived['Crit Rate'].value).toBeCloseTo(15);
    expect(r.derived['Crit Dmg'].value - r0.derived['Crit Dmg'].value).toBeCloseTo(40);
  });
});
