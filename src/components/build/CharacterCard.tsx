'use client';
/**
 * การ์ดโปรไฟล์ตัวละคร (1920×1080) จากบิลด์จริง — เลย์เอาต์ตามแม่แบบ 5 ภาพที่ผู้ใช้ให้มา
 * - side (Portal / Isekai / Dark Fantasy / Cyberpunk): ฉาก+ตัวละครซ้าย · แผงข้อมูลขวา
 * - center (High Fantasy): ข้อมูลซ้าย · ตัวละครกลาง · อุปกรณ์/สกิลขวา
 * - framed (Cozy): กรอบรูปตัวละครซ้าย · แผงข้อมูล 2 คอลัมน์ขวา
 * ฉากหลังเป็นภาพจากแม่แบบ (ลบตัวหนังสือในภาพออกแล้ว) อยู่ที่ public/art/themes/ · ข้อความ/ตัวเลขทั้งหมดวาดจากข้อมูลจริง
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLang } from '@/i18n/lang.ts';
import { THEMES, getTheme, type ThemeId } from '@/lib/theme.ts';
import { imageUrl } from '../ItemIcon.tsx';
import { art } from './GearBoard.tsx';
import { GemButton } from '../fantasy.tsx';
import { inputCls } from '../ui.tsx';
import { DISP, SANS, STYLES, TIER_COLORS, alpha, diamond, fit, loadImg, roundPath, shape, type ImgPiece, type PLang, type PStyle } from './GearImage.tsx';

type Ctx = CanvasRenderingContext2D;
export interface CardStat { key: 'HP' | 'MP' | 'PATK' | 'MATK' | 'DEF' | 'MDEF' | 'CRIT' | 'ASPD'; value: string; pct: number }
export interface CardData { name: string; race: string; job: string; level: number; roleTitle: string; title: string; stats: CardStat[]; gear: ImgPiece[]; skills: { name: string; level: number }[] }

const STAT_TXT: Record<PLang, Record<CardStat['key'], string>> = {
  th: { HP: 'พลังชีวิต', MP: 'มานา', PATK: 'โจมตีกายภาพ', MATK: 'โจมตีเวท', DEF: 'ป้องกันกายภาพ', MDEF: 'ป้องกันเวท', CRIT: 'คริติคอล', ASPD: 'ความเร็วโจมตี' },
  en: { HP: 'HP', MP: 'MP', PATK: 'P.ATK', MATK: 'M.ATK', DEF: 'DEF', MDEF: 'MDEF', CRIT: 'CRIT', ASPD: 'ATK SPD' },
};
const STAT_COLOR: Record<CardStat['key'], string> = { HP: '#ff5d7a', MP: '#3fb6ff', PATK: '#ff9f43', MATK: '#b38bff', DEF: '#3fd0bd', MDEF: '#8f7bff', CRIT: '#ffc94d', ASPD: '#6fdc6f' };
const L = {
  th: { profile: 'ข้อมูลตัวละคร', name: 'ชื่อ', race: 'เผ่าพันธุ์', job: 'อาชีพ', level: 'เลเวล', guild: 'กิลด์', stats: 'ค่าสถานะ', gear: 'อุปกรณ์สวมใส่', skills: 'ทักษะ', about: 'เรื่องย่อ', noGear: 'ยังไม่ได้ใส่อุปกรณ์', noSkill: 'ยังไม่ได้ลงสกิล', rarity: 'ระดับไอเท็ม' },
  en: { profile: 'CHARACTER PROFILE', name: 'Name', race: 'Race', job: 'Class', level: 'Level', guild: 'Guild', stats: 'STATS', gear: 'EQUIPMENT', skills: 'SKILLS', about: 'ABOUT', noGear: 'No equipment', noSkill: 'No skills learned', rarity: 'ITEM RARITY' },
};
const LAYOUT: Record<ThemeId, 'side' | 'center' | 'framed'> = { portal: 'side', isekai: 'side', gothic: 'side', cyber: 'side', mythic: 'center', cozy: 'framed' };
/** ภาพตัวละครของธีม (ชุด handoff 10 ธ.ค. — ไม่มีตัวหนังสือ/เงาแทนตัวละคร) · Portal ใช้ตัวละครเดิมของเว็บ */
const SCENE: Partial<Record<ThemeId, string>> = { isekai: 'themes/portrait-isekai.webp', gothic: 'themes/portrait-gothic.webp', cyber: 'themes/portrait-cyber.webp', mythic: 'themes/portrait-mythic.webp', cozy: 'themes/portrait-cozy.webp' };

interface Opts { mode: 'panels' | 'cinematic'; style: ThemeId; lang: PLang; guild: string; about: string; showStats: boolean; showGear: boolean; showSkills: boolean }

function cover(c: Ctx, im: HTMLImageElement, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.3) {
  const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
  c.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, x, y, w, h);
}
function wrap(c: Ctx, text: string, max: number, lines: number): string[] {
  const out: string[] = []; let cur = '';
  // ภาษาไทยไม่มีเว้นวรรคระหว่างคำ → ตัดตามคำด้วย Intl.Segmenter (ไม่มี = ทีละตัวอักษร)
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: 'word' }) => { segment: (t: string) => Iterable<{ segment: string }> } }).Segmenter;
  const parts = Seg ? Array.from(new Seg('th', { granularity: 'word' }).segment(text.replace(/\s+/g, ' ')), (x) => x.segment) : Array.from(text.replace(/\s+/g, ' '));
  for (const ch of parts) {
    if (c.measureText(cur + ch).width > max) { out.push(cur); cur = ch.trimStart(); if (out.length === lines) break; } else cur += ch;
  }
  if (out.length < lines && cur) out.push(cur);
  if (out.length === lines && c.measureText(out[lines - 1]).width > max - 20) out[lines - 1] = fit(c, out[lines - 1], max);
  return out.slice(0, lines);
}

/** แผงหัวข้อ: กรอบ + หัว ◆ */
function panel(c: Ctx, st: PStyle, x: number, y: number, w: number, h: number, title: string, sans: boolean) {
  c.save(); if (st.card.glow) { c.shadowColor = st.card.glow; c.shadowBlur = 14; }
  c.fillStyle = st.card.fill; shape(c, st.card.shape, x, y, w, h, 14); c.fill(); c.restore();
  c.strokeStyle = st.card.border ?? alpha(st.brand.startsWith('#') ? st.brand : '#c08a52', 0.6); c.lineWidth = 1.5; shape(c, st.card.shape, x, y, w, h, 14); c.stroke();
  diamond(c, x + 26, y + 30, 9, st.accent);
  c.fillStyle = st.titleColor; c.font = `700 24px ${sans ? SANS : DISP}`; c.fillText(title, x + 46, y + 39);
  c.strokeStyle = st.line; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 18, y + 56); c.lineTo(x + w - 18, y + 56); c.stroke();
}

function draw(cv: HTMLCanvasElement, d: CardData, o: Opts, imgs: Map<string, HTMLImageElement | null>) {
  const st = STYLES[o.style] ?? STYLES.portal;
  const T = L[o.lang];
  const W = 1920, H = 1080, P = 44;
  cv.width = W; cv.height = H; cv.style.aspectRatio = `${W} / ${H}`;
  const c = cv.getContext('2d')!;
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  st.bg(c, W, H);
  const layout = LAYOUT[o.style];
  const sans = !!st.titleSans;
  /** ขนาดชิ้นส่วน: เลย์เอาต์คอลัมน์แคบ (center/framed) ใช้แถวสูง/ไอคอนใหญ่ขึ้นให้เต็มพื้นที่ */
  const SZ = layout === 'side' ? { row: 44, gear: 76, skill: 70 } : { row: 54, gear: 92, skill: 78 };
  const hero = imgs.get('__hero');
  const scene = SCENE[o.style] ? imgs.get(SCENE[o.style]!) : null;

  /** ฉาก + ตัวละคร + ป้ายชื่อ ในกรอบ (x,y,w,h) */
  const stage = (x: number, y: number, w: number, h: number) => {
    c.save(); shape(c, st.card.shape === 'round' ? 'round' : 'oct', x, y, w, h, 18); c.clip();
    if (scene) { cover(c, scene, x, y, w, h, 0.5, 0.12); }
    else {
      const g = c.createRadialGradient(x + w / 2, y + h * 0.44, 10, x + w / 2, y + h * 0.44, Math.max(w, h) * 0.7);
      g.addColorStop(0, '#11302d'); g.addColorStop(0.4, '#0d1a1d'); g.addColorStop(1, '#0b0e13'); c.fillStyle = g; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(192,138,82,.45)'; c.setLineDash([6, 8]); c.beginPath(); c.arc(x + w / 2, y + h * 0.44, Math.min(w, h) * 0.4, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(63,208,189,.4)'; c.beginPath(); c.arc(x + w / 2, y + h * 0.44, Math.min(w, h) * 0.34, 0, Math.PI * 2); c.stroke();
    }
    // ไล่มืดด้านล่างให้อ่านป้ายชื่อได้
    const fade = c.createLinearGradient(0, y + h * 0.55, 0, y + h); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.78)'); c.fillStyle = fade; c.fillRect(x, y, w, h);
    if (hero && !scene) {
      const hh = h * (layout === 'framed' ? 0.8 : 0.78), hw = hh * (hero.width / hero.height);
      c.save(); c.shadowColor = alpha(st.accent.startsWith('#') ? st.accent : '#3fd0bd', 0.7); c.shadowBlur = 40;
      c.drawImage(hero, x + (w - hw) / 2, y + h - hh - (layout === 'framed' ? h * 0.1 : 120), hw, hh); c.restore();
    }
    c.restore();
    c.strokeStyle = st.card.border ?? '#c08a52'; c.lineWidth = 2; shape(c, st.card.shape === 'round' ? 'round' : 'oct', x, y, w, h, 18); c.stroke();
    if (layout === 'framed') { // กรอบรูปทองแบบแม่แบบ Cozy (วาดด้วยโค้ด)
      c.strokeStyle = st.brand; c.lineWidth = 6; roundPath(c, x - 8, y - 8, w + 16, h + 16, 22); c.stroke();
      c.strokeStyle = alpha('#f0be76', 0.5); c.lineWidth = 1.5; roundPath(c, x + 6, y + 6, w - 12, h - 12, 14); c.stroke();
      diamond(c, x + w / 2, y - 8, 14, st.brand); diamond(c, x + w / 2, y + h + 8, 12, st.brand);
    }
    // ป้ายชื่อ
    const pw = Math.min(w - 60, 640), px = x + (w - pw) / 2, py = y + h - 112;
    c.fillStyle = 'rgba(10,10,16,.82)'; shape(c, 'oct', px, py, pw, 86, 16); c.fill();
    c.strokeStyle = st.brand; c.lineWidth = 2; shape(c, 'oct', px, py, pw, 86, 16); c.stroke();
    diamond(c, px, py + 43, 9, st.brand); diamond(c, px + pw, py + 43, 9, st.brand);
    c.textAlign = 'center'; c.fillStyle = st.titleColor; c.font = `700 40px ${sans ? SANS : DISP}`;
    c.fillText(fit(c, st.titleUpper ? d.name.toUpperCase() : d.name, pw - 60), px + pw / 2, py + 46);
    c.fillStyle = st.sub; c.font = `500 20px ${SANS}`;
    const tag = [d.title, o.guild, d.roleTitle].filter(Boolean).join(' · ');
    c.fillText(fit(c, tag || `${d.race} · ${d.job}`, pw - 60), px + pw / 2, py + 74); c.textAlign = 'left';
  };

  const profileRows = (x: number, y: number, w: number, cols: number) => {
    const rows: [string, string][] = [[T.race, d.race], [T.job, d.job], [T.level, `Lv.${d.level}`], [T.guild, o.guild || '—']];
    const cw = (w - 36 - (cols - 1) * 12) / cols;
    rows.forEach(([k, v], i) => {
      const rx = x + 18 + (i % cols) * (cw + 12), ry = y + 70 + Math.floor(i / cols) * 48;
      c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(rx, ry, cw, 40);
      c.font = `500 18px ${SANS}`; c.fillStyle = st.sub; c.fillText(k, rx + 12, ry + 27);
      c.font = `700 21px ${SANS}`; c.fillStyle = st.text; c.textAlign = 'right'; c.fillText(fit(c, v, cw - 110), rx + cw - 12, ry + 28); c.textAlign = 'left';
    });
    return 70 + Math.ceil(rows.length / cols) * 48 + 8;
  };
  const statsBlock = (x: number, y: number, w: number, cols: number, bars: boolean) => {
    const cw = (w - 36 - (cols - 1) * 16) / cols;
    d.stats.forEach((s, i) => {
      const rx = x + 18 + (i % cols) * (cw + 16), ry = y + 70 + Math.floor(i / cols) * SZ.row;
      diamond(c, rx + 8, ry + 15, 6, STAT_COLOR[s.key]);
      c.font = `600 19px ${SANS}`; c.fillStyle = st.text; c.fillText(fit(c, STAT_TXT[o.lang][s.key], cw * 0.5), rx + 22, ry + 22);
      c.font = `700 21px ${SANS}`; c.fillStyle = STAT_COLOR[s.key]; c.textAlign = 'right'; c.fillText(s.value, rx + cw, ry + 22); c.textAlign = 'left';
      if (bars) { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(rx + 22, ry + 30, cw - 22, 5); c.fillStyle = STAT_COLOR[s.key]; c.fillRect(rx + 22, ry + 30, (cw - 22) * Math.max(0.04, Math.min(1, s.pct)), 5); }
    });
    return 70 + Math.ceil(d.stats.length / cols) * SZ.row + 6;
  };
  const gearBlock = (x: number, y: number, w: number, cols: number, maxItems: number) => {
    const list = d.gear.slice(0, maxItems);
    if (!list.length) { c.font = `20px ${SANS}`; c.fillStyle = st.faint; c.fillText(T.noGear, x + 22, y + 96); return 120; }
    const cell = (w - 36 - (cols - 1) * 10) / cols, isz = Math.min(SZ.gear, cell - 14);
    list.forEach((g, i) => {
      const gx = x + 18 + (i % cols) * (cell + 10), gy = y + 70 + Math.floor(i / cols) * (isz + 40);
      const ix = gx + (cell - isz) / 2, tc = g.rarity ? TIER_COLORS[g.rarity] : st.brand;
      c.fillStyle = st.iconBg; shape(c, 'oct', ix, gy, isz, isz, 10); c.fill();
      c.strokeStyle = tc; c.lineWidth = 3; shape(c, 'oct', ix, gy, isz, isz, 10); c.stroke();
      const im = imgs.get(`i:${g.name}`);
      if (im) c.drawImage(im, ix + isz * 0.12, gy + isz * 0.12, isz * 0.76, isz * 0.76);
      else { c.fillStyle = '#5a4330'; c.font = `700 ${Math.round(isz * 0.42)}px ${DISP}`; c.textAlign = 'center'; c.fillText(g.name.slice(0, 1), ix + isz / 2, gy + isz * 0.64); c.textAlign = 'left'; }
      if (g.upgrade) { c.fillStyle = st.accent; c.font = `700 16px ${SANS}`; c.textAlign = 'right'; c.fillText(`+${g.upgrade}`, ix + isz - 4, gy + 18); c.textAlign = 'left'; }
      c.textAlign = 'center'; c.font = `500 15px ${SANS}`; c.fillStyle = tc; c.fillText(fit(c, g.name, cell), gx + cell / 2, gy + isz + 22); c.textAlign = 'left';
    });
    return 70 + Math.ceil(list.length / cols) * (isz + 40) + 4;
  };
  const skillBlock = (x: number, y: number, w: number, maxN: number) => {
    const list = d.skills.slice(0, maxN);
    if (!list.length) { c.font = `20px ${SANS}`; c.fillStyle = st.faint; c.fillText(T.noSkill, x + 22, y + 96); return 120; }
    const cell = Math.min(120, (w - 36) / maxN), isz = Math.min(SZ.skill, cell - 16);
    list.forEach((s, i) => {
      const sx = x + 18 + i * cell + (cell - isz) / 2, sy = y + 70;
      c.fillStyle = 'rgba(0,0,0,.35)'; shape(c, 'oct', sx, sy, isz, isz, 10); c.fill();
      c.save(); c.shadowColor = st.accent; c.shadowBlur = 10; c.strokeStyle = st.accent; c.lineWidth = 2; shape(c, 'oct', sx, sy, isz, isz, 10); c.stroke(); c.restore();
      const im = imgs.get(`s:${s.name}`);
      if (im) c.drawImage(im, sx + 6, sy + 6, isz - 12, isz - 12);
      else { c.fillStyle = st.accent; c.font = `700 ${Math.round(isz * 0.4)}px ${DISP}`; c.textAlign = 'center'; c.fillText(s.name.slice(0, 1), sx + isz / 2, sy + isz * 0.64); c.textAlign = 'left'; }
      c.textAlign = 'center'; c.font = `600 14px ${SANS}`; c.fillStyle = st.text; c.fillText(fit(c, s.name, cell - 4), sx + isz / 2, sy + isz + 20);
      c.fillStyle = st.accent; c.font = `700 14px ${SANS}`; c.fillText(`Lv.${s.level}`, sx + isz / 2, sy + isz + 38); c.textAlign = 'left';
    });
    return 70 + isz + 50;
  };
  const aboutBlock = (x: number, y: number, w: number, h: number) => {
    c.font = `22px ${SANS}`; c.fillStyle = st.text;
    const lines = wrap(c, o.about, w - 44, Math.max(1, Math.floor((h - 64) / 32)));
    lines.forEach((l, i) => c.fillText(l, x + 22, y + 92 + i * 32));
  };
  const rarityLegend = (x: number, y: number) => {
    c.font = `500 16px ${SANS}`; c.fillStyle = st.faint; const lab = o.lang === 'th' ? 'กรอบอุปกรณ์ = ค่าสุ่มเฉลี่ย:' : 'Gear frame = avg roll:'; c.fillText(lab, x, y);
    c.font = `600 17px ${SANS}`; let lx = x + c.measureText(lab).width + 14;
    const name: Record<string, string> = o.lang === 'th' ? { Common: 'ทั่วไป', Uncommon: 'ไม่ธรรมดา', Rare: 'หายาก', Epic: 'มหากาพย์', Legendary: 'ตำนาน' } : {};
    for (const k of ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary']) { const t = name[k] ?? k; diamond(c, lx + 7, y - 6, 6, TIER_COLORS[k]); c.fillStyle = TIER_COLORS[k]; c.fillText(t, lx + 18, y); lx += c.measureText(t).width + 34; }
  };

  // ความสูงจริงของแต่ละแผง (คำนวณก่อนวาด เพื่อจัดวางให้พอดี)
  const sections = (w: number, gearCols: number, statCols: number) => {
    const out: { key: string; h: number }[] = [];
    out.push({ key: 'profile', h: 70 + (w >= 640 ? 2 : 4) * 48 + 8 });
    if (o.showStats) out.push({ key: 'stats', h: 70 + Math.ceil(d.stats.length / statCols) * SZ.row + 6 });
    if (o.showGear) { const n = Math.min(d.gear.length, gearCols * 2); const cell = (w - 36 - (gearCols - 1) * 10) / gearCols; const isz = Math.min(SZ.gear, cell - 14); out.push({ key: 'gear', h: n ? 70 + Math.ceil(n / gearCols) * (isz + 40) + 4 : 120 }); }
    if (o.showSkills) { const cell = Math.min(120, (w - 36) / (layout === 'side' ? 6 : 4)); out.push({ key: 'skills', h: d.skills.length ? 70 + Math.min(SZ.skill, cell - 16) + 50 : 120 }); }
    return out;
  };
  const drawSection = (key: string, x: number, y: number, w: number, h: number, gearCols: number, statCols: number) => {
    const title = key === 'profile' ? T.profile : key === 'stats' ? T.stats : key === 'gear' ? T.gear : key === 'skills' ? T.skills : T.about;
    panel(c, st, x, y, w, h, title, sans);
    if (key === 'profile') profileRows(x, y, w, w >= 640 ? 2 : 1);
    else if (key === 'stats') statsBlock(x, y, w, statCols, o.style === 'cyber' || o.style === 'isekai');
    else if (key === 'gear') gearBlock(x, y, w, gearCols, gearCols * 2);
    else if (key === 'skills') skillBlock(x, y, w, layout === 'side' ? 6 : 4);
    else aboutBlock(x, y, w, h);
  };
  /** วางแผงเรียงลงในคอลัมน์ และเติมแผงเรื่องย่อในพื้นที่ที่เหลือ */
  const column = (keys: { key: string; h: number }[], x: number, y0: number, w: number, bottom: number, gearCols: number, statCols: number, withAbout: boolean) => {
    let y = y0; const GAP = 14;
    for (const s of keys) { drawSection(s.key, x, y, w, s.h, gearCols, statCols); y += s.h + GAP; }
    if (withAbout && o.about.trim() && bottom - y >= 100) drawSection('about', x, y, w, bottom - y, gearCols, statCols);
    return y;
  };

  if (o.mode === 'cinematic') {
    // โหมดเต็มภาพ: ตัวละครเป็นพระเอก ไม่มีแผงข้อมูล — ชื่อใหญ่ + ค่าหลัก 4 ตัว + แถวอุปกรณ์
    const pw = Math.round(H * 0.72);
    if (scene) {
      c.save(); c.filter = 'blur(26px) saturate(1.3)'; cover(c, scene, -60, -60, W + 120, H + 120, 0.5, 0.3); c.restore();
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H);
      c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 40; cover(c, scene, P, 0, pw, H, 0.5, 0.1); c.restore();
      const f = c.createLinearGradient(P + pw - 160, 0, P + pw, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = f; c.fillRect(P + pw - 160, 0, 160, H);
    } else { stage(P, P, pw, H - P * 2); }
    const tx = P + pw + 70, tw = W - tx - P;
    c.fillStyle = st.accent; c.font = `700 22px ${sans ? SANS : DISP}`; c.fillText(fit(c, [d.race, d.job, `Lv.${d.level}`].join(' · ').toUpperCase(), tw), tx, 250);
    c.fillStyle = st.titleColor; c.font = `700 104px ${sans ? SANS : DISP}`; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18;
    c.fillText(fit(c, st.titleUpper ? d.name.toUpperCase() : d.name, tw), tx, 360); c.restore();
    c.fillStyle = st.sub; c.font = `500 28px ${SANS}`; c.fillText(fit(c, [d.title, o.guild, d.roleTitle].filter(Boolean).join(' · '), tw), tx, 412);
    c.fillStyle = st.brand; c.fillRect(tx, 440, 220, 4); diamond(c, tx + 232, 442, 8, st.brand);
    const key = d.stats.filter((x) => ['HP', 'PATK', 'MATK', 'CRIT'].includes(x.key));
    key.forEach((sv, i) => {
      const bx = tx + i * (tw / 4);
      c.font = `600 22px ${SANS}`; c.fillStyle = st.sub; c.fillText(STAT_TXT[o.lang][sv.key], bx, 510);
      c.font = `700 46px ${SANS}`; c.fillStyle = STAT_COLOR[sv.key]; c.fillText(sv.value, bx, 566);
    });
    const g = d.gear.slice(0, 8), isz = Math.min(96, (tw - 7 * 14) / 8);
    g.forEach((it, i) => {
      const ix = tx + i * (isz + 14), iy = 640, tc = it.rarity ? TIER_COLORS[it.rarity] : st.brand;
      c.fillStyle = st.iconBg; shape(c, 'oct', ix, iy, isz, isz, 12); c.fill(); c.strokeStyle = tc; c.lineWidth = 3; shape(c, 'oct', ix, iy, isz, isz, 12); c.stroke();
      const im = imgs.get(`i:${it.name}`);
      if (im) c.drawImage(im, ix + isz * 0.12, iy + isz * 0.12, isz * 0.76, isz * 0.76);
      else { c.fillStyle = '#5a4330'; c.font = `700 ${Math.round(isz * 0.42)}px ${DISP}`; c.textAlign = 'center'; c.fillText(it.name.slice(0, 1), ix + isz / 2, iy + isz * 0.64); c.textAlign = 'left'; }
    });
    if (o.about.trim()) { c.font = `24px ${SANS}`; c.fillStyle = st.text; wrap(c, o.about, tw, 3).forEach((l, i) => c.fillText(l, tx, 820 + i * 36)); }
    c.textAlign = 'right'; c.font = `700 20px ${sans ? SANS : DISP}`; c.fillStyle = st.brand; c.fillText('THE PORTAL TOOLKIT BY KINGOFAGI', W - P, H - P); c.textAlign = 'left';
  } else if (layout === 'side') {
    const sx = P, sw = 980, rx = sx + sw + 28, rw = W - P - rx;
    stage(sx, P, sw, H - P * 2);
    const secs = sections(rw, 6, 2);
    column(secs, rx, P, rw, H - P - 40, 6, 2, true);
    rarityLegend(rx + 8, H - P - 6);
    c.textAlign = 'right'; c.font = `700 18px ${sans ? SANS : DISP}`; c.fillStyle = st.brand; c.fillText('THE PORTAL TOOLKIT BY KINGOFAGI', W - P, H - P - 6); c.textAlign = 'left';
  } else if (layout === 'center') {
    const lw = 520, cw = W - P * 2 - lw * 2 - 56, cx = P + lw + 28, rx = cx + cw + 28;
    stage(cx, P, cw, H - P * 2);
    const all = sections(lw, 3, 1);
    const left = all.filter((s) => s.key === 'profile' || s.key === 'stats');
    const right = all.filter((s) => s.key === 'gear' || s.key === 'skills');
    column(left, P, P, lw, H - P, 3, 1, true);
    column(right, rx, P, lw, H - P - 40, 3, 1, false);
    rarityLegend(rx + 4, H - P - 6);
  } else {
    // framed (Cozy): กรอบรูปซ้าย · ป้ายหัวขวา · แผง 2 คอลัมน์
    const fh = H - P * 2, fw = Math.round(fh * 0.667), fx = P + 10;
    stage(fx, P, fw, fh);
    const rx = fx + fw + 36, rw = W - P - rx, colW = (rw - 20) / 2;
    const leftS = sections(colW, 4, 1).filter((s) => s.key === 'profile' || s.key === 'stats');
    const rightS = sections(colW, 4, 1).filter((s) => s.key === 'gear' || s.key === 'skills');
    const yL = column(leftS, rx, P, colW, H - P - 40, 4, 1, false);
    const yR = column(rightS, rx + colW + 20, P, colW, H - P - 40, 4, 1, false);
    // เรื่องย่อไปคอลัมน์ที่เหลือที่ว่างมากกว่า
    const [ax, ay] = yL <= yR ? [rx, yL] : [rx + colW + 20, yR];
    if (o.about.trim() && H - P - 40 - ay >= 100) drawSection('about', ax, ay, colW, H - P - 40 - ay, 4, 1);
    rarityLegend(rx + 4, H - P - 6);
    c.textAlign = 'right'; c.font = `700 18px ${DISP}`; c.fillStyle = st.brand; c.fillText('THE PORTAL TOOLKIT BY KINGOFAGI', W - P, H - P - 6); c.textAlign = 'left';
  }
  st.frame(c, W, H);
}

export function CharacterCardButton({ data, autoOpen = false }: { data: CardData; autoOpen?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const siteLang = useLang((s) => s.lang);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [o, setO] = useState<Opts>({ mode: 'panels', style: 'portal', lang: 'th', guild: '', about: '', showStats: true, showGear: true, showSkills: true });
  const imgs = useRef(new Map<string, HTMLImageElement | null>());

  const render = useCallback(async () => {
    if (!cv.current) return;
    setBusy(true);
    try { await Promise.all(['700 40px Cinzel', '700 40px "Noto Serif Thai"', '500 20px "Noto Sans Thai"', '600 20px Inter'].map((f) => document.fonts?.load(f, o.lang === 'th' ? 'ข้อมูลตัวละคร' : 'PROFILE'))); } catch { /* ไม่รองรับ */ }
    const need: [string, string | null][] = [['__hero', art('hero-adventurer.webp')]];
    const sc = SCENE[o.style]; if (sc) need.push([sc, art(sc)]);
    for (const g of data.gear) need.push([`i:${g.name}`, imageUrl(g.name, 96)]);
    for (const s of data.skills.slice(0, 6)) need.push([`s:${s.name}`, imageUrl(s.name, 96)]);
    await Promise.all(need.filter(([k]) => !imgs.current.has(k)).map(async ([k, u]) => { imgs.current.set(k, u ? await loadImg(u) : null); }));
    draw(cv.current, data, o, imgs.current);
    setBusy(false);
  }, [data, o]);
  useEffect(() => { if (open) void render(); }, [open, render]);

  const show = () => { setO((x) => ({ ...x, style: getTheme(), lang: siteLang === 'en' ? 'en' : 'th' })); setOpen(true); setMsg(''); dlg.current?.showModal(); };
  const close = () => { dlg.current?.close(); setOpen(false); };
  useEffect(() => { if (autoOpen && true) show(); }, [autoOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const fileName = `portal-profile-${o.style}-${new Date().toISOString().slice(0, 10)}.png`;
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
  const seg = (on: boolean) => `min-h-9 flex-1 px-2 text-[13px] ${on ? 'bg-gem font-semibold text-[#071311]' : 'bg-panel-2 text-muted hover:text-gem'}`;

  return (
    <>
      <button type="button" onClick={show} title="สร้างรูปการ์ดโปรไฟล์ตัวละครจากบิลด์นี้"
        className="clip-hex inline-flex min-h-11 items-center gap-2 bg-panel-2 px-5 text-sm font-medium text-parchment ring-1 ring-bronze hover:text-gem">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><rect x="3" y="4" width="18" height="16" rx="1.5" /><circle cx="9" cy="11" r="2.5" /><path d="M5.5 17c.8-2 2-3 3.5-3s2.7 1 3.5 3M14 9h5M14 12h5M14 15h3" /></svg>
        สร้างการ์ดตัวละคร
      </button>
      <dialog ref={dlg} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dlg.current) close(); }}
        className="m-auto max-h-[94dvh] w-[min(96vw,1400px)] bg-transparent p-0 text-parchment backdrop:bg-black/70">
        <div className="clip-oct flex max-h-[94dvh] flex-col gap-4 overflow-y-auto bg-panel p-4 sm:p-6 lg:flex-row">
          <div className="flex min-w-0 flex-col gap-3 lg:w-80 lg:shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[22px] font-bold text-parchment-hi">การ์ดโปรไฟล์ตัวละคร</h2>
              <button type="button" onClick={close} aria-label="ปิด" className="flex size-10 items-center justify-center text-xl text-faint hover:text-parchment">✕</button>
            </div>
            <p className="text-[13px] text-faint">สร้างจากบิลด์นี้: ชื่อ เผ่า อาชีพ เลเวล ค่าสถานะ อุปกรณ์ และสกิลที่ลงไว้ — เลย์เอาต์ตามแม่แบบแต่ละธีม</p>
            <div>
              <span className="mb-1 block text-xs text-muted">ธีม / เลย์เอาต์</span>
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
            <div><span className="mb-1 block text-xs text-muted">รูปแบบ</span>
              <div className="flex gap-px">
                <button type="button" className={seg(o.mode === 'panels')} onClick={() => setO({ ...o, mode: 'panels' })}>มีแผงข้อมูล</button>
                <button type="button" className={seg(o.mode === 'cinematic')} onClick={() => setO({ ...o, mode: 'cinematic' })}>เต็มภาพ (cinematic)</button>
              </div></div>
            <div><span className="mb-1 block text-xs text-muted">ภาษาในรูป</span>
              <div className="flex gap-px" data-no-translate="">
                <button type="button" className={seg(o.lang === 'th')} onClick={() => setO({ ...o, lang: 'th' })}>ไทยล้วน</button>
                <button type="button" className={seg(o.lang === 'en')} onClick={() => setO({ ...o, lang: 'en' })}>English</button>
              </div></div>
            <label className="text-sm"><span className="text-xs text-muted">กิลด์ / แท็ก</span>
              <input className={inputCls} maxLength={40} value={o.guild} onChange={(e) => setO({ ...o, guild: e.target.value })} /></label>
            <label className="text-sm"><span className="text-xs text-muted">เรื่องย่อ / คำอธิบาย (ไม่ใส่ก็ได้)</span>
              <textarea className={`${inputCls} min-h-20`} maxLength={240} value={o.about} onChange={(e) => setO({ ...o, about: e.target.value })} /></label>
            <fieldset className="flex flex-col">
              {([['showStats', 'แสดงค่าสถานะ'], ['showGear', 'แสดงอุปกรณ์'], ['showSkills', 'แสดงสกิล']] as const).map(([k, l]) => (
                <label key={k} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.checked })} className="size-4 accent-[var(--color-gem)]" />{l}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <GemButton size="sm" onClick={download} disabled={busy}>ดาวน์โหลดรูป (PNG)</GemButton>
              <GemButton size="sm" variant="secondary" onClick={copy} disabled={busy}>คัดลอกรูป</GemButton>
            </div>
            {busy && <p className="text-sm text-faint">กำลังโหลดรูป…</p>}
            {msg && <p role="status" className="text-sm text-gem">{msg}</p>}
          </div>
          <div className="min-w-0 flex-1 self-start lg:sticky lg:top-0">
            <canvas ref={cv} className={`block h-auto w-full ${busy ? 'opacity-70' : ''}`} aria-label="ตัวอย่างการ์ดโปรไฟล์" />
          </div>
        </div>
      </dialog>
    </>
  );
}

/** ใช้ในแผงสถานะ: ค่า 0–1 สำหรับหลอด (เทียบเพดานคร่าวๆ เพื่อการแสดงผลเท่านั้น) */
export const barPct = (v: number, ref: number) => (ref > 0 ? v / ref : 0);
