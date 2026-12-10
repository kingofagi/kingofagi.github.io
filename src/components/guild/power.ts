'use client';
/** ประเมินพลังจากบิลด์ที่สมาชิกแนบ (โค้ดบิลด์ → สเตตัส → DPS กับบอส) — ใช้ในจัดปาร์ตี้และอันดับ */
import { useMemo } from 'react';
import { decodeCode, raceLookup } from '@/lib/build-io.ts';
import { dpsOf, statsOf } from '@/lib/build-eval.ts';
import { monsterTarget, type SkillData } from '@/engine/combat.ts';
import type { BuildData } from '@/engine/build-stats.ts';
import type { Member } from '@/lib/guild-api.ts';
import type { GuildProps } from './GuildApp.tsx';

export interface Power { dps: number; best: string; ttk: number | null }

export function useBosses(props: GuildProps) {
  return useMemo(() => props.combat.monsters.filter((m) => m.category === 'MiniBoss' || m.category === 'Boss').sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name)), [props.combat.monsters]);
}

/** DPS ของสมาชิกแต่ละคนกับบอสชื่อ boss (ไม่มีบิลด์/บอสไม่พบ = ไม่มีค่า) */
export function usePower(members: Member[], boss: string, props: GuildProps): Map<string, Power> {
  const bd = props.build;
  const data = useMemo<BuildData>(() => ({ items: bd.items as never, stones: props.combat.stones as never, pets: bd.pets, mounts: bd.mounts, titles: bd.titles, skills: bd.passiveSkills, buffFoods: bd.buffFoods, buffSkills: bd.buffSkills }), [bd, props.combat.stones]);
  const key = members.map((m) => `${m.user_id}:${m.build_code.length}:${m.build_code.slice(-12)}`).join('|');
  return useMemo(() => {
    const out = new Map<string, Power>();
    const mon = props.combat.monsters.find((m) => m.name === boss);
    if (!mon) return out;
    const t = monsterTarget(mon as never);
    for (const m of members) {
      if (!m.build_code) continue;
      try {
        const r = decodeCode(m.build_code, bd.races);
        if (!r.ok) continue;
        const st = statsOf(r.build, raceLookup(bd.races)(r.build.race), data);
        const p = dpsOf(r.build, st, props.plan.skills as SkillData[], t);
        out.set(m.user_id, { dps: p.total, best: p.best.name, ttk: p.ttk });
      } catch { /* โค้ดเสีย — ข้าม */ }
    }
    return out;
  }, [key, boss, data]); // eslint-disable-line react-hooks/exhaustive-deps
}
