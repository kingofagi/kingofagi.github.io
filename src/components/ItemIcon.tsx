'use client';
/**
 * ไอคอนไอเทม/สกิล/มอนจากวิกิ — โหลดตรงจากเซิร์ฟเวอร์ภาพของ The Portal Wiki (ไม่ได้เก็บไฟล์ภาพไว้ในเว็บนี้)
 * ภาพเป็นของผู้พัฒนาเกม/ผู้ร่วมเขียนวิกิ · ไม่ส่ง referrer → ได้ภาพย่อตามขนาดที่ขอ (ประหยัดเน็ต)
 * แผนที่ภาพถูกย่อเป็น "a/ab/File.png|cb" เพื่อลดขนาดหน้า
 */
import { useState } from 'react';

const BASE = 'https://static.wikia.nocookie.net/roblox-the-portal/images/';
let MAP: Record<string, string> = {};
/** เรียกครั้งเดียวต่อหน้า (ข้อมูลจาก getImageMap) */
export function setImageMap(m: Record<string, string> | undefined) { if (m) MAP = m; }

export function imageUrl(name: string, size = 64): string | null {
  const v = MAP[name] ?? MAP[`SS: ${name}`];
  if (!v) return null;
  const [path, cb] = v.split('|');
  return `${BASE}${path}/revision/latest/scale-to-width-down/${size}${cb ? `?cb=${cb}` : ''}`;
}

export function ItemIcon({ name, size = 28, fallback, className = '' }: { name: string; size?: number; fallback?: string; className?: string }) {
  const [bad, setBad] = useState(false);
  const url = bad ? null : imageUrl(name, size <= 32 ? 48 : 96);
  if (!url) return fallback ? <span className={`inline-flex shrink-0 items-center justify-center ${className}`} style={{ width: size, height: size, fontSize: size * 0.7 }} aria-hidden>{fallback}</span> : null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer"
      onError={() => setBad(true)} className={`inline-block shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />
  );
}
