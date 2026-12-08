'use client';
/** state ของหน้าจัดชุดตัวละคร (ช่องใส่ของ) — เก็บใน localStorage แยกจากหน้าคำนวณดาเมจ */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { BuffInput, PieceInput } from '@/engine/build-stats.ts';
import { emptyCodex, sanitizeCodex, type Codex } from '@/engine/codex.ts';
import type { StatBlock } from '@/engine/stats.ts';
import { SKILL_POINTS } from '@/engine/constants.ts';
import { clampRunes, safePerLevel } from '@/engine/skill-points.ts';

export interface BuildState {
  race: string;
  level: number;
  job: string;
  alloc: StatBlock;
  gear: Record<string, PieceInput>;
  pet: { name: string; level: number } | null;
  mount: string;
  title: string;
  skillLevels: Record<string, number>;
  /** ดาเมจต่อลูกที่เห็นในเกม (ไว้เทียบ) */
  inGameHits: Record<string, number>;
  target: string; // '__dummy' = หุ่นฝึกไม่มีป้องกัน
  mountIgnoresCap: boolean;
  /** ชุดของที่บันทึกไว้ (ฟาร์ม/ตีบอส/PvP/…) */
  presets: Record<string, GearSet>;
  /** ชื่อ build ปัจจุบัน */
  name: string;
  /** คลัง build (เก็บเป็น share code) */
  library: LibraryEntry[];
  /** บัฟที่เปิดอยู่ (อาหาร + สกิลบัฟ) */
  buffs: BuffInput;
  /** Codex ของบัญชี (ไม่ผูกกับ build — ล้าง build แล้วยังอยู่) */
  codex: Codex;
  /** แต้มสกิลต่อเลเวล (วิกิยังไม่ระบุ — ผู้ใช้ตั้งเอง) */
  skillPtsPerLevel: number;
  /** Skill Point Runestone ที่ใช้ไปแล้ว (0–40) */
  skillRunes: number;
  setField: <K extends keyof BuildData>(k: K, v: BuildData[K]) => void;
  setPiece: (slot: string, p: PieceInput | null) => void;
  reset: () => void;
}
type BuildData = Omit<BuildState, 'setField' | 'setPiece' | 'reset'>;
export interface LibraryEntry { id: string; name: string; code: string; savedAt: number }
export interface GearSet { gear: Record<string, PieceInput>; pet: { name: string; level: number } | null; mount: string; title: string; savedAt: number }

const initial = (): BuildData => ({
  race: 'Elf', level: 50, job: 'Enchanter',
  alloc: { STR: 0, VIT: 0, AGI: 0, DEX: 0, INT: 0, WIS: 0 },
  gear: {}, pet: null, mount: '', title: '', skillLevels: {}, inGameHits: {}, target: '__dummy', mountIgnoresCap: true, presets: {}, name: 'บิลด์ของฉัน', library: [], buffs: { foods: [], skills: {} }, codex: emptyCodex(), skillPtsPerLevel: SKILL_POINTS.perLevelDefault, skillRunes: 0,
});
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const useBuild = create<BuildState>()(
  persist(
    (set) => ({
      ...initial(),
      setField: (k, v) => set({ [k]: v } as Partial<BuildState>),
      setPiece: (slot, p) => set((s) => {
        const gear = { ...s.gear };
        if (p) gear[slot] = p; else delete gear[slot];
        return { gear };
      }),
      // ล้าง build แต่เก็บคลังและชุดของไว้
      reset: () => set((st) => ({ ...initial(), library: st.library, presets: st.presets, codex: st.codex, skillPtsPerLevel: st.skillPtsPerLevel })),
    }),
    {
      name: 'portal-build-v1', version: 1, storage: createJSONStorage(() => localStorage), skipHydration: true,
      merge: (persisted, current) => {
        const p = isObj(persisted) ? (persisted as Partial<BuildData>) : {};
        const i = initial();
        const alloc = { ...i.alloc };
        if (isObj(p.alloc)) for (const k of Object.keys(alloc) as (keyof StatBlock)[]) alloc[k] = Math.max(0, Math.floor(num((p.alloc as any)[k], 0)));
        const gear: Record<string, PieceInput> = {};
        if (isObj(p.gear)) for (const [slot, g] of Object.entries(p.gear)) {
          if (!isObj(g) || typeof g.item !== 'string') continue;
          gear[slot] = {
            item: g.item, upgrade: Math.min(10, Math.max(0, Math.floor(num(g.upgrade, 0)))),
            shown: isObj(g.shown) ? Object.fromEntries(Object.entries(g.shown).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) as Record<string, number> : {},
            initialSlots: Math.min(2, Math.max(0, Math.floor(num(g.initialSlots, 0)))),
            stones: Array.isArray(g.stones) ? g.stones.filter((x): x is string => typeof x === 'string').slice(0, 4) : [],
            identify: isObj(g.identify) && typeof g.identify.stat === 'string' ? { stat: g.identify.stat, value: num(g.identify.value, 0) } : null,
          };
        }
        return {
          ...current, ...i,
          race: typeof p.race === 'string' ? p.race : i.race,
          level: Math.min(100, Math.max(1, Math.floor(num(p.level, i.level)))),
          job: typeof p.job === 'string' ? p.job : i.job,
          alloc, gear,
          pet: isObj(p.pet) && typeof p.pet.name === 'string' ? { name: p.pet.name, level: Math.min(20, Math.max(1, Math.floor(num(p.pet.level, 1)))) } : null,
          mount: typeof p.mount === 'string' ? p.mount : '',
          title: typeof p.title === 'string' ? p.title : '',
          skillLevels: isObj(p.skillLevels) ? Object.fromEntries(Object.entries(p.skillLevels).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Math.min(24, Math.max(0, Math.floor(v as number)))])) : {},
          inGameHits: isObj(p.inGameHits) ? Object.fromEntries(Object.entries(p.inGameHits).filter(([, v]) => typeof v === 'number' && (v as number) >= 0)) as Record<string, number> : {},
          target: typeof p.target === 'string' ? p.target : i.target,
          mountIgnoresCap: typeof p.mountIgnoresCap === 'boolean' ? p.mountIgnoresCap : true,
          name: typeof p.name === 'string' ? p.name.slice(0, 80) : i.name,
          codex: sanitizeCodex(p.codex),
          skillPtsPerLevel: safePerLevel(num(p.skillPtsPerLevel, i.skillPtsPerLevel)),
          skillRunes: clampRunes(num(p.skillRunes, 0)),
          buffs: {
            foods: isObj(p.buffs) && Array.isArray(p.buffs.foods) ? p.buffs.foods.filter((x): x is string => typeof x === 'string').slice(0, 3) : [],
            skills: isObj(p.buffs) && isObj(p.buffs.skills) ? Object.fromEntries(Object.entries(p.buffs.skills).filter(([, v]) => isObj(v) && typeof v.level === 'number')
              .map(([k, v]) => [k, { level: Math.min(24, Math.max(0, Math.floor((v as { level: number }).level))), override: typeof (v as { override?: unknown }).override === 'number' ? (v as { override: number }).override : null }])) : {},
          },
          library: Array.isArray(p.library) ? p.library.filter((e): e is LibraryEntry => isObj(e) && typeof e.code === 'string' && typeof e.name === 'string' && e.code.length < 20000).slice(0, 50).map((e) => ({ id: typeof e.id === 'string' ? e.id : String(e.savedAt), name: e.name.slice(0, 80), code: e.code, savedAt: num(e.savedAt, 0) })) : [],
          presets: isObj(p.presets) ? Object.fromEntries(Object.entries(p.presets).filter(([k, v]) => k.length <= 40 && isObj(v) && isObj((v as GearSet).gear)).slice(0, 20)) as Record<string, GearSet> : {},
        };
      },
    },
  ),
);
