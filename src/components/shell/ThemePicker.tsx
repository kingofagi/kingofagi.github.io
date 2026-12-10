'use client';
/** ปุ่มเลือกธีมเว็บไซต์ (แถบซ้ายบนจอคอม / หัวบนมือถือ) */
import { useEffect, useRef, useState } from 'react';
import { THEMES, getTheme, setTheme, type ThemeId } from '@/lib/theme.ts';

export function useSiteTheme(): ThemeId {
  const [t, setT] = useState<ThemeId>('portal');
  useEffect(() => {
    setT(getTheme());
    const on = (e: Event) => setT((e as CustomEvent<ThemeId>).detail);
    window.addEventListener('portal-theme', on);
    return () => window.removeEventListener('portal-theme', on);
  }, []);
  return t;
}

function Swatch({ sw, size = 18 }: { sw: readonly string[]; size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 grid-cols-2 overflow-hidden rounded-sm border border-white/15" style={{ width: size, height: size }}>
      {sw.map((c, i) => <span key={i} style={{ background: c }} />)}
    </span>
  );
}

export function ThemePicker({ compact = false, up = false }: { compact?: boolean; up?: boolean }) {
  const cur = useSiteTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const t = THEMES.find((x) => x.id === cur) ?? THEMES[0];
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="true" title="เลือกธีมเว็บไซต์"
        className={`flex min-h-9 items-center gap-2 rounded border border-bronze-dim px-2 text-[14px] text-muted hover:text-gem ${compact ? 'justify-center' : ''}`}>
        <Swatch sw={t.sw} />
        {!compact && <span className="truncate">ธีม: {t.name}</span>}
        <span className="sr-only">เลือกธีม</span>
      </button>
      {open && (
        <div role="menu" className={`absolute z-50 w-64 border border-bronze-dim bg-panel p-1.5 shadow-2xl motion-safe:animate-[pop-in_.18s_ease-out] ${up ? 'bottom-full left-0 mb-2' : 'top-full right-0 mt-2'}`}>
          <p className="px-2 pt-1 pb-1.5 text-[12px] text-faint">ธีมเว็บไซต์</p>
          {THEMES.map((x) => (
            <button key={x.id} type="button" role="menuitemradio" aria-checked={x.id === cur} onClick={() => { setTheme(x.id); setOpen(false); }}
              className={`flex min-h-11 w-full items-center gap-2.5 px-2 text-left ${x.id === cur ? 'bg-gem/10 text-gem' : 'text-parchment hover:bg-panel-2'}`}>
              <Swatch sw={x.sw} size={26} />
              <span className="min-w-0 flex-1 leading-tight"><span className="block text-[14px] font-semibold">{x.name}</span><span className="block text-[12px] text-faint">{x.th}</span></span>
              {x.id === cur && <span aria-hidden>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
