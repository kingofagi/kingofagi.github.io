'use client';
/**
 * ไอคอนไอเท็ม/สกิล/มอนจากวิกิ — โหลดตรงจากเซิร์ฟเวอร์ภาพของ The Portal Wiki (ไม่ได้เก็บไฟล์ภาพไว้ในเว็บนี้)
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

/** รายชื่อแบบมีรูปหน้าชื่อ (หิน/ของดรอป/มอน) — iconPrefix 'SS: ' = ใช้รูปหินวิญญาณแทนรูปมอนชื่อเดียวกัน */
export function IconNames({ names, size = 18, iconPrefix = '', className = '' }: { names: string[]; size?: number; iconPrefix?: string; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      {names.map((n, i) => <span key={`${n}-${i}`} className="inline-flex min-w-0 items-center gap-1"><ItemIcon name={`${iconPrefix}${n}`} size={size} />{n}{i < names.length - 1 ? ',' : ''}</span>)}
    </span>
  );
}

/** ข้อความที่ขึ้นต้นด้วยชื่อของ เช่น "Azrael Sword: ต้องมี STR" → ใส่รูปหน้าชื่อ (ไม่มีรูป = ข้อความเปล่า) */
export function LeadIcon({ text, size = 18 }: { text: string; size?: number }) {
  const name = /^([^:]{2,60}): /.exec(text)?.[1];
  if (!name || !imageUrl(name)) return <>{text}</>;
  return <><ItemIcon name={name} size={size} className="mr-1 align-[-0.25em]" />{text}</>;
}
