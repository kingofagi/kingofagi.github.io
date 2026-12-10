'use client';
/** รวมสเตตัสของ build ที่บันทึกไว้ (หน้าจัดชุดตัวละคร) เพื่อใช้ในหน้าอื่น — คำนวณเฉพาะตอนค่าเปลี่ยน */
import { useEffect, useMemo, useState } from 'react';
import { computeBuild, type BuildData } from '@/engine/build-stats.ts';
import { STAT_KEYS } from '@/engine/constants.ts';
import { useBuild } from './build-store.ts';
import type { BuildPageData, CombatData } from './data.ts';

export function useBuildStats(data: BuildPageData, stones: CombatData['stones']) {
  const [ready, setReady] = useState(false);
  useEffect(() => { Promise.resolve(useBuild.persist.rehydrate()).finally(() => setReady(true)); }, []);
  const b = useBuild();
  const race = data.races.find((x) => x.name === b.race) ?? data.races[0];
  const raceStats = useMemo(() => Object.fromEntries(STAT_KEYS.map((k) => [k, race?.stats[k] ?? 0])) as Record<(typeof STAT_KEYS)[number], number>, [race]);
  const bd = useMemo<BuildData>(() => ({ items: data.items as never, stones: stones as never, pets: data.pets, mounts: data.mounts, titles: data.titles, skills: data.passiveSkills, buffFoods: data.buffFoods, buffSkills: data.buffSkills, ammo: data.ammo }), [data, stones]);
  const stats = useMemo(() => computeBuild({ race: raceStats, level: b.level, alloc: b.alloc, gear: b.gear, pet: b.pet, mount: b.mount || null, title: b.title || null, mountIgnoresCap: b.mountIgnoresCap, skillLevels: b.skillLevels, buffs: b.buffs, codex: b.codex }, bd),
    [raceStats, b.level, b.alloc, b.gear, b.pet, b.mount, b.title, b.mountIgnoresCap, b.skillLevels, b.buffs, b.codex, bd]);
  const hasBuild = Object.keys(b.gear).length > 0 || Object.values(b.alloc).some((v) => v > 0);
  return { b, stats, ready, hasBuild };
}
