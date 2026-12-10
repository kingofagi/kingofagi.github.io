'use client';
/** ดูอันดับในกิลด์: DPS จากบิลด์ (กับบอสที่เลือก) · เลเวล · แต้ม · การเข้าร่วม */
import { useMemo, useState } from 'react';
import { fmt } from '../ui.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { attendByUser, pointsByUser } from './data.ts';
import { Avatar, Empty, Section, inp, type TabProps } from './parts.tsx';
import { useBosses, usePower } from './power.ts';

type Metric = 'dps' | 'level' | 'points' | 'attend';
const METRIC_TH: Record<Metric, string> = { dps: 'DPS จากบิลด์', level: 'เลเวล', points: 'แต้ม DKP', attend: 'เข้าร่วมกิจกรรม' };

export function Ranking({ d, props }: TabProps) {
  const bosses = useBosses(props);
  const [metric, setMetric] = useState<Metric>('dps');
  const [boss, setBoss] = useState(() => bosses.at(-1)?.name ?? '');
  const [job, setJob] = useState('');
  const power = usePower(d.members, boss, props);
  const pts = useMemo(() => pointsByUser(d.points), [d.points]);
  const att = useMemo(() => attendByUser(d.rsvps), [d.rsvps]);
  const val = (id: string, level: number): number | null =>
    metric === 'dps' ? power.get(id)?.dps ?? null : metric === 'level' ? level : metric === 'points' ? pts.get(id) ?? 0 : att.get(id) ?? 0;
  const jobs = [...new Set(d.members.map((m) => m.job).filter(Boolean))].sort();
  const rows = d.members.filter((m) => !job || m.job === job).map((m) => ({ m, v: val(m.user_id, m.level) }))
    .sort((a, b) => (b.v ?? -1) - (a.v ?? -1) || a.m.name.localeCompare(b.m.name));
  const ranked = rows.filter((r) => r.v != null);
  const missing = rows.filter((r) => r.v == null);
  const show = (v: number) => (metric === 'dps' ? fmt(v) : String(v));
  const max = Math.max(1, ...ranked.map((r) => r.v ?? 0));
  return (
    <Section eyebrow="Ranking" title="อันดับในกิลด์" right={
      <>
        <select className={`${inp} !min-h-10 !w-auto`} value={metric} onChange={(e) => setMetric(e.target.value as Metric)} aria-label="จัดอันดับตาม">{Object.entries(METRIC_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        {metric === 'dps' && boss && <span className="flex size-10 items-center justify-center bg-panel-2"><ItemIcon name={boss} size={32} /></span>}
        {metric === 'dps' && <select className={`${inp} !min-h-10 !w-auto max-w-56`} value={boss} onChange={(e) => setBoss(e.target.value)} aria-label="บอสเป้าหมาย">{bosses.map((b) => <option key={b.name} value={b.name}>{b.name} (Lv.{b.level})</option>)}</select>}
        <select className={`${inp} !min-h-10 !w-auto`} value={job} onChange={(e) => setJob(e.target.value)} aria-label="อาชีพ"><option value="">ทุกอาชีพ</option>{jobs.map((j) => <option key={j}>{j}</option>)}</select>
      </>
    }>
      {!ranked.length ? <Empty>{metric === 'dps' ? 'ยังไม่มีใครแนบบิลด์ — แนบได้ที่ "จัดการสมาชิก" → โปรไฟล์ของฉัน' : 'ยังไม่มีข้อมูล'}</Empty> : (
        <>
          <ol className={`mb-8 grid grid-cols-1 gap-px sm:grid-cols-3 ${ranked.length >= 3 ? "bg-bronze-dim" : ""}`}>
            {ranked.slice(0, 3).map(({ m, v }, i) => (
              <li key={m.user_id} className={`flex items-center gap-4 p-5 ${i === 0 ? 'bg-parchment-hi text-black' : 'bg-obsidian'}`}>
                <span className={`font-display text-[44px] leading-none font-extrabold tabular-nums ${i === 0 ? '' : 'text-faint'}`}>{i + 1}</span>
                <Avatar m={m} size={44} />
                <span className="min-w-0">
                  <span className={`block truncate text-[17px] font-bold ${i === 0 ? '' : 'text-parchment-hi'}`}>{m.name}</span>
                  <span className={`block text-[13px] ${i === 0 ? 'text-black/70' : 'text-muted'}`}>{METRIC_TH[metric]} <b className="tabular-nums">{show(v!)}</b></span>
                  {metric === 'dps' && <span className={`block truncate text-[12px] ${i === 0 ? 'text-black/60' : 'text-faint'}`}>{power.get(m.user_id)?.best}</span>}
                </span>
              </li>
            ))}
          </ol>
          <ol className="flex flex-col border-y border-bronze-dim">
            {ranked.map(({ m, v }, i) => (
              <li key={m.user_id} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 border-b border-bronze-dim py-2.5 last:border-0 sm:grid-cols-[32px_240px_minmax(0,1fr)_auto]">
                <span className="text-right text-[13px] text-faint tabular-nums">{i + 1}</span>
                <span className="flex min-w-0 items-center gap-2"><Avatar m={m} size={26} /><span className="min-w-0"><span className="block truncate text-parchment-hi">{m.name}</span><span className="block truncate text-[12px] text-faint">{m.job || '-'} · Lv.{m.level}</span></span></span>
                <span aria-hidden className="hidden h-1.5 bg-panel-2 sm:block"><span className="block h-full bg-parchment-hi" style={{ width: `${((v ?? 0) / max) * 100}%` }} /></span>
                <span className="text-right font-semibold text-parchment-hi tabular-nums">{show(v!)}</span>
              </li>
            ))}
          </ol>
          {missing.length > 0 && <p className="mt-3 text-[12px] text-faint">ไม่มีบิลด์ ({missing.length} คน): {missing.map((r) => r.m.name).join(', ')}</p>}
          {metric === 'dps' && <p className="mt-2 text-[12px] text-faint">DPS ประเมินจากบิลด์ที่แนบ (สกิลโจมตีที่ลงไว้รวมกัน) ด้วยสูตรเดียวกับหน้าเทียบบิลด์ — ใช้เทียบกันในกิลด์ ไม่ใช่ค่าในเกมแบบเป๊ะ</p>}
        </>
      )}
    </Section>
  );
}
