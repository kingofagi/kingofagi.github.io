/** M3: ดาเมจต่อการร่าย / DPS / MP / TTK / จัดอันดับสกิล / ตารางมอนฟาร์ม — ใช้ข้อมูลจริงจาก /data */
import { describe, it, expect } from 'vitest';
import { evaluate, rankSkills, attackSkillsFor, monsterTarget, monsterDefence, farmTable, damageFactor, defaultAttacker, defaultCombatOptions, skillAtLevel, isAttackSkill, combatMpRegenPerSec, maxSkillLevel } from '../../src/engine/combat.ts';
import { castMultiplier } from '../../src/engine/damage.ts';
import { loadList } from './data.ts';

const monsters = loadList('monsters') as any[];
const skills = loadList('skills') as any[];
const stones = loadList('spirit-stones') as any[];
const M = (n: string) => monsters.find((m) => m.name === n)!;
const SK = (n: string) => skills.find((s) => s.name === n)!;

describe('monster defence', () => {
  it('Queen Bakung MDEF = WIS 113 (สเปก 12.2)', () => expect(monsterDefence(M('Queen Bakung')).mdef).toBe(113));
  it('target จากมอนใช้ธาตุ/เผ่า/ขนาดจากวิกิ', () => {
    const t = monsterTarget(M('Queen Bakung'));
    expect(t).toMatchObject({ defenceElement: 'Holy', race: 'Demon', size: 'Large', hp: 6_300_000 });
  });
});

describe('สกิล', () => {
  it('กรองเฉพาะสกิลโจมตี (ไม่เอา passive/บัฟ/ฮีล)', () => {
    expect(isAttackSkill(SK('Aqua Bloom'))).toBe(true);
    expect(isAttackSkill(SK('Critical Mastery'))).toBe(false);
    expect(isAttackSkill(SK('Heal'))).toBe(false);
    expect(isAttackSkill(SK('Battle Cry'))).toBe(false);
    const ench = attackSkillsFor(skills, 'Enchanter').map((s) => s.name);
    expect(ench).toEqual(expect.arrayContaining(['Aqua Bloom', 'Meteor Shower', 'Entangle', 'Tailwind', 'Bash', 'Smite']));
    expect(ench).not.toContain('Body Slam');
  });
  it('Meteor Shower Lv18 = 21 ลูก × 384% → ×80.64 ต่อการร่าย', () => {
    const sl = skillAtLevel(SK('Meteor Shower'), 18)!;
    expect(sl.hits).toBe(21);
    expect(castMultiplier(sl.damagePct!, sl.hits)).toBe(80.64);
  });
  it('Blade Circuit ใช้จำนวน Slashes เป็นจำนวนครั้ง', () => {
    const s = SK('Blade Circuit'); const sl = skillAtLevel(s, maxSkillLevel(s))!;
    expect(sl.hits).toBe(s.levels.find((l: any) => l.level === maxSkillLevel(s)).extra.Slashes);
  });
  it('เลเวลที่ไม่มีข้อมูล → ไม่รองรับ ไม่พัง', () => {
    const r = evaluate(defaultAttacker(), monsterTarget(M('Queen Bakung')), { kind: 'skill', skill: SK('Meteor Shower'), level: 24 });
    expect(r.supported).toBe(false);
  });
});

describe('evaluate', () => {
  const a = { ...defaultAttacker(), mAtk: 500, critRate: 30, critDmg: 180, maxMp: 600, mpRegen: 5 };
  const t = monsterTarget(M('Queen Bakung'));
  it('ตัวเลขสอดคล้อง: min ≤ avg ≤ max, perCast = expected × ลูก, DPS = perCast ÷ รอบ', () => {
    const r = evaluate(a, t, { kind: 'skill', skill: SK('Aqua Bloom'), level: 18 });
    expect(r.perHit.min).toBeLessThanOrEqual(r.perHit.avg);
    expect(r.perHit.avg).toBeLessThanOrEqual(r.perHit.max);
    expect(r.perCast).toBeCloseTo(r.perHit.expected * r.hits, 6);
    expect(r.dps).toBeCloseTo(r.perCast / r.cycleSec, 6);
    expect(r.ttkSec).toBeCloseTo(t.hp / r.dps, 6);
    expect(r.steps).toHaveLength(14);
  });
  it('เวลาชาร์จยาวกว่าคูลดาวน์ → ใช้เวลาชาร์จเป็นรอบ', () => {
    const r = evaluate(a, t, { kind: 'skill', skill: SK('Aqua Bloom'), level: 18 }, { ...defaultCombatOptions(), chargeSec: 10 });
    expect(r.cycleSec).toBe(10);
  });
  it('MP: เทียบ MP ที่ใช้ต่อวิ กับ MP/s ระหว่างต่อสู้', () => {
    expect(combatMpRegenPerSec({ mpRegen: 5, maxMp: 600 })).toBeCloseTo((5 + 1.2) * 0.5, 10);
    const r = evaluate(a, t, { kind: 'skill', skill: SK('Meteor Shower'), level: 18 });
    expect(r.mpPerSec).toBeCloseTo(319 / 17, 6);
    expect(r.sustainable).toBe(false);
  });
  it('เป้าผู้เล่น ÷10', () => {
    const p = { ...t, kind: 'player' as const };
    const mon = evaluate(a, { ...t, race: null, size: 'Medium' }, { kind: 'basic' });
    const pl = evaluate(a, { ...p, race: null, size: 'Medium' }, { kind: 'basic' });
    expect(pl.perHit.avg).toBe(Math.max(1, Math.floor(mon.perHit.avg / 10)) );
  });
  it('หินเปลี่ยนธาตุสกิลตาม toggle ยังไม่ยืนยัน', () => {
    const tin = stones.find((s) => s.name === 'Tin Tortoise');
    const withStone = { ...a, stones: [tin] };
    const on = evaluate(withStone, t, { kind: 'skill', skill: SK('Meteor Shower'), level: 18 });
    const off = evaluate(withStone, t, { kind: 'skill', skill: SK('Meteor Shower'), level: 18 }, { ...defaultCombatOptions(), stoneElementAppliesToSkills: false });
    expect(on.element).toBe('Water'); expect(off.element).toBe('Fire');
  });
});

describe('จัดอันดับสกิลต่อเป้า (สเปก 6)', () => {
  it('Junk King (ธาตุไฟ): Aqua Bloom ดีกว่า Meteor Shower มาก', () => {
    const a = { ...defaultAttacker(), mAtk: 600 };
    const ranked = rankSkills(a, monsterTarget(M('Junk King')), attackSkillsFor(skills, 'Enchanter').filter((s) => ['Aqua Bloom', 'Meteor Shower'].includes(s.name)), () => 18);
    expect(ranked[0].skill.name).toBe('Aqua Bloom');
    expect(ranked[0].pctOfBest).toBe(100);
    expect(ranked[1].pctOfBest).toBeLessThan(40);
  });
});

describe('ตารางมอนฟาร์ม', () => {
  const p = { damageType: 'magic' as const, element: 'Water' as const, ignDef: 0, weaponType: '2H Staff' as const, stones: [], codexPct: 0, pveDmg: 0 };
  it('เรียงจาก EXP ต่อ HP จริงมากไปน้อย และมีครบทุกตัว', () => {
    const rows = farmTable(monsters, p);
    expect(rows).toHaveLength(monsters.length);
    for (let i = 1; i < rows.length; i++) expect((rows[i - 1].expPerEffHp ?? -1)).toBeGreaterThanOrEqual(rows[i].expPerEffHp ?? -1);
  });
  it('ธาตุ 0% → ตีไม่เข้า (effectiveHp = null)', () => {
    const holy = farmTable([M('Queen Bakung')], { ...p, element: 'Holy' });
    expect(holy[0].effectiveHp).toBeNull();
  });
  it('factor = ธาตุ × ป้องกัน (ตรวจมือกับ Junk King)', () => {
    const jk = M('Junk King'); const mdef = (jk.stats.WIS ?? 0) * 1 * 2;
    expect(damageFactor(p, jk)).toBeCloseTo(1.5 * (1 - Math.min(mdef / (mdef + 120), 0.9)), 3);
  });
});

describe('Defender: ดาเมจจาก DEF (วิกิ "Damage based on")', () => {
  const t = { ...monsterTarget(M('Queen Bakung')), def: 0, mdef: 0 };
  const lv1 = (name: string, def: number, pAtk: number) =>
    evaluate({ ...defaultAttacker(), def, pAtk, critRate: 0 }, t, { kind: 'skill', skill: SK(name), level: 1 } as any, defaultCombatOptions());
  it('Body Slam ใช้ DEF เป็นฐาน ไม่ใช้ P.ATK', () => {
    const r = lv1('Body Slam', 500, 9999);
    expect(r.steps[0]).toMatchObject({ label: 'DEF', value: 500 });
    expect(lv1('Body Slam', 1000, 1).perHit.avg).toBeCloseTo(lv1('Body Slam', 500, 1).perHit.avg * 2, -1);
  });
  it('Whirlwind ใช้ 70% DEF + P.ATK', () => {
    const r = lv1('Whirlwind', 1000, 200);
    expect(r.steps[0]).toMatchObject({ label: '70% DEF + P.ATK', value: 900 });
  });
  it('DEF ไหลจากบิลด์เข้า attacker', () => {
    expect(defaultAttacker().def).toBe(0);
  });
});
