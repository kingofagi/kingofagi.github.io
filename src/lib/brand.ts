/** ภาพแบรนด์ (King of Agi) — ไฟล์ย่อแล้วใน public/brand สร้างจาก scripts/brand/make-brand.py */
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
export const brand = (f: string) => `${BASE}/brand/${f}`;
