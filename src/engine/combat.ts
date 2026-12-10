/**
 * M3 — Damage Calculator / ตารางมอนฟาร์ม (สเปก 6) — pure functions ไม่ผูก UI
 * ข้อมูลสกิล/มอนส่งเข้ามาจาก /data (ไม่ฮาร์ดโค้ดค่าเกม)
 */
import { codexPctFor, type Codex } from './codex.ts';
import { BASE, CAPS, PER_POINT, REGEN, type Element, type Size, type WeaponType } from './constants.ts';
import { computeDamage, critMultiplier, type DamageInput, type DamageStep, type DamageType } from './damage.ts';
import { clamp, stoneMultiplier } from './defence.ts';

/* ---------- ชนิดข้อมูลที่ใช้ (โครงเดียวกับ /data แต่ใช้เฉพาะฟิลด์ที่จำเป็น) ---------- */
export interface SkillLevelData { level: number; statRequired: number | null; cooldown: number | null; damagePct: number | null; mpCost: number | null; projectiles: number | null; extra: Record<string, number | string> }
export interface SkillData { name: string; group: string; job: string | null; type: string; damageType: string | null; element: string | null; scalingStat: string | null; levels: SkillLevelData[] }
export interface MonsterData {
  name: string; category: string; zone: string | null; level: number | null; maxHp: number; exp: number | null; race: string | null;
  size: Size | null; defenceElement: string | null; attackElement: string | null; active: 'Day' | 'Night' | 'Always';
  stats: Record<'STR' | 'VIT' | 'AGI' | 'DEX' | 'INT' | 'WIS', number | null>;
}
export interface StoneData { name: string; vsRace: { race: string; pct: number } | null; vsSize: { size: string; pct: number } | null; grantsElement: string | null }

export interface Attacker {
  pAtk: number; mAtk: number; maxHp: number; maxMp: number;
  /** DEF ของผู้โจมตีเอง — ใช้กับสกิลที่คิดดาเมจจาก DEF (Defender: Body Slam, Whirlwind) */
  def?: number;
  critRate: number; critDmg: number; dmgUp: number; buffPct: number; ignDef: number;
  atkSpd: number; mpRegen: number;
  pveDmg: number; pvpDmg: number;
  weaponType: WeaponType | null; offHandWeaponType: WeaponType | null; dualWield: boolean;
  /** ธาตุของการโจมตีปกติ (จากอาวุธ/หิน) */
  weaponElement: Element;
  stones: StoneData[];
  foodSizePct: number;
  /** Codex แบบรวมเอง (ช่องเดียว) — บวกกับ codex ตามเป้า */
  codexPct: number;
  /** Codex แยกตามเผ่า/ขนาด/all (ตามหน้า Combat Stats ในเกม) */
  codex?: Codex | null;
  ranged: boolean;
}
export const defaultAttacker = (): Attacker => ({
  pAtk: 100, mAtk: 100, def: 0, maxHp: BASE.maxHp, maxMp: BASE.maxMp, critRate: BASE.critRate, critDmg: BASE.critDmg, dmgUp: 0, buffPct: 0, ignDef: 0,
  atkSpd: BASE.atkSpd, mpRegen: BASE.mpRegen, pveDmg: 0, pvpDmg: 0, weaponType: null, offHandWeaponType: null, dualWield: false,
  weaponElement: 'Neutral', stones: [], foodSizePct: 0, codexPct: 0, ranged: false,
});

export interface Target {
  kind: 'monster' | 'custom' | 'player';
  name: string;
  def: number; mdef: number; hp: number;
  defenceElement: Element; race: string | null; size: Size | null;
  /** ต้านทานเผ่าของผู้โจมตี (เป้าผู้เล่น) */
  raceResistPct: number;
  physDmgTakenPct: number; magicDmgTakenPct: number; rangedDmgTakenPct: number;
  dmgReductionBuffPct: number;
  pvpResistPct: number;
}

/**
 * DEF/MDEF ของมอน: ใช้สูตรต่อแต้มเดียวกับผู้เล่น (VIT ×2 = DEF, WIS ×1 = MDEF)
 * อ้างอิงสเปกข้อ 12.2 "Queen Bakung WIS 113 → MDEF 113" — DEF จาก VIT ยังไม่ยืนยัน
 */
export function monsterDefence(m: Pick<MonsterData, 'stats'>) {
  return { def: (m.stats.VIT ?? 0) * PER_POINT.VIT.def, mdef: (m.stats.WIS ?? 0) * PER_POINT.WIS.mdef };
}
const asElement = (e: string | null | undefined): Element => {
  const ok = ['Neutral', 'Water', 'Earth', 'Fire', 'Wind', 'Poison', 'Holy', 'Shadow', 'Ghost', 'Undead'];
  return (e && ok.includes(e) ? e : 'Neutral') as Element;
};
export function monsterTarget(m: MonsterData): Target {
  const d = monsterDefence(m);
  return {
    kind: 'monster', name: m.name, def: d.def, mdef: d.mdef, hp: m.maxHp, defenceElement: asElement(m.defenceElement), race: m.race, size: m.size,
    raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0,
  };
}

/* ---------- สกิล ---------- */
const MAX_HP_KEY = 'Damage (% of Max HP)';
/**
 * สกิลที่ฐานดาเมจไม่ใช่ P.ATK/M.ATK ตรงๆ (วิกิ "Damage based on")
 * - Body Slam: "Damage (%) here is a share of your DEF, not of your attack power"
 * - Whirlwind: "a percentage of this skill's base, which is 70% of your DEF plus your physical attack"
 */
export const SKILL_ATK_BASE: Record<string, { def: number; pAtk: number; label: string }> = {
  'Body Slam': { def: 1, pAtk: 0, label: 'DEF' },
  Whirlwind: { def: 0.7, pAtk: 1, label: '70% DEF + P.ATK' },
};
/** คีย์จำนวนครั้งโดนในตารางวิกิ → ชนิดการโดน (ใช้เรียกคำให้ตรงกับกลไกสกิล) */
const HIT_KEYS: [string, HitUnit][] = [['Slashes', 'slash'], ['Hits', 'hit'], ['Max Projectiles', 'projectile']];

/** ชนิดการโดนของสกิล: projectile = ลูก (Meteor/Aqua Bloom), slash = ฟัน (Blade Circuit), hit = ครั้ง */
export type HitUnit = 'projectile' | 'slash' | 'hit';
/** คำภาษาไทยตามชนิดการโดน */
export const HIT_WORDS: Record<HitUnit, { one: string; count: (n: number) => string; short: (n: number) => string; ask: string; ratio: string }> = {
  projectile: { one: 'ลูก', count: (n) => `${n} ลูก`, short: (n) => `${n} ลูก`, ask: 'โดนกี่ลูก', ratio: 'โดนกี่ % ของลูกทั้งหมด' },
  slash: { one: 'ครั้งฟัน', count: (n) => `ฟัน ${n} ครั้ง`, short: (n) => `${n} ครั้ง`, ask: 'ฟันโดนกี่ครั้ง', ratio: 'ฟันโดนกี่ % ของทั้งหมด' },
  hit: { one: 'ครั้ง', count: (n) => `${n} ครั้ง`, short: (n) => `${n} ครั้ง`, ask: 'โดนกี่ครั้ง', ratio: 'โดนกี่ % ของทั้งหมด' },
};

/** สกิลโจมตี = Active ที่มีประเภทดาเมจ และมีค่าดาเมจในตาราง */
export function isAttackSkill(s: SkillData): boolean {
  if (s.type !== 'Active' || !/^(physical|magic)$/i.test(s.damageType ?? '')) return false;
  return s.levels.some((l) => l.damagePct != null || typeof l.extra[MAX_HP_KEY] === 'number');
}
export function attackSkillsFor(skills: SkillData[], job: string | null): SkillData[] {
  return skills.filter((s) => isAttackSkill(s) && (s.group !== 'Job' || s.job === job));
}
export const maxSkillLevel = (s: SkillData) => s.levels.reduce((m, l) => Math.max(m, l.level), 0);

export interface SkillAtLevel {
  level: number; damagePct: number | null; maxHpPct: number | null; hits: number; hitUnit: HitUnit; cooldown: number; mpCost: number;
  statRequired: number | null; damageType: DamageType; element: Element;
}
export function skillAtLevel(s: SkillData, level: number): SkillAtLevel | null {
  const l = s.levels.find((x) => x.level === level);
  if (!l) return null;
  let hits = l.projectiles ?? 1, hitUnit: HitUnit = l.projectiles != null ? 'projectile' : 'hit';
  if (l.projectiles == null) for (const [k, u] of HIT_KEYS) if (typeof l.extra[k] === 'number') { hits = l.extra[k] as number; hitUnit = u; break; }
  const mhp = l.extra[MAX_HP_KEY];
  return {
    level, damagePct: l.damagePct, maxHpPct: typeof mhp === 'number' ? mhp : null, hits: Math.max(1, hits), hitUnit,
    cooldown: l.cooldown ?? 0, mpCost: l.mpCost ?? 0, statRequired: l.statRequired,
    damageType: /magic/i.test(s.damageType ?? '') ? 'magic' : 'physical', element: asElement(s.element),
  };
}

/* ---------- ประเมินการโจมตี ---------- */
export type Action = { kind: 'basic' } | { kind: 'skill'; skill: SkillData; level: number };
export interface CombatOptions {
  /** เวลาชาร์จ cast bar (วิ) — สูตรจาก Cast Spd ยังไม่ทราบ ให้ผู้ใช้กรอก */
  chargeSec: number;
  /** UNCONFIRMED.elementStoneChangesSkillElement */
  stoneElementAppliesToSkills: boolean;
  /** UNCONFIRMED.skillDamageIsPerHit: true = % ต่อ 1 ลูก (คูณจำนวนลูก) */
  skillDamageIsPerHit: boolean;
  /** สัดส่วนที่โดนจริง (0–1) — เช่น Meteor ตกไม่โดนทุกลูก / Blade Circuit ฟันไม่โดนทุกครั้ง */
  hitRatio: number;
}
export const defaultCombatOptions = (): CombatOptions => ({ chargeSec: 0, stoneElementAppliesToSkills: true, skillDamageIsPerHit: true, hitRatio: 1 });

export interface CombatResult {
  label: string;
  supported: boolean;
  reason?: string;
  damageType: DamageType;
  element: Element;
  perHit: { min: number; avg: number; max: number; crit: number; expected: number };
  hits: number;
  /** ชนิดการโดน — ใช้เลือกคำ ลูก/ฟัน/ครั้ง ให้ตรงกับสกิล */
  hitUnit: HitUnit;
  perCast: number;
  cycleSec: number;
  dps: number;
  mpPerSec: number;
  combatMpRegen: number;
  sustainable: boolean;
  ttkSec: number | null;
  steps: DamageStep[];
  notes: string[];
}

/** MP/s ระหว่างต่อสู้: (MP Regen + 0.2% Max MP) ต่อ tick × 0.5 */
export function combatMpRegenPerSec(a: Pick<Attacker, 'mpRegen' | 'maxMp'>): number {
  return ((a.mpRegen + (a.maxMp * REGEN.pctOfMaxPerTick) / 100) * REGEN.inCombatMult) / BASE.tickSec;
}

export function evaluate(a: Attacker, t: Target, action: Action, o: CombatOptions = defaultCombatOptions()): CombatResult {
  const notes: string[] = [];
  const stoneEl = a.stones.find((s) => s.grantsElement)?.grantsElement;
  let damageType: DamageType, element: Element, skillPct: number | null = null, atk: number, atkLabel: string | undefined, hits = 1, hitUnit: HitUnit = 'hit', cycleSec: number, mpCost = 0, label: string;

  if (action.kind === 'basic') {
    label = 'โจมตีปกติ';
    damageType = 'physical';
    element = a.weaponElement;
    atk = a.pAtk;
    const spd = clamp(a.atkSpd, 0.01, CAPS.atkSpd);
    cycleSec = 1 / spd;
    if (a.dualWield) { hits = 2; hitUnit = 'slash'; notes.push('dual wield: ฟันทั้ง 2 มือ ดาเมจต่อครั้ง ×0.8'); }
    notes.push('รอบโจมตีปกติ = 1 ÷ Atk Spd (ยังไม่ยืนยัน)');
  } else {
    const sl = skillAtLevel(action.skill, action.level);
    label = `${action.skill.name} Lv.${action.level}`;
    if (!sl) return unsupported(label, 'ไม่มีข้อมูลเลเวลนี้ในวิกิ');
    damageType = sl.damageType;
    element = o.stoneElementAppliesToSkills && stoneEl ? asElement(stoneEl) : sl.element;
    if (o.stoneElementAppliesToSkills && stoneEl) notes.push(`ใช้ธาตุ ${stoneEl} จากหิน (ยังไม่ยืนยันว่าเปลี่ยนธาตุสกิล)`);
    if (sl.maxHpPct != null && sl.damagePct == null) {
      atk = (a.maxHp * sl.maxHpPct) / 100;
      atkLabel = `${sl.maxHpPct}% Max HP`;
      notes.push(`ดาเมจคิดจาก ${sl.maxHpPct}% ของ Max HP แทน ATK (ยังไม่ยืนยัน)`);
    } else if (SKILL_ATK_BASE[action.skill.name]) {
      const b = SKILL_ATK_BASE[action.skill.name], def = a.def ?? 0;
      atk = def * b.def + a.pAtk * b.pAtk;
      atkLabel = b.label;
      skillPct = sl.damagePct;
      notes.push(`ฐานดาเมจ = ${b.label} (ตามวิกิ) = ${b.def !== 1 ? `${b.def * 100}% × ` : ''}DEF ${def}${b.pAtk ? ` + P.ATK ${a.pAtk}` : ''} = ${Math.round(atk * 100) / 100}`);
      if (!def) notes.push('DEF = 0 — ใส่ DEF ของตัวเองในช่องผู้โจมตี ไม่งั้นดาเมจสกิลนี้จะต่ำกว่าจริง');
    } else {
      atk = damageType === 'magic' ? a.mAtk : a.pAtk;
      skillPct = sl.damagePct;
    }
    hits = o.skillDamageIsPerHit ? sl.hits : 1;
    hitUnit = sl.hitUnit;
    const w = HIT_WORDS[sl.hitUnit];
    if (sl.hits > 1) notes.push(o.skillDamageIsPerHit ? `${w.count(sl.hits)} ต่อการร่าย × ${skillPct}% ต่อ 1 ${w.one}` : 'นับ % ในตารางเป็นดาเมจรวมทั้งการร่าย (ตามตัวเลือก)');
    cycleSec = Math.max(sl.cooldown, o.chargeSec, 0.1);
    mpCost = sl.mpCost;
  }

  const sm = stoneMultiplier({ stones: a.stones, targetRace: t.race, targetSize: t.size, foodSizePct: a.foodSizePct, codexPct: (a.codexPct || 0) + codexPctFor(a.codex, t.race, t.size), raceResistPct: t.raceResistPct });
  const isPlayer = t.kind === 'player';
  const input: DamageInput = {
    // ถือคู่: ดาเมจต่อครั้ง ×0.8 ทุก hit (Weapon Rules) — โจมตีปกติฟันทั้ง 2 มือ
    atk, atkLabel, damageType, skillPct, dualWield: a.dualWield,
    critDmg: a.critDmg, buffPct: a.buffPct, dmgUpPct: a.dmgUp,
    attackElement: element, defenceElement: t.defenceElement,
    weaponType: a.weaponType, offHandWeaponType: a.dualWield ? a.offHandWeaponType : null, targetSize: t.size,
    targetDef: t.def, targetMdef: t.mdef, ignDefPct: a.ignDef,
    dmgReductionBuffPct: t.dmgReductionBuffPct, physDmgTakenPct: t.physDmgTakenPct, magicDmgTakenPct: t.magicDmgTakenPct,
    ranged: a.ranged, rangedDmgTakenPct: t.rangedDmgTakenPct,
    playerMode: isPlayer ? 'pvp' : 'pve', attackerModeDmgPct: isPlayer ? a.pvpDmg : a.pveDmg, targetModeResistPct: isPlayer ? t.pvpResistPct : 0,
    raceMult: sm.race, sizeMult: sm.size, raceResistMult: sm.raceResist, codexMult: sm.codex, targetIsPlayer: isPlayer,
  };
  const at = (roll: number, crit: boolean) => computeDamage({ ...input, roll, crit });
  const avgR = at(1, false);
  const perHit = {
    min: at(0.9, false).damage, avg: avgR.damage, max: at(1.1, false).damage, crit: at(1, true).damage,
    expected: avgR.damage * critMultiplier(a.critRate, a.critDmg),
  };
  // ค่าเฉลี่ยรวมคริใช้ critMult (สเปก 3.7) — ถ้าดาเมจโดนปัด/ขั้นต่ำ อาจต่างจาก crit จริงเล็กน้อย
  const ratio = clamp(o.hitRatio, 0, 1);
  const perCast = perHit.expected * hits * (action.kind === 'skill' ? ratio : 1);
  const dps = perCast / cycleSec;
  const mpPerSec = mpCost / cycleSec;
  const regen = combatMpRegenPerSec(a);
  return {
    label, supported: true, damageType, element, perHit, hits, hitUnit, perCast, cycleSec, dps, mpPerSec, combatMpRegen: regen,
    sustainable: mpPerSec <= regen + 1e-9, ttkSec: dps > 0 && t.hp > 0 ? t.hp / dps : null, steps: avgR.steps, notes,
  };

  function unsupported(l: string, reason: string): CombatResult {
    const z = { min: 0, avg: 0, max: 0, crit: 0, expected: 0 };
    return { label: l, supported: false, reason, damageType: 'physical', element: 'Neutral', perHit: z, hits: 0, hitUnit: 'hit', perCast: 0, cycleSec: 0, dps: 0, mpPerSec: 0, combatMpRegen: 0, sustainable: true, ttkSec: null, steps: [], notes: [] };
  }
}

/** เทียบทุกสกิลโจมตีของสายกับเป้าเดียวกัน เรียงตาม DPS + % เทียบอันดับ 1 */
export function rankSkills(a: Attacker, t: Target, skills: SkillData[], levelOf: (s: SkillData) => number, o?: CombatOptions) {
  const rows = skills.map((s) => ({ skill: s, result: evaluate(a, t, { kind: 'skill', skill: s, level: levelOf(s) }, o) }))
    .filter((r) => r.result.supported);
  rows.sort((x, y) => y.result.dps - x.result.dps);
  const best = rows[0]?.result.dps || 0;
  return rows.map((r) => ({ ...r, pctOfBest: best > 0 ? (r.result.dps / best) * 100 : 0 }));
}

/* ---------- ตารางมอนฟาร์ม ---------- */
export interface FarmProfile {
  damageType: 'physical' | 'magic';
  element: Element;
  ignDef: number;
  weaponType: WeaponType | null;
  stones: StoneData[];
  codexPct: number;
  codex?: Codex | null;
  pveDmg: number;
}
/**
 * สัดส่วนดาเมจที่เหลือจริงต่อมอน (ธาตุ × ขนาด × ป้องกัน × หิน × PvE) โดยรันผ่าน pipeline เดียวกัน
 * ใช้ ATK สมมติ 100,000 เพื่อลดผลจากการปัดเศษ
 */
export function damageFactor(p: FarmProfile, m: MonsterData): number {
  const BIG = 100_000;
  const t = monsterTarget(m);
  const sm = stoneMultiplier({ stones: p.stones, targetRace: t.race, targetSize: t.size, codexPct: (p.codexPct || 0) + codexPctFor(p.codex, t.race, t.size) });
  const r = computeDamage({
    atk: BIG, damageType: p.damageType, attackElement: p.element, defenceElement: t.defenceElement, weaponType: p.weaponType, targetSize: t.size,
    targetDef: t.def, targetMdef: t.mdef, ignDefPct: p.ignDef, playerMode: 'pve', attackerModeDmgPct: p.pveDmg,
    raceMult: sm.race, sizeMult: sm.size, codexMult: sm.codex,
  });
  return r.damage / BIG;
}
export interface FarmRow { monster: MonsterData; factor: number; effectiveHp: number | null; expPerEffHp: number | null }
export function farmTable(monsters: MonsterData[], p: FarmProfile): FarmRow[] {
  const rows = monsters.map((m) => {
    const factor = damageFactor(p, m);
    const effectiveHp = factor > 0 ? m.maxHp / factor : null; // ธาตุ 0%/ฮีล = ตีไม่เข้า
    return { monster: m, factor, effectiveHp, expPerEffHp: effectiveHp && m.exp != null ? m.exp / effectiveHp : null };
  });
  return rows.sort((a, b) => (b.expPerEffHp ?? -1) - (a.expPerEffHp ?? -1));
}
