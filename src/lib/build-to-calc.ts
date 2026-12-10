'use client';
/** แปลงสเตตัสจากหน้าจัดชุดตัวละคร → ค่าผู้โจมตีของหน้าคำนวณดาเมจ (ใช้ทั้งปุ่ม "ส่งไปคำนวณ" และโหมดซิงค์อัตโนมัติ) */
import type { BuildStats } from '@/engine/build-stats.ts';
import type { Codex } from '@/engine/codex.ts';
import { attackerFromStats } from '@/engine/planner.ts';
import type { AttackerInput } from './store.ts';

const r = (v: number) => Math.round(v * 100) / 100;

export function calcPatchFromBuild(stats: BuildStats, codex: Codex): Partial<AttackerInput> {
  const a = attackerFromStats(stats);
  return {
    pAtk: r(a.pAtk), mAtk: r(a.mAtk), def: r(a.def ?? 0), maxHp: r(a.maxHp), maxMp: r(a.maxMp), critRate: r(a.critRate), critDmg: r(a.critDmg),
    dmgUp: r(a.dmgUp), buffPct: 0, foodSizePct: r(a.foodSizePct), ignDef: r(a.ignDef), atkSpd: r(a.atkSpd), mpRegen: r(a.mpRegen),
    pveDmg: r(a.pveDmg), pvpDmg: r(a.pvpDmg), weaponType: a.weaponType, dualWield: a.dualWield, offHandWeaponType: a.offHandWeaponType,
    codex, codexPct: 0,
    // หินจากอาวุธ + ของสวมใส่ทุกชิ้น (ไม่ตัดจำนวน)
    stoneNames: stats.stones.map((x) => x.name),
  };
}
