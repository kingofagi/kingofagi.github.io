'use client';
/** state ของเครื่องคำนวณ (Zustand + เก็บใน localStorage) — ใช้ร่วมกันระหว่างหน้าคำนวณดาเมจและมอนฟาร์ม */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { defaultAttacker, defaultCombatOptions, type Attacker, type CombatOptions } from '@/engine/combat.ts';
import type { Element, Size } from '@/engine/constants.ts';
import { codexIsEmpty, emptyCodex, sanitizeCodex, type Codex } from '@/engine/codex.ts';

export type AttackerInput = Omit<Attacker, 'stones' | 'codex'> & { stoneNames: string[]; codex: Codex };
export interface TargetInput {
  kind: 'monster' | 'custom' | 'player';
  monster: string;
  def: number; mdef: number; hp: number;
  element: Element; race: string; size: Size;
  pvpResistPct: number; physDmgTakenPct: number; magicDmgTakenPct: number; dmgReductionBuffPct: number;
}
export interface CalcState {
  job: string;
  /** ใช้สเตตัสจากหน้าจัดชุดตัวละครอัตโนมัติ */
  fromBuild: boolean;
  attacker: AttackerInput;
  action: { kind: 'basic' } | { kind: 'skill'; skill: string; level: number };
  target: TargetInput;
  options: CombatOptions;
  farm: { levelMin: number; levelMax: number; zone: string; time: 'all' | 'Day' | 'Night'; useCalc: boolean; damageType: 'physical' | 'magic'; element: Element };
  set: <K extends keyof Omit<CalcState, 'set' | 'reset'>>(k: K, v: CalcState[K]) => void;
  patch: <K extends 'attacker' | 'target' | 'options' | 'farm'>(k: K, v: Partial<CalcState[K]>) => void;
  reset: () => void;
}

const { stones: _s, ...a0 } = defaultAttacker();
const initial = (): Omit<CalcState, 'set' | 'patch' | 'reset'> => ({
  job: 'Enchanter',
  fromBuild: true,
  attacker: { ...a0, mAtk: 300, pAtk: 100, stoneNames: [], codex: emptyCodex() },
  action: { kind: 'skill', skill: 'Aqua Bloom', level: 18 },
  target: { kind: 'monster', monster: 'Queen Bakung', def: 0, mdef: 0, hp: 100000, element: 'Neutral', race: '', size: 'Medium', pvpResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, dmgReductionBuffPct: 0 },
  options: defaultCombatOptions(),
  farm: { levelMin: 1, levelMax: 100, zone: '', time: 'all', useCalc: true, damageType: 'magic', element: 'Water' },
});

export const useCalc = create<CalcState>()(
  persist(
    (set) => ({
      ...initial(),
      set: (k, v) => set({ [k]: v } as Partial<CalcState>),
      patch: (k, v) => set((s) => ({ [k]: { ...s[k], ...v } } as Partial<CalcState>)),
      reset: () => set(initial()),
    }),
    {
      name: 'portal-calc-v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true, // static export: โหลดค่าเดิมหลัง mount กัน hydration mismatch
      // ค่าเก่าที่เสีย/ขาด field → เติมจากค่าเริ่มต้น
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<CalcState>;
        const i = initial();
        return {
          ...current,
          job: typeof p.job === 'string' ? p.job : i.job,
          fromBuild: typeof p.fromBuild === 'boolean' ? p.fromBuild : i.fromBuild,
          attacker: (() => {
            const a = { ...i.attacker, ...(p.attacker ?? {}) };
            a.codex = sanitizeCodex(a.codex);
            // ค่าเก่า: ช่อง "บัฟดาเมจ" แยก → รวมเข้า Dmg Up (เป็นค่าเดียวกัน)
            if (typeof a.buffPct === 'number' && a.buffPct !== 0) { a.dmgUp = (Number(a.dmgUp) || 0) + a.buffPct; a.buffPct = 0; }
            a.stoneNames = Array.isArray(a.stoneNames) ? a.stoneNames.filter((x): x is string => typeof x === 'string').slice(0, 40) : [];
            // ค่าเก่า: Codex ช่องเดียว → ย้ายไปเป็น "Codex vs all"
            if (codexIsEmpty(a.codex) && typeof a.codexPct === 'number' && a.codexPct > 0) { a.codex = { ...a.codex, all: Math.min(100, a.codexPct) }; a.codexPct = 0; }
            return a;
          })(),
          action: p.action && (p.action.kind === 'basic' || (p.action.kind === 'skill' && typeof p.action.skill === 'string')) ? p.action : i.action,
          target: { ...i.target, ...(p.target ?? {}) },
          options: { ...i.options, ...(p.options ?? {}) },
          farm: { ...i.farm, ...(p.farm ?? {}) },
        };
      },
    },
  ),
);
