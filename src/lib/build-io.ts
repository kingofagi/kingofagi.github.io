'use client';
/** ตัวช่วยแปลง state หน้าจัดชุดตัวละคร ↔ WebBuild / ลิงก์แชร์ (ใช้ร่วมกันหลายหน้า) */
import { useBuild, type BuildState } from './build-store.ts';
import { encodeWebBuild, decodeWebBuild, type WebBuild } from '@/engine/build-share.ts';
import { STAT_KEYS } from '@/engine/constants.ts';
import type { StatBlock } from '@/engine/stats.ts';

export const webFromState = (s: Pick<BuildState, 'name' | 'race' | 'job' | 'level' | 'alloc' | 'gear' | 'pet' | 'mount' | 'title' | 'skillLevels' | 'target' | 'buffs'> & Partial<Pick<BuildState, 'skillRunes' | 'skillPtsPerLevel'>>): WebBuild => ({
  name: s.name, race: s.race, job: s.job, level: s.level, alloc: s.alloc, gear: s.gear, pet: s.pet, mount: s.mount, title: s.title, skillLevels: s.skillLevels, target: s.target, buffs: s.buffs, skillRunes: s.skillRunes ?? 0, skillPtsPerLevel: s.skillPtsPerLevel,
});
export function applyWeb(w: WebBuild) {
  useBuild.setState({ name: w.name, race: w.race, job: w.job, level: w.level, alloc: w.alloc, gear: w.gear, pet: w.pet, mount: w.mount, title: w.title, skillLevels: w.skillLevels, target: w.target, inGameHits: {}, buffs: w.buffs ?? { foods: [], skills: {} }, skillRunes: w.skillRunes ?? 0, ...(w.skillPtsPerLevel ? { skillPtsPerLevel: w.skillPtsPerLevel } : {}) });
}
export const raceLookup = (races: { name: string; stats: Record<string, number | null> }[]) => (name: string): StatBlock | null => {
  const r = races.find((x) => x.name === name);
  return r ? (Object.fromEntries(STAT_KEYS.map((k) => [k, r.stats[k] ?? 0])) as StatBlock) : null;
};
export function encodeState(s: BuildState, races: { name: string; stats: Record<string, number | null> }[]) {
  const rs = raceLookup(races)(s.race) ?? (Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as StatBlock);
  return encodeWebBuild(webFromState(s), rs);
}
export const decodeCode = (code: string, races: { name: string; stats: Record<string, number | null> }[]) => decodeWebBuild(code, raceLookup(races));

/** ลิงก์แชร์ = <เว็บ>/b/#<code> (เว็บ static จึงใช้ hash แทน /b/<code>) */
export function shareUrl(code: string) {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  return `${location.origin}${base}/b/#${code}`;
}
export async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } ta.remove(); return ok;
  }
}
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
