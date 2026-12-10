'use client';
/**
 * จอเล็กจับเวลาบอส — เปิดเป็นหน้าต่าง Picture-in-Picture (ลอยอยู่บนสุดเสมอ, Chrome/Edge 116+)
 * เบราว์เซอร์ที่ไม่รองรับ → เปิดเป็นหน้าต่างป๊อปอัปเล็กแทน (ไม่ลอยบนสุด)
 * นาฬิกาใช้ setInterval ของหน้าต่างเล็กเอง — หน้าหลักถูกซ่อน/ย่อ ตัวเลขในจอเล็กก็ยังเดินทุกวินาที
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { buildCards, formatLeft, type KillReport, type TimerCard } from '@/engine/timers.ts';
import type { BossPageData } from '@/lib/data.ts';
import { ItemIcon } from '../ItemIcon.tsx';

type Bosses = BossPageData['bosses'];
interface PipApi { requestWindow(o: { width: number; height: number }): Promise<Window> }

export const pipSupported = () => typeof window !== 'undefined' && 'documentPictureInPicture' in window;

/** เปิด/ปิดหน้าต่างเล็ก · คัดลอก stylesheet และฟอนต์ของหน้าหลักไปด้วย */
export function useMiniWindow(onError: (msg: string) => void) {
  const [win, setWin] = useState<Window | null>(null);
  const close = useCallback(() => { setWin((w) => { try { w?.close(); } catch { /* ปิดไปแล้ว */ } return null; }); }, []);
  const open = useCallback(async () => {
    if (win && !win.closed) { try { win.focus(); } catch { /* ignore */ } return; }
    const size = { width: 360, height: 540 };
    let w: Window | null = null;
    try {
      const pip = (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture;
      w = pip ? await pip.requestWindow(size) : window.open('', 'portal-boss-mini', `popup,width=${size.width},height=${size.height}`);
    } catch (e) { onError(`เปิดจอเล็กไม่ได้: ${(e as Error).message}`); return; }
    if (!w) { onError('เบราว์เซอร์บล็อกป๊อปอัป — อนุญาตป๊อปอัปของเว็บนี้แล้วกดอีกครั้ง'); return; }
    const d = w.document;
    d.title = 'จับเวลาบอส · The Portal Toolkit by KingOfAgi';
    d.documentElement.lang = 'th';
    d.documentElement.className = document.documentElement.className;
    copyStyles(d);
    if (document.documentElement.dataset.theme) d.documentElement.dataset.theme = document.documentElement.dataset.theme;
    d.body.className = 'm-0 min-h-full bg-obsidian text-parchment antialiased';
    d.body.innerHTML = '';
    w.addEventListener('pagehide', () => setWin(null), { once: true });
    setWin(w);
  }, [win, onError]);
  // ออกจากหน้าบอส → ปิดจอเล็กด้วย (ไม่ให้ค้างโดยไม่มีข้อมูลอัปเดต)
  useEffect(() => () => { try { win?.close(); } catch { /* ignore */ } }, [win]);
  return { win, open, close };
}

/** คัดลอก CSS ทั้งหมดของหน้าหลักเป็นข้อความ (หน้าต่าง PiP เป็น about:blank → ลิงก์ /_next/... แบบ path สั้นโหลดไม่ได้)
 *  ชีตที่อ่านกฎไม่ได้ (ข้ามโดเมน เช่น Google Fonts) → ใส่ <link> ด้วย URL เต็มแทน */
function copyStyles(d: Document) {
  d.head.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => n.remove());
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const base = sheet.href ?? location.href;
      // url(...) ในชีต (ฟอนต์/รูป) อ้างตามตำแหน่งไฟล์ CSS → แปลงเป็น URL เต็ม
      const css = Array.from(sheet.cssRules).map((r) => r.cssText).join('\n')
        .replace(/url\((['"]?)(?!data:|https?:|blob:|#)([^'")]+)\1\)/g, (_, q: string, u: string) => `url(${q}${new URL(u, base).href}${q})`);
      const st = d.createElement('style');
      st.textContent = css;
      d.head.appendChild(st);
    } catch {
      if (!sheet.href) continue;
      const l = d.createElement('link');
      l.rel = 'stylesheet';
      l.href = sheet.href;
      d.head.appendChild(l);
    }
  }
}

const RED = '#ff8a80';

export function BossMini({ win, reports, bosses, minutesBefore, busy, onKill, serverColor }: {
  win: Window; reports: KillReport[]; bosses: Bosses; minutesBefore: number; busy: boolean;
  onKill: (c: TimerCard) => void; serverColor: (s: string) => string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = win.setInterval(() => setNow(Date.now()), 1000); return () => win.clearInterval(id); }, [win]);
  const cards = useMemo(() => buildCards(reports, bosses, now, null)
    .filter((c) => c.nextSpawn != null)
    .sort((a, b) => (a.nextSpawn ?? 0) - (b.nextSpawn ?? 0)), [reports, bosses, now]);
  const soon = minutesBefore * 60_000;

  return createPortal(
    <div className="flex h-full min-h-dvh flex-col bg-obsidian font-sans text-[15px]" style={{ backgroundImage: 'radial-gradient(120% 50% at 50% 0%, color-mix(in srgb, var(--color-gem) 10%, transparent), transparent 60%)' }}>
      <header className="flex items-center gap-2 border-b border-bronze-dim px-3 py-2">
        <svg width="14" height="14" viewBox="0 0 8 8" aria-hidden><path d="M4 0 8 4 4 8 0 4Z" className="fill-gem" /></svg>
        <span className="font-display text-[14px] font-bold tracking-[0.18em] text-parchment-hi" lang="en">BOSS TIMER</span>
        <span className="ml-auto font-display text-[14px] text-muted tabular-nums">{new Date(now).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
      </header>
      {cards.length === 0 ? (
        <p className="p-4 text-sm text-muted">ยังไม่มีบอสที่จับเวลาอยู่ — รายงานการฆ่าบอสในหน้าหลักก่อน</p>
      ) : (
        <ul className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-2">
          {cards.map((c) => {
            const left = c.msLeft ?? 0;
            const spawned = left <= 0;
            const near = !spawned && left <= soon;
            const tone = spawned ? RED : near ? 'var(--color-ember)' : 'var(--color-gem)';
            const total = (c.boss.respawnSec ?? 0) * 1000;
            const pct = total ? Math.max(0, Math.min(100, (1 - left / total) * 100)) : 0;
            return (
              <li key={c.key} className="clip-oct-sm relative overflow-hidden bg-panel">
                <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: serverColor(c.server) }} />
                <div className="flex items-center gap-2.5 py-2 pr-2 pl-3">
                  <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-card"><ItemIcon name={c.boss.name} size={34} fallback="☠" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[15px] leading-tight font-bold text-parchment-hi">{c.boss.name}</p>
                    <p className="truncate text-[12px]" style={{ color: serverColor(c.server) }}>{c.server}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-display text-[22px] leading-none font-bold tabular-nums ${near || spawned ? 'motion-safe:animate-pulse' : ''}`} style={{ color: tone }}>
                      {spawned ? `+${formatLeft(-left)}` : formatLeft(left)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-faint">{spawned ? 'เกิดแล้ว' : `เกิด ${new Date(c.nextSpawn!).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`}</p>
                  </div>
                  <button type="button" disabled={busy} onClick={() => onKill(c)} title={`บันทึกว่าฆ่า ${c.boss.name} (${c.server}) ตอนนี้`}
                    className="clip-oct-sm min-h-9 shrink-0 bg-panel-2 px-2.5 text-[12px] text-[#e9d6b4] transition hover:bg-gem hover:text-[#071311] focus-visible:outline-2 focus-visible:outline-gem disabled:opacity-50">
                    ฆ่าแล้ว
                  </button>
                </div>
                <span aria-hidden className="block h-[3px] bg-rune"><span className="block h-full transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%`, background: tone }} /></span>
              </li>
            );
          })}
        </ul>
      )}
      <footer className="border-t border-bronze-dim px-3 py-1.5 text-[11px] text-faint">
        สีส้ม = เหลือไม่เกิน {minutesBefore} นาที · สีแดง = เกิดแล้ว · “ฆ่าแล้ว” = เริ่มรอบใหม่จากตอนนี้
      </footer>
    </div>,
    win.document.body,
  );
}
