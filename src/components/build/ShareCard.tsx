'use client';
/** แชร์/คลัง build + ตรวจอัตโนมัติ (สเปก 9) — ปุ่มคัดลอกลิงก์/บันทึกลงคลังอยู่ที่หัวหน้า (useShareActions) */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../shell/icons.tsx';
import { useBuild } from '@/lib/build-store.ts';
import { applyWeb, copyText, decodeCode, encodeState, newId, shareUrl } from '@/lib/build-io.ts';
import type { CheckItem } from '@/engine/build-share.ts';
import { inputCls } from '../ui.tsx';
import { GemButton, WarnRow, Diamond } from '../fantasy.tsx';
import { LeadIcon } from '../ItemIcon.tsx';

type Races = { name: string; stats: Record<string, number | null> }[];

/** ฟังก์ชันแชร์ใช้ร่วมกันระหว่างหัวหน้าและการ์ด */
export function useShareActions(races: Races, flash: (m: string) => void) {
  const code = () => encodeState(useBuild.getState(), races);
  return {
    copyLink: async () => {
      try { flash((await copyText(shareUrl(code()))) ? 'คัดลอกลิงก์แชร์แล้ว' : 'คัดลอกไม่ได้ — ใช้ปุ่มคัดลอกโค้ดแทน'); }
      catch (e) { flash(`สร้างโค้ดไม่ได้: ${(e as Error).message}`); }
    },
    copyCode: async () => {
      try { flash((await copyText(code())) ? 'คัดลอกโค้ดแล้ว' : 'คัดลอกไม่ได้'); } catch (e) { flash(`สร้างโค้ดไม่ได้: ${(e as Error).message}`); }
    },
    saveLib: () => {
      const b = useBuild.getState();
      let c: string;
      try { c = code(); } catch (e) { flash(`บันทึกไม่ได้: ${(e as Error).message}`); return; }
      const name = (b.name || 'Build').slice(0, 80);
      const exists = b.library.find((x) => x.name === name);
      if (exists && !confirm(`ทับ "${name}" ในคลัง?`)) return;
      if (!exists && b.library.length >= 50) { flash('คลังเต็ม (50 บิลด์) — ลบอันเก่าก่อน'); return; }
      const entry = { id: exists?.id ?? newId(), name, code: c, savedAt: Date.now() };
      b.setField('library', [entry, ...b.library.filter((x) => x.id !== entry.id)]);
      flash('บันทึกลงคลังแล้ว');
    },
  };
}

/** ปุ่ม "คลังบิลด์" ข้างชื่อบิลด์: เปิด/คัดลอกลิงก์/ลบบิลด์ที่บันทึกไว้ + บันทึกบิลด์นี้ */
export function LibraryMenu({ races, flash, autoOpen = false }: { races: Races; flash: (m: string) => void; autoOpen?: boolean }) {
  const b = useBuild();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);
  const box = useRef<HTMLDivElement>(null);
  const { saveLib } = useShareActions(races, flash);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const openBuild = (c: string, n: string) => {
    const r = decodeCode(c, races);
    if (!r.ok) { flash(`เปิดไม่ได้: ${r.error}`); return; }
    if (confirm(`เปิด "${n}" แทนบิลด์ปัจจุบัน? (ที่ยังไม่บันทึกจะหาย)`)) { applyWeb(r.build); setOpen(false); flash(`เปิด ${n} แล้ว`); }
  };
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)} title="บิลด์ที่บันทึกไว้"
        className="clip-oct-sm flex min-h-10 items-center gap-1.5 bg-panel-2 px-3 text-sm text-parchment hover:text-gem">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 5h6l2 2h8v12H4z" /></svg>
        เปิดคลังบิลด์ <span className="text-faint">({b.library.length})</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div role="menu" className="absolute top-full left-0 z-40 mt-1.5 w-[min(92vw,380px)] border border-bronze-dim bg-panel p-2 shadow-2xl motion-safe:animate-[pop-in_.18s_ease-out]">
          <button type="button" onClick={() => { saveLib(); }} className="mb-1 flex min-h-10 w-full items-center gap-2 bg-gem/10 px-3 text-left text-sm font-semibold text-gem hover:bg-gem/20">
            + บันทึกบิลด์ “{(b.name || 'Build').slice(0, 30)}” ลงคลัง
          </button>
          {b.library.length === 0 ? <p className="px-3 py-3 text-sm text-faint">ยังไม่มีบิลด์ที่บันทึกไว้</p> : (
            <ul className="max-h-[min(60vh,420px)] divide-y divide-rune overflow-y-auto">
              {b.library.map((e) => (
                <li key={e.id} className={`flex items-center gap-1 py-1 ${e.name === b.name ? 'bg-gem/[0.05]' : ''}`}>
                  <button type="button" role="menuitem" onClick={() => openBuild(e.code, e.name)} className="min-h-10 min-w-0 flex-1 px-2 text-left hover:text-gem">
                    <span className="block truncate text-sm text-parchment">{e.name}</span>
                    <span className="block text-[12px] text-faint">{new Date(e.savedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </button>
                  <button type="button" title="คัดลอกลิงก์" aria-label={`คัดลอกลิงก์ ${e.name}`} className="flex size-10 shrink-0 items-center justify-center text-muted hover:text-gem"
                    onClick={async () => flash((await copyText(shareUrl(e.code))) ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่ได้')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
                  </button>
                  <button type="button" title="ลบรายการ" aria-label={`ลบรายการ ${e.name}`} className="flex size-10 shrink-0 items-center justify-center text-faint hover:text-danger"
                    onClick={() => confirm(`ลบ "${e.name}" จากคลัง?`) && b.setField('library', b.library.filter((x) => x.id !== e.id))}>✕</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** แถววางโค้ด/ลิงก์ใต้ชื่อบิลด์ */
export function PasteRow({ races, flash }: { races: Races; flash: (m: string) => void }) {
  const [paste, setPaste] = useState('');
  const { copyCode } = useShareActions(races, flash);
  const doImport = () => {
    const r = decodeCode(paste, races);
    if (!r.ok) { flash(r.error); return; }
    if (!confirm(`นำเข้า "${r.build.name}" แทนบิลด์ปัจจุบัน?${r.warnings.length ? '\n' + r.warnings.join('\n') : ''}`)) return;
    applyWeb(r.build); setPaste(''); flash('นำเข้าแล้ว');
  };
  return (
    <form className="flex w-full max-w-xl flex-wrap items-center gap-1.5 sm:w-auto sm:min-w-[520px] sm:flex-1 sm:flex-nowrap" onSubmit={(e) => { e.preventDefault(); if (paste) doImport(); }}>
      <input className={`${inputCls} min-h-10 min-w-0 flex-1 basis-56 py-1.5 text-sm`} placeholder="วางโค้ดหรือลิงก์บิลด์ แล้วกด Enter" value={paste} onChange={(e) => setPaste(e.target.value.trim())} aria-label="โค้ดหรือลิงก์บิลด์" />
      <GemButton type="submit" variant="secondary" size="sm" className="shrink-0 whitespace-nowrap !px-4" disabled={!paste}><Icon name="import" size={18} className="mr-1.5" />นำเข้า<span className="hidden sm:inline">บิลด์</span></GemButton>
      <GemButton type="button" variant="secondary" size="sm" className="shrink-0 whitespace-nowrap !px-4" onClick={copyCode} title="คัดลอกโค้ดบิลด์นี้ไปแชร์"><Icon name="copy" size={18} className="mr-1.5" />คัดลอกโค้ด<span className="hidden sm:inline">บิลด์</span></GemButton>
    </form>
  );
}

/** ชิปผลตรวจบิลด์อัตโนมัติ (แทนแท็บคลัง·ตรวจเดิม) */
export function ChecksChip({ checks }: { checks: CheckItem[] }) {
  const issues = checks.filter((c) => c.level !== 'info').length;
  if (!checks.length) return <span className="clip-oct-sm flex min-h-8 items-center gap-1.5 bg-ok-bg px-2.5 text-[13px] text-gem"><Diamond size={7} />ไม่พบปัญหา</span>;
  return (
    <details className="group relative">
      <summary className={`clip-oct-sm flex min-h-8 cursor-pointer list-none items-center gap-1.5 px-2.5 text-[13px] [&::-webkit-details-marker]:hidden ${issues ? 'bg-danger-bg text-danger' : 'bg-warn-bg text-ember'}`}>
        ⚠ ตรวจพบ {checks.length} เรื่อง
      </summary>
      <div className="absolute top-full left-0 z-40 mt-1.5 w-[min(92vw,440px)] border border-bronze-dim bg-panel p-3 shadow-2xl">
        <ul className="space-y-1.5">{checks.map((c) => <WarnRow key={c.text} level={c.level}><LeadIcon text={c.text} /></WarnRow>)}</ul>
      </div>
    </details>
  );
}
