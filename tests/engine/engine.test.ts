/** test เพิ่มเติมนอกหัวข้อ 12: ลำดับ pipeline, Stat sheet, codec, boss timer, หนังสือสกิล */
import { describe, it, expect } from 'vitest';
import { computeDamage, damageSummary } from '../../src/engine/damage.ts';
import { deriveStats, checkPoints, compareWithGame } from '../../src/engine/stats.ts';
import { encodeBuild, encodeBuildV1, decodeBuild } from '../../src/engine/build-codec.ts';
import { nextSpawn, spawnStatus, isDay, activeWindowCheck, nextWeatherChange, abyssBossAtGate, seasonAt } from '../../src/engine/boss.ts';
import { booksNeeded, tierOf, maxSkillLevelForStat, masteryActive } from '../../src/engine/skills.ts';
import { stoneSlots, upgradeSuccessPct, baseFromUpgraded, upgradeMultiplier } from '../../src/engine/gear.ts';
import { sizePct } from '../../src/engine/defence.ts';
import type { Build } from '../../src/engine/types.ts';
import LZString from 'lz-string';

describe('damage pipeline', () => {
  it('ทุกขั้นครบ 14 และปัดลง', () => {
    const r = computeDamage({ atk: 1001, damageType: 'magic', roll: 1.05, skillPct: 133, crit: true, critDmg: 206, dmgUpPct: 20, attackElement: 'Water', defenceElement: 'Fire', weaponType: '2H Staff', targetSize: 'Large', targetMdef: 50 });
    expect(r.steps.map((s) => s.step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    for (const s of r.steps) expect(Number.isInteger(s.value)).toBe(true);
    // ตรวจมือ: 1001 → 1051 → 1397 → 2877 → 3452 → 5178 → 5178 → ×(1-100/220)
    expect(r.steps[1].value).toBe(1051);
    expect(r.steps[2].value).toBe(1397);
    expect(r.steps[3].value).toBe(2877);
    expect(r.steps[4].value).toBe(3452);
    expect(r.steps[5].value).toBe(5178);
    expect(r.damage).toBe(Math.floor(5178 * (1 - 100 / 220)));
  });
  it('true damage ข้ามขนาด/ป้องกัน/damage taken', () => {
    const r = computeDamage({ atk: 1000, damageType: 'true', weaponType: '1H Blunt', targetSize: 'Small', targetDef: 500, physDmgTakenPct: 50 });
    expect(r.damage).toBe(1000);
  });
  it('dual wield ×0.8 และขนาดเฉลี่ย 2 อาวุธ', () => {
    expect(computeDamage({ atk: 1000, damageType: 'physical', dualWield: true }).steps[1].value).toBe(800);
    expect(sizePct('1H Dagger', 'Small', '1H Sword')).toBe(87.5);
  });
  it('Perfect Block = 0 / Block กายภาพลด 40–50%', () => {
    expect(computeDamage({ atk: 1000, damageType: 'physical', block: 'perfect' }).damage).toBe(0);
    expect(computeDamage({ atk: 1000, damageType: 'physical', block: 'block', blockRoll: 0 }).damage).toBe(600);
    expect(computeDamage({ atk: 1000, damageType: 'magic', block: 'block', blockRoll: 1 }).damage).toBe(600);
  });
  it('เป้าเป็นผู้เล่น ÷10 และ PvP cap 50%', () => {
    expect(computeDamage({ atk: 1000, damageType: 'physical', targetIsPlayer: true, playerMode: 'pvp', attackerModeDmgPct: 80, targetModeResistPct: 0 }).damage).toBe(150);
  });
  it('Damage Taken cap ±50', () => {
    expect(computeDamage({ atk: 1000, damageType: 'physical', physDmgTakenPct: -90 }).damage).toBe(500);
  });
  it('summary min ≤ avg ≤ max < crit', () => {
    const s = damageSummary({ atk: 500, damageType: 'physical', skillPct: 200 }, 30);
    expect(s.min).toBeLessThanOrEqual(s.avg); expect(s.avg).toBeLessThanOrEqual(s.max); expect(s.crit).toBeGreaterThan(s.max);
  });
  it('atk ติดลบ/NaN ไม่พัง', () => {
    expect(computeDamage({ atk: -50, damageType: 'physical' }).damage).toBe(1);
  });
});

describe('stat sheet', () => {
  const base = { STR: 10, VIT: 20, AGI: 30, DEX: 40, INT: 50, WIS: 60 };
  const d = deriveStats({ basePoints: base });
  it('สูตรต่อแต้ม', () => {
    expect(d['Max HP'].value).toBe(120 + 200);
    expect(d['Max MP'].value).toBe(60 + 250);
    expect(d['P.ATK'].value).toBe(30);
    expect(d['M.ATK'].value).toBe(160);
    expect(d.DEF.value).toBe(40);
    expect(d.MDEF.value).toBe(60);
    expect(d['Crit Rate'].value).toBeCloseTo(5 + 15 + 10, 10);
    expect(d['Crit Dmg'].value).toBe(140);
    expect(d['Atk Spd'].value).toBeCloseTo(1.5 * 1.24, 10);
    expect(d['Cast Spd'].value).toBeCloseTo(1.8, 10);
    expect(d['Move Spd'].value).toBeCloseTo(16 * 1.15, 10);
    expect(d['MP/s'].value).toBeCloseTo(1 + 0.5 + 3, 10);
  });
  it('cap + บอกส่วนที่เสีย', () => {
    const c = deriveStats({ basePoints: { ...base, AGI: 99, DEX: 99 }, flat: { 'Crit Rate': 50, 'Dmg Up': 170 } });
    expect(c['Crit Rate'].value).toBe(85);
    expect(c['Crit Rate'].lost).toBeCloseTo(5 + 49.5 + 24.75 + 50 - 85, 10);
    expect(c['Dmg Up']).toMatchObject({ value: 150, lost: 20 });
  });
  it('แต้มถาวรเกิน 99 ถูกตัด แต่ของใส่บวกเกินได้', () => {
    const c = deriveStats({ basePoints: { ...base, STR: 150 }, bonusPoints: { STR: 10 } });
    expect(c['P.ATK'].base).toBe(99 * 3);
    expect(c['P.ATK'].value).toBe(109 * 3);
    expect(c['P.ATK'].bonus).toBe(30);
  });
  it('Mount ไม่โดน cap Move Spd เมื่อเปิด toggle', () => {
    expect(deriveStats({ basePoints: base, mountMoveSpd: 44, mountIgnoresCap: true })['Move Spd'].value).toBeGreaterThan(32);
    expect(deriveStats({ basePoints: base, mountMoveSpd: 44, mountIgnoresCap: false })['Move Spd'].value).toBe(32);
  });
  it('% bonus (โล่ Azrael Max HP +10%)', () => expect(deriveStats({ basePoints: base, pct: { 'Max HP': 10 } })['Max HP'].value).toBeCloseTo(352, 10));
  it('ตรวจแต้ม', () => {
    const race = { STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 3, WIS: 3 };
    expect(checkPoints(42, race, { STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 100, WIS: 3 })).toMatchObject({ total: 133, used: 107, left: 26, overCap: ['INT'] });
  });
  it('เทียบกับในเกม', () => expect(compareWithGame(d, { 'Max HP': 330 })[0]).toMatchObject({ diff: 10 }));
});

describe('build codec', () => {
  const b: Build = {
    version: 1, name: 'Enchanter ตีบอส', race: 'Elf', job: 'Enchanter', level: 42,
    basePoints: { STR: 1, VIT: 10, AGI: 1, DEX: 20, INT: 90, WIS: 11 }, skills: { 'Aqua Bloom': 18 },
    gear: { MainHand: { item: 'Electrum Orrery', upgrade: 10, rolls: { 'Magic Damage': 126 }, stones: ['Sagefrog'], transmuteForm: 'Behemoth' } },
    titles: [], buffs: [], target: { kind: 'monster', monster: 'Queen Bakung' },
  };
  it('roundtrip เหมือนเดิม', () => {
    const code = encodeBuild(b);
    expect(code).toMatch(/^2\.[A-Za-z0-9+\-$]+$/);
    expect(decodeBuild(code)).toEqual({ ok: true, build: b });
    expect(decodeBuild('https://x.app/b/' + code)).toEqual({ ok: true, build: b });
  });
  it('v2: ครบทุกฟิลด์ + สั้นกว่า v1 + ลิงก์เก่า v1 ยังเปิดได้', () => {
    const full: Build = {
      ...b, mount: 'Barkbiscuit', weather: 'Rain', titles: ['Slayer'], buffs: ['food:Forest Honey'], skillRunes: 12, skillPtsPerLevel: 3,
      overrides: { 'Max HP': 5, 'Weird Stat': 1.5 }, pet: { name: 'Meowchemist', level: 20 },
      target: { kind: 'custom', def: 10, mdef: 0, hp: 5000, element: 'Fire', race: 'Beast', size: 'Large' },
      gear: {
        MainHand: { item: 'Junk Totem', upgrade: 10, rolls: { 'Magic Damage': 45, 'Damage Bonus': 12, 'สเตตัสใหม่': 1 }, stones: ['Spore Deer', 'Spore Deer'], slots: 2, transmuteForm: 'Seraph', identify: { stat: 'Crit Rate', value: 2.5 }, starred: false },
        Chest: { item: 'Patchwork Robe', upgrade: 0, rolls: {}, stones: [], identify: { stat: 'Unknown', value: 1 }, starred: true },
        Pet: { item: 'x', upgrade: 0, rolls: { 'Physical Defense': 22.5 }, stones: [] },
      },
    };
    const code = encodeBuild(full);
    expect(decodeBuild(code)).toEqual({ ok: true, build: full });
    expect(decodeBuild('https://x.app/b/#' + code)).toEqual({ ok: true, build: full });
    expect(code.length).toBeLessThan(encodeBuildV1(full).length);
    const v1 = encodeBuildV1(b);
    expect(decodeBuild(v1)).toEqual({ ok: true, build: b });
    expect(decodeBuild('https://x.app/b/#' + v1)).toEqual({ ok: true, build: b });
  });
  it('v2 เสีย/ปลอม → error ไม่ throw', () => {
    const LZ = LZString;
    for (const bad of ['2.', '2.!!!', '2.' + LZ.compressToEncodedURIComponent('{"a":1}'), '2.' + LZ.compressToEncodedURIComponent('[1,"n","Elf",9,5]'),
      '2.' + LZ.compressToEncodedURIComponent('[1,"n","Elf",0,5,[1,1,1,1,1,1],["x",999],[]]'), '2.' + LZ.compressToEncodedURIComponent('[1,"n","Elf",0,5,[1,1,1,1,1,1],[],[0,"bad",99,{}]]'),
      '2.' + LZ.compressToEncodedURIComponent('null'), encodeBuild(b).slice(0, 40)]) {
      expect(decodeBuild(bad).ok).toBe(false);
    }
  });
  it('โค้ดเสีย/ข้อมูลผิด → error ไม่ throw', () => {
    expect(decodeBuild('').ok).toBe(false);
    expect(decodeBuild('!!!notacode').ok).toBe(false);
    expect(decodeBuild('x'.repeat(30000)).ok).toBe(false);
    const LZ = LZString;
    expect(decodeBuild(LZ.compressToEncodedURIComponent('{"version":1,"level":9999}')).ok).toBe(false);
    expect(decodeBuild(LZ.compressToEncodedURIComponent(JSON.stringify({ ...b, skills: { x: 99 } }))).ok).toBe(false);
  });
});

describe('boss / เวลา', () => {
  const t0 = Date.UTC(2026, 11, 1, 0, 0, 0);
  it('nextSpawn + สถานะ', () => {
    const n = nextSpawn(t0, 900)!;
    expect(n - t0).toBe(900_000);
    expect(spawnStatus(t0 + 1000, n).status).toBe('waiting');
    expect(spawnStatus(n, n).status).toBe('probablySpawned');
    expect(spawnStatus(t0, null).status).toBe('unknown');
    expect(nextSpawn(null, 900)).toBeNull();
    expect(nextSpawn(t0, null)).toBeNull();
  });
  it('กลางวัน/กลางคืน (1 วันเกม = 12 ชม.จริง)', () => {
    const c = { dayStartAnchor: t0 };
    expect(isDay(t0 + 3_600_000, c)).toBe(true);
    expect(isDay(t0 + 7 * 3_600_000, c)).toBe(false);
    expect(isDay(t0 - 3_600_000, c)).toBe(false);
    const w = activeWindowCheck(t0 + 7 * 3_600_000, 'Day', c);
    expect(w.inWindow).toBe(false);
    expect(w.nextWindowStart).toBe(t0 + 12 * 3_600_000);
    expect(activeWindowCheck(t0 + 3_600_000, 'Night', c).nextWindowStart).toBe(t0 + 6 * 3_600_000);
  });
  it('สภาพอากาศถัดไปทุก 2 ชม.', () => {
    expect(nextWeatherChange(t0 + 30 * 60_000, t0)).toBe(t0 + 2 * 3_600_000);
    expect(nextWeatherChange(t0, t0)).toBe(t0 + 2 * 3_600_000);
  });
  it('ฤดู/วัน', () => {
    expect(seasonAt(t0, t0)).toEqual({ season: 'Spring', day: 1 });
    expect(seasonAt(t0 + 49 * 3_600_000, t0)).toEqual({ season: 'Summer', day: 1 });
    expect(seasonAt(t0 + 47 * 3_600_000, t0)).toEqual({ season: 'Spring', day: 4 });
  });
  it('Abyss วนบอส 60–100', () => {
    const g = [{ gate: 10, boss: 'Tin Tortoise' }, { gate: 20, boss: 'Junk King' }, { gate: 30, boss: 'Sir Brankal' }, { gate: 40, boss: 'Queen Bakung' }, { gate: 50, boss: 'Lycaros' }];
    expect(abyssBossAtGate(60, g)).toBe('Tin Tortoise');
    expect(abyssBossAtGate(100, g)).toBe('Lycaros');
    expect(abyssBossAtGate(55, g)).toBeNull();
  });
});

describe('skills / gear helpers', () => {
  it('tier + หนังสือ', () => {
    expect([tierOf(1), tierOf(6), tierOf(7), tierOf(24), tierOf(0)]).toEqual(['I', 'I', 'II', 'IV', null]);
    expect(booksNeeded(5, 14)).toEqual({ I: 1, II: 6, III: 2, IV: 0 });
    expect(booksNeeded(10, 3)).toEqual({ I: 0, II: 0, III: 0, IV: 0 });
    expect(maxSkillLevelForStat(55)).toBe(18);
    expect(masteryActive('Dagger', '1H Dagger')).toBe(true);
    expect(masteryActive('Dagger', '2H Staff')).toBe(false);
  });
  it('ช่องหิน / โอกาสตีบวก / ย้อนค่า', () => {
    expect([stoneSlots(0, 4), stoneSlots(0, 5), stoneSlots(2, 10), stoneSlots(3, 10)]).toEqual([0, 1, 4, 4]);
    expect(upgradeSuccessPct(85, { erenna: true, northernLights: true })).toBe(100);
    expect(upgradeSuccessPct(40, { erenna: true })).toBe(50);
    expect(upgradeMultiplier(7)).toBe(1.7);
    expect(baseFromUpgraded('M.ATK', 160, 10)).toBe(80);
  });
});
