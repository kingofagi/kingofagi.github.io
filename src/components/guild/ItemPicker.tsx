'use client';
/** ช่องเลือกไอเท็มแบบมีรูป + แบ่งหมวด (แทน datalist ของเบราว์เซอร์ที่โชว์รูปไม่ได้) · พิมพ์ชื่อที่ไม่มีในรายการเองก็ได้ */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CatalogItem, ItemCat } from '@/lib/data.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { inp } from './parts.tsx';

export const CAT_TH: Record<ItemCat, string> = {
  weapon: 'อาวุธ', armor: 'ชุดเกราะ', acc: 'เครื่องประดับ', fashion: 'แฟชั่น', tool: 'เครื่องมือ', material: 'วัตถุดิบ/ดรอป',
  food: 'อาหาร/พืช', stone: 'หินวิญญาณ', book: 'สกิลบุ๊ค', pet: 'สัตว์เลี้ยง', mount: 'พาหนะ', device: 'เครื่องใช้ไฟฟ้า', boss: 'บอส',
};

export function ItemPicker({ value, onChange, items, placeholder = 'ชื่อไอเท็ม', label, cats, className = '' }: {
  value: string; onChange: (v: string) => void; items: CatalogItem[]; placeholder?: string; label: string; cats?: ItemCat[]; className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<ItemCat | ''>('');
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const pool = useMemo(() => (cats ? items.filter((i) => cats.includes(i.c)) : items), [items, cats]);
  const present = useMemo(() => [...new Set(pool.map((i) => i.c))], [pool]);
  const q = value.trim().toLowerCase();
  const list = useMemo(() => {
    const xs = pool.filter((i) => (!cat || i.c === cat) && (!q || i.n.toLowerCase().includes(q)));
    if (q) xs.sort((a, b) => Number(!a.n.toLowerCase().startsWith(q)) - Number(!b.n.toLowerCase().startsWith(q)));
    return xs.slice(0, 80);
  }, [pool, cat, q]);
  useEffect(() => { setHi(0); }, [q, cat]);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [open]);
  const pick = (n: string) => { onChange(n); setOpen(false); };
  const exact = pool.find((i) => i.n.toLowerCase() === q);
  return (
    <div ref={box} className={`relative ${className}`}>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2">{exact ? <ItemIcon name={exact.n} size={28} /> : <span className="block size-7 bg-panel-2" />}</span>
        <input role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-label={label} aria-autocomplete="list" autoComplete="off"
          className={`${inp} !pl-11`} placeholder={placeholder} maxLength={80} value={value}
          onFocus={() => setOpen(true)} onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(list.length - 1, h + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
            else if (e.key === 'Enter' && open && list[hi]) { e.preventDefault(); pick(list[hi].n); }
            else if (e.key === 'Escape') setOpen(false);
          }} />
      </div>
      {open && (
        <div className="absolute top-full right-0 left-0 z-40 mt-1 border border-rune bg-obsidian shadow-[0_12px_32px_rgba(0,0,0,.6)]">
          {present.length > 1 && (
            <div className="flex gap-1 overflow-x-auto border-b border-bronze-dim p-2" role="group" aria-label="หมวด">
              {[['', 'ทั้งหมด'] as const, ...present.map((c) => [c, CAT_TH[c]] as const)].map(([c, t]) => (
                <button key={c || 'all'} type="button" aria-pressed={cat === c} onMouseDown={(e) => e.preventDefault()} onClick={() => setCat(c as ItemCat | '')}
                  className={`shrink-0 px-2.5 py-1 text-[12px] whitespace-nowrap ${cat === c ? 'bg-parchment-hi font-semibold text-black' : 'border border-rune text-muted hover:text-parchment-hi'}`}>{t}</button>
              ))}
            </div>
          )}
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto py-1">
            {!list.length && <li className="px-3 py-3 text-[13px] text-faint">ไม่พบในรายการ — ใช้ชื่อที่พิมพ์ได้เลย</li>}
            {list.map((i, k) => (
              <li key={i.n} role="option" aria-selected={k === hi}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setHi(k)} onClick={() => pick(i.n)}
                  className={`flex w-full items-center gap-3 px-3 py-1.5 text-left ${k === hi ? 'bg-panel-2' : ''}`}>
                  <span className="flex size-9 shrink-0 items-center justify-center bg-panel"><ItemIcon name={i.n} size={30} fallback={i.n.slice(0, 1)} /></span>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-parchment-hi">{i.n}</span>
                  <span className="shrink-0 text-[11px] text-faint">{CAT_TH[i.c]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
