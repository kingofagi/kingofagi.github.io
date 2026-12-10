import { COMPARE_MAX_BUILDS, COMPARE_MIN_BUILDS } from '../../lib/limits.ts';
import type { IconName } from './icons.tsx';

export interface NavLink { href: string; label: string; short: string; icon: IconName; desc: string }

/** เมนูหลัก (ลำดับเดียวกันทั้งแถบซ้ายและแถบล่างมือถือ) */
export const NAV: NavLink[] = [
  { href: '/', label: 'เปิดหน้าแรก', short: 'หน้าแรก', icon: 'home', desc: '' },
  { href: '/build/', label: 'จัดชุดตัวละคร', short: 'บิลด์', icon: 'build', desc: 'ใส่ของ แจกแต้ม สกิล ดาเมจ แชร์ลิงก์' },
  { href: '/compare/', label: 'เปรียบเทียบบิลด์', short: 'เทียบ', icon: 'compare', desc: `วาง ${COMPARE_MIN_BUILDS}–${COMPARE_MAX_BUILDS} บิลด์ข้างกัน เทียบ DPS/TTK สเตตัส และมอนฟาร์ม` },
  { href: '/gear/', label: 'ปรับแต่งอุปกรณ์', short: 'ตีบวก', icon: 'gear', desc: 'ตีบวก · Transmute · Identify · หิน Spirit' },
  { href: '/farm/', label: 'ค้นหามอนฟาร์ม', short: 'ฟาร์ม', icon: 'farm', desc: 'มอนไหนคุ้ม EXP ที่สุดกับบิลด์นี้' },
  { href: '/boss/', label: 'จับเวลาบอส', short: 'บอส', icon: 'boss', desc: 'จับเวลามินิบอส แจ้งเตือนในเครื่อง/Discord' },
  { href: '/guild/', label: 'จัดการกิลด์', short: 'กิลด์', icon: 'guild', desc: 'สมาชิก นัดตีบอส จัดปาร์ตี้ แต้ม คลังกิลด์ — ล็อกอินด้วย Discord' },
  { href: '/tools/', label: 'เปิดเครื่องมือ', short: 'อื่นๆ', icon: 'tools', desc: 'ดรอป/กาชา, ความเร็ว, พืช, หลอมแร่, ไฟฟ้า' },
];

/** หน้าปัจจุบัน (ไม่สนเครื่องหมาย / ท้าย และ basePath ถูกตัดโดย Next แล้ว) */
export function isActive(path: string | null, href: string): boolean {
  const p = (path ?? '/').replace(/\/?$/, '/');
  if (href === '/') return p === '/';
  // /b/ (บิลด์ที่แชร์) อยู่ใต้หมวดจัดชุดตัวละคร
  if (href === '/build/' && p === '/b/') return true;
  return p.startsWith(href);
}
