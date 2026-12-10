'use client';
/**
 * สร้างรูปอุปกรณ์ไว้โพสตลาด (ซื้อ/ขาย/แลกเปลี่ยน) — ชื่อสเตตัสแต่ละตัวเป็นสีตามระดับค่าสุ่ม ไม่มีตัวเลข
 * - ฟอร์ม/ธีมรูป 6 แบบ (ตามแม่แบบ portal-toolkit-image-templates.md): Portal, Dark Fantasy, High Fantasy, Isekai, Cozy, Cyberpunk
 * - ขนาด: แนวนอน 16:9 (การ์ดเท่ากันเป็นตาราง) หรือแนวตั้ง (2 คอลัมน์ ยาวตามจำนวนของ)
 * - ภาษาในรูป: ไทยล้วน หรืออังกฤษล้วน (ชื่อไอเท็มเป็นชื่อเฉพาะในเกม คงไว้ตามเกม)
 * วาดด้วย canvas ทั้งหมด (ข้อความ/ชื่อไอเท็มถูกต้องเสมอ) → ดาวน์โหลด PNG / คัดลอกรูป
 * รูปไอเท็มโหลดจากวิกิแบบ CORS — โหลดไม่ได้จะวาดตัวอักษรแรกแทน (รูปยังบันทึกได้)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PieceReport } from '@/engine/build-stats.ts';
import { useLang } from '@/i18n/lang.ts';
import { THEMES, getTheme, type ThemeId } from '@/lib/theme.ts';
import { THEME_PORTRAIT } from '../shell/ThemePicker.tsx';
import { imageUrl } from '../ItemIcon.tsx';
import { ALL_SLOTS } from './GearBoard.tsx';
import { GemButton } from '../fantasy.tsx';
import { inputCls } from '../ui.tsx';

/** สีระดับค่าสุ่ม (ตามแม่แบบ) */
export const TIER_COLORS: Record<string, string> = {
  Common: '#A8ADB5', Uncommon: '#58D69C', Rare: '#60ADFA', Epic: '#C49AFA', Legendary: '#FFB64D',
};
const TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const;

export type PLang = 'th' | 'en';
const TH_STAT: Record<string, string> = {
  'Attack Speed': 'ความเร็วโจมตี', 'Block Chance': 'โอกาสบล็อก', 'Cast Speed': 'ความเร็วร่าย', 'Crit Damage': 'ดาเมจคริติคอล', 'Crit Rate': 'อัตราคริติคอล',
  'Crop Speed': 'ความเร็วปลูกพืช', 'Damage Bonus': 'โบนัสดาเมจ', 'EXP Bonus': 'โบนัสค่าประสบการณ์', 'Extra Bag Slots': 'ช่องกระเป๋าเพิ่ม', 'Glide Sink Rate': 'อัตราร่อนตก',
  'Glide Speed': 'ความเร็วร่อน', 'HP Regen': 'ฟื้นฟูพลังชีวิต', 'Ignore DEF': 'เจาะเกราะ', 'MP Regen': 'ฟื้นฟูมานา', 'Magic Damage': 'พลังโจมตีเวท',
  'Magic Defense': 'ป้องกันเวท', 'Max HP': 'พลังชีวิตสูงสุด', 'Max MP': 'มานาสูงสุด', 'Mineral Chance': 'โอกาสได้แร่', 'Mining Speed': 'ความเร็วขุดแร่',
  'Move Speed': 'ความเร็วเคลื่อนที่', 'Perfect Block': 'บล็อกสมบูรณ์', 'Physical Damage': 'พลังโจมตีกายภาพ', 'Physical Defense': 'ป้องกันกายภาพ',
  'Process Speed': 'ความเร็วแปรรูป', 'Produce Speed': 'ความเร็วผลิต', 'PvE Resist': 'ต้านทานมอนสเตอร์', 'PvP Resist': 'ต้านทานผู้เล่น',
};
const EN_SLOT: Record<string, string> = {
  Head: 'Helmet', Hands: 'Gloves', Chest: 'Chest', Legs: 'Legs', Feet: 'Boots', Necklace: 'Necklace', Bracelet: 'Bracelet', 'Main Hand': 'Weapon', 'Off Hand': 'Off Hand',
  Bag: 'Bag', Mount: 'Mount', Pet: 'Pet', Wing: 'Wings', 'Upper Headgear': 'Upper Headgear', 'Middle Headgear': 'Middle Headgear', 'Lower Headgear': 'Lower Headgear',
};
const TXT = {
  th: { titles: ['ต้องการซื้อ', 'ขาย', 'แลกเปลี่ยน', 'เปิดรับข้อเสนอ'], legend: 'สีชื่อสเตตัส = ระดับค่าสุ่ม (ไม่แสดงตัวเลข)', stones: 'หิน', empty: 'ยังไม่ได้เลือกไอเท็ม',
    rar: { Common: 'ทั่วไป', Uncommon: 'ไม่ธรรมดา', Rare: 'หายาก', Epic: 'มหากาพย์', Legendary: 'ตำนาน' } as Record<string, string> },
  en: { titles: ['WTB', 'WTS', 'WTT', 'LOOKING FOR OFFER'], legend: 'Stat color = roll tier (values hidden)', stones: 'Stones', empty: 'No items selected',
    rar: { Common: 'Common', Uncommon: 'Uncommon', Rare: 'Rare', Epic: 'Epic', Legendary: 'Legendary' } as Record<string, string> },
};
const statLabel = (s: string, l: PLang) => (l === 'th' ? TH_STAT[s] ?? s : s);

export interface ImgPiece { slot: string; slotLabel: string; name: string; tier?: string | null; upgrade: number; rarity: string | null; stats: { stat: string; tier: string | null }[]; stones: string[] }

/** แปลง pieces ของบิลด์ → ข้อมูลสำหรับวาดรูป (เรียงตามช่อง) */
export function imgPiecesFrom(pieces: PieceReport[]): ImgPiece[] {
  const order = ALL_SLOTS.map((s) => s.id);
  return [...pieces].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)).map((p) => {
    const rolls = p.stats.filter((s) => s.rollPct != null).map((s) => s.rollPct!);
    const avg = rolls.length ? rolls.reduce((a, b) => a + b, 0) / rolls.length : null;
    const rarity = avg == null ? null : avg >= 80 ? 'Legendary' : avg >= 60 ? 'Epic' : avg >= 40 ? 'Rare' : avg >= 20 ? 'Uncommon' : 'Common';
    return {
      slot: p.slot, slotLabel: ALL_SLOTS.find((s) => s.id === p.slot)?.label ?? p.slot, name: p.item.name, tier: p.item.tier ?? null, upgrade: p.upgrade, rarity,
      stats: p.stats.map((s) => ({ stat: s.stat, tier: s.rarity })), stones: p.stones.map((s) => s.name),
    };
  });
}

/* ---------------- ฟอร์ม/ธีมรูป ---------------- */
type Ctx = CanvasRenderingContext2D;
export interface PStyle {
  bg: (c: Ctx, W: number, H: number) => void;
  frame: (c: Ctx, W: number, H: number) => void;
  card: { fill: string; border: string | null; shape: 'oct' | 'round' | 'bevel'; glow?: string };
  titleSans?: boolean; titleColor: string; titleUpper?: boolean; accent: string; text: string; sub: string; faint: string;
  iconBg: string; brand: string; line: string; statBg: (color: string) => string; fixed: string;
}
export const DISP = "'Cinzel', 'Noto Serif Thai', serif";
export const SANS = "'Inter', 'Noto Sans Thai', system-ui, sans-serif";

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function octPath(c: Ctx, x: number, y: number, w: number, h: number, k: number) {
  c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.lineTo(x + w, y + k); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x + k, y + h); c.lineTo(x, y + h - k); c.lineTo(x, y + k); c.closePath();
}
export function bevelPath(c: Ctx, x: number, y: number, w: number, h: number, k: number) {
  c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x, y + h); c.lineTo(x, y + k); c.closePath();
}
export function roundPath(c: Ctx, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }
export function shape(c: Ctx, s: PStyle['card']['shape'], x: number, y: number, w: number, h: number, k: number) {
  if (s === 'round') roundPath(c, x, y, w, h, k); else if (s === 'bevel') bevelPath(c, x, y, w, h, k); else octPath(c, x, y, w, h, k);
}
export function diamond(c: Ctx, cx: number, cy: number, r: number, color: string) {
  c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.closePath(); c.fillStyle = color; c.fill();
}
export function glowSpot(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
export const alpha = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

export const STYLES: Record<ThemeId, PStyle> = {
  portal: {
    bg: (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#121820'); g.addColorStop(1, '#0b0e13'); c.fillStyle = g; c.fillRect(0, 0, W, H); glowSpot(c, W * 0.85, 0, W * 0.4, 'rgba(63,208,189,.08)'); },
    frame: (c, W, H) => { c.strokeStyle = '#c08a52'; c.lineWidth = 2; octPath(c, 12, 12, W - 24, H - 24, 22); c.stroke(); c.strokeStyle = 'rgba(192,138,82,.35)'; c.lineWidth = 1; octPath(c, 20, 20, W - 40, H - 40, 18); c.stroke(); },
    card: { fill: '#1b232c', border: null, shape: 'oct' }, titleColor: '#f3ead8', accent: '#3fd0bd', text: '#f3ead8', sub: '#b9ad98', faint: '#b9ad98',
    iconBg: '#efe6d6', brand: '#c08a52', line: 'rgba(192,138,82,.45)', statBg: (col) => alpha(col, 0.13), fixed: '#ece4d4',
  },
  gothic: {
    bg: (c, W, H) => {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#101016'); g.addColorStop(0.5, '#1d1018'); g.addColorStop(1, '#101016'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      glowSpot(c, W / 2, -H * 0.1, W * 0.55, 'rgba(121,40,60,.45)');
      glowSpot(c, 40, H - 30, 220, 'rgba(255,170,90,.16)'); glowSpot(c, W - 40, H - 30, 220, 'rgba(255,170,90,.16)');
      // ซุ้มโค้งแหลมโกธิก + หน้าต่างกุหลาบ (จางๆ ขอบบน)
      c.strokeStyle = 'rgba(184,150,98,.18)'; c.lineWidth = 2;
      for (const [cx, w] of [[W * 0.5, 260], [W * 0.5, 200]] as const) { c.beginPath(); c.moveTo(cx - w / 2, 150); c.quadraticCurveTo(cx - w / 2, 40, cx, 18); c.quadraticCurveTo(cx + w / 2, 40, cx + w / 2, 150); c.stroke(); }
      for (const x of [110, W - 110]) { c.beginPath(); c.arc(x, 96, 46, 0, Math.PI * 2); c.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; c.beginPath(); c.moveTo(x, 96); c.lineTo(x + Math.cos(a) * 46, 96 + Math.sin(a) * 46); c.stroke(); } c.beginPath(); c.arc(x, 96, 18, 0, Math.PI * 2); c.stroke(); }
      const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    },
    frame: (c, W, H) => {
      c.strokeStyle = '#b89662'; c.lineWidth = 3; octPath(c, 14, 14, W - 28, H - 28, 26); c.stroke();
      c.strokeStyle = 'rgba(121,40,60,.9)'; c.lineWidth = 2; octPath(c, 24, 24, W - 48, H - 48, 20); c.stroke();
      for (const [x, y] of [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]]) diamond(c, x, y, 9, '#b89662');
    },
    card: { fill: 'rgba(30,22,28,.94)', border: 'rgba(184,150,98,.55)', shape: 'oct' }, titleColor: '#f0e6d5', accent: '#b89662', text: '#f0e6d5', sub: '#cdb9a6', faint: '#b8a596',
    iconBg: '#efe3d3', brand: '#b89662', line: 'rgba(184,150,98,.45)', statBg: (col) => alpha(col, 0.12), fixed: '#f0e6d5',
  },
  mythic: {
    bg: (c, W, H) => {
      const g = c.createRadialGradient(W / 2, -H * 0.2, 0, W / 2, -H * 0.2, Math.max(W, H) * 1.1); g.addColorStop(0, '#2c548c'); g.addColorStop(0.45, '#101b36'); g.addColorStop(1, '#080f22'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = 0.07; c.fillStyle = '#ffe9a8';
      for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(W / 2, -40); c.lineTo(W / 2 + k * W * 0.12 - 50, H); c.lineTo(W / 2 + k * W * 0.12 + 50, H); c.closePath(); c.fill(); }
      c.restore();
      const r = rng(7); c.fillStyle = '#fff6dc'; for (let k = 0; k < 140; k++) { c.globalAlpha = 0.2 + r() * 0.6; c.beginPath(); c.arc(r() * W, r() * H, r() * 1.6 + 0.3, 0, Math.PI * 2); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = 'rgba(214,177,94,.06)'; for (const x of [44, W - 84]) { c.fillRect(x, 90, 40, H - 180); }
    },
    frame: (c, W, H) => {
      c.strokeStyle = '#d6b15e'; c.lineWidth = 3; roundPath(c, 14, 14, W - 28, H - 28, 18); c.stroke();
      c.strokeStyle = 'rgba(214,177,94,.4)'; c.lineWidth = 1; roundPath(c, 24, 24, W - 48, H - 48, 12); c.stroke();
      // ช่อลอเรลกลางล่าง
      c.fillStyle = '#d6b15e';
      for (const dir of [-1, 1]) for (let k = 0; k < 7; k++) { c.save(); c.translate(W / 2 + dir * (18 + k * 13), H - 22 - Math.sin(k * 0.45) * 8); c.rotate(dir * (0.5 + k * 0.08)); c.beginPath(); c.ellipse(0, 0, 8, 3.5, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
      diamond(c, W / 2, H - 22, 7, '#73c9f2');
    },
    card: { fill: 'rgba(22,38,72,.94)', border: 'rgba(214,177,94,.6)', shape: 'round' }, titleColor: '#f8eac4', accent: '#d6b15e', text: '#fff6dc', sub: '#d9cda8', faint: '#c4b894',
    iconBg: '#f8eac4', brand: '#d6b15e', line: 'rgba(214,177,94,.45)', statBg: (col) => alpha(col, 0.14), fixed: '#f8eac4',
  },
  isekai: {
    bg: (c, W, H) => {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b1831'); g.addColorStop(1, '#16335a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      glowSpot(c, W * 0.86, 70, 300, 'rgba(135,97,220,.28)');
      // วงเวทมุมขวาบน
      const cx = W - 150, cy = 105; c.strokeStyle = 'rgba(70,204,245,.32)'; c.lineWidth = 1.5;
      for (const r of [92, 74, 40]) { c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke(); }
      for (let k = 0; k < 2; k++) { c.beginPath(); for (let j = 0; j < 3; j++) { const a = -Math.PI / 2 + k * Math.PI / 3 + (j * 2 * Math.PI) / 3; const x = cx + Math.cos(a) * 74, y = cy + Math.sin(a) * 74; if (j) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); c.stroke(); }
      for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86); c.lineTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); c.stroke(); }
      c.strokeStyle = 'rgba(135,97,220,.25)'; c.lineWidth = 1;
      for (let k = 0; k < 6; k++) { const y = H - 60 - k * 22; c.beginPath(); c.moveTo(30, y); c.lineTo(160 + k * 20, y); c.lineTo(180 + k * 20, y - 14); c.stroke(); diamond(c, 180 + k * 20, y - 14, 3, 'rgba(135,97,220,.6)'); }
    },
    frame: (c, W, H) => {
      c.strokeStyle = 'rgba(70,204,245,.8)'; c.lineWidth = 1.5; c.strokeRect(18, 18, W - 36, H - 36);
      c.strokeStyle = '#46ccf5'; c.lineWidth = 4;
      for (const [x, y, dx, dy] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]) { c.beginPath(); c.moveTo(x, y + dy * 46); c.lineTo(x, y); c.lineTo(x + dx * 46, y); c.stroke(); }
      diamond(c, W / 2, 18, 7, '#46ccf5'); diamond(c, W / 2, H - 18, 7, '#8761dc');
    },
    card: { fill: 'rgba(12,28,58,.82)', border: 'rgba(70,204,245,.7)', shape: 'bevel', glow: 'rgba(70,204,245,.35)' }, titleSans: true, titleColor: '#e7f4ff', accent: '#46ccf5', text: '#e7f4ff', sub: '#b8d0ea', faint: '#a2bbd5',
    iconBg: '#e7f4ff', brand: '#46ccf5', line: 'rgba(70,204,245,.45)', statBg: (col) => alpha(col, 0.14), fixed: '#e7f4ff',
  },
  cozy: {
    bg: (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4a3e2f'); g.addColorStop(1, '#2f271d'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const r = rng(3); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1.2;
      for (let y = 30; y < H; y += 26) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 60) c.lineTo(x, y + Math.sin(x / 140 + y) * 3 + (r() - 0.5) * 2); c.stroke(); }
      glowSpot(c, W - 120, 60, 260, 'rgba(240,194,122,.28)');
    },
    frame: (c, W, H) => {
      c.strokeStyle = '#73583e'; c.lineWidth = 22; roundPath(c, 11, 11, W - 22, H - 22, 26); c.stroke();
      c.strokeStyle = '#e8d8b6'; c.globalAlpha = 0.45; c.lineWidth = 2; roundPath(c, 26, 26, W - 52, H - 52, 16); c.stroke(); c.globalAlpha = 1;
      const leaf = (x: number, y: number, a: number) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#839a73'; c.beginPath(); c.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2); c.fill(); c.restore(); };
      for (const [x, y, s] of [[34, 34, 1], [W - 34, 34, -1], [34, H - 34, -1], [W - 34, H - 34, 1]] as const) {
        for (let k = 0; k < 4; k++) leaf(x + s * k * 14, y + (k % 2 ? 8 : -6), s * (0.4 + k * 0.35));
        c.fillStyle = '#f2b8c6'; c.beginPath(); c.arc(x + s * 6, y + 14, 5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(x + s * 30, y - 10, 4, 0, Math.PI * 2); c.fill();
      }
      // โคมไฟ
      const lx = W - 120; c.strokeStyle = '#5c4a35'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 22); c.lineTo(lx, 44); c.stroke();
      c.fillStyle = '#f0c27a'; roundPath(c, lx - 12, 44, 24, 30, 6); c.fill(); c.fillStyle = '#5c4a35'; c.fillRect(lx - 14, 42, 28, 5); c.fillRect(lx - 14, 72, 28, 5);
    },
    card: { fill: 'rgba(44,36,27,.96)', border: 'rgba(232,216,182,.45)', shape: 'round' }, titleColor: '#f5ebd8', accent: '#839a73', text: '#f5ebd8', sub: '#d9c8a6', faint: '#cdbb97',
    iconBg: '#f5ebd8', brand: '#e8d8b6', line: 'rgba(232,216,182,.4)', statBg: (col) => alpha(col, 0.15), fixed: '#f5ebd8',
  },
  cyber: {
    bg: (c, W, H) => {
      c.fillStyle = '#090d1c'; c.fillRect(0, 0, W, H);
      glowSpot(c, W * 0.15, -40, 420, 'rgba(240,67,214,.16)'); glowSpot(c, W * 0.9, H + 40, 460, 'rgba(0,229,255,.12)');
      c.strokeStyle = 'rgba(0,229,255,.06)'; c.lineWidth = 1; for (let x = 0; x < W; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.018)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
      c.strokeStyle = 'rgba(121,88,232,.4)'; c.lineWidth = 1.5;
      for (let k = 0; k < 5; k++) { const y = 60 + k * 16; c.beginPath(); c.moveTo(W - 30, y); c.lineTo(W - 140 - k * 18, y); c.lineTo(W - 160 - k * 18, y + 20); c.stroke(); c.fillStyle = 'rgba(0,229,255,.7)'; c.fillRect(W - 163 - k * 18, y + 18, 5, 5); }
    },
    frame: (c, W, H) => {
      c.save(); c.shadowColor = 'rgba(0,229,255,.7)'; c.shadowBlur = 12; c.strokeStyle = '#00e5ff'; c.lineWidth = 2; bevelPath(c, 16, 16, W - 32, H - 32, 34); c.stroke(); c.restore();
      c.strokeStyle = '#f043d6'; c.lineWidth = 4; c.beginPath(); c.moveTo(16, 16 + 34 + 60); c.lineTo(16, 50); c.lineTo(50, 16); c.lineTo(50 + 120, 16); c.stroke();
      c.beginPath(); c.moveTo(W - 16, H - 50 - 60); c.lineTo(W - 16, H - 50); c.lineTo(W - 50, H - 16); c.lineTo(W - 170, H - 16); c.stroke();
    },
    card: { fill: 'rgba(14,21,46,.92)', border: 'rgba(0,229,255,.65)', shape: 'bevel', glow: 'rgba(0,229,255,.4)' }, titleSans: true, titleUpper: true, titleColor: '#e6ecff', accent: '#f043d6', text: '#e6ecff', sub: '#aab4d6', faint: '#9faacb',
    iconBg: '#dfe6ff', brand: '#00e5ff', line: 'rgba(0,229,255,.4)', statBg: (col) => alpha(col, 0.13), fixed: '#e6ecff',
  },
};

type PosterLang = PLang | 'both';
const tl = (l: PosterLang): PLang => (l === 'en' ? 'en' : 'th');
interface Opts { style: ThemeId; layout: 'square' | 'wide' | 'tall'; lang: PosterLang; title: string; note: string; showUpgrade: boolean; showStones: boolean; showFixed: boolean; picked: Set<string> }

export const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
  const t = setTimeout(() => res(null), 6000);
  im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); };
  im.src = src;
});
export function fit(c: Ctx, text: string, max: number) {
  if (c.measureText(text).width <= max) return text;
  let t = text; while (t.length > 1 && c.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

const SUB = {
  th: ['ประกาศรับซื้อไอเท็ม', 'ประกาศขายไอเท็ม', 'ประกาศแลกเปลี่ยนไอเท็ม', 'เปิดรับข้อเสนอ'],
  en: ['WANT TO BUY (WTB)', 'WANT TO SELL (WTS)', 'WANT TO TRADE (WTT)', 'LOOKING FOR OFFER'],
};
const BIG_TITLE_EN = ['WANT TO BUY', 'WANT TO SELL', 'WANT TO TRADE', 'LOOKING FOR OFFER'];

/** โปสเตอร์ 1:1 (ตามภาพตัวอย่างของผู้ใช้): หัวป้ายธง + ตัวละครธีมมุมขวาบน + การ์ดไอเท็ม 2 คอลัมน์ + pill สเตตัสตามระดับ + legend + ป้ายแบรนด์ */
function drawSquare(cv: HTMLCanvasElement, items: ImgPiece[], o: Opts, icons: Map<string, HTMLImageElement | null>) {
  const st = STYLES[o.style] ?? STYLES.portal;
  const L = tl(o.lang), T = TXT[L];
  const W = 1600, P = 56, GAP = 26, S = 1;
  const colW = (W - P * 2 - GAP) / 2;
  const list = items.filter((i) => o.picked.has(i.slot)).map((i) => ({ ...i, stats: o.showFixed ? i.stats : i.stats.filter((x) => x.tier) }));
  const ART = 190, PILL_H = 42, PILL_GAP = 10;
  const cardH = (i: (typeof list)[number]) => Math.max(ART + 40, 132 + Math.ceil(i.stats.length / 2) * (PILL_H + PILL_GAP) + (o.showStones && i.stones.length ? 40 : 0) + 12);
  const colY = [0, 0];
  const place = list.map((i) => { const col = colY[0] <= colY[1] ? 0 : 1; const y = colY[col]; const h = cardH(i); colY[col] += h + GAP; return { i, x: P + col * (colW + GAP), y, h }; });
  const headH = 300, footH = 200;
  const gridH = Math.max(120, Math.max(...colY, 0) - (list.length ? GAP : 0));
  const H = Math.max(W, P + headH + gridH + 30 + footH + P);
  cv.width = W * S; cv.height = H * S; cv.style.aspectRatio = `${W} / ${H}`;
  const c = cv.getContext('2d')!;
  c.setTransform(S, 0, 0, S, 0, 0); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  st.bg(c, W, H);

  // ตัวละครธีมมุมขวาบน (จางเข้าพื้นหลัง)
  const portrait = icons.get(`__portrait:${o.style}`);
  if (portrait) {
    const off = document.createElement('canvas'); const pw = W * 0.56, ph = headH + 260; off.width = pw; off.height = ph;
    const oc = off.getContext('2d')!;
    // ให้เห็นศีรษะถึงเอว: สูงราว 1.6 เท่าของพื้นที่ ชิดขวา
    const sc = (ph * 1.6) / portrait.height, dw = portrait.width * sc;
    const x0 = Math.max(pw - dw, pw * 0.25) - Math.max(0, dw - pw * 0.75) * 0.5;
    oc.drawImage(portrait, x0, 0, dw, portrait.height * sc);
    oc.globalCompositeOperation = 'destination-in';
    const gx = oc.createLinearGradient(Math.max(0, x0), 0, Math.min(pw, Math.max(0, x0) + 260), 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); oc.fillStyle = gx; oc.fillRect(0, 0, pw, ph);
    const gy = oc.createLinearGradient(0, 0, 0, ph); gy.addColorStop(0.55, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)'); oc.fillStyle = gy; oc.fillRect(0, 0, pw, ph);
    c.drawImage(off, W - pw, 0);
  }

  // หัว: ป้ายธง + ไอคอน
  const bx = P + 6, by = 28, bw = 112, bh = 200;
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18;
  c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw, by); c.lineTo(bx + bw, by + bh); c.lineTo(bx + bw / 2, by + bh - 34); c.lineTo(bx, by + bh); c.closePath();
  const bg = c.createLinearGradient(0, by, 0, by + bh); bg.addColorStop(0, alpha(st.accent.startsWith('#') ? st.accent : '#3fd0bd', 0.35)); bg.addColorStop(1, 'rgba(10,10,20,.92)'); c.fillStyle = bg; c.fill(); c.restore();
  c.strokeStyle = st.brand; c.lineWidth = 3; c.stroke();
  // รถเข็น (ซื้อ) / ป้ายราคา (ขาย) / ลูกศรสลับ (แลก) — วาดเส้น
  const idx = TXT[L].titles.indexOf(o.title);
  c.save(); c.translate(bx + bw / 2, by + 86); c.strokeStyle = st.brand; c.lineWidth = 6; c.lineJoin = 'round'; c.lineCap = 'round';
  if (idx === 2) { c.beginPath(); c.moveTo(-28, -10); c.lineTo(26, -10); c.lineTo(14, -22); c.moveTo(28, 12); c.lineTo(-26, 12); c.lineTo(-14, 24); c.stroke(); }
  else if (idx === 1) { c.beginPath(); c.moveTo(-26, -24); c.lineTo(6, -24); c.lineTo(30, 0); c.lineTo(2, 28); c.lineTo(-26, 0); c.closePath(); c.stroke(); c.beginPath(); c.arc(-10, -10, 5, 0, Math.PI * 2); c.stroke(); }
  else { c.beginPath(); c.moveTo(-34, -24); c.lineTo(-24, -24); c.lineTo(-14, 14); c.lineTo(26, 14); c.lineTo(32, -12); c.lineTo(-20, -12); c.stroke(); c.beginPath(); c.arc(-10, 28, 5, 0, Math.PI * 2); c.arc(22, 28, 5, 0, Math.PI * 2); c.fillStyle = st.brand; c.fill(); }
  c.restore();
  // ชื่อหัวข้อ (ไล่สีทอง)
  const tx = bx + bw + 34;
  const title = o.lang === 'en' && idx >= 0 ? BIG_TITLE_EN[idx] : (o.title || T.titles[0]);
  c.font = `700 ${o.lang === 'en' ? 84 : 104}px ${st.titleSans ? SANS : DISP}`;
  const tg = c.createLinearGradient(0, 70, 0, 170); tg.addColorStop(0, '#fff6dc'); tg.addColorStop(0.55, '#f2cf7d'); tg.addColorStop(1, '#b8863f');
  c.save(); c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 16; c.fillStyle = tg; c.fillText(fit(c, st.titleUpper ? title.toUpperCase() : title, W * 0.55), tx, 158); c.restore();
  const sub = idx >= 0 ? (o.lang === 'th' ? SUB.th[idx] : SUB.en[idx]) : '';
  if (sub) { c.font = `600 26px ${o.lang === 'th' ? SANS : DISP}`; c.fillStyle = st.text; if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = o.lang === 'th' ? '2px' : '8px'; c.fillText(sub, tx + 4, 202); if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = '0px'; }
  // ช่องติดต่อ
  if (o.note) {
    c.font = `500 28px ${SANS}`; const nw = Math.min(W * 0.5, c.measureText(o.note).width + 110), ny = 226;
    c.fillStyle = 'rgba(8,10,18,.78)'; roundPath(c, tx - 10, ny, nw, 56, 28); c.fill(); c.strokeStyle = st.brand; c.lineWidth = 2; roundPath(c, tx - 10, ny, nw, 56, 28); c.stroke();
    c.strokeStyle = st.brand; c.lineWidth = 3; c.beginPath(); c.arc(tx + 26, ny + 22, 8, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(tx + 26, ny + 46, 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.fillStyle = st.text; c.fillText(fit(c, o.note, nw - 90), tx + 54, ny + 38);
  }

  // การ์ดไอเท็ม
  const top = P + headH;
  if (!list.length) { c.fillStyle = st.faint; c.font = `28px ${SANS}`; c.fillText(T.empty, P + 8, top + 50); }
  for (const { i, x, y, h } of place) {
    const yy = top + y;
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 20;
    c.fillStyle = 'rgba(14,16,30,.9)'; shape(c, st.card.shape === 'round' ? 'round' : 'oct', x, yy, colW, h, 18); c.fill(); c.restore();
    c.strokeStyle = st.brand; c.lineWidth = 2.5; shape(c, st.card.shape === 'round' ? 'round' : 'oct', x, yy, colW, h, 18); c.stroke();
    c.strokeStyle = alpha('#ffffff', 0.08); c.lineWidth = 1; shape(c, st.card.shape === 'round' ? 'round' : 'oct', x + 7, yy + 7, colW - 14, h - 14, 14); c.stroke();
    for (const [cx, cy] of [[x, yy], [x + colW, yy], [x, yy + h], [x + colW, yy + h]]) diamond(c, cx, cy, 8, st.brand);
    // ช่องภาพไอเท็ม
    const ax = x + 20, ay = yy + 20, ah = h - 40, aw = ART;
    const rg = c.createRadialGradient(ax + aw / 2, ay + ah / 2, 10, ax + aw / 2, ay + ah / 2, aw * 0.8); rg.addColorStop(0, alpha(st.accent.startsWith('#') ? st.accent : '#3fd0bd', 0.45)); rg.addColorStop(1, 'rgba(6,8,16,.95)');
    c.fillStyle = rg; roundPath(c, ax, ay, aw, ah, 12); c.fill(); c.strokeStyle = alpha('#ffffff', 0.12); c.lineWidth = 1.5; roundPath(c, ax, ay, aw, ah, 12); c.stroke();
    const im = icons.get(i.name);
    if (im) { const sz = Math.min(aw, ah) * 0.82; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18; c.drawImage(im, ax + (aw - sz) / 2, ay + (ah - sz) / 2, sz, sz); c.restore(); }
    else { c.fillStyle = st.text; c.globalAlpha = 0.85; c.font = `700 ${Math.round(aw * 0.42)}px ${DISP}`; c.textAlign = 'center'; c.fillText(i.name.slice(0, 1), ax + aw / 2, ay + ah / 2 + aw * 0.15); c.textAlign = 'left'; c.globalAlpha = 1; }
    // ป้ายเทียร์ + ชื่อ + ช่อง
    const cx0 = ax + aw + 22, cw = x + colW - 20 - cx0;
    const badge = i.tier ?? '—';
    c.fillStyle = '#efe6d6'; c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; const px = cx0 + 30 + Math.cos(a) * 30, py = yy + 52 + Math.sin(a) * 30; if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.fill();
    c.strokeStyle = st.brand; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#2a2018'; c.font = `700 24px ${DISP}`; c.textAlign = 'center'; c.fillText(badge, cx0 + 30, yy + 61); c.textAlign = 'left';
    const up = o.showUpgrade && i.upgrade ? ` +${i.upgrade}` : '';
    c.font = `700 36px ${DISP}`; c.fillStyle = '#f6ecd8';
    const nm = fit(c, i.name, cw - 82 - (up ? 70 : 0)); c.fillText(nm, cx0 + 74, yy + 56);
    if (up) { const w = c.measureText(nm).width; c.fillStyle = st.accent; c.fillText(up, cx0 + 74 + w + 6, yy + 56); }
    const slot = o.lang === 'en' ? EN_SLOT[i.slot] ?? i.slot : o.lang === 'both' ? `${i.slotLabel} (${EN_SLOT[i.slot] ?? i.slot})` : i.slotLabel;
    c.font = `500 23px ${SANS}`; c.fillStyle = st.sub; c.fillText(fit(c, slot, cw - 82), cx0 + 74, yy + 90);
    c.strokeStyle = alpha('#f2cf7d', 0.45); c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx0, yy + 110); c.lineTo(x + colW - 24, yy + 110); c.stroke(); diamond(c, cx0 + cw / 2, yy + 110, 5, st.brand);
    // pill สเตตัส (สีตามระดับของสเตตัสนั้น ไม่มีตัวเลข)
    const pw = (cw - PILL_GAP) / 2;
    i.stats.forEach((sv, k) => {
      const px = cx0 + (k % 2) * (pw + PILL_GAP), py = yy + 126 + Math.floor(k / 2) * (PILL_H + PILL_GAP);
      const col = sv.tier ? TIER_COLORS[sv.tier] : st.fixed;
      c.fillStyle = alpha(col.startsWith('#') ? col : '#ece4d4', 0.16); roundPath(c, px, py, pw, PILL_H, 10); c.fill();
      c.strokeStyle = alpha(col.startsWith('#') ? col : '#ece4d4', 0.75); c.lineWidth = 1.6; roundPath(c, px, py, pw, PILL_H, 10); c.stroke();
      diamond(c, px + 20, py + PILL_H / 2, 7, col);
      c.font = `600 22px ${SANS}`; c.fillStyle = col; c.fillText(fit(c, statLabel(sv.stat, o.lang === 'th' ? 'th' : 'en'), pw - 46), px + 36, py + PILL_H / 2 + 8);
    });
    if (o.showStones && i.stones.length) {
      const sy = yy + 126 + Math.ceil(i.stats.length / 2) * (PILL_H + PILL_GAP) + 26;
      c.font = `500 20px ${SANS}`; c.fillStyle = st.sub; c.fillText(T.stones, cx0, sy); const lw = c.measureText(T.stones).width;
      c.fillStyle = st.brand; c.fillText(fit(c, i.stones.join(' · '), cw - lw - 14), cx0 + lw + 12, sy);
    }
  }

  // ท้าย: legend (กล่อง) + ป้ายแบรนด์
  const fy = H - P - footH + 20, lw = W * 0.6;
  c.fillStyle = 'rgba(10,12,24,.82)'; roundPath(c, P, fy, lw, footH - 30, 18); c.fill(); c.strokeStyle = st.brand; c.lineWidth = 2; roundPath(c, P, fy, lw, footH - 30, 18); c.stroke();
  c.font = `500 24px ${SANS}`; c.fillStyle = st.text; c.fillText(T.legend, P + 30, fy + 48);
  let lx = P + 30;
  const rarName = (k: string) => (o.lang === 'th' ? TXT.th.rar[k] : k);
  c.font = `600 22px ${SANS}`;
  for (const k of TIERS) {
    const label = rarName(k), w = c.measureText(label).width + 62, col = TIER_COLORS[k];
    if (lx + w > P + lw - 20) break;
    c.fillStyle = alpha(col, 0.16); roundPath(c, lx, fy + 76, w, 48, 24); c.fill(); c.strokeStyle = col; c.lineWidth = 2; roundPath(c, lx, fy + 76, w, 48, 24); c.stroke();
    diamond(c, lx + 24, fy + 100, 8, col); c.fillStyle = col; c.fillText(label, lx + 40, fy + 108); lx += w + 12;
  }
  // ป้ายแบรนด์
  const px0 = P + lw + 30, pw0 = W - P - px0, ph0 = footH - 30;
  c.fillStyle = 'rgba(10,12,24,.88)'; shape(c, 'oct', px0, fy, pw0, ph0, 24); c.fill();
  c.strokeStyle = st.brand; c.lineWidth = 3; shape(c, 'oct', px0, fy, pw0, ph0, 24); c.stroke();
  diamond(c, px0 + pw0 / 2, fy, 12, st.accent); diamond(c, px0 + pw0 / 2, fy + ph0, 10, st.brand);
  c.textAlign = 'center';
  const bgr = c.createLinearGradient(0, fy + 30, 0, fy + 120); bgr.addColorStop(0, '#fff6dc'); bgr.addColorStop(1, '#c9974e');
  c.fillStyle = bgr; c.font = `700 30px ${DISP}`; c.fillText('THE PORTAL', px0 + pw0 / 2, fy + 58);
  c.font = `700 46px ${DISP}`; c.fillText('TOOLKIT', px0 + pw0 / 2, fy + 108);
  c.font = `600 18px ${DISP}`; c.fillStyle = st.brand; c.fillText('BY KINGOFAGI', px0 + pw0 / 2, fy + 140);
  c.textAlign = 'left';
  st.frame(c, W, H);
}

/** วาดรูปลง canvas */
function draw(cv: HTMLCanvasElement, items: ImgPiece[], o: Opts, icons: Map<string, HTMLImageElement | null>) {
  if (o.layout === 'square') { drawSquare(cv, items, o, icons); return; }
  const st = STYLES[o.style] ?? STYLES.portal;
  const T = TXT[tl(o.lang)];
  const wide = o.layout === 'wide';
  const S = wide ? 1 : 2, W = wide ? 1920 : 1080, P = wide ? 64 : 44, GAP = wide ? 26 : 20;
  const base = wide ? { title: 70, note: 26, name: 30, slot: 20, stat: 24, rowH: 44, icon: 84, legend: 22 } : { title: 46, note: 22, name: 25, slot: 18, stat: 21, rowH: 38, icon: 64, legend: 19 };
  const list = items.filter((i) => o.picked.has(i.slot)).map((i) => ({ ...i, stats: o.showFixed ? i.stats : i.stats.filter((s) => s.tier) }));
  const n = list.length;
  const cols = wide ? (n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4) : 2;
  const cw = (W - P * 2 - GAP * (cols - 1)) / cols;
  const statCols = cw >= 400 ? 2 : 1;
  const headH = (o.note ? base.title + base.note + 66 : base.title + 44);
  const footH = wide ? 120 : 110;
  /** จัดวางการ์ดตามขนาดตัวอักษร k (แนวนอน: ขยายการ์ดให้เต็มพื้นที่ 16:9 เมื่อของน้อย) */
  const layoutAt = (k: number) => {
    const F = { ...base, name: base.name * k, slot: base.slot * k, stat: base.stat * k, rowH: base.rowH * k, icon: base.icon * k };
    const headPad = F.icon + 32;
    const cardH = (i: (typeof list)[number]) => headPad + Math.ceil(i.stats.length / statCols) * F.rowH + (o.showStones && i.stones.length ? F.rowH : 0) + 14;
    let place: { i: (typeof list)[number]; x: number; y: number; h: number }[] = [];
    let gridH = 0;
    if (wide) {
      const ch = Math.max(0, ...list.map(cardH)); // การ์ดสูงเท่ากันทุกใบ (ตามแม่แบบ)
      const rows = Math.ceil(n / cols);
      gridH = rows * ch + Math.max(0, rows - 1) * GAP;
      place = list.map((i, j) => ({ i, x: P + (j % cols) * (cw + GAP), y: Math.floor(j / cols) * (ch + GAP), h: ch }));
    } else {
      const colY = [0, 0];
      place = list.map((i) => { const col = colY[0] <= colY[1] ? 0 : 1; const y = colY[col]; const h = cardH(i); colY[col] += h + GAP; return { i, x: P + col * (cw + GAP), y, h }; });
      gridH = Math.max(0, ...colY) - (n ? GAP : 0);
    }
    return { F, headPad, place, gridH };
  };
  let L = layoutAt(1);
  if (wide && n) {
    const avail = 1080 - P * 2 - headH - footH - 30;
    // ขยายได้ถ้าชื่อไอเท็ม/สเตตัสยังพอดีความกว้างการ์ด (จำกัดตามความกว้างคอลัมน์)
    // ขยายได้เท่าที่ชื่อสเตตัสยาวสุดยังไม่ถูกตัด
    const m = cv.getContext('2d')!; m.font = `600 ${base.stat}px ${SANS}`;
    const sw0 = (cw - 32 - (statCols - 1) * 10) / statCols;
    const widest = Math.max(1, ...list.flatMap((i) => i.stats.map((x) => m.measureText(statLabel(x.stat, tl(o.lang))).width)));
    m.font = `700 ${base.name}px ${SANS}`;
    const widestName = Math.max(1, ...list.map((i) => m.measureText(i.name).width));
    const kMax = Math.max(1, Math.min(1.6, (sw0 - 50) / widest, (cw - 16 - 32 - 120) / (widestName + base.icon)));
    if (L.gridH < avail) { const k = Math.max(1, Math.min(kMax, avail / Math.max(1, L.gridH))); L = layoutAt(k); }
  }
  const { F, headPad, place, gridH } = L;
  const need = P + headH + Math.max(90, gridH) + 30 + footH + P;
  const H = wide ? Math.max(1080, need) : need;
  const gridTop = P + headH + (wide ? Math.max(0, (H - need) / 2) : 0);

  cv.width = W * S; cv.height = H * S; cv.style.aspectRatio = `${W} / ${H}`;
  const c = cv.getContext('2d')!;
  c.setTransform(S, 0, 0, S, 0, 0);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  st.bg(c, W, H);
  st.frame(c, W, H);

  // หัว
  const title = (o.title || T.titles[0]);
  c.fillStyle = st.titleColor; c.font = `700 ${F.title}px ${st.titleSans ? SANS : DISP}`;
  c.fillText(fit(c, st.titleUpper ? title.toUpperCase() : title, W - P * 2 - 40), P + 8, P + F.title);
  c.fillStyle = st.accent; c.fillRect(P + 8, P + F.title + 18, 150, 4);
  if (o.note) { c.fillStyle = st.sub; c.font = `500 ${F.note}px ${SANS}`; c.fillText(fit(c, o.note, W - P * 2 - 16), P + 8, P + F.title + 30 + F.note + 14); }
  if (!n) { c.fillStyle = st.faint; c.font = `${F.note}px ${SANS}`; c.fillText(T.empty, P + 8, gridTop + 50); }

  // การ์ด
  for (const { i, x, y, h } of place) {
    const yy = gridTop + y;
    // MARKET-03: สีระดับใช้กับ "สเตตัส" เท่านั้น — กรอบการ์ด/ไอคอนใช้สีธีม ไม่ให้สับสนกับ rarity ของไอเท็ม
    const tc = st.brand;
    const k = 16;
    c.save();
    if (st.card.glow) { c.shadowColor = st.card.glow; c.shadowBlur = 16; }
    c.fillStyle = st.card.fill; shape(c, st.card.shape, x, yy, cw, h, k); c.fill();
    c.restore();
    c.strokeStyle = st.card.border ?? alpha(tc, 0.6); c.lineWidth = 1.5; shape(c, st.card.shape, x, yy, cw, h, k); c.stroke();
    // แถบสีระดับไอเท็มด้านบนการ์ด
    c.fillStyle = tc; c.globalAlpha = 0.85; c.fillRect(x + 22, yy, Math.min(120, cw * 0.3), 3); c.globalAlpha = 1;
    // ไอคอน (คงรูปเดิม ไม่ดัดแปลง)
    const ix = x + 16, iy = yy + 16, isz = F.icon;
    c.fillStyle = st.iconBg; shape(c, st.card.shape === 'round' ? 'round' : 'oct', ix, iy, isz, isz, 12); c.fill();
    c.strokeStyle = tc; c.lineWidth = 2.5; shape(c, st.card.shape === 'round' ? 'round' : 'oct', ix, iy, isz, isz, 12); c.stroke();
    const im = icons.get(i.name);
    if (im) { const pad = isz * 0.1; c.drawImage(im, ix + pad, iy + pad, isz - pad * 2, isz - pad * 2); }
    else { c.fillStyle = '#5a4330'; c.font = `700 ${Math.round(isz * 0.45)}px ${DISP}`; c.textAlign = 'center'; c.fillText(i.name.slice(0, 1), ix + isz / 2, iy + isz * 0.64); c.textAlign = 'left'; }
    // ชื่อ + ช่อง
    const tx = ix + isz + 18;
    c.font = `700 ${F.name}px ${SANS}`; c.fillStyle = st.text;
    const up = o.showUpgrade && i.upgrade ? ` +${i.upgrade}` : '';
    const nm = fit(c, i.name, x + cw - tx - 16 - (up ? F.name * 1.8 : 0));
    c.fillText(nm, tx, iy + F.name + 6);
    if (up) { const w = c.measureText(nm).width; c.fillStyle = st.accent; c.font = `700 ${F.name}px ${SANS}`; c.fillText(up, tx + w + 4, iy + F.name + 6); }
    c.font = `${F.slot}px ${SANS}`; c.fillStyle = st.sub;
    c.fillText(o.lang === 'en' ? EN_SLOT[i.slot] ?? i.slot : o.lang === 'both' ? `${i.slotLabel} (${EN_SLOT[i.slot] ?? i.slot})` : i.slotLabel, tx, iy + F.name + 14 + F.slot + 6);
    // สเตตัส — สีตามระดับของแต่ละตัว ไม่มีตัวเลข
    c.font = `600 ${F.stat}px ${SANS}`;
    const sw = (cw - 32 - (statCols - 1) * 10) / statCols;
    i.stats.forEach((s, j) => {
      const sx = x + 16 + (j % statCols) * (sw + 10), sy = yy + headPad + Math.floor(j / statCols) * F.rowH;
      const color = s.tier ? TIER_COLORS[s.tier] : st.fixed;
      c.fillStyle = s.tier ? st.statBg(color) : 'rgba(255,255,255,.05)';
      c.fillRect(sx, sy, sw, F.rowH - 8);
      diamond(c, sx + 16, sy + (F.rowH - 8) / 2, 6.5, color);
      c.fillStyle = color; c.fillText(fit(c, statLabel(s.stat, tl(o.lang)), sw - 44), sx + 32, sy + (F.rowH - 8) / 2 + F.stat * 0.36);
    });
    if (o.showStones && i.stones.length) {
      const sy = yy + headPad + Math.ceil(i.stats.length / statCols) * F.rowH + F.slot + 4;
      c.font = `${F.slot}px ${SANS}`; c.fillStyle = st.sub; c.fillText(T.stones, x + 18, sy);
      const lw = c.measureText(T.stones).width;
      c.fillStyle = st.brand; c.fillText(fit(c, i.stones.join(' · '), cw - lw - 50), x + 30 + lw, sy);
    }
  }

  // ท้าย: คำอธิบายสี + แบรนด์
  const ly = H - P - footH + 34;
  c.strokeStyle = st.line; c.lineWidth = 1.5; c.beginPath(); c.moveTo(P + 8, ly - 12); c.lineTo(W - P - 8, ly - 12); c.stroke();
  c.font = `${F.legend}px ${SANS}`; c.fillStyle = st.faint; c.fillText(T.legend, P + 8, ly + 20);
  let lx = P + 8;
  c.font = `600 ${F.legend + 1}px ${SANS}`;
  for (const k of TIERS) {
    const col = TIER_COLORS[k]; diamond(c, lx + 8, ly + 52, 7, col); c.fillStyle = col; const label = T.rar[k]; c.fillText(label, lx + 22, ly + 59); lx += c.measureText(label).width + 50;
  }
  c.textAlign = 'right'; c.font = `700 ${F.legend}px ${st.titleSans ? SANS : DISP}`; c.fillStyle = st.brand; c.fillText('THE PORTAL TOOLKIT BY KINGOFAGI', W - P - 8, ly + 59); c.textAlign = 'left';
}

/** ปุ่ม + หน้าต่างสร้างรูป */
export function GearImageButton({ pieces, buildName, className = '', compact = false, autoOpen = false }: { pieces: ImgPiece[]; buildName: string; className?: string; compact?: boolean; autoOpen?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const siteLang = useLang((s) => s.lang);
  const [open, setOpen] = useState(false);
  const [o, setO] = useState<Opts>({ style: 'portal', layout: 'square', lang: 'both', title: TXT.th.titles[0], note: '', showUpgrade: true, showStones: false, showFixed: false, picked: new Set() });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const icons = useRef(new Map<string, HTMLImageElement | null>());
  const key = useMemo(() => pieces.map((p) => p.slot).join(','), [pieces]);
  useEffect(() => { setO((x) => ({ ...x, picked: new Set(pieces.map((p) => p.slot)) })); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const render = useCallback(async () => {
    if (!cv.current) return;
    setBusy(true);
    try {
      const sample = o.lang === 'en' ? 'WTB Physical' : 'ต้องการซื้อ กขค WTB';
      await Promise.all(['700 70px Cinzel', '700 70px "Noto Serif Thai"', '500 24px "Noto Sans Thai"', '600 24px Inter'].map((f) => document.fonts?.load(f, sample)));
    } catch { /* ไม่รองรับ */ }
    await Promise.all(pieces.filter((p) => !icons.current.has(p.name)).map(async (p) => { const u = imageUrl(p.name, 256); icons.current.set(p.name, u ? await loadImg(u) : null); }));
    const pk = `__portrait:${o.style}`;
    if (!icons.current.has(pk)) { const u = THEME_PORTRAIT[o.style]; icons.current.set(pk, u ? await loadImg(u) : null); }
    draw(cv.current, pieces, o, icons.current);
    setBusy(false);
  }, [pieces, o]);
  useEffect(() => { if (open) void render(); }, [open, render]);

  const setLang = (l: PosterLang) => setO((x) => {
    const from = TXT[tl(x.lang)].titles.indexOf(x.title);
    return { ...x, lang: l, title: from >= 0 ? TXT[tl(l)].titles[from] : x.title };
  });
  const show = () => {
    // ค่าเริ่มต้น: ธีมรูป = ธีมเว็บตอนนี้ · ภาษาในรูป = ภาษาเว็บ
    setO((x) => { const l: PosterLang = siteLang === 'en' ? 'en' : x.lang === 'en' ? 'both' : x.lang; const idx = TXT[tl(x.lang)].titles.indexOf(x.title); return { ...x, style: getTheme(), lang: l, title: idx >= 0 ? TXT[tl(l)].titles[idx] : x.title }; });
    setOpen(true); setMsg(''); dlg.current?.showModal();
  };
  const close = () => { dlg.current?.close(); setOpen(false); };
  useEffect(() => { if (autoOpen && pieces.length) show(); }, [autoOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const fileName = `portal-${(['wtb', 'wts', 'wtt', 'lfo'][TXT[tl(o.lang)].titles.indexOf(o.title)] ?? 'market')}-${o.style}-${new Date().toISOString().slice(0, 10)}.png`;
  const download = () => {
    try {
      cv.current?.toBlob((b) => {
        if (!b) { setMsg('สร้างไฟล์ไม่ได้'); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        setMsg('ดาวน์โหลดแล้ว');
      }, 'image/png');
    } catch { setMsg('บันทึกรูปไม่ได้'); }
  };
  const copy = async () => {
    try {
      const b = await new Promise<Blob | null>((r) => cv.current?.toBlob(r, 'image/png'));
      if (!b || !navigator.clipboard || typeof ClipboardItem === 'undefined') throw new Error('x');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
      setMsg('คัดลอกรูปแล้ว — วางในดิสคอร์ด/เฟซบุ๊กได้เลย');
    } catch { setMsg('เบราว์เซอร์นี้คัดลอกรูปไม่ได้ — ใช้ปุ่มดาวน์โหลดแทน'); }
  };
  const toggle = (slot: string) => setO((x) => { const p = new Set(x.picked); if (p.has(slot)) p.delete(slot); else p.add(slot); return { ...x, picked: p }; });
  const seg = (on: boolean) => `min-h-9 flex-1 px-2 text-[13px] ${on ? 'bg-gem font-semibold text-[#071311]' : 'bg-panel-2 text-muted hover:text-gem'}`;

  return (
    <>
      <button type="button" onClick={show} disabled={!pieces.length} title={pieces.length ? 'สร้างรูปอุปกรณ์ไว้โพสตลาด' : 'ยังไม่ได้ใส่ของ'}
        className={compact ? `inline-flex min-h-8 items-center gap-1.5 border border-rune px-2 text-[12px] text-muted hover:border-gem hover:text-gem disabled:opacity-40 ${className}`
          : `clip-hex inline-flex min-h-11 items-center gap-2 bg-bronze/90 px-5 text-sm font-medium text-[#1a1208] hover:brightness-110 disabled:opacity-40 ${className}`}>
        <svg width={compact ? 14 : 18} height={compact ? 14 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><rect x="3" y="5" width="18" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-8 8" /></svg>
        {compact ? 'สร้างรูปตลาด' : 'สร้างรูปโพสต์ตลาด'}
      </button>
      <dialog ref={dlg} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dlg.current) close(); }}
        className="m-auto max-h-[94dvh] w-[min(96vw,1320px)] bg-transparent p-0 text-parchment backdrop:bg-black/70">
        <div className="clip-oct flex max-h-[94dvh] flex-col gap-4 overflow-y-auto bg-panel p-4 sm:p-6 lg:flex-row">
          <div className="flex min-w-0 flex-col gap-3 lg:w-80 lg:shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[22px] font-bold text-parchment-hi">สร้างรูปโพสต์ตลาด</h2>
              <button type="button" onClick={close} aria-label="ปิด" className="flex size-10 items-center justify-center text-xl text-faint hover:text-parchment">✕</button>
            </div>
            <div>
              <span className="mb-1 block text-xs text-muted">ฟอร์ม / ธีมรูป</span>
              <div className="grid grid-cols-3 gap-1.5">
                {THEMES.map((t) => (
                  <button key={t.id} type="button" onClick={() => setO({ ...o, style: t.id })} aria-pressed={o.style === t.id} title={t.th}
                    className={`flex min-h-14 flex-col items-center justify-center gap-1 border px-1 text-[11.5px] leading-tight ${o.style === t.id ? 'border-gem bg-gem/10 text-gem' : 'border-rune text-muted hover:border-gem/60'}`}>
                    <span aria-hidden className="flex h-3 w-12 overflow-hidden rounded-sm">{t.sw.map((s, i) => <span key={i} className="flex-1" style={{ background: s }} />)}</span>
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
            <div><span className="mb-1 block text-xs text-muted">แบบ / ขนาด</span>
              <div className="flex gap-px">
                <button type="button" className={seg(o.layout === 'square')} onClick={() => setO({ ...o, layout: 'square' })}>โปสเตอร์ 1:1</button>
                <button type="button" className={seg(o.layout === 'wide')} onClick={() => setO({ ...o, layout: 'wide' })}>แนวนอน 16:9</button>
                <button type="button" className={seg(o.layout === 'tall')} onClick={() => setO({ ...o, layout: 'tall' })}>แนวตั้ง</button>
              </div></div>
            <div><span className="mb-1 block text-xs text-muted">ภาษาในรูป</span>
              <div className="flex gap-px" data-no-translate="">
                <button type="button" className={seg(o.lang === 'both')} onClick={() => setLang('both')}>ไทย + English</button>
                <button type="button" className={seg(o.lang === 'th')} onClick={() => setLang('th')}>ไทยล้วน</button>
                <button type="button" className={seg(o.lang === 'en')} onClick={() => setLang('en')}>English</button>
              </div></div>
            <label className="text-sm"><span className="text-xs text-muted">หัวข้อ</span>
              <input className={inputCls} maxLength={40} value={o.title} onChange={(e) => setO({ ...o, title: e.target.value })} /></label>
            <div className="flex flex-wrap gap-1.5" data-no-translate="">
              {TXT[tl(o.lang)].titles.map((t) => (
                <button key={t} type="button" onClick={() => setO({ ...o, title: t })} className={`min-h-8 px-2.5 text-[13px] ${o.title === t ? 'bg-gem text-[#071311]' : 'bg-panel-2 text-muted hover:text-gem'}`}>{t}</button>
              ))}
            </div>
            <label className="text-sm"><span className="text-xs text-muted">ข้อความเพิ่ม (เช่น ชื่อในเกม / ราคา)</span>
              <input className={inputCls} maxLength={70} value={o.note} placeholder={o.lang === 'en' ? 'IGN: … · DM me' : 'IGN: … · ทักแชทได้เลย'} onChange={(e) => setO({ ...o, note: e.target.value })} /></label>
            <fieldset className="flex flex-col">
              {([['showUpgrade', 'แสดงระดับตีบวก (+)'], ['showStones', 'แสดงหิน Spirit Stone'], ['showFixed', 'แสดงสเตตัสค่าตายตัว (สีขาว)']] as const).map(([k, l]) => (
                <label key={k} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.checked })} className="size-4 accent-[var(--color-gem)]" />{l}
                </label>
              ))}
            </fieldset>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted"><span>ไอเท็มที่ใส่ในรูป ({o.picked.size}/{pieces.length})</span>
                <span className="flex gap-2"><button type="button" className="text-gem hover:underline" onClick={() => setO({ ...o, picked: new Set(pieces.map((p) => p.slot)) })}>ทั้งหมด</button><button type="button" className="text-faint hover:underline" onClick={() => setO({ ...o, picked: new Set() })}>ไม่เลือก</button></span></div>
              <ul className="max-h-48 overflow-y-auto border border-rune">
                {pieces.map((p) => (
                  <li key={p.slot}><label className="flex min-h-9 cursor-pointer items-center gap-2 px-2 text-sm hover:bg-panel-2">
                    <input type="checkbox" checked={o.picked.has(p.slot)} onChange={() => toggle(p.slot)} className="size-4 accent-[var(--color-gem)]" />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="shrink-0 text-[12px] text-faint">{p.slotLabel}</span>
                  </label></li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              <GemButton size="sm" onClick={download} disabled={busy || !o.picked.size}>ดาวน์โหลดรูป (PNG)</GemButton>
              <GemButton size="sm" variant="secondary" onClick={copy} disabled={busy || !o.picked.size}>คัดลอกรูป</GemButton>
            </div>
            {msg && <p role="status" className="text-sm text-gem">{msg}</p>}
          </div>
          <div className="min-w-0 flex-1 self-start lg:sticky lg:top-0">
            <canvas ref={cv} className={`block h-auto w-full ${busy ? 'opacity-70' : ''}`} aria-label="ตัวอย่างรูป" />
          </div>
        </div>
      </dialog>
    </>
  );
}
