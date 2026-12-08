'use client';
/** กรอก Codex ตามหน้า Combat Stats ในเกม (Codex vs เผ่า / ขนาด / all) — ใช้ทั้งหน้าจัดชุดตัวละคร และหน้าคำนวณดาเมจ */
import { memo } from 'react';
import { CODEX_RACES, CODEX_SIZES, type Codex } from '@/engine/codex.ts';
import { inputCls } from './ui.tsx';

const RACE_TH: Record<string, string> = { 'Demi-Human': 'DemiHuman', Plant: 'Plant', Brute: 'Brute', Undead: 'Undead', Formless: 'Formless', Insect: 'Insect', Demon: 'Demon', Angel: 'Angel' };

export const CodexEditor = memo(function CodexEditor({ value, onChange }: { value: Codex; onChange: (c: Codex) => void }) {
  const clean = (raw: string) => { const v = Number(raw); return raw === '' || !Number.isFinite(v) ? 0 : Math.min(100, Math.max(0, v)); };
  const setRec = (kind: 'race' | 'size', k: string, raw: string) => {
    const rec = { ...value[kind] }; const v = clean(raw);
    if (v > 0) rec[k] = v; else delete rec[k];
    onChange({ ...value, [kind]: rec });
  };
  const field = (label: string, v: number, on: (raw: string) => void, strong = false) => (
    <label key={label} className="flex min-w-0 flex-col gap-1 text-sm">
      <span className={`text-xs ${strong ? 'text-gem' : 'text-muted'}`}>Codex vs {label}</span>
      <span className="flex min-w-0 items-center gap-1">
        <input type="number" inputMode="decimal" min={0} max={100} step={1} className={inputCls} value={v || ''} placeholder="0" onChange={(e) => on(e.target.value)} aria-label={`Codex vs ${label} (%)`} />
        <span className="shrink-0 text-xs text-faint">%</span>
      </span>
    </label>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field('all', value.all, (raw) => onChange({ ...value, all: clean(raw) }), true)}
        {CODEX_SIZES.map((s) => field(s, value.size[s] ?? 0, (raw) => setRec('size', s, raw)))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CODEX_RACES.map((r) => field(RACE_TH[r] ?? r, value.race[r] ?? 0, (raw) => setRec('race', r, raw)))}
      </div>
    </div>
  );
});
