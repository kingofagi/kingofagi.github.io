'use client';
/** ภาษาที่เลือก (ไทย/อังกฤษ) — เก็บใน localStorage 'portal-lang-v1' */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type Lang = 'th' | 'en';
interface LangState { lang: Lang; setLang: (l: Lang) => void }

export const useLang = create<LangState>()(persist(
  (set) => ({ lang: 'th', setLang: (lang) => set({ lang: lang === 'en' ? 'en' : 'th' }) }),
  {
    name: 'portal-lang-v1',
    storage: createJSONStorage(() => localStorage),
    partialize: (s) => ({ lang: s.lang }),
    // โหลดค่าหลัง hydrate (LangRuntime เรียก rehydrate) — กัน HTML ที่ build เป็นไทยไม่ตรงกับ state ตอน hydrate
    skipHydration: true,
    // ค่าเสีย/แก้มือใน localStorage → กลับเป็นไทย
    merge: (p, cur) => ({ ...cur, lang: (p as Partial<LangState>)?.lang === 'en' ? 'en' : 'th' }),
  },
));
