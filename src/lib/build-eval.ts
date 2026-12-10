/** ประเมิน WebBuild: สเตตัส + DPS กับเป้า (ใช้ในหน้า /b/ และ /compare/) */
import { computeBuild, type BuildData, type BuildStats } from '../engine/build-stats.ts';
import { attackerFromStats } from '../engine/planner.ts';
import { evaluate, isAttackSkill, type CombatResult, type SkillData, type Target } from '../engine/combat.ts';
import type { WebBuild } from '../engine/build-share.ts';
import { STAT_KEYS } from '../engine/constants.ts';
import type { StatBlock } from '../engine/stats.ts';

export function statsOf(w: WebBuild, race: StatBlock | null, data: BuildData): BuildStats {
  const r = race ?? (Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as StatBlock);
  return computeBuild({ race: r, level: w.level, alloc: w.alloc, gear: w.gear, pet: w.pet, mount: w.mount || null, title: w.title || null, skillLevels: w.skillLevels, buffs: w.buffs }, data);
}

/** DPS รวมของสกิลโจมตีที่ลงไว้ (ไม่มี = โจมตีปกติ) และสกิลที่แรงสุด */
export function dpsOf(w: WebBuild, st: BuildStats, skills: SkillData[], t: Target) {
  const a = attackerFromStats(st);
  const learned = skills.filter((s) => isAttackSkill(s) && (s.group !== 'Job' || s.job === w.job) && (w.skillLevels[s.name] ?? 0) > 0);
  if (!learned.length) { const r = evaluate(a, t, { kind: 'basic' }); return { total: r.dps, best: { name: 'โจมตีปกติ', dps: r.dps }, ttk: r.ttkSec }; }
  let total = 0, best = { name: '', dps: -1 };
  for (const s of learned) {
    const lv = Math.min(w.skillLevels[s.name], s.levels.at(-1)?.level ?? 1);
    const r = evaluate(a, t, { kind: 'skill', skill: s, level: lv });
    if (!r.supported) continue;
    total += r.dps;
    if (r.dps > best.dps) best = { name: `${s.name} Lv.${lv}`, dps: r.dps };
  }
  // TTK แบบใช้สกิลแรงสุดอย่างเดียว (ระมัดระวัง) — รวมทุกสกิลพร้อมกันอาจเร็วเกินจริงเพราะคูลดาวน์ทับกัน
  return { total, best, ttk: best.dps > 0 ? t.hp / best.dps : null };
}

export interface SkillRow { name: string; level: number; skill: SkillData | null; result: CombatResult }
/** ทุกสกิลโจมตีที่บิลด์ลงไว้ + โจมตีปกติ กับเป้านี้ (เรียง DPS มาก→น้อย) */
export function skillRowsOf(w: WebBuild, st: BuildStats, skills: SkillData[], t: Target): SkillRow[] {
  const a = attackerFromStats(st);
  const rows: SkillRow[] = [{ name: 'โจมตีปกติ', level: 0, skill: null, result: evaluate(a, t, { kind: 'basic' }) }];
  for (const s of skills) {
    if (!isAttackSkill(s) || (s.group === 'Job' && s.job !== w.job) || !((w.skillLevels[s.name] ?? 0) > 0)) continue;
    const lv = Math.min(w.skillLevels[s.name], s.levels.at(-1)?.level ?? 1);
    const r = evaluate(a, t, { kind: 'skill', skill: s, level: lv });
    if (r.supported) rows.push({ name: s.name, level: lv, skill: s, result: r });
  }
  return rows.sort((x, y) => y.result.dps - x.result.dps);
}

/** เป้าหมายเป็นผู้เล่น (PvP) จากบิลด์: DEF/MDEF/HP/PvP Resist ของบิลด์นั้น · ขนาดผู้เล่น = Medium · ธาตุเกราะ = Neutral */
export function playerTarget(w: WebBuild, st: BuildStats): Target {
  const d = st.derived;
  return {
    kind: 'player', name: w.name || 'ผู้เล่น', def: d.DEF.value, mdef: d.MDEF.value, hp: Math.max(1, d['Max HP'].value),
    defenceElement: 'Neutral', race: w.race || null, size: 'Medium',
    raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0,
    pvpResistPct: d['PvP Resist']?.value ?? 0,
  };
}
