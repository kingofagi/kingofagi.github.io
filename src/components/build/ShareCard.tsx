'use client';
/** แชร์/คลัง build + ตรวจอัตโนมัติ (สเปก 9) — ปุ่มคัดลอกลิงก์/บันทึกลงคลังอยู่ที่หัวหน้า (useShareActions) */
import { useState } from 'react';
import { useBuild } from '@/lib/build-store.ts';
import { applyWeb, copyText, decodeCode, encodeState, newId, shareUrl } from '@/lib/build-io.ts';
import type { CheckItem } from '@/engine/build-share.ts';
import { Card, inputCls } from '../ui.tsx';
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

export function ShareCard({ races, checks, flash }: { races: Races; checks: CheckItem[]; flash: (m: string) => void }) {
  const b = useBuild();
  const [paste, setPaste] = useState('');
  const { copyCode } = useShareActions(races, flash);
  const doImport = () => {
    const r = decodeCode(paste, races);
    if (!r.ok) { flash(r.error); return; }
    if (!confirm(`นำเข้า "${r.build.name}" แทนบิลด์ปัจจุบัน?${r.warnings.length ? '\n' + r.warnings.join('\n') : ''}`)) return;
    applyWeb(r.build); setPaste(''); flash('นำเข้าแล้ว');
  };
  const open = (c: string, n: string) => {
    const r = decodeCode(c, races);
    if (!r.ok) { flash(`เปิดไม่ได้: ${r.error}`); return; }
    if (confirm(`เปิด "${n}" แทนบิลด์ปัจจุบัน? (ที่ยังไม่บันทึกจะหาย)`)) { applyWeb(r.build); flash(`เปิด ${n} แล้ว`); }
  };

  return (
    <Card title="ตรวจบิลด์ · คลัง">
      <h3 className="mb-2 font-display text-[12px] tracking-[0.25em] text-bronze">ตรวจอัตโนมัติ</h3>
      {checks.length === 0 ? <p className="flex items-center gap-2 text-sm text-gem"><Diamond size={9} />ไม่พบปัญหา</p> : (
        <ul className="space-y-1.5">{checks.map((c) => <WarnRow key={c.text} level={c.level}><LeadIcon text={c.text} /></WarnRow>)}</ul>
      )}
      <label className="mt-5 block text-sm"><span className="text-xs text-muted">ชื่อบิลด์ (ใช้ตอนบันทึก/แชร์)</span>
        <input className={inputCls} maxLength={80} value={b.name} onChange={(e) => b.setField('name', e.target.value)} /></label>
      <div className="mt-3 flex flex-wrap gap-2">
        <input className={`${inputCls} flex-1 basis-48`} placeholder="วางโค้ดหรือลิงก์บิลด์" value={paste} onChange={(e) => setPaste(e.target.value.trim())} aria-label="โค้ดหรือลิงก์บิลด์" />
        <GemButton variant="secondary" size="sm" disabled={!paste} onClick={doImport}>นำเข้า</GemButton>
        <GemButton variant="secondary" size="sm" onClick={copyCode}>คัดลอกโค้ด</GemButton>
      </div>
      {b.library.length > 0 && (
        <details className="mt-4"><summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium text-parchment">คลังในเครื่อง ({b.library.length})</summary>
          <ul className="divide-y divide-rune">{b.library.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm">
              <span className="min-w-0 break-words">{e.name} <span className="text-xs text-faint">{new Date(e.savedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</span></span>
              <span className="flex gap-1">
                <button type="button" className="min-h-11 px-2 text-xs text-gem hover:underline" onClick={() => open(e.code, e.name)}>เปิด</button>
                <button type="button" className="min-h-11 px-2 text-xs text-muted hover:text-gem" onClick={async () => flash((await copyText(shareUrl(e.code))) ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่ได้')}>ลิงก์</button>
                <button type="button" className="min-h-11 px-2 text-xs text-danger hover:underline" onClick={() => confirm(`ลบ "${e.name}" จากคลัง?`) && b.setField('library', b.library.filter((x) => x.id !== e.id))}>ลบ</button>
              </span>
            </li>))}</ul>
        </details>
      )}
    </Card>
  );
}
