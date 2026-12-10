'use client';
/**
 * สร้างรูปอุปกรณ์ไว้โพสตลาด (เช่น "ต้องการซื้อ"): ชื่อสเตตัสแต่ละตัวเป็นสีตามระดับค่าสุ่ม (Common เทา → Legendary ส้ม)
 * ไม่ใส่ตัวเลขค่าสเตตัส · วาดด้วย canvas → ดาวน์โหลด PNG / คัดลอกรูป
 * รูปไอเท็มโหลดจากวิกิแบบ CORS — ถ้าโหลดไม่ได้จะวาดตัวอักษรแรกแทน (รูปยังบันทึกได้)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PieceReport } from '@/engine/build-stats.ts';
import { imageUrl } from '../ItemIcon.tsx';
import { ALL_SLOTS } from './GearBoard.tsx';
import { GemButton } from '../fantasy.tsx';
import { inputCls } from '../ui.tsx';

export const TIER_COLORS: Record<string, string> = {
  Common: '#a9afb6', Uncommon: '#62d98f', Rare: '#5cb6ff', Epic: '#bf93ff', Legendary: '#ffb347',
};
const TIER_TH: Record<string, string> = { Common: 'Common', Uncommon: 'Uncommon', Rare: 'Rare', Epic: 'Epic', Legendary: 'Legendary' };
const FIXED_COLOR = '#ece4d4';

export interface ImgPiece { slot: string; slotLabel: string; name: string; upgrade: number; rarity: string | null; stats: { stat: string; tier: string | null }[]; stones: string[] }

/** แปลง pieces ของบิลด์ → ข้อมูลสำหรับวาดรูป (เรียงตามช่อง) */
export function imgPiecesFrom(pieces: PieceReport[]): ImgPiece[] {
  const order = ALL_SLOTS.map((s) => s.id);
  return [...pieces].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)).map((p) => {
    const rolls = p.stats.filter((s) => s.rollPct != null).map((s) => s.rollPct!);
    const avg = rolls.length ? rolls.reduce((a, b) => a + b, 0) / rolls.length : null;
    const rarity = avg == null ? null : avg >= 80 ? 'Legendary' : avg >= 60 ? 'Epic' : avg >= 40 ? 'Rare' : avg >= 20 ? 'Uncommon' : 'Common';
    return {
      slot: p.slot, slotLabel: ALL_SLOTS.find((s) => s.id === p.slot)?.label ?? p.slot, name: p.item.name, upgrade: p.upgrade, rarity,
      stats: p.stats.map((s) => ({ stat: s.stat, tier: s.rarity })), stones: p.stones.map((s) => s.name),
    };
  });
}

interface Opts { title: string; note: string; showUpgrade: boolean; showStones: boolean; showFixed: boolean; picked: Set<string> }

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
  const t = setTimeout(() => res(null), 6000);
  im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); };
  im.src = src;
});

function octPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number) {
  c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.lineTo(x + w, y + k); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x + k, y + h); c.lineTo(x, y + h - k); c.lineTo(x, y + k); c.closePath();
}
function diamond(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.closePath(); c.fillStyle = color; c.fill();
}
function fit(c: CanvasRenderingContext2D, text: string, max: number) {
  if (c.measureText(text).width <= max) return text;
  let t = text; while (t.length > 1 && c.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** วาดรูปลง canvas (ความกว้าง 1080 หน่วย × scale) */
async function draw(cv: HTMLCanvasElement, items: ImgPiece[], o: Opts, icons: Map<string, HTMLImageElement | null>) {
  const css = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const disp = css.getPropertyValue('--font-display').trim() || body;
  const S = 2, W = 1080, P = 40, GAP = 20, COLW = (W - P * 2 - GAP) / 2;
  const list = items.filter((i) => o.picked.has(i.slot)).map((i) => ({ ...i, stats: o.showFixed ? i.stats : i.stats.filter((s) => s.tier) }));
  // ความสูงการ์ด: หัว 92 + แถวสเตตัส (2 คอลัมน์) 38 + หิน 34
  const cardH = (i: (typeof list)[number]) => 92 + Math.ceil(i.stats.length / 2) * 38 + (o.showStones && i.stones.length ? 40 : 0) + 16;
  const colY = [0, 0];
  const place = list.map((i) => { const col = colY[0] <= colY[1] ? 0 : 1; const y = colY[col]; colY[col] += cardH(i) + GAP; return { i, col, y, h: cardH(i) }; });
  const headH = o.note ? 132 : 104;
  const H = P + headH + Math.max(80, Math.max(...colY, 0)) + 96 + P;
  cv.width = W * S; cv.height = H * S; cv.style.aspectRatio = `${W} / ${H}`;
  const c = cv.getContext('2d')!;
  c.setTransform(S, 0, 0, S, 0, 0);
  // พื้นหลัง
  const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#121820'); bg.addColorStop(1, '#0b0e13');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#c08a52'; c.lineWidth = 2; octPath(c, 12, 12, W - 24, H - 24, 22); c.stroke();
  c.strokeStyle = 'rgba(192,138,82,.35)'; c.lineWidth = 1; octPath(c, 20, 20, W - 40, H - 40, 18); c.stroke();
  // หัว
  c.textBaseline = 'alphabetic'; c.fillStyle = '#f3ead8'; c.font = `700 44px ${disp}`;
  c.fillText(fit(c, o.title || 'ต้องการซื้อ', W - P * 2), P + 8, P + 52);
  c.fillStyle = '#3fd0bd'; c.fillRect(P + 8, P + 70, 120, 3);
  if (o.note) { c.fillStyle = '#d9ccb6'; c.font = `500 22px ${body}`; c.fillText(fit(c, o.note, W - P * 2 - 16), P + 8, P + 108); }
  const top = P + headH;
  if (!list.length) { c.fillStyle = '#b9ad98'; c.font = `22px ${body}`; c.fillText('ยังไม่ได้เลือกไอเท็ม', P + 8, top + 40); }
  // การ์ดไอเท็ม
  for (const { i, col, y, h } of place) {
    const x = P + col * (COLW + GAP), yy = top + y;
    const tc = i.rarity ? TIER_COLORS[i.rarity] : '#c08a52';
    c.fillStyle = '#1b232c'; octPath(c, x, yy, COLW, h, 14); c.fill();
    c.strokeStyle = tc; c.globalAlpha = 0.55; c.lineWidth = 1.5; octPath(c, x, yy, COLW, h, 14); c.stroke(); c.globalAlpha = 1;
    // ไอคอน
    c.fillStyle = '#efe6d6'; octPath(c, x + 14, yy + 14, 64, 64, 10); c.fill();
    c.strokeStyle = tc; c.lineWidth = 2.5; octPath(c, x + 14, yy + 14, 64, 64, 10); c.stroke();
    const im = icons.get(i.name);
    if (im) c.drawImage(im, x + 20, yy + 20, 52, 52);
    else { c.fillStyle = '#5a4330'; c.font = `700 30px ${disp}`; c.textAlign = 'center'; c.fillText(i.name.slice(0, 1), x + 46, yy + 57); c.textAlign = 'left'; }
    // ชื่อ
    c.font = `700 25px ${body}`; c.fillStyle = '#f3ead8';
    const up = o.showUpgrade && i.upgrade ? ` +${i.upgrade}` : '';
    const nm = fit(c, i.name, COLW - 110 - (up ? 50 : 0));
    c.fillText(nm, x + 92, yy + 44);
    if (up) { const w = c.measureText(nm).width; c.fillStyle = '#3fd0bd'; c.font = `700 24px ${disp}`; c.fillText(up, x + 92 + w + 4, yy + 44); }
    c.font = `18px ${body}`; c.fillStyle = '#b9ad98'; c.fillText(i.slotLabel, x + 92, yy + 72);
    // สเตตัส (2 คอลัมน์) — ชื่อเป็นสีตามระดับ ไม่มีตัวเลข
    c.font = `600 21px ${body}`;
    i.stats.forEach((s, k) => {
      const sx = x + 18 + (k % 2) * ((COLW - 36) / 2), sy = yy + 92 + Math.floor(k / 2) * 38;
      const color = s.tier ? TIER_COLORS[s.tier] : FIXED_COLOR;
      c.fillStyle = s.tier ? `${color}22` : 'rgba(236,228,212,.06)';
      c.fillRect(sx, sy, (COLW - 36) / 2 - 8, 32);
      diamond(c, sx + 15, sy + 16, 6, color);
      c.fillStyle = color; c.fillText(fit(c, s.stat, (COLW - 36) / 2 - 44), sx + 30, sy + 23);
    });
    if (o.showStones && i.stones.length) {
      const sy = yy + 92 + Math.ceil(i.stats.length / 2) * 38 + 8;
      c.font = `18px ${body}`; c.fillStyle = '#b9ad98'; c.fillText('หิน', x + 18, sy + 22);
      c.fillStyle = '#e0aa6c'; c.fillText(fit(c, i.stones.join(' · '), COLW - 80), x + 58, sy + 22);
    }
  }
  // คำอธิบายสี
  const ly = H - P - 66;
  c.strokeStyle = 'rgba(192,138,82,.4)'; c.beginPath(); c.moveTo(P + 8, ly - 10); c.lineTo(W - P - 8, ly - 10); c.stroke();
  c.font = `18px ${body}`; c.fillStyle = '#b9ad98'; c.fillText('สีชื่อสเตตัส = ระดับค่าสุ่ม (ไม่แสดงตัวเลข)', P + 8, ly + 18);
  let lx = P + 8;
  c.font = `600 19px ${body}`;
  for (const [k, col] of Object.entries(TIER_COLORS)) {
    diamond(c, lx + 8, ly + 46, 7, col); c.fillStyle = col; c.fillText(TIER_TH[k], lx + 22, ly + 53); lx += c.measureText(TIER_TH[k]).width + 46;
  }
  c.textAlign = 'right'; c.font = `600 17px ${disp}`; c.fillStyle = '#c08a52'; c.fillText('PORTAL TOOLKIT', W - P - 8, ly + 53); c.textAlign = 'left';
}

/** ปุ่ม + หน้าต่างสร้างรูป */
export function GearImageButton({ pieces, buildName, className = '', compact = false }: { pieces: ImgPiece[]; buildName: string; className?: string; compact?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const [o, setO] = useState<Opts>({ title: 'ต้องการซื้อ', note: '', showUpgrade: true, showStones: false, showFixed: false, picked: new Set() });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const icons = useRef(new Map<string, HTMLImageElement | null>());
  const key = useMemo(() => pieces.map((p) => p.slot).join(','), [pieces]);
  useEffect(() => { setO((x) => ({ ...x, picked: new Set(pieces.map((p) => p.slot)) })); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const render = useCallback(async () => {
    if (!cv.current) return;
    setBusy(true);
    try { await document.fonts?.ready; } catch { /* ไม่รองรับ */ }
    await Promise.all(pieces.filter((p) => !icons.current.has(p.name)).map(async (p) => { const u = imageUrl(p.name, 96); icons.current.set(p.name, u ? await loadImg(u) : null); }));
    await draw(cv.current, pieces, o, icons.current);
    setBusy(false);
  }, [pieces, o]);
  useEffect(() => { if (open) void render(); }, [open, render]);

  const show = () => { setOpen(true); setMsg(''); dlg.current?.showModal(); };
  const close = () => { dlg.current?.close(); setOpen(false); };
  const fileName = `${(buildName || 'gear').replace(/[\\/:*?"<>|]+/g, '').slice(0, 40) || 'gear'}-wtb.png`;
  const download = () => {
    try {
      cv.current?.toBlob((b) => {
        if (!b) { setMsg('สร้างไฟล์ไม่ได้'); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        setMsg('ดาวน์โหลดแล้ว');
      }, 'image/png');
    } catch { setMsg('บันทึกรูปไม่ได้ (รูปไอเท็มจากวิกิบล็อก) — ลองปิดรูปไอเท็ม'); }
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

  return (
    <>
      <button type="button" onClick={show} disabled={!pieces.length} title={pieces.length ? 'สร้างรูปอุปกรณ์ไว้โพสตลาด' : 'ยังไม่ได้ใส่ของ'}
        className={compact ? `inline-flex min-h-8 items-center gap-1.5 border border-rune px-2 text-[12px] text-muted hover:border-gem hover:text-gem disabled:opacity-40 ${className}`
          : `clip-hex inline-flex min-h-11 items-center gap-2 bg-bronze/90 px-5 text-sm font-medium text-[#1a1208] hover:brightness-110 disabled:opacity-40 ${className}`}>
        <svg width={compact ? 14 : 18} height={compact ? 14 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><rect x="3" y="5" width="18" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-8 8" /></svg>
        {compact ? 'รูปตลาด' : 'รูปโพสตลาด'}
      </button>
      <dialog ref={dlg} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dlg.current) close(); }}
        className="m-auto max-h-[94dvh] w-[min(96vw,1180px)] bg-transparent p-0 text-parchment backdrop:bg-black/70">
        <div className="clip-oct flex max-h-[94dvh] flex-col gap-4 overflow-y-auto bg-panel p-4 sm:p-6 lg:flex-row">
          <div className="flex min-w-0 flex-col gap-3 lg:w-80 lg:shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[22px] font-bold text-parchment-hi">รูปโพสตลาด</h2>
              <button type="button" onClick={close} aria-label="ปิด" className="flex size-10 items-center justify-center text-xl text-faint hover:text-parchment">✕</button>
            </div>
            <p className="text-[13px] text-faint">ชื่อสเตตัสเป็นสีตามระดับค่าสุ่ม ไม่แสดงตัวเลข — เหมาะกับโพสต์หาซื้อ/ขายของ</p>
            <label className="text-sm"><span className="text-xs text-muted">หัวข้อ</span>
              <input className={inputCls} maxLength={40} value={o.title} onChange={(e) => setO({ ...o, title: e.target.value })} /></label>
            <div className="flex flex-wrap gap-1.5">
              {['ต้องการซื้อ', 'ขาย', 'แลกเปลี่ยน', 'WTB', 'WTS'].map((t) => (
                <button key={t} type="button" onClick={() => setO({ ...o, title: t })} className={`min-h-8 px-2.5 text-[13px] ${o.title === t ? 'bg-gem text-[#071311]' : 'bg-panel-2 text-muted hover:text-gem'}`}>{t}</button>
              ))}
            </div>
            <label className="text-sm"><span className="text-xs text-muted">ข้อความเพิ่ม (เช่น ชื่อในเกม / ราคา)</span>
              <input className={inputCls} maxLength={70} value={o.note} placeholder="IGN: … · ทักแชทได้เลย" onChange={(e) => setO({ ...o, note: e.target.value })} /></label>
            <fieldset className="flex flex-col gap-1">
              {([['showUpgrade', 'แสดงระดับตีบวก (+)'], ['showStones', 'แสดงหิน Spirit Stone'], ['showFixed', 'แสดงสเตตัสค่าตายตัว (สีขาว)']] as const).map(([k, l]) => (
                <label key={k} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.checked })} className="size-4 accent-[var(--color-gem)]" />{l}
                </label>
              ))}
            </fieldset>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted"><span>ไอเท็มที่ใส่ในรูป ({o.picked.size}/{pieces.length})</span>
                <span className="flex gap-2"><button type="button" className="text-gem hover:underline" onClick={() => setO({ ...o, picked: new Set(pieces.map((p) => p.slot)) })}>ทั้งหมด</button><button type="button" className="text-faint hover:underline" onClick={() => setO({ ...o, picked: new Set() })}>ไม่เลือก</button></span></div>
              <ul className="max-h-56 overflow-y-auto border border-rune">
                {pieces.map((p) => (
                  <li key={p.slot}><label className="flex min-h-9 cursor-pointer items-center gap-2 px-2 text-sm hover:bg-panel-2">
                    <input type="checkbox" checked={o.picked.has(p.slot)} onChange={() => toggle(p.slot)} className="size-4 accent-[var(--color-gem)]" />
                    <span className="min-w-0 flex-1 truncate" style={{ color: p.rarity ? TIER_COLORS[p.rarity] : undefined }}>{p.name}</span>
                    <span className="shrink-0 text-[12px] text-faint">{p.slotLabel}</span>
                  </label></li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              <GemButton size="sm" onClick={download} disabled={busy || !o.picked.size}>ดาวน์โหลด PNG</GemButton>
              <GemButton size="sm" variant="secondary" onClick={copy} disabled={busy || !o.picked.size}>คัดลอกรูป</GemButton>
            </div>
            {msg && <p role="status" className="text-sm text-gem">{msg}</p>}
          </div>
          <div className="min-w-0 flex-1">
            <canvas ref={cv} className={`block h-auto w-full ${busy ? 'opacity-70' : ''}`} aria-label="ตัวอย่างรูป" />
          </div>
        </div>
      </dialog>
    </>
  );
}
