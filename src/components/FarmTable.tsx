'use client';
/** ตารางมอนฟาร์ม (สเปก 6): EXP ต่อ HP ที่ต้องตีจริง เรียงคุ้มสุด · มือถือแสดงเป็นการ์ด (ไม่มี scroll แนวนอน) */
import { useMemo, useState } from 'react';
import { t } from '@/i18n/th.ts';
import { useCalc } from '@/lib/store.ts';
import { useAttacker, useHydrated } from '@/lib/use-calc-inputs.ts';
import { farmTable, skillAtLevel, type FarmProfile, type MonsterData, type SkillData } from '@/engine/combat.ts';
import { ELEMENTS } from '@/engine/constants.ts';
import type { CombatData } from '@/lib/data.ts';
import { jobSkills, resolveAction } from '@/lib/resolve-action.ts';
import { Card, NumberField, SelectField, Segmented, Toggle, Unconfirmed, fmt } from './ui.tsx';
import { WikiCredit, type Src } from './WikiCredit.tsx';
import { ItemIcon, setImageMap } from './ItemIcon.tsx';
import { PageHeader } from './PageHeader.tsx';
import { inputCls } from './ui.tsx';
import { Diamond } from './fantasy.tsx';

const timeLabel = (a: string) => (a === 'Day' ? t.farm.day : a === 'Night' ? t.farm.night : t.farm.always);

export function FarmTable({ data, rules }: { data: CombatData; rules: Src[] }) {
  setImageMap(data.images);
  const hydrated = useHydrated();
  const s = useCalc();
  const attacker = useAttacker(data.stones);
  const f = s.farm;

  // โปรไฟล์: ใช้สกิลที่เลือกในหน้าคำนวณดาเมจ (ประเภท + ธาตุ) หรือกำหนดเอง
  const profile: FarmProfile = useMemo(() => {
    let damageType = f.damageType, element = f.element;
    if (f.useCalc) {
      const act = resolveAction(jobSkills(data.skills as SkillData[], s.job), s.action);
      const sl = act.kind === 'skill' ? skillAtLevel(act.skill, act.level) : null;
      const stoneEl = attacker.stones.find((x) => x.grantsElement)?.grantsElement as typeof element | undefined;
      if (sl) { damageType = sl.damageType === 'magic' ? 'magic' : 'physical'; element = s.options.stoneElementAppliesToSkills && stoneEl ? stoneEl : sl.element; }
      else { damageType = 'physical'; element = attacker.weaponElement; }
    }
    return { damageType, element, ignDef: attacker.ignDef, weaponType: attacker.weaponType, stones: attacker.stones, codexPct: attacker.codexPct, codex: attacker.codex ?? null, pveDmg: attacker.pveDmg };
  }, [f, s.action, s.job, s.options, attacker, data.skills]);

  const shown = resolveAction(jobSkills(data.skills as SkillData[], s.job), s.action);
  const actionName = shown.kind === 'skill' ? `${shown.skill.name} Lv.${shown.level}` : 'โจมตีปกติ';
  const zones = useMemo(() => [...new Set(data.monsters.map((m) => m.zone).filter(Boolean) as string[])].sort(), [data.monsters]);
  const lo = Math.min(f.levelMin, f.levelMax), hi = Math.max(f.levelMin, f.levelMax);
  const filtered = useMemo(() => data.monsters.filter((m) =>
    (m.level == null || (m.level >= lo && m.level <= hi)) && (!f.zone || m.zone === f.zone) && (f.time === 'all' || m.active === f.time || m.active === 'Always'),
  ), [data.monsters, lo, hi, f.zone, f.time]);
  const ranked = useMemo(() => farmTable(filtered as MonsterData[], profile), [filtered, profile]);
  const best = ranked[0]?.expPerEffHp ?? 0;
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);
  const rows = useMemo(() => { const k = q.trim().toLowerCase(); return ranked.map((r, i) => ({ ...r, rank: i + 1 })).filter((r) => !k || r.monster.name.toLowerCase().includes(k) || (r.monster.zone ?? '').toLowerCase().includes(k)); }, [ranked, q]);
  const MEDAL = ['#ffd36a', '#d9dde3', '#d08b52'];

  return (
    <div className={hydrated ? '' : 'opacity-60'} aria-busy={!hydrated}>
      <PageHeader icon="farm" title={t.farm.title} desc={t.farm.intro} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(300px,340px)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4 lg:sticky lg:top-[92px]">
      <Card title={t.farm.profile}>
        <Toggle label={`${t.farm.useCalc} (${actionName})`} checked={f.useCalc} onChange={(v) => s.patch('farm', { useCalc: v })} />
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
          {f.useCalc ? (
            <>
              <Info label={t.farm.damageType} value={profile.damageType === 'magic' ? t.farm.magic : t.farm.physical} />
              <Info label="ธาตุ" value={profile.element} />
            </>
          ) : (
            <>
              <SelectField label={t.farm.damageType} value={f.damageType} onChange={(v) => s.patch('farm', { damageType: v })} options={[{ value: 'magic', label: t.farm.magic }, { value: 'physical', label: t.farm.physical }]} />
              <SelectField label="ธาตุ" value={f.element} onChange={(v) => s.patch('farm', { element: v })} options={ELEMENTS.map((e) => ({ value: e, label: e }))} />
            </>
          )}
          <NumberField label={t.farm.levelMin} value={f.levelMin} onChange={(v) => s.patch('farm', { levelMin: v })} min={1} max={999} step={1} />
          <NumberField label={t.farm.levelMax} value={f.levelMax} onChange={(v) => s.patch('farm', { levelMax: v })} min={1} max={999} step={1} />
          <SelectField label={t.farm.zone} value={f.zone} onChange={(v) => s.patch('farm', { zone: v })} options={[{ value: '', label: t.farm.allZones }, ...zones.map((z) => ({ value: z, label: z }))]} />
          <div className="col-span-2 sm:col-span-1 lg:col-span-2">
            <span className="mb-1 block text-xs text-faint">{t.farm.time}</span>
            <Segmented value={f.time} onChange={(v) => s.patch('farm', { time: v })} options={[{ value: 'all', label: t.farm.all }, { value: 'Day', label: t.farm.day }, { value: 'Night', label: t.farm.night }]} />
          </div>
        </div>
        <p className="mt-2 text-xs text-faint">ใช้ Ign DEF / อาวุธ / หิน / Codex / PvE Dmg จากหน้าคำนวณดาเมจ · DEF/MDEF มอนจาก VIT×2 / WIS <Unconfirmed /></p>
      </Card>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
      {/* 3 อันดับแรก */}
      {ranked.length > 0 && (
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3">
          {ranked.slice(0, 3).map((r, i) => (
            <li key={r.monster.name} className="clip-oct min-w-0 p-[2px] motion-safe:animate-[page-in_.4s_ease-out_both]" style={{ background: `linear-gradient(150deg, ${MEDAL[i]}, #4a3826 55%)`, animationDelay: `${i * 70}ms` }}>
              <div className="clip-oct flex h-full items-center gap-3 bg-panel p-4">
                <span className="relative flex size-12 shrink-0 items-center justify-center">
                  <ItemIcon name={r.monster.name} size={44} />
                  <span className="clip-oct-sm absolute -top-1 -left-1 px-1.5 font-display text-[13px] font-bold text-obsidian" style={{ background: MEDAL[i] }}>{i + 1}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[16px] leading-tight font-bold break-words text-parchment-hi">{r.monster.name}</p>
                  <p className="truncate text-xs text-muted">Lv.{r.monster.level ?? '?'} · {r.monster.zone ?? '—'} · {timeLabel(r.monster.active)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-[20px] leading-none font-bold text-gem tabular-nums">{r.expPerEffHp == null ? t.farm.immune : fmt(r.expPerEffHp * 1000, 2)}</p>
                  <p className="mt-1 text-[11px] text-faint">EXP / 1k HP</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="sr-only">ค้นหามอนหรือโซน</span>
          <input className={`${inputCls} pl-9`} placeholder="ค้นหามอน / โซน" value={q} onChange={(e) => setQ(e.target.value)} />
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-faint"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        </label>
        <p className="text-sm text-faint">{rows.length} {t.farm.count}</p>
      </div>
      {rows.length === 0 && <Card><p className="text-sm">{t.farm.empty}</p></Card>}

      {/* มือถือ: การ์ด */}
      <ol className="space-y-2 md:hidden">
        {(more || q ? rows : rows.slice(0, 8)).map((r) => (
          <li key={r.monster.name} className="clip-oct-sm bg-panel p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 font-semibold"><ItemIcon name={r.monster.name} size={32} /><span className="break-words">{r.rank}. {r.monster.name}</span></span>
              <span className="shrink-0 text-sm tabular-nums">{r.expPerEffHp == null ? t.farm.immune : fmt(r.expPerEffHp * 1000, 2)}</span>
            </div>
            <div className="mt-1 text-xs text-faint">Lv.{r.monster.level ?? '?'} · {t.categories[r.monster.category]} · {r.monster.zone ?? '—'} · {timeLabel(r.monster.active)}</div>
            <div className="mt-1 grid grid-cols-3 gap-1 text-xs">
              <span>HP {fmt(r.monster.maxHp)}</span><span>EXP {fmt(r.monster.exp)}</span><span>{t.farm.cols.factor} {fmt(r.factor * 100, 1)}%</span>
            </div>
            <Bar pct={best > 0 && r.expPerEffHp ? (r.expPerEffHp / best) * 100 : 0} />
          </li>
        ))}
      </ol>
      {!more && !q && rows.length > 8 && (
        <button type="button" onClick={() => setMore(true)} className="min-h-11 w-full border border-rune text-[14px] text-parchment-hi md:hidden">แสดงทั้งหมด ({rows.length} รายการ)</button>
      )}

      {/* แท็บเล็ต/คอม: ตาราง */}
      <div className="clip-oct hidden overflow-auto bg-panel md:block lg:max-h-[calc(100dvh/var(--z,1)-330px)] lg:min-h-[360px]">
        <table className="w-full table-fixed text-sm">
          <thead className="sticky top-0 z-10 bg-panel-2 text-left text-xs text-muted">
            <tr>
              <th className="w-[24%] px-2 py-2">{t.farm.cols.name}</th><th className="w-[6%] px-2">{t.farm.cols.lv}</th>
              <th className="w-[15%] px-2">{t.farm.cols.zone}</th><th className="w-[8%] px-2">{t.farm.cols.time}</th>
              <th className="px-2 text-right">{t.farm.cols.hp}</th><th className="px-2 text-right">{t.farm.cols.exp}</th>
              <th className="px-2 text-right">{t.farm.cols.factor}</th><th className="px-2 text-right">{t.farm.cols.value}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rune ">
            {rows.map((r) => (
              <tr key={r.monster.name} className={`transition-colors hover:bg-gem/6 ${r.rank <= 3 ? 'bg-gem/[0.04]' : ''}`}>
                <td className="px-2 py-1.5 break-words"><span className="flex items-center gap-2"><ItemIcon name={r.monster.name} size={28} /><span>{r.rank <= 3 && <Diamond size={8} color={MEDAL[r.rank - 1]} className="mr-1 inline" />}{r.rank}. {r.monster.name}<span className="block text-[12px] text-faint">{t.categories[r.monster.category]}</span></span></span></td>
                <td className="px-2 tabular-nums">{r.monster.level ?? '?'}</td>
                <td className="px-2 break-words text-xs">{r.monster.zone ?? '—'}</td>
                <td className="px-2 text-xs">{timeLabel(r.monster.active)}</td>
                <td className="px-2 text-right tabular-nums">{fmt(r.monster.maxHp)}</td>
                <td className="px-2 text-right tabular-nums">{fmt(r.monster.exp)}</td>
                <td className="px-2 text-right tabular-nums">{fmt(r.factor * 100, 1)}%</td>
                <td className="px-2 text-right tabular-nums font-semibold">{r.expPerEffHp == null ? t.farm.immune : fmt(r.expPerEffHp * 1000, 2)}<Bar pct={best > 0 && r.expPerEffHp ? (r.expPerEffHp / best) * 100 : 0} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <WikiCredit sources={[...rows.map((r) => (r.monster as unknown as { source: Src }).source), ...rules]} />
      </div>
      </div>
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return <div className="mt-1 h-1.5 rounded bg-panel-2 "><div className="h-1.5 rounded bg-gem" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>;
}
function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><div className="text-xs text-faint">{label}</div><div className="min-h-10 py-2 text-sm font-medium">{value}</div></div>;
}
