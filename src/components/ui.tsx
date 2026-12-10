'use client';
/** ชิ้นส่วน UI พื้นฐาน (ธีมแฟนตาซีมืด) — ปุ่ม/ช่องกรอกสูง ≥ 44px กดง่ายบนมือถือ */
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { t } from '@/i18n/th.ts';

/** แผงหลัก: ทรงแปดเหลี่ยม พื้น panel หัวข้อ font-display (API เดิม: title/right/children/className) */
export function Card({ title, children, right, className = '' }: { title?: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 border border-bronze-dim bg-panel p-5 text-parchment sm:p-6 ${className}`}>
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[20px] leading-tight font-bold text-parchment-hi sm:text-[22px]">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** ช่องกรอก/เลือกแบบธีม (ไม่มีมุมโค้ง เพื่อให้ focus ring เห็นชัด) */
export const inputCls =
  'w-full min-w-0 min-h-11 rounded-none border border-bronze-dim bg-panel-2 px-2.5 py-1.5 text-sm text-parchment tabular-nums outline-none placeholder:text-faint focus:border-gem focus-visible:ring-2 focus-visible:ring-gem/40 disabled:opacity-50';

export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-xs text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-faint">{hint}</span>}
    </label>
  );
}

/** ช่องตัวเลข: เก็บข้อความระหว่างพิมพ์ (พิมพ์ "-" หรือ "1." ได้) แล้วส่งค่าเมื่อเป็นตัวเลขจริง · จำกัด min/max */
export function NumberField({ label, value, onChange, min, max, step = 'any', hint }: { label: ReactNode; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number | 'any'; hint?: ReactNode }) {
  const safe = Number.isFinite(value) ? value : 0;
  const [text, setText] = useState(String(safe));
  useEffect(() => { if (Number(text) !== safe) setText(String(safe)); }, [safe]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = (s: string) => {
    let n = Number(s);
    if (s.trim() === '' || !Number.isFinite(n)) return;
    if (min != null) n = Math.max(min, n);
    if (max != null) n = Math.min(max, n);
    onChange(n);
  };
  return (
    <Field label={label} hint={hint}>
      <input
        className={inputCls} type="number" inputMode="decimal" step={step} min={min} max={max} value={text}
        onChange={(e) => { setText(e.target.value); commit(e.target.value); }}
        onBlur={() => setText(String(Number.isFinite(safe) ? safe : 0))}
      />
    </Field>
  );
}

/**
 * ช่องจำนวนเต็มที่ลบตัวเลขจนว่างได้ (พิมพ์ใหม่ได้ทันที) — ค่าจะ commit เมื่อเป็นเลขที่ถูกต้อง
 * ออกจากช่องตอนว่าง/ผิด = กลับเป็นค่าเดิม
 */
export function IntInput({ value, onChange, min, max, className, ...rest }: { value: number; onChange: (v: number) => void; min?: number; max?: number; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max' | 'type'>) {
  const [text, setText] = useState(String(value));
  useEffect(() => { if (Number(text) !== value || text.trim() === '') setText(String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = (s: string) => {
    if (s.trim() === '') return;
    const n = Number(s);
    if (!Number.isFinite(n)) return;
    let v = Math.floor(n);
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    onChange(v);
  };
  return (
    <input {...rest} type="number" inputMode="numeric" min={min} max={max} className={className ?? inputCls} value={text}
      onChange={(e) => { setText(e.target.value); commit(e.target.value); }}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => setText(String(value))} />
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: ReactNode; value: T; onChange: (v: T) => void; options: { value: T; label: string; group?: string }[]; hint?: ReactNode }) {
  const groups = [...new Set(options.map((o) => o.group ?? ''))];
  return (
    <Field label={label} hint={hint}>
      <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {groups.map((g) =>
          g ? (
            <optgroup key={g} label={g}>
              {options.filter((o) => o.group === g).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </optgroup>
          ) : (
            options.filter((o) => !o.group).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
          ),
        )}
      </select>
    </Field>
  );
}

export function Toggle({ checked, onChange, label, badge }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; badge?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-2 py-1 text-sm text-parchment">
      <input id={id} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-gem)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">
        {label} {badge && <Unconfirmed />}
      </span>
    </label>
  );
}

export function Unconfirmed() {
  return (
    <span className="clip-oct-sm ml-1 inline-block bg-warn-bg px-2 py-0.5 align-middle text-[12px] font-medium text-ember">
      {t.unconfirmed.badge}
    </span>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="clip-oct-sm flex flex-wrap gap-1 bg-panel-2 p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`clip-oct-sm min-h-11 flex-1 px-3 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-gem ${value === o.value ? 'bg-gem font-semibold text-[#071311]' : 'text-muted hover:text-gem'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const fmt = (n: number | null | undefined, d = 0) =>
  n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('th-TH', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export function fmtDuration(sec: number | null) {
  if (sec == null || !Number.isFinite(sec)) return '—';
  if (sec < 60) return `${fmt(sec, 1)} วิ`;
  if (sec < 3600) return `${Math.floor(sec / 60)} นาที ${Math.round(sec % 60)} วิ`;
  return `${Math.floor(sec / 3600)} ชม. ${Math.round((sec % 3600) / 60)} นาที`;
}
