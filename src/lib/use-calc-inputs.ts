'use client';
/** แปลง state ใน store + ข้อมูลวิกิ → Attacker/Target ของ engine (ค่าเสีย/ไม่ใช่ตัวเลข → ค่าเริ่มต้น) */
import { useEffect, useMemo, useState } from 'react';
import { useCalc } from './store.ts';
import { monsterTarget, type Attacker, type Target } from '@/engine/combat.ts';
import { ELEMENTS, SIZES, type Element, type Size } from '@/engine/constants.ts';
import type { MonsterRow, StoneRow } from './data.ts';

const n = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** โหลดค่าที่เคยกรอกจาก localStorage หลัง mount (กัน hydration mismatch ของ static export) */
export function useHydrated() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const p = useCalc.persist.rehydrate();
    Promise.resolve(p).finally(() => setOk(true));
  }, []);
  return ok;
}

export function useAttacker(stones: StoneRow[]): Attacker {
  const a = useCalc((s) => s.attacker);
  return useMemo(() => ({
    pAtk: n(a.pAtk), mAtk: n(a.mAtk), def: n(a.def), maxHp: n(a.maxHp, 120), maxMp: n(a.maxMp, 60), critRate: n(a.critRate, 5), critDmg: n(a.critDmg, 120),
    dmgUp: n(a.dmgUp), buffPct: n(a.buffPct), ignDef: n(a.ignDef), atkSpd: n(a.atkSpd, 1.5), mpRegen: n(a.mpRegen, 1), pveDmg: n(a.pveDmg), pvpDmg: n(a.pvpDmg),
    weaponType: a.weaponType ?? null, offHandWeaponType: a.offHandWeaponType ?? null, dualWield: !!a.dualWield,
    weaponElement: (ELEMENTS as readonly string[]).includes(a.weaponElement) ? a.weaponElement : 'Neutral',
    stones: (a.stoneNames ?? []).map((nm) => stones.find((s) => s.name === nm)).filter((s): s is StoneRow => !!s),
    foodSizePct: n(a.foodSizePct), codexPct: n(a.codexPct), codex: a.codex ?? null, ranged: !!a.ranged,
  }), [a, stones]);
}

export function useTarget(monsters: MonsterRow[]): Target {
  const t = useCalc((s) => s.target);
  return useMemo(() => {
    const blank = { raceResistPct: 0, physDmgTakenPct: n(t.physDmgTakenPct), magicDmgTakenPct: n(t.magicDmgTakenPct), rangedDmgTakenPct: 0, dmgReductionBuffPct: n(t.dmgReductionBuffPct), pvpResistPct: n(t.pvpResistPct) };
    const el = ((ELEMENTS as readonly string[]).includes(t.element) ? t.element : 'Neutral') as Element;
    const size = ((SIZES as readonly string[]).includes(t.size) ? t.size : 'Medium') as Size;
    if (t.kind === 'monster') {
      const m = monsters.find((x) => x.name === t.monster) ?? monsters[0];
      return { ...monsterTarget(m as never), ...blank, raceResistPct: 0 };
    }
    return { kind: t.kind, name: t.kind === 'player' ? 'ผู้เล่น' : 'กรอกเอง', def: n(t.def), mdef: n(t.mdef), hp: n(t.hp, 1), defenceElement: el, race: t.race || null, size, ...blank };
  }, [t, monsters]);
}
