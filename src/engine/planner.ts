/**
 * M5 — Stat & Skill Planner (สเปก 7) — pure functions
 * ทุกการประเมินใช้ build จริง (ของใส่/หิน/สัตว์) ผ่าน computeBuild + evaluate เพื่อให้ตัวเลขตรงกับหน้าจัดชุดตัวละคร/คำนวณดาเมจ
 */
import { BASE_STAT_CAP, POINTS_PER_LEVEL, SKILL, STAT_KEYS, WEAPON_TYPES, type StatKey, type WeaponType } from './constants.ts';
import { computeBuild, type BuildData, type BuildInput, type BuildStats } from './build-stats.ts';
import { evaluate, type Attacker, type CombatOptions, type SkillData, type Target } from './combat.ts';
import { booksNeeded, statRequiredFor, tierOf, type Tier } from './skills.ts';
import { emptyStats, totalStatPoints, type StatBlock } from './stats.ts';

export function attackerFromStats(st: BuildStats): Attacker {
  const D = st.derived;
  return {
    pAtk: D['P.ATK'].value, mAtk: D['M.ATK'].value, def: D['DEF'].value, maxHp: D['Max HP'].value, maxMp: D['Max MP'].value, critRate: D['Crit Rate'].value, critDmg: D['Crit Dmg'].value,
    dmgUp: D['Dmg Up'].value, buffPct: 0, ignDef: D['Ign DEF'].value, atkSpd: D['Atk Spd'].value, mpRegen: D['MP/s'].value, pveDmg: D['PvE Dmg'].value, pvpDmg: D['PvP Dmg'].value,
    weaponType: (WEAPON_TYPES as readonly string[]).includes(st.weaponType ?? '') ? (st.weaponType as WeaponType) : null,
    offHandWeaponType: st.dualWield && (WEAPON_TYPES as readonly string[]).includes(st.offWeaponType ?? '') ? (st.offWeaponType as WeaponType) : null, dualWield: st.dualWield,
    weaponElement: 'Neutral', stones: st.stones, foodSizePct: st.foodSizePct ?? 0, codexPct: 0, codex: st.codex ?? null, ranged: false,
  };
}

export type Goal = 'avg' | 'dps';
export interface FocusSkill { skill: SkillData; level: number; weight: number }
export interface PlanContext {
  build: Omit<BuildInput, 'alloc' | 'level'>;
  data: BuildData;
  target: Target;
  goal: Goal;
  /** สกิลที่ใช้ตีจริง (รวมกันตามน้ำหนัก) — ว่าง = โจมตีปกติ */
  focus: FocusSkill[];
  options?: CombatOptions;
}

/** ค่าเป้าหมายของ build (ยิ่งมากยิ่งดี): ดาเมจเฉลี่ยรวมคริต่อการร่าย หรือ DPS */
export function score(ctx: PlanContext, alloc: StatBlock, level: number): number {
  const st = computeBuild({ ...ctx.build, alloc, level }, ctx.data);
  const a = attackerFromStats(st);
  if (!ctx.focus.length) {
    const r = evaluate(a, ctx.target, { kind: 'basic' }, ctx.options);
    return ctx.goal === 'avg' ? r.perCast : r.dps;
  }
  let sum = 0;
  for (const f of ctx.focus) {
    if (f.level < 1 || f.weight <= 0) continue;
    const r = evaluate(a, ctx.target, { kind: 'skill', skill: f.skill, level: f.level }, ctx.options);
    if (r.supported) sum += f.weight * (ctx.goal === 'avg' ? r.perCast : r.dps);
  }
  return sum;
}

const add = (a: StatBlock, k: StatKey, n: number): StatBlock => ({ ...a, [k]: a[k] + n });
const sum = (a: StatBlock) => STAT_KEYS.reduce((s, k) => s + a[k], 0);
const capOf = (race: StatBlock, k: StatKey) => BASE_STAT_CAP - (race[k] ?? 0);

/** แต้มถัดไปลงสเตตัสไหนได้ดาเมจเพิ่มกี่ % (ใช้ +3 แต้ม = 1 เลเวล หารเฉลี่ย ลดผลจากการปัดเศษ) */
export function marginalValues(ctx: PlanContext, alloc: StatBlock, level: number) {
  const race = ctx.build.race;
  const base = score(ctx, alloc, level);
  return STAT_KEYS.map((k) => {
    const room = capOf(race, k) - alloc[k];
    if (room <= 0) return { stat: k, gainPct: null as number | null, capped: true };
    const n = Math.min(POINTS_PER_LEVEL, room);
    const s1 = score(ctx, add(alloc, k, n), level);
    return { stat: k, gainPct: base > 0 ? ((s1 - base) / base / n) * 100 : s1 > 0 ? Infinity : 0, capped: false };
  }).sort((a, b) => (b.gainPct ?? -1) - (a.gainPct ?? -1));
}

/** สเตตัสถาวรขั้นต่ำจากสกิลเป้าหมาย (เลเวล × 3) */
export function locksFromSkills(targets: { skill: Pick<SkillData, 'scalingStat'>; level: number }[]): StatBlock {
  const out = emptyStats();
  for (const t of targets) {
    const st = t.skill.scalingStat as StatKey | null;
    if (st && (STAT_KEYS as readonly string[]).includes(st)) out[st] = Math.max(out[st], statRequiredFor(t.level));
  }
  return out;
}

export interface OptimizeResult {
  ok: boolean;
  alloc: StatBlock;
  total: number;
  unspent: number;
  score: number;
  /** แต้มที่ขาดเพื่อให้ถึงค่าที่ล็อก */
  lockShortfall: number;
  notes: string[];
}

/**
 * optimizer แบบ greedy: ใส่แต้มขั้นต่ำตามล็อกก่อน แล้วทีละ 1 แต้มไปที่สเตตัสที่ได้มากสุด (เคารพ cap 99)
 * ถ้าไม่มีสเตตัสไหนเพิ่มดาเมจแล้ว (เช่นคริชน cap) จะหยุดและบอกแต้มที่เหลือ
 */
export function optimize(ctx: PlanContext, level: number, locks: StatBlock = emptyStats(), maxSteps = 2000): OptimizeResult {
  const race = ctx.build.race;
  const total = totalStatPoints(level, 0); // แต้มที่แจกได้ (ไม่รวมของเผ่า)
  const notes: string[] = [];
  let alloc = emptyStats();
  for (const k of STAT_KEYS) alloc[k] = Math.min(Math.max(0, locks[k] - (race[k] ?? 0)), capOf(race, k));
  const need = sum(alloc);
  if (need > total) {
    notes.push(`แต้มไม่พอสำหรับสเตตัสที่ล็อก: ต้องใช้ ${need} มี ${total}`);
    return { ok: false, alloc, total, unspent: total - need, score: score(ctx, alloc, level), lockShortfall: need - total, notes };
  }
  let left = total - need;
  let cur = score(ctx, alloc, level);
  let steps = 0;
  while (left > 0 && steps++ < maxSteps) {
    let best: StatKey | null = null, bestScore = cur;
    for (const k of STAT_KEYS) {
      if (alloc[k] >= capOf(race, k)) continue;
      const s = score(ctx, add(alloc, k, 1), level);
      if (s > bestScore + 1e-9) { bestScore = s; best = k; }
    }
    if (!best) {
      // +1 อาจไม่เห็นผลเพราะปัดเศษ — ลอง +3 ก่อนยอมแพ้
      for (const k of STAT_KEYS) {
        const n = Math.min(3, left, capOf(race, k) - alloc[k]);
        if (n <= 0) continue;
        const s = score(ctx, add(alloc, k, n), level);
        if (s > bestScore + 1e-9) { bestScore = s; best = k; }
      }
      if (!best) { notes.push(`ไม่มีสเตตัสไหนเพิ่มดาเมจได้อีก — เหลือ ${left} แต้มให้ลงตามสะดวก (เช่น VIT เพื่อความอึด)`); break; }
      const n = Math.min(3, left, capOf(race, best) - alloc[best]);
      alloc = add(alloc, best, n); left -= n; cur = bestScore; continue;
    }
    alloc = add(alloc, best, 1); left--; cur = bestScore;
  }
  return { ok: true, alloc, total, unspent: left, score: cur, lockShortfall: 0, notes };
}

export interface LevelStep { level: number; adds: Partial<Record<StatKey, number>> }
/**
 * แผนรายเลเวล: ทุกเลเวลได้ 3 แต้ม → เติมสเตตัสที่ยังไม่ถึงล็อกก่อน (ขาดมากสุดก่อน) แล้ว greedy
 * คืนรายการ "เลเวล X ลง INT +3" ตั้งแต่ fromLevel+1 ถึง toLevel
 */
export function levelPlan(ctx: PlanContext, fromLevel: number, toLevel: number, startAlloc: StatBlock, locks: StatBlock = emptyStats()) {
  const race = ctx.build.race;
  const steps: LevelStep[] = [];
  let alloc = { ...startAlloc };
  const lo = Math.max(1, Math.floor(fromLevel)), hi = Math.min(Math.max(lo, Math.floor(toLevel)), 1000);
  // แต้มค้างจากเลเวลปัจจุบัน (ยังไม่ได้ลง) ถือว่าลงตอนเลเวลถัดไป
  let carry = Math.max(0, totalStatPoints(lo, 0) - sum(alloc));
  for (let L = lo + 1; L <= hi; L++) {
    let pts = POINTS_PER_LEVEL + carry; carry = 0;
    const adds: Partial<Record<StatKey, number>> = {};
    while (pts > 0) {
      const deficit = STAT_KEYS.map((k) => ({ k, d: locks[k] - (race[k] ?? 0) - alloc[k] })).filter((x) => x.d > 0 && alloc[x.k] < capOf(race, x.k)).sort((a, b) => b.d - a.d)[0];
      let k: StatKey | null = deficit?.k ?? null;
      if (!k) {
        const base = score(ctx, alloc, L);
        let best = -Infinity;
        for (const s of STAT_KEYS) {
          if (alloc[s] >= capOf(race, s)) continue;
          const v = score(ctx, add(alloc, s, 1), L) - base;
          if (v > best) { best = v; k = s; }
        }
      }
      if (!k) break;
      alloc = add(alloc, k, 1); adds[k] = (adds[k] ?? 0) + 1; pts--;
    }
    steps.push({ level: L, adds });
  }
  return { steps, finalAlloc: alloc };
}

/* ---------- Skill planner ---------- */
export interface BookRef { name: string; tier: string; teaches: string; buyPrice: string | null; drops: { monster: string; ratePct: number | null }[] }

export function skillDamageTable(ctx: PlanContext, alloc: StatBlock, level: number, skill: SkillData) {
  const a = attackerFromStats(computeBuild({ ...ctx.build, alloc, level }, ctx.data));
  return skill.levels.map((l) => {
    const r = evaluate(a, ctx.target, { kind: 'skill', skill, level: l.level }, ctx.options);
    return { level: l.level, tier: tierOf(l.level), statRequired: l.statRequired ?? statRequiredFor(l.level), perHit: r.perHit.avg, perCast: r.perCast, dps: r.dps, supported: r.supported };
  });
}

export interface SkillPlanRow {
  skill: SkillData; from: number; to: number;
  books: Record<Tier, number>; totalBooks: number;
  statNeeded: number; statHave: number;
  gain: number; gainPerBook: number;
  bookRefs: BookRef[];
}
/** แผนอัปสกิล from→to: หนังสือแต่ละ Tier, สเตตัสที่ต้องมี, DPS ที่เพิ่ม/หนังสือ 1 เล่ม */
export function skillPlan(ctx: PlanContext, alloc: StatBlock, level: number, items: { skill: SkillData; from: number; to: number }[], books: BookRef[]): SkillPlanRow[] {
  const st = computeBuild({ ...ctx.build, alloc, level }, ctx.data);
  const a = attackerFromStats(st);
  const val = (s: SkillData, lv: number) => {
    if (lv < 1) return 0;
    const r = evaluate(a, ctx.target, { kind: 'skill', skill: s, level: Math.min(lv, s.levels.at(-1)?.level ?? lv) }, ctx.options);
    return r.supported ? (ctx.goal === 'avg' ? r.perCast : r.dps) : 0;
  };
  return items.map(({ skill, from, to }) => {
    const f = Math.max(0, Math.min(from, SKILL.maxLevel)), t = Math.max(f, Math.min(to, SKILL.maxLevel));
    const b = booksNeeded(f, t);
    const totalBooks = Object.values(b).reduce((x, y) => x + y, 0);
    const gain = val(skill, t) - val(skill, f);
    const stat = skill.scalingStat as StatKey | null;
    const tiers = new Set(Object.entries(b).filter(([, n]) => n > 0).map(([k]) => k));
    return {
      skill, from: f, to: t, books: b, totalBooks, statNeeded: statRequiredFor(t), statHave: stat ? st.permanent[stat] : 0,
      gain, gainPerBook: totalBooks ? gain / totalBooks : 0,
      bookRefs: books.filter((x) => x.teaches === skill.name && tiers.has(x.tier)),
    };
  }).sort((x, y) => y.gainPerBook - x.gainPerBook);
}

/** ลำดับอ่านหนังสือทีละเล่มแบบ greedy (เล่มที่เพิ่ม DPS มากสุดก่อน) ภายใต้สเตตัสถาวรปัจจุบัน */
export function bookOrder(ctx: PlanContext, alloc: StatBlock, level: number, current: Record<string, number>, skills: SkillData[], maxBooks = 30) {
  const st = computeBuild({ ...ctx.build, alloc, level }, ctx.data);
  const a = attackerFromStats(st);
  const lv = { ...current };
  const v = (s: SkillData, l: number) => {
    if (l < 1) return 0;
    const r = evaluate(a, ctx.target, { kind: 'skill', skill: s, level: l }, ctx.options);
    return r.supported ? (ctx.goal === 'avg' ? r.perCast : r.dps) : 0;
  };
  const out: { skill: string; level: number; gain: number; blockedBy?: string }[] = [];
  for (let i = 0; i < maxBooks; i++) {
    let best: { s: SkillData; gain: number } | null = null;
    for (const s of skills) {
      const cur = lv[s.name] ?? 0, next = cur + 1;
      if (!s.levels.some((x) => x.level === next)) continue;
      const stat = s.scalingStat as StatKey | null;
      if (stat && st.permanent[stat] < statRequiredFor(next)) continue;
      const g = v(s, next) - v(s, cur);
      if (!best || g > best.gain) best = { s, gain: g };
    }
    if (!best || best.gain <= 0) break;
    lv[best.s.name] = (lv[best.s.name] ?? 0) + 1;
    out.push({ skill: best.s.name, level: lv[best.s.name], gain: best.gain });
  }
  return out;
}
