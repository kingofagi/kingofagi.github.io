'use client';
/**
 * สร้างรูปอุปกรณ์ไว้โพสตลาด (ซื้อ/ขาย/แลกเปลี่ยน) — ชื่อสเตตัสแต่ละตัวเป็นสีตามระดับค่าสุ่ม ไม่มีตัวเลข
 * - ดีไซน์เดียว (มินิมอล ดำ/ขาว ขอบคม แถบแดงเน้น) · เลือกภาพตัวละครประจำเว็บที่จะใส่ในโปสเตอร์ได้ 6 ตัว
 * - ขนาด: โปสเตอร์ 1:1 · แนวนอน 16:9 (การ์ดเท่ากันเป็นตาราง) · แนวตั้ง (2 คอลัมน์ ยาวตามจำนวนของ)
 * - ภาษาในรูป: ไทยล้วน หรืออังกฤษล้วน (ชื่อไอเท็มเป็นชื่อเฉพาะในเกม คงไว้ตามเกม)
 * วาดด้วย canvas ทั้งหมด (ข้อความ/ชื่อไอเท็มถูกต้องเสมอ) → ดาวน์โหลด PNG / คัดลอกรูป
 * รูปไอเท็มโหลดจากวิกิแบบ CORS — โหลดไม่ได้จะวาดตัวอักษรแรกแทน (รูปยังบันทึกได้)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PieceReport } from '@/engine/build-stats.ts';
import { useLang } from '@/i18n/lang.ts';
import { CHARACTERS, charArt, type CharId } from '@/lib/art.ts';
import { getChar } from '@/lib/use-char.ts';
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
  card: { fill: string; border: string | null; shape: 'oct' | 'round' | 'bevel' | 'rect'; glow?: string };
  titleSans?: boolean; titleColor: string; titleUpper?: boolean; accent: string; text: string; sub: string; faint: string;
  iconBg: string; brand: string; line: string; statBg: (color: string) => string; fixed: string;
}
/** ฟอนต์หัวข้อ = ฟอนต์เดียวกับเนื้อหา (ใช้น้ำหนัก 700–800) */
export const DISP = "'Inter', 'Noto Sans Thai', system-ui, sans-serif";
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
  if (s === 'rect') { c.beginPath(); c.rect(x, y, w, h); } else if (s === 'round') roundPath(c, x, y, w, h, k); else if (s === 'bevel') bevelPath(c, x, y, w, h, k); else octPath(c, x, y, w, h, k);
}
/** จุดนำ (สี่เหลี่ยมเล็ก — ชื่อเดิม diamond คงไว้) */
export function diamond(c: Ctx, cx: number, cy: number, r: number, color: string) {
  const h = r * 0.72; c.fillStyle = color; c.fillRect(cx - h, cy - h, h * 2, h * 2);
}
export function glowSpot(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
export const alpha = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

/** ดีไซน์เดียวของรูปส่งออก: พื้นดำ ตัวอักษรขาว ขอบคม แถบแดงเน้น */
export const STUDIO: PStyle = {
  bg: (c, W, H) => { c.fillStyle = '#000000'; c.fillRect(0, 0, W, H); },
  frame: (c, W, H) => { c.fillStyle = '#ff2d55'; c.fillRect(0, 0, W, 6); void H; },
  card: { fill: '#111111', border: '#2c2c2e', shape: 'rect' }, titleSans: true, titleColor: '#ffffff', accent: '#ff2d55', text: '#ffffff', sub: '#bdbdbd', faint: '#a2a2a2',
  iconBg: '#f4f4f4', brand: '#ffffff', line: '#2c2c2e', statBg: (col) => alpha(col, 0.12), fixed: '#e8e8e8',
};

type PosterLang = PLang | 'both';
const tl = (l: PosterLang): PLang => (l === 'en' ? 'en' : 'th');
interface Opts { char: CharId | 'none'; layout: 'square' | 'wide' | 'tall'; lang: PosterLang; title: string; note: string; showUpgrade: boolean; showStones: boolean; showFixed: boolean; picked: Set<string> }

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

const ls = (c: Ctx, v: string) => { if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = v; };

/** โปสเตอร์ 1:1 (มินิมอล): ภาพตัวละครขวาบนจางเข้าพื้นดำ · หัวข้อตัวใหญ่ + แถบแดง · การ์ดไอเท็ม 2 คอลัมน์ขอบคม · pill สเตตัสตามระดับ · legend + ชื่อเว็บ */
function drawSquare(cv: HTMLCanvasElement, items: ImgPiece[], o: Opts, icons: Map<string, HTMLImageElement | null>) {
  const st = STUDIO;
  const L = tl(o.lang), T = TXT[L];
  const W = 1600, P = 64, GAP = 24;
  const colW = (W - P * 2 - GAP) / 2;
  const list = items.filter((i) => o.picked.has(i.slot)).map((i) => ({ ...i, stats: o.showFixed ? i.stats : i.stats.filter((x) => x.tier) }));
  const ART = 180, PILL_H = 42, PILL_GAP = 8;
  const cardH = (i: (typeof list)[number]) => Math.max(ART + 40, 128 + Math.ceil(i.stats.length / 2) * (PILL_H + PILL_GAP) + (o.showStones && i.stones.length ? 40 : 0) + 12);
  const colY = [0, 0];
  const place = list.map((i) => { const col = colY[0] <= colY[1] ? 0 : 1; const y = colY[col]; const h = cardH(i); colY[col] += h + GAP; return { i, x: P + col * (colW + GAP), y, h }; });
  const headH = 330, footH = 190;
  const gridH = Math.max(120, Math.max(...colY, 0) - (list.length ? GAP : 0));
  const H = Math.max(W, P + headH + gridH + 40 + footH + P);
  cv.width = W; cv.height = H; cv.style.aspectRatio = `${W} / ${H}`;
  const c = cv.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  st.bg(c, W, H);

  // ภาพตัวละครขวาบน (จางเข้าพื้นดำทางซ้ายและด้านล่าง)
  const portrait = o.char !== 'none' ? icons.get(`__char:${o.char}`) : null;
  if (portrait) {
    const pw = Math.round(W * 0.58), ph = headH + 300;
    const off = document.createElement('canvas'); off.width = pw; off.height = ph;
    const oc = off.getContext('2d')!;
    const sc = Math.max(pw / portrait.width, ph / portrait.height) * 1.05;
    const dw = portrait.width * sc, dh = portrait.height * sc;
    oc.drawImage(portrait, (pw - dw) / 2, -dh * 0.04, dw, dh);
    oc.globalCompositeOperation = 'destination-in';
    const gx = oc.createLinearGradient(0, 0, pw * 0.55, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); oc.fillStyle = gx; oc.fillRect(0, 0, pw, ph);
    const gy = oc.createLinearGradient(0, 0, 0, ph); gy.addColorStop(0.5, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)'); oc.fillStyle = gy; oc.fillRect(0, 0, pw, ph);
    c.drawImage(off, W - pw, 0);
  }

  // หัว: ป้ายเล็ก + หัวข้อใหญ่ + คำบรรยาย + ช่องติดต่อ
  const idx = TXT[L].titles.indexOf(o.title);
  c.font = `600 22px ${SANS}`; c.fillStyle = st.faint; ls(c, '6px'); c.fillText('THE PORTAL TOOLKIT · MARKET', P, P + 34); ls(c, '0px');
  const title = o.lang === 'en' && idx >= 0 ? BIG_TITLE_EN[idx] : (o.title || T.titles[0]);
  c.fillStyle = st.accent; c.fillRect(P, P + 74, 8, 104);
  c.font = `800 ${o.lang === 'en' ? 96 : 112}px ${SANS}`; c.fillStyle = st.titleColor; ls(c, o.lang === 'en' ? '-2px' : '0px');
  c.fillText(fit(c, title, W * 0.6), P + 32, P + 168); ls(c, '0px');
  const sub = idx >= 0 ? (o.lang === 'th' ? SUB.th[idx] : SUB.en[idx]) : '';
  if (sub) { c.font = `600 26px ${SANS}`; c.fillStyle = st.sub; ls(c, o.lang === 'th' ? '1px' : '6px'); c.fillText(sub, P + 32, P + 214); ls(c, '0px'); }
  if (o.note) {
    c.font = `500 28px ${SANS}`; const nw = Math.min(W * 0.52, c.measureText(o.note).width + 56), ny = P + 240;
    c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(P + 32, ny, nw, 58); c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.strokeRect(P + 32.75, ny + 0.75, nw - 1.5, 56.5);
    c.fillStyle = st.text; c.fillText(fit(c, o.note, nw - 56), P + 60, ny + 39);
  }

  // การ์ดไอเท็ม
  const top = P + headH;
  if (!list.length) { c.fillStyle = st.faint; c.font = `28px ${SANS}`; c.fillText(T.empty, P, top + 50); }
  for (const { i, x, y, h } of place) {
    const yy = top + y;
    c.fillStyle = 'rgba(17,17,17,.94)'; c.fillRect(x, yy, colW, h);
    c.strokeStyle = st.line; c.lineWidth = 1.5; c.strokeRect(x + 0.75, yy + 0.75, colW - 1.5, h - 1.5);
    // ช่องภาพไอเท็ม
    const ax = x + 20, ay = yy + 20, ah = h - 40, aw = ART;
    c.fillStyle = '#1c1c1e'; c.fillRect(ax, ay, aw, ah);
    const im = icons.get(i.name);
    if (im) { const sz = Math.min(aw, ah) * 0.8; c.drawImage(im, ax + (aw - sz) / 2, ay + (ah - sz) / 2, sz, sz); }
    else { c.fillStyle = st.text; c.globalAlpha = 0.85; c.font = `800 ${Math.round(aw * 0.42)}px ${SANS}`; c.textAlign = 'center'; c.fillText(i.name.slice(0, 1), ax + aw / 2, ay + ah / 2 + aw * 0.15); c.textAlign = 'left'; c.globalAlpha = 1; }
    // ป้ายเทียร์ + ชื่อ + ช่อง
    const cx0 = ax + aw + 24, cw = x + colW - 20 - cx0;
    const badge = i.tier ?? '—';
    c.font = `800 22px ${SANS}`; const bw = Math.max(52, c.measureText(badge).width + 22);
    c.fillStyle = '#ffffff'; c.fillRect(cx0, yy + 26, bw, 38); c.fillStyle = '#000000'; c.textAlign = 'center'; c.fillText(badge, cx0 + bw / 2, yy + 53); c.textAlign = 'left';
    const up = o.showUpgrade && i.upgrade ? ` +${i.upgrade}` : '';
    c.font = `700 34px ${SANS}`; c.fillStyle = st.text;
    const nx = cx0 + bw + 16;
    const nm = fit(c, i.name, cw - bw - 16 - (up ? 70 : 0)); c.fillText(nm, nx, yy + 57);
    if (up) { const w = c.measureText(nm).width; c.fillStyle = st.accent; c.fillText(up, nx + w + 6, yy + 57); }
    const slot = o.lang === 'en' ? EN_SLOT[i.slot] ?? i.slot : o.lang === 'both' ? `${i.slotLabel} (${EN_SLOT[i.slot] ?? i.slot})` : i.slotLabel;
    c.font = `500 22px ${SANS}`; c.fillStyle = st.sub; c.fillText(fit(c, slot, cw), cx0, yy + 96);
    c.fillStyle = st.line; c.fillRect(cx0, yy + 110, x + colW - 20 - cx0, 1.5);
    // pill สเตตัส (สีตามระดับของสเตตัสนั้น ไม่มีตัวเลข)
    const pw = (cw - PILL_GAP) / 2;
    i.stats.forEach((sv, k) => {
      const px = cx0 + (k % 2) * (pw + PILL_GAP), py = yy + 124 + Math.floor(k / 2) * (PILL_H + PILL_GAP);
      const col = sv.tier ? TIER_COLORS[sv.tier] : st.fixed;
      c.fillStyle = alpha(col, 0.12); c.fillRect(px, py, pw, PILL_H);
      c.fillStyle = col; c.fillRect(px, py, 5, PILL_H);
      c.font = `600 22px ${SANS}`; c.fillText(fit(c, statLabel(sv.stat, o.lang === 'th' ? 'th' : 'en'), pw - 30), px + 18, py + PILL_H / 2 + 8);
    });
    if (o.showStones && i.stones.length) {
      const sy = yy + 124 + Math.ceil(i.stats.length / 2) * (PILL_H + PILL_GAP) + 26;
      c.font = `500 20px ${SANS}`; c.fillStyle = st.sub; c.fillText(T.stones, cx0, sy); const lw = c.measureText(T.stones).width;
      c.fillStyle = st.text; c.fillText(fit(c, i.stones.join(' · '), cw - lw - 14), cx0 + lw + 12, sy);
    }
  }

  // ท้าย: เส้นคั่น + legend ซ้าย + ชื่อเว็บขวา
  const fy = H - P - footH + 30;
  c.fillStyle = st.line; c.fillRect(P, fy, W - P * 2, 1.5);
  c.font = `500 22px ${SANS}`; c.fillStyle = st.sub; c.fillText(T.legend, P, fy + 50);
  let lx = P;
  const rarName = (k: string) => (o.lang === 'th' ? TXT.th.rar[k] : k);
  c.font = `600 22px ${SANS}`;
  for (const k of TIERS) {
    const label = rarName(k), w = c.measureText(label).width + 46, col = TIER_COLORS[k];
    if (lx + w > W * 0.64) break;
    c.fillStyle = alpha(col, 0.12); c.fillRect(lx, fy + 76, w, 46); c.fillStyle = col; c.fillRect(lx, fy + 76, 5, 46);
    c.fillText(label, lx + 22, fy + 107); lx += w + 10;
  }
  c.textAlign = 'right';
  c.fillStyle = st.accent; c.fillRect(W - P - 64, fy + 40, 64, 5);
  c.fillStyle = '#ffffff'; c.font = `800 44px ${SANS}`; ls(c, '1px'); c.fillText('THE PORTAL TOOLKIT', W - P, fy + 100); ls(c, '6px');
  c.font = `600 18px ${SANS}`; c.fillStyle = st.faint; c.fillText('BY KINGOFAGI', W - P - 6, fy + 134); ls(c, '0px');
  c.textAlign = 'left';
  st.frame(c, W, H);
}

/** วาดรูปลง canvas */
function draw(cv: HTMLCanvasElement, items: ImgPiece[], o: Opts, icons: Map<string, HTMLImageElement | null>) {
  if (o.layout === 'square') { drawSquare(cv, items, o, icons); return; }
  const st = STUDIO;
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
  const [o, setO] = useState<Opts>({ char: 'healer', layout: 'square', lang: 'both', title: TXT.th.titles[0], note: '', showUpgrade: true, showStones: false, showFixed: false, picked: new Set() });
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
      await Promise.all(['800 70px Inter', '700 70px "Noto Sans Thai"', '500 24px "Noto Sans Thai"', '600 24px Inter'].map((f) => document.fonts?.load(f, sample)));
    } catch { /* ไม่รองรับ */ }
    await Promise.all(pieces.filter((p) => !icons.current.has(p.name)).map(async (p) => { const u = imageUrl(p.name, 256); icons.current.set(p.name, u ? await loadImg(u) : null); }));
    const pk = `__char:${o.char}`;
    if (o.char !== 'none' && !icons.current.has(pk)) icons.current.set(pk, await loadImg(charArt(o.char)));
    draw(cv.current, pieces, o, icons.current);
    setBusy(false);
  }, [pieces, o]);
  useEffect(() => { if (open) void render(); }, [open, render]);

  const setLang = (l: PosterLang) => setO((x) => {
    const from = TXT[tl(x.lang)].titles.indexOf(x.title);
    return { ...x, lang: l, title: from >= 0 ? TXT[tl(l)].titles[from] : x.title };
  });
  const show = () => {
    // ค่าเริ่มต้น: ภาพตัวละคร = ตัวที่เลือกไว้บนเวทีหน้าจัดชุด · ภาษาในรูป = ภาษาเว็บ
    setO((x) => { const l: PosterLang = siteLang === 'en' ? 'en' : x.lang === 'en' ? 'both' : x.lang; const idx = TXT[tl(x.lang)].titles.indexOf(x.title); return { ...x, char: x.char === 'none' ? 'none' : getChar(), lang: l, title: idx >= 0 ? TXT[tl(l)].titles[idx] : x.title }; });
    setOpen(true); setMsg(''); dlg.current?.showModal();
  };
  const close = () => { dlg.current?.close(); setOpen(false); };
  useEffect(() => { if (autoOpen && pieces.length) show(); }, [autoOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const fileName = `portal-${(['wtb', 'wts', 'wtt', 'lfo'][TXT[tl(o.lang)].titles.indexOf(o.title)] ?? 'market')}-${new Date().toISOString().slice(0, 10)}.png`;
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
  const seg = (on: boolean) => `min-h-9 flex-1 px-2 text-[13px] ${on ? 'bg-gem font-semibold text-black' : 'bg-panel-2 text-muted hover:text-gem'}`;

  return (
    <>
      <button type="button" onClick={show} disabled={!pieces.length} title={pieces.length ? 'สร้างรูปอุปกรณ์ไว้โพสตลาด' : 'ยังไม่ได้ใส่ของ'}
        className={compact ? `inline-flex min-h-8 items-center gap-1.5 border border-rune px-2 text-[12px] text-muted hover:border-gem hover:text-gem disabled:opacity-40 ${className}`
          : `inline-flex min-h-11 items-center gap-2 border border-parchment-hi/80 px-5 text-sm font-medium text-parchment-hi hover:bg-white/10 disabled:opacity-40 ${className}`}>
        <svg width={compact ? 14 : 18} height={compact ? 14 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><rect x="3" y="5" width="18" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-8 8" /></svg>
        {compact ? 'สร้างรูปตลาด' : 'สร้างรูปโพสต์ตลาด'}
      </button>
      <dialog ref={dlg} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dlg.current) close(); }}
        className="m-auto max-h-[94dvh] w-[min(96vw,1320px)] bg-transparent p-0 text-parchment backdrop:bg-black/70">
        <div className="flex max-h-[94dvh] flex-col gap-4 overflow-y-auto border border-bronze-dim bg-panel p-4 sm:p-6 lg:flex-row">
          <div className="flex min-w-0 flex-col gap-3 lg:w-80 lg:shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[22px] font-bold text-parchment-hi">สร้างรูปโพสต์ตลาด</h2>
              <button type="button" onClick={close} aria-label="ปิด" className="flex size-10 items-center justify-center text-xl text-faint hover:text-parchment">✕</button>
            </div>
            <div>
              <span className="mb-1 block text-xs text-muted">ภาพตัวละครในรูป (เฉพาะโปสเตอร์ 1:1)</span>
              <CharPicker value={o.char} onChange={(v) => setO({ ...o, char: v })} />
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
                <button key={t} type="button" onClick={() => setO({ ...o, title: t })} className={`min-h-8 px-2.5 text-[13px] ${o.title === t ? 'bg-gem text-black' : 'bg-panel-2 text-muted hover:text-gem'}`}>{t}</button>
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

/** ตัวเลือกภาพตัวละคร 6 ตัว (+ ไม่ใส่ภาพ) — ใช้ร่วมกับการ์ดตัวละคร */
export function CharPicker({ value, onChange, allowNone = true }: { value: CharId | 'none'; onChange: (v: CharId | 'none') => void; allowNone?: boolean }) {
  return (
    <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="ภาพตัวละคร">
      {CHARACTERS.map((c) => (
        <button key={c.id} type="button" onClick={() => onChange(c.id)} aria-pressed={value === c.id} title={c.th}
          className={`relative aspect-square overflow-hidden border-2 ${value === c.id ? 'border-parchment-hi' : 'border-transparent opacity-75 hover:opacity-100'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={charArt(c.id, 400)} alt={c.th} className="h-full w-full object-cover" />
        </button>
      ))}
      {allowNone && (
        <button type="button" onClick={() => onChange('none')} aria-pressed={value === 'none'}
          className={`flex aspect-square items-center justify-center border-2 bg-panel-2 text-[12px] ${value === 'none' ? 'border-parchment-hi text-parchment-hi' : 'border-transparent text-faint hover:text-parchment-hi'}`}>ไม่ใส่ภาพ</button>
      )}
    </div>
  );
}
