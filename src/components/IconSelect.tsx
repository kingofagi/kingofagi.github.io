'use client';
/**
 * ช่องเลือกที่มีรูปทุกตัวเลือก (แทน <select> ซึ่งใส่รูปใน option ไม่ได้)
 * - รายการเปิดเป็น portal ลอยบน body (fixed) — ไม่โดน clip-path ของการ์ดตัด · พื้นที่ด้านล่างไม่พอ = เปิดขึ้นบน
 * - คีย์บอร์ด: ↑/↓/Home/End เลื่อน, Enter/Space เลือก, Esc ปิด, พิมพ์ตัวอักษรกระโดดไปชื่อที่ขึ้นต้นด้วยตัวนั้น
 * - ปิดเมื่อกดนอกรายการ / เลือกแล้ว · รูปโหลดแบบ lazy เฉพาะตอนเปิดรายการ
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ItemIcon } from './ItemIcon.tsx';
import { inputCls } from './ui.tsx';

export interface IconOption<T extends string | number> {
  value: T;
  label: string;
  /** ชื่อหน้าวิกิสำหรับรูป (ไม่ใส่ = ใช้ label) · null = ไม่มีรูป */
  icon?: string | null;
  /** ข้อความเล็กต่อท้าย เช่น (Lv.30) */
  sub?: string;
}

export function IconSelect<T extends string | number>({ value, onChange, options, className = '', 'aria-label': ariaLabel, size = 24, placeholder = '—' }: {
  value: T; onChange: (v: T) => void; options: IconOption<T>[]; className?: string; 'aria-label'?: string; size?: number; placeholder?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxH: number } | null>(null);
  // ใน <dialog> แบบ modal (top layer) ต้อง portal เข้า dialog เอง ไม่งั้นรายการจะอยู่ใต้ dialog และกดไม่ได้
  const [host, setHost] = useState<HTMLElement | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const curIdx = options.findIndex((o) => o.value === value);
  const cur = curIdx >= 0 ? options[curIdx] : null;
  const iconOf = (o: IconOption<T>) => (o.icon === null ? null : o.icon ?? o.label);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const vh = window.innerHeight, below = vh - r.bottom - 8, above = r.top - 8;
    const width = Math.min(Math.max(r.width, 220), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    if (below >= 240 || below >= above) setPos({ left, width, top: r.bottom + 2, maxH: Math.min(320, below) });
    else setPos({ left, width, bottom: vh - r.top + 2, maxH: Math.min(320, above) });
  }, []);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const re = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    window.addEventListener('resize', re);
    window.addEventListener('scroll', re, true);
    document.addEventListener('pointerdown', down);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', re); window.removeEventListener('scroll', re, true); document.removeEventListener('pointerdown', down); };
  }, [open, place]);
  // เลื่อนตัวที่ไฮไลต์ให้อยู่ในจอ
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [open, active, pos]);

  const show = () => { setHost(btn.current?.closest('dialog') ?? document.body); setActive(Math.max(0, curIdx)); setOpen(true); };
  const pick = (i: number) => { const o = options[i]; if (o) onChange(o.value); setOpen(false); btn.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (!options.length) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    const n = options.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + n) % n); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(n - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); } // ไม่ให้ Esc ปิด dialog ที่ครอบอยู่
    else if (e.key === 'Tab') { setOpen(false); }
    else if (e.key.length === 1) {
      const k = e.key.toLowerCase();
      const j = [...options.keys()].map((x) => (active + 1 + x) % n).find((x) => options[x].label.toLowerCase().startsWith(k));
      if (j != null) setActive(j);
    }
  };

  return (
    <>
      <button ref={btn} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={ariaLabel}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey} disabled={!options.length}
        className={`${inputCls} flex items-center gap-2 text-left ${className}`}>
        {cur && iconOf(cur) ? <ItemIcon name={iconOf(cur)!} size={size} /> : null}
        <span className="min-w-0 flex-1 truncate">{cur ? cur.label : placeholder}{cur?.sub ? <span className="text-faint"> {cur.sub}</span> : null}</span>
        <span aria-hidden className="shrink-0 text-faint">▾</span>
      </button>
      {open && pos && host && createPortal(
        <ul ref={list} id={id} role="listbox" aria-label={ariaLabel} tabIndex={-1}
          className="fixed z-50 overflow-y-auto overscroll-contain border border-bronze-dim bg-panel-2 py-1 text-sm text-parchment shadow-[0_12px_32px_rgba(0,0,0,.6)]"
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}>
          {options.map((o, i) => {
            const ic = iconOf(o);
            return (
              <li key={String(o.value)} id={`${id}-${i}`} data-i={i} role="option" aria-selected={o.value === value}
                onPointerEnter={() => setActive(i)} onClick={() => pick(i)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 px-2.5 py-1 ${i === active ? 'bg-bronze-dim/60' : ''} ${o.value === value ? 'text-gem' : ''}`}>
                {ic ? <ItemIcon name={ic} size={size} fallback="·" /> : <span className="inline-block shrink-0" style={{ width: size }} aria-hidden />}
                <span className="min-w-0 flex-1 break-words">{o.label}{o.sub ? <span className="text-faint"> {o.sub}</span> : null}</span>
              </li>
            );
          })}
        </ul>, host)}
    </>
  );
}
