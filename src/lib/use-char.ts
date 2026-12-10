'use client';
/** ตัวละครที่ผู้ใช้เลือกเป็นภาพประจำ (ฉากหน้าจัดชุด / ค่าเริ่มต้นของการ์ดและรูปโพสต์) — จำไว้ในเครื่อง */
import { useEffect, useState } from 'react';
import { isChar, type CharId } from './art.ts';

export const CHAR_KEY = 'portal-char-v1';
export function getChar(): CharId {
  try { const v = localStorage.getItem(CHAR_KEY); if (isChar(v)) return v; } catch { /* ไม่มี storage */ }
  return 'healer';
}
export function setChar(id: CharId) {
  try { localStorage.setItem(CHAR_KEY, id); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('portal-char', { detail: id }));
}
export function useChar(): [CharId, (id: CharId) => void] {
  const [c, setC] = useState<CharId>('healer');
  useEffect(() => {
    setC(getChar());
    const on = (e: Event) => setC((e as CustomEvent<CharId>).detail);
    window.addEventListener('portal-char', on);
    return () => window.removeEventListener('portal-char', on);
  }, []);
  return [c, setChar];
}
