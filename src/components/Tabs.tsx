'use client';
/**
 * แท็บกลางของทุกหน้า: role=tablist, ลูกศรซ้าย/ขวา/Home/End เปลี่ยนแท็บได้, เส้นใต้เลื่อนตามแท็บที่เลือก
 * แท็บล้นจอ → เลื่อนแนวนอนได้ และเลื่อนแท็บที่เลือกให้อยู่ในจอเอง
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

/** tone: todo = ยังต้องทำ (เหลือง) · done = ครบแล้ว (เขียว ✓) */
export interface TabDef<T extends string> { id: T; label: ReactNode; badge?: ReactNode; icon?: ReactNode; tone?: 'todo' | 'done' }

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function Tabs<T extends string>({ tabs, value, onChange, className = '', size = 'md', label }: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; className?: string; size?: 'md' | 'sm'; label?: string }) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  useIso(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-tab="${value}"]`);
    if (!el || !list.current) return;
    const measure = () => setBar({ left: el.offsetLeft, width: el.offsetWidth });
    measure();
    const box = list.current;
    if (el.offsetLeft < box.scrollLeft || el.offsetLeft + el.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollTo({ left: el.offsetLeft - 24 });
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [value, tabs.length]);
  const key = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value);
    const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (j == null) return;
    e.preventDefault();
    const t = tabs[(j + tabs.length) % tabs.length];
    onChange(t.id);
    list.current?.querySelector<HTMLElement>(`[data-tab="${t.id}"]`)?.focus();
  };
  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={key}
      className={`relative flex min-w-0 gap-1 overflow-x-auto border-b border-bronze-dim [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} type="button" role="tab" data-tab={t.id} id={`${base}-${t.id}`} aria-selected={on} tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`relative flex shrink-0 items-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem ${size === 'sm' ? 'min-h-11 px-3 text-[14px]' : 'min-h-12 px-3.5 text-[15px]'} ${on ? 'font-semibold text-parchment-hi' : 'text-faint hover:text-parchment-hi'}`}>
            {t.icon}{t.label}
            {t.badge != null && t.badge !== '' && <span className={`px-1.5 text-[12px] leading-[18px] tabular-nums ${t.tone === 'todo' ? 'bg-warn font-semibold text-black' : t.tone === 'done' ? 'border border-ok/60 text-ok' : on ? 'bg-parchment-hi text-black' : 'bg-panel-2 text-muted'}`}>{t.badge}</span>}
            {t.tone === 'done' && (t.badge == null || t.badge === '') && <span aria-label="ครบแล้ว" className="text-[13px] text-ok">✓</span>}
          </button>
        );
      })}
      {bar && <span aria-hidden className="pointer-events-none absolute bottom-0 h-[2px] bg-signal transition-all duration-300 ease-out" style={{ left: bar.left, width: bar.width }} />}
    </div>
  );
}

/** เก็บแท็บที่เลือกไว้ใน hash ของ URL (#tab=xxx) → รีเฟรช/แชร์ลิงก์แล้วกลับมาแท็บเดิม · alias = hash เก่าที่ยังต้องใช้ได้ เช่น #damage */
export function useHashTab<T extends string>(ids: readonly T[], fallback: T, alias: Record<string, T> = {}): [T, (v: T) => void] {
  const [tab, setTab] = useState<T>(fallback);
  useEffect(() => {
    const read = () => {
      const h = location.hash.replace(/^#/, '');
      const m = /^tab=(.+)$/.exec(h);
      const v = (m ? decodeURIComponent(m[1]) : alias[h]) as T | undefined;
      if (v && ids.includes(v)) setTab(v);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (v: T) => {
    setTab(v);
    try { history.replaceState(null, '', `${location.pathname}${location.search}#tab=${encodeURIComponent(v)}`); } catch { /* ignore */ }
  };
  return [tab, set];
}
