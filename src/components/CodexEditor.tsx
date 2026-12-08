'use client';
/**
 * กรอก Codex แบบเดียวกับสมุด Codex → Monster ในเกม: เลือก "ขั้นที่ผ่านแล้ว" ของมอนแต่ละตัว (ดูเครื่องหมาย ✓ ในเกม)
 * เว็บรวมโบนัสให้เอง (ดาเมจ all/เผ่า/ขนาด + สเตตัส) · ช่องกรอกเองเก็บไว้สำหรับมอนใหม่ที่วิกิยังไม่มี
 * ใช้ทั้งหน้าจัดชุดตัวละคร และหน้าคำนวณดาเมจ
 */
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { CODEX_RACES, CODEX_SIZES, CODEX_TABLE, codexHasManual, codexStepValue, codexTotals, splitEffect, type Codex, type CodexEntry } from '@/engine/codex.ts';
import { inputCls, Segmented } from './ui.tsx';
import { ItemIcon } from './ItemIcon.tsx';

const CATS: { id: CodexEntry['category']; label: string }[] = [
  { id: 'Normal', label: 'Normal' }, { id: 'Elite', label: 'Elite' }, { id: 'MiniBoss', label: 'Mini Boss' }, { id: 'Boss', label: 'Boss' },
];
/** คำอธิบายภาษาไทยของสเตตัสที่ชื่อไม่ชัด */
const STAT_HINT: Record<string, string> = {
  'P.Dmg Taken': 'ดาเมจกายภาพที่โดน', 'M.Dmg Taken': 'ดาเมจเวทที่โดน', 'R.Dmg Taken': 'ดาเมจระยะไกลที่โดน',
  'CC Resist': 'ต้านติดสถานะ', 'CC Reduction': 'ลดเวลาติดสถานะ', 'HP/s': 'ฟื้น HP', 'MP/s': 'ฟื้น MP', 'Ign DEF': 'เจาะเกราะ', 'Dmg Up': 'ดาเมจรวม',
};
const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`;
export function codexEffectLabel(effect: string): string {
  const [kind, arg] = splitEffect(effect);
  if (kind === 'all') return 'ดาเมจใส่ทุกอย่าง';
  if (kind === 'race' || kind === 'size') return `ดาเมจ vs ${arg}`;
  return STAT_HINT[arg] ? `${arg} (${STAT_HINT[arg]})` : arg;
}
type Filter = 'all' | 'dmg' | 'stat';

export const CodexEditor = memo(function CodexEditor({ value, onChange }: { value: Codex; onChange: (c: Codex) => void }) {
  const tiers = value.tiers ?? {};
  const [filter, setFilter] = useState<Filter>('all');
  const totals = useMemo(() => codexTotals(value), [value]);
  // ค่าล่าสุดเก็บใน ref: กดหลายปุ่มติดกันเร็วๆ (ก่อน re-render) ไม่ทับกันเอง + ให้ setTier คงที่ → แถวอื่นไม่ re-render
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const commit = useCallback((next: Codex) => { latest.current.value = next; latest.current.onChange(next); }, []);
  const setTier = useCallback((m: string, n: number) => {
    const v = latest.current.value, t = { ...(v.tiers ?? {}) };
    if (n > 0) t[m] = n; else delete t[m];
    commit({ ...v, tiers: t });
  }, [commit]);
  const maxAll = () => commit({ ...value, tiers: Object.fromEntries(CODEX_TABLE.map((e) => [e.monster, e.steps.length])) });
  const clearAll = () => { if (confirm('ล้างขั้น Codex ของมอนทุกตัว?')) commit({ ...value, tiers: {} }); };

  // สรุปโบนัสรวม (ตามลำดับ: ดาเมจทุกอย่าง → เผ่า → ขนาด → สเตตัส)
  const summary: [string, number][] = [
    ...(totals.all ? [['ดาเมจใส่ทุกอย่าง', totals.all] as [string, number]] : []),
    ...Object.entries(totals.race).filter(([, v]) => v).map(([k, v]) => [`ดาเมจ vs ${k}`, v] as [string, number]),
    ...Object.entries(totals.size).filter(([, v]) => v).map(([k, v]) => [`ดาเมจ vs ${k}`, v] as [string, number]),
    ...Object.entries(totals.stats).filter(([, v]) => v).map(([k, v]) => [k, v] as [string, number]),
  ];
  const shown = (e: CodexEntry) => filter === 'all' || (filter === 'stat') === e.effect.startsWith('stat:');
  const doneCount = CODEX_TABLE.filter((e) => tiers[e.monster]).length;
  const manualOn = codexHasManual(value);

  return (
    <div className="@container flex flex-col gap-3">
      <p className="text-xs text-muted">ดูในเกม: เมนู <b className="text-parchment">Codex → Monster</b> → แตะมอน ดูแถว Kills ที่มี ✓ แล้วกดขั้นสูงสุดที่ผ่านแล้วด้านล่าง (ขั้นใหม่แทนที่ขั้นเก่า ไม่บวกซ้อน · มอนต่างตัวบวกกัน)</p>

      <div className="border border-rune bg-panel-2/60 p-2.5">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
          <span className="text-parchment">โบนัสรวมตอนนี้</span>
          <span className="text-xs text-faint">ผ่านแล้ว {doneCount}/{CODEX_TABLE.length} ตัว</span>
        </div>
        {summary.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {summary.map(([k, v]) => <li key={k} className="border border-gem/40 px-2 py-0.5 text-xs text-gem">{k} {pct(v)}</li>)}
          </ul>
        ) : <p className="text-xs text-faint">ยังไม่ได้เลือก — กดขั้นของมอนที่ผ่านแล้วด้านล่าง</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <Segmented<Filter> value={filter} onChange={setFilter} options={[{ value: 'all', label: 'ทั้งหมด' }, { value: 'dmg', label: 'ดาเมจ' }, { value: 'stat', label: 'สเตตัส' }]} />
        </div>
        <button type="button" onClick={maxAll} className="min-h-11 border border-gem/60 px-3 text-sm text-gem hover:bg-gem/10">ทุกตัว MAX</button>
        <button type="button" onClick={clearAll} disabled={!doneCount} className="min-h-11 border border-danger/60 px-3 text-sm text-danger hover:bg-danger-bg disabled:opacity-40">ล้างขั้นทั้งหมด</button>
      </div>

      {CATS.map((c) => {
        const list = CODEX_TABLE.filter((e) => e.category === c.id);
        const rows = list.filter(shown);
        if (!rows.length) return null;
        return (
          <section key={c.id}>
            <h4 className="flex items-baseline justify-between border-b border-bronze-dim pb-1 text-sm text-bronze">
              <span>{c.label}</span><span className="text-xs text-faint">{list.filter((e) => tiers[e.monster]).length}/{list.length}</span>
            </h4>
            <ul>{rows.map((e) => <CodexRow key={e.monster} e={e} tier={tiers[e.monster] ?? 0} onTier={setTier} />)}</ul>
          </section>
        );
      })}

      <details className="border-t border-rune pt-2" open={manualOn}>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted">กรอกเพิ่มเอง (มอนใหม่ที่ยังไม่มีในรายการ)</summary>
        {manualOn && Object.keys(tiers).length > 0 && (
          <p className="mb-2 flex flex-wrap items-center gap-2 bg-warn-bg p-2 text-xs text-parchment">
            มีค่าที่กรอกเองค้างอยู่ — ถ้าเป็นมอนที่เลือกขั้นด้านบนแล้ว จะนับซ้ำ
            <button type="button" className="min-h-11 border border-ember px-2 text-ember" onClick={() => commit({ ...value, all: 0, race: {}, size: {} })}>ล้างค่าที่กรอกเอง</button>
          </p>
        )}
        <ManualFields value={value} onChange={commit} />
      </details>
    </div>
  );
});

const CodexRow = memo(function CodexRow({ e, tier, onTier }: { e: CodexEntry; tier: number; onTier: (m: string, n: number) => void }) {
  const cur = codexStepValue(e, tier);
  const isStat = e.effect.startsWith('stat:');
  return (
    <li className="flex flex-col gap-1.5 border-b border-rune/60 py-2 @xl:flex-row @xl:items-center @xl:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <ItemIcon name={e.monster} size={32} fallback="·" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-parchment">{e.monster}</div>
          <div className={`text-xs break-words ${isStat ? 'text-bronze-hi' : 'text-muted'}`}>{codexEffectLabel(e.effect)}</div>
        </div>
        <span className={`shrink-0 text-sm tabular-nums ${cur ? 'text-gem' : 'text-faint'}`}>{cur ? pct(cur) : '—'}</span>
      </div>
      <div role="radiogroup" aria-label={`ขั้น Codex ${e.monster}`} className="grid grid-cols-4 gap-1 @xl:w-80 @xl:shrink-0">
        {[0, ...e.steps.map((_, i) => i + 1)].map((n) => {
          const on = tier === n, step = n ? e.steps[n - 1] : null;
          return (
            <button key={n} type="button" role="radio" aria-checked={on} onClick={() => onTier(e.monster, n)}
              aria-label={step ? `${e.monster}: ฆ่าครบ ${step[0].toLocaleString('en-US')} ตัว ${pct(step[1])}` : `${e.monster}: ยังไม่ผ่าน`}
              className={`flex min-h-11 flex-col items-center justify-center border px-1 leading-tight focus-visible:outline-2 focus-visible:outline-gem ${on ? 'border-gem bg-gem font-semibold text-[#071311]' : n && n < tier ? 'border-gem/40 text-gem' : 'border-rune text-muted hover:border-gem/60 hover:text-gem'}`}>
              {step ? <><span className="text-xs tabular-nums">{n < tier ? '✓ ' : ''}{step[0].toLocaleString('en-US')}</span><span className="text-[11px] tabular-nums opacity-90">{pct(step[1])}</span></> : <span className="text-xs">ยังไม่ผ่าน</span>}
            </button>
          );
        })}
      </div>
    </li>
  );
});

/** ช่องกรอกเองแบบเดิม (Codex vs all / ขนาด / เผ่า) */
function ManualFields({ value, onChange }: { value: Codex; onChange: (c: Codex) => void }) {
  const clean = (raw: string) => { const v = Number(raw); return raw === '' || !Number.isFinite(v) ? 0 : Math.min(100, Math.max(0, v)); };
  const setRec = (kind: 'race' | 'size', k: string, raw: string) => {
    const rec = { ...value[kind] }; const v = clean(raw);
    if (v > 0) rec[k] = v; else delete rec[k];
    onChange({ ...value, [kind]: rec });
  };
  const field = (label: string, v: number, on: (raw: string) => void) => (
    <label key={label} className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-xs text-muted">ดาเมจ vs {label}</span>
      <span className="flex min-w-0 items-center gap-1">
        <input type="number" inputMode="decimal" min={0} max={100} step={1} className={inputCls} value={v || ''} placeholder="0" onChange={(ev) => on(ev.target.value)} aria-label={`กรอกเอง ดาเมจ vs ${label} (%)`} />
        <span className="shrink-0 text-xs text-faint">%</span>
      </span>
    </label>
  );
  return (
    <div className="grid grid-cols-2 gap-3 pt-1 @lg:grid-cols-4">
      {field('all', value.all, (raw) => onChange({ ...value, all: clean(raw) }))}
      {CODEX_SIZES.map((s) => field(s, value.size[s] ?? 0, (raw) => setRec('size', s, raw)))}
      {CODEX_RACES.map((r) => field(r, value.race[r] ?? 0, (raw) => setRec('race', r, raw)))}
    </div>
  );
}
