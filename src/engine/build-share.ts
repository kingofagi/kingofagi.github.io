/**
 * M7: แปลง build ของหน้าเว็บ (ชื่อช่องตามวิกิ, ค่าที่เห็นในเกม) ↔ Build ตามสเปก 5 (share code)
 * + ตรวจอัตโนมัติ (สเปก 9) + ส่วนต่างเมื่อแก้ build
 */
import { CAPS, STAT_KEYS, type StatKey } from './constants.ts';
import { baseFromUpgraded, upgradedValue } from './gear.ts';
import { masteryActive } from './skills.ts';
import { statRequiredFor } from './skills.ts';
import { BUILD_VERSION, JOBS, type Build, type Slot } from './types.ts';
import type { PieceInput, BuildStats, BuffInput } from './build-stats.ts';
import type { StatBlock, DerivedKey } from './stats.ts';
import { encodeBuild, decodeBuild } from './build-codec.ts';

/** ชื่อช่องในหน้าเว็บ (ตามวิกิ) ↔ Slot ในสเปก */
export const SLOT_MAP: Record<string, Slot> = {
  'Main Hand': 'MainHand', 'Off Hand': 'OffHand', 'Upper Headgear': 'UpperHead', 'Middle Headgear': 'MiddleHead', 'Lower Headgear': 'LowerHead',
  Head: 'Head', Chest: 'Chest', Legs: 'Legs', Hands: 'Gloves', Feet: 'Shoes', Necklace: 'Necklace', Bracelet: 'Bracelet', Bag: 'Bag', Wing: 'Wing',
};
const SLOT_BACK = Object.fromEntries(Object.entries(SLOT_MAP).map(([k, v]) => [v, k])) as Record<Slot, string>;

export interface WebBuild {
  name: string;
  race: string; job: string; level: number;
  alloc: StatBlock;
  gear: Record<string, PieceInput>;
  pet: { name: string; level: number } | null;
  mount: string; title: string;
  skillLevels: Record<string, number>;
  target: string;
  buffs?: BuffInput;
  skillRunes?: number;
  skillPtsPerLevel?: number;
}
const encodeBuffs = (b?: BuffInput): string[] => [
  ...(b?.foods ?? []).map((f) => `food:${f}`),
  ...Object.entries(b?.skills ?? {}).filter(([, v]) => v.level > 0).map(([k, v]) => `skill:${k}:${v.level}${v.override != null ? `:${v.override}` : ''}`),
].slice(0, 50);
const decodeBuffs = (xs: string[]): BuffInput => {
  const out: BuffInput = { foods: [], skills: {} };
  for (const x of xs) {
    const f = /^food:(.+)$/.exec(x); if (f) { out.foods.push(f[1]); continue; }
    const s = /^skill:(.+?):(\d+)(?::(-?[\d.]+))?$/.exec(x); if (s) out.skills[s[1]] = { level: Math.min(24, Number(s[2])), override: s[3] != null ? Number(s[3]) : null };
  }
  out.foods = out.foods.slice(0, 3);
  return out;
};

const r3 = (v: number) => Math.round(v * 1e4) / 1e4;

/** หน้าเว็บ → Build (สเปก): basePoints = แต้มถาวร (เผ่า + ที่แจก), rolls = ค่าก่อนตีบวก */
export function toSpecBuild(w: WebBuild, raceStats: StatBlock): Build {
  const gear: Build['gear'] = {};
  for (const [slot, p] of Object.entries(w.gear)) {
    const key = SLOT_MAP[slot];
    if (!key || !p?.item) continue;
    gear[key] = {
      item: p.item, upgrade: Math.min(10, Math.max(0, Math.floor(p.upgrade || 0))),
      rolls: Object.fromEntries(Object.entries(p.shown ?? {}).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [k, r3(baseFromUpgraded(k, v, p.upgrade || 0))])),
      stones: (p.stones ?? []).filter(Boolean).slice(0, 4),
      ...(p.identify ? { identify: p.identify } : {}),
      ...(p.initialSlots ? { slots: Math.min(2, Math.max(0, Math.floor(p.initialSlots))) } : {}),
    };
  }
  const job = (JOBS as readonly string[]).includes(w.job) ? (w.job as Build['job']) : 'Enchanter';
  return {
    version: BUILD_VERSION, name: (w.name || 'Build').slice(0, 120), race: w.race, job, level: Math.min(100, Math.max(1, Math.floor(w.level))),
    basePoints: Object.fromEntries(STAT_KEYS.map((k) => [k, Math.max(0, Math.min(999, Math.floor((raceStats[k] ?? 0) + (w.alloc[k] ?? 0))))])) as Build['basePoints'],
    skills: Object.fromEntries(Object.entries(w.skillLevels).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.min(24, Math.floor(v))])),
    gear, ...(w.pet ? { pet: w.pet } : {}), ...(w.mount ? { mount: w.mount } : {}),
    titles: w.title ? [w.title] : [], buffs: encodeBuffs(w.buffs),
    ...(w.target && w.target !== '__dummy' ? { target: { kind: 'monster' as const, monster: w.target } } : {}),
    ...(w.skillRunes ? { skillRunes: Math.max(0, Math.min(40, Math.floor(w.skillRunes))) } : {}),
    ...(w.skillPtsPerLevel ? { skillPtsPerLevel: w.skillPtsPerLevel } : {}),
  };
}

/** Build (สเปก) → หน้าเว็บ: alloc = basePoints − เผ่า (ไม่ติดลบ), ค่าที่เห็น = rolls × ตีบวก */
export function fromSpecBuild(b: Build, raceStatsOf: (race: string) => StatBlock | null): { build: WebBuild; warnings: string[] } {
  const warnings: string[] = [];
  const race = raceStatsOf(b.race);
  if (!race) warnings.push(`ไม่รู้จักเผ่า "${b.race}" — ใช้แต้มทั้งหมดเป็นแต้มที่แจก`);
  const alloc = Object.fromEntries(STAT_KEYS.map((k) => [k, Math.max(0, b.basePoints[k] - (race?.[k] ?? 0))])) as StatBlock;
  if (race && STAT_KEYS.some((k) => b.basePoints[k] < race[k])) warnings.push('แต้มบางสเตตต่ำกว่าแต้มเริ่มต้นของเผ่า — ปรับเป็นค่าเผ่า');
  const gear: Record<string, PieceInput> = {};
  for (const [slot, g] of Object.entries(b.gear)) {
    if (!g) continue;
    const web = SLOT_BACK[slot as Slot];
    if (!web) { warnings.push(`ข้ามช่อง ${slot}`); continue; }
    gear[web] = {
      item: g.item, upgrade: g.upgrade,
      shown: Object.fromEntries(Object.entries(g.rolls).map(([k, v]) => [k, r3(upgradedValue(k, v, g.upgrade))])),
      initialSlots: g.slots ?? (g.stones.length ? Math.min(2, g.stones.length) : 0), stones: g.stones, identify: g.identify ?? null,
    };
  }
  return {
    warnings,
    build: {
      name: b.name, race: b.race, job: b.job, level: b.level, alloc, gear, pet: b.pet ?? null, mount: b.mount ?? '', title: b.titles[0] ?? '',
      skillLevels: b.skills, target: b.target?.kind === 'monster' && b.target.monster ? b.target.monster : '__dummy', buffs: decodeBuffs(b.buffs),
      skillRunes: b.skillRunes ?? 0, ...(b.skillPtsPerLevel ? { skillPtsPerLevel: b.skillPtsPerLevel } : {}),
    },
  };
}

export function encodeWebBuild(w: WebBuild, raceStats: StatBlock): string { return encodeBuild(toSpecBuild(w, raceStats)); }
export function decodeWebBuild(code: string, raceStatsOf: (race: string) => StatBlock | null) {
  const r = decodeBuild(code);
  if (!r.ok) return r;
  return { ok: true as const, ...fromSpecBuild(r.build, raceStatsOf) };
}

/* ---------- ตรวจอัตโนมัติ ---------- */
export interface CheckItem { level: 'error' | 'warn' | 'info'; text: string }
export function buildChecks(st: BuildStats, skillLevels: Record<string, number>, skills: { name: string; group: string; scalingStat: string | null }[]): CheckItem[] {
  const out: CheckItem[] = [];
  for (const w of st.warnings) out.push({ level: /เกิน/.test(w) ? 'warn' : 'error', text: w });
  for (const [name, lv] of Object.entries(skillLevels)) {
    if (!lv) continue;
    const s = skills.find((x) => x.name === name);
    if (!s) continue;
    const stat = s.scalingStat as StatKey | null;
    if (stat && st.permanent[stat] < statRequiredFor(lv)) out.push({ level: 'error', text: `${name} Lv.${lv} ต้องมี ${stat} ${statRequiredFor(lv)} (แต้มถาวร) — มี ${st.permanent[stat]}` });
    if (s.group === 'Mastery') {
      const weapon = name.replace(/\s*Mastery$/i, '');
      if (!/critical/i.test(weapon) && !masteryActive(weapon, st.weaponType)) out.push({ level: 'warn', text: `${name} ใช้ได้เฉพาะถือ ${weapon} — ตอนนี้ถือ ${st.weaponType ?? 'ไม่มีอาวุธ'}` });
    }
  }
  const up = st.derived['Dmg Up'].raw;
  if (up >= CAPS.dmgUp) out.push({ level: 'warn', text: `Dmg Up ${round(up)}% ชน cap ${CAPS.dmgUp}% แล้ว — Dmg Up เพิ่มอีกไม่มีผล` });
  else if (up > CAPS.dmgUp - 60) out.push({ level: 'info', text: `Dmg Up ${round(up)}% เพิ่ม Dmg Up ได้อีก ${round(CAPS.dmgUp - up)}% ก่อนชน cap` });
  return out;
}
const round = (v: number) => Math.round(v * 10) / 10;

/* ---------- ส่วนต่าง ---------- */
const DIFF_KEYS: DerivedKey[] = ['P.ATK', 'M.ATK', 'Max HP', 'Max MP', 'DEF', 'MDEF', 'Crit Rate', 'Crit Dmg', 'Dmg Up', 'Ign DEF', 'Atk Spd', 'Cast Spd', 'Move Spd', 'PvE Dmg', 'PvP Dmg'];
/** ส่วนต่างระหว่าง 2 สถานะ: "DPS +3.0%, Max HP −42" */
export function diffSummary(prev: { st: BuildStats; dps: number }, next: { st: BuildStats; dps: number }, max = 4): string[] {
  const out: string[] = [];
  if (prev.dps > 0 && Math.abs(next.dps - prev.dps) / prev.dps > 0.0005) out.push(`DPS ${next.dps >= prev.dps ? '+' : '−'}${Math.abs(((next.dps - prev.dps) / prev.dps) * 100).toFixed(1)}%`);
  for (const k of DIFF_KEYS) {
    const d = next.st.derived[k].value - prev.st.derived[k].value;
    if (Math.abs(d) > 1e-6) out.push(`${k} ${d > 0 ? '+' : '−'}${Math.abs(Math.round(d * 100) / 100)}`);
    if (out.length >= max) break;
  }
  return out;
}
