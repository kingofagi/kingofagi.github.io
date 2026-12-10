'use client';
/** M5: วางแผนสเตตัสและสกิล (สเปก 7) — ใช้ build จากหน้าช่องใส่ของเป็นจุดตั้งต้น */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useBuild } from '@/lib/build-store.ts';
import type { BuildPageData, CombatData, PlannerData } from '@/lib/data.ts';
import type { BuildData } from '@/engine/build-stats.ts';
import { isAttackSkill, monsterTarget, type SkillData, type Target } from '@/engine/combat.ts';
import { STAT_KEYS, SKILL, type StatKey } from '@/engine/constants.ts';
import { emptyStats, totalStatPoints, type StatBlock } from '@/engine/stats.ts';
import { bookOrder, levelPlan, locksFromSkills, marginalValues, optimize, score, skillDamageTable, skillPlan, type Goal, type OptimizeResult, type PlanContext } from '@/engine/planner.ts';
import { Card, Segmented, fmt } from '../ui.tsx';
import { WikiCredit, type Src } from '../WikiCredit.tsx';
import { ItemIcon, setImageMap } from '../ItemIcon.tsx';

const inp = 'min-h-10 min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm tabular-nums ';
const btn = 'min-h-10 rounded-lg px-3 text-sm font-medium';
const DUMMY: Target = { kind: 'custom', name: 'หุ่นฝึก', def: 0, mdef: 0, hp: 1_000_000, defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };

interface PlanSettings { goal: Goal; focus: Record<string, number>; targets: Record<string, number>; toLevel: number; tableSkill: string }
const PKEY = 'portal-planner-v1';
const PDEF: PlanSettings = { goal: 'dps', focus: {}, targets: {}, toLevel: 60, tableSkill: '' };

export function Planner({ build: bdata, combat, plan }: { build: BuildPageData; combat: CombatData; plan: PlannerData }) {
  setImageMap(bdata.images);
  const [ready, setReady] = useState(false);
  const [ps, setPs] = useState<PlanSettings>(PDEF);
  useEffect(() => {
    Promise.resolve(useBuild.persist.rehydrate()).finally(() => setReady(true));
    try { const v = JSON.parse(localStorage.getItem(PKEY) || '{}'); if (v && typeof v === 'object') setPs({ ...PDEF, ...v }); } catch { /* ค่าเสีย = ค่าเริ่มต้น */ }
  }, []);
  const savePs = (p: Partial<PlanSettings>) => setPs((o) => { const n = { ...o, ...p }; try { localStorage.setItem(PKEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const b = useBuild();

  const race = bdata.races.find((r) => r.name === b.race) ?? bdata.races[0];
  const raceStats = useMemo(() => Object.fromEntries(STAT_KEYS.map((k) => [k, race?.stats[k] ?? 0])) as StatBlock, [race]);
  const data = useMemo<BuildData>(() => ({ items: bdata.items as never, stones: combat.stones as never, pets: bdata.pets, mounts: bdata.mounts, titles: bdata.titles, skills: bdata.passiveSkills, buffFoods: bdata.buffFoods, buffSkills: bdata.buffSkills }), [bdata, combat.stones]);
  const jobSkillsAll = useMemo(() => (plan.skills as (SkillData & { source: Src })[]).filter((s) => s.group !== 'Wing' && (s.group !== 'Job' || s.job === b.job)), [plan.skills, b.job]);
  const attackSkills = useMemo(() => jobSkillsAll.filter(isAttackSkill), [jobSkillsAll]);
  const mon = combat.monsters.find((m) => m.name === b.target);
  const target = useMemo(() => (mon ? monsterTarget(mon as never) : DUMMY), [mon]);

  // สกิลที่ใช้ตี: ถ้ายังไม่ได้เลือก ใช้สกิลโจมตีที่ลงไว้ในหน้า Build
  const focusMap = Object.keys(ps.focus).length ? ps.focus : Object.fromEntries(attackSkills.filter((s) => (b.skillLevels[s.name] ?? 0) > 0).map((s) => [s.name, 1]));
  const ctx: PlanContext = useMemo(() => ({
    build: { race: raceStats, gear: b.gear, pet: b.pet, mount: b.mount || null, title: b.title || null, mountIgnoresCap: b.mountIgnoresCap, skillLevels: b.skillLevels, buffs: b.buffs, codex: b.codex },
    data, target, goal: ps.goal,
    focus: attackSkills.filter((s) => focusMap[s.name] > 0).map((s) => ({ skill: s, level: Math.max(1, b.skillLevels[s.name] ?? s.levels.at(-1)?.level ?? 1), weight: focusMap[s.name] })),
  }), [raceStats, b.gear, b.pet, b.mount, b.title, b.mountIgnoresCap, data, target, ps.goal, attackSkills, JSON.stringify(focusMap), b.skillLevels, b.buffs, b.codex]); // eslint-disable-line react-hooks/exhaustive-deps

  const targetsList = jobSkillsAll.filter((s) => (ps.targets[s.name] ?? 0) > 0).map((s) => ({ skill: s, level: ps.targets[s.name] }));
  const locks = useMemo(() => locksFromSkills(targetsList), [JSON.stringify(ps.targets), jobSkillsAll]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = totalStatPoints(b.level, 0);
  const used = STAT_KEYS.reduce((s, k) => s + b.alloc[k], 0);
  const curScore = useMemo(() => score(ctx, b.alloc, b.level), [ctx, b.alloc, b.level]);
  const marginal = useMemo(() => marginalValues(ctx, b.alloc, b.level), [ctx, b.alloc, b.level]);

  const [opt, setOpt] = useState<OptimizeResult | null>(null);
  const [plan2, setPlan2] = useState<ReturnType<typeof levelPlan> | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setOpt(null); setPlan2(null); }, [ctx, b.level, locks]);
  const run = (fn: () => void) => { setBusy(true); setTimeout(() => { try { fn(); } finally { setBusy(false); } }, 10); };

  const planRows = useMemo(() => skillPlan(ctx, b.alloc, b.level, jobSkillsAll.filter((s) => (ps.targets[s.name] ?? 0) > (b.skillLevels[s.name] ?? 0)).map((s) => ({ skill: s, from: b.skillLevels[s.name] ?? 0, to: ps.targets[s.name] })), plan.books),
    [ctx, b.alloc, b.level, jobSkillsAll, ps.targets, b.skillLevels, plan.books]);
  const order = useMemo(() => bookOrder(ctx, b.alloc, b.level, b.skillLevels, attackSkills, 12), [ctx, b.alloc, b.level, b.skillLevels, attackSkills]);
  const tableSkill = attackSkills.find((s) => s.name === ps.tableSkill) ?? ctx.focus[0]?.skill ?? attackSkills[0];
  const table = useMemo(() => (tableSkill ? skillDamageTable(ctx, b.alloc, b.level, tableSkill) : []), [ctx, b.alloc, b.level, tableSkill]);
  const goalLabel = ps.goal === 'dps' ? 'DPS' : 'ดาเมจต่อการร่าย';

  const sources: Src[] = [...jobSkillsAll.filter((s) => (ps.targets[s.name] ?? 0) > 0 || focusMap[s.name]).map((s) => s.source), ...planRows.flatMap((r) => r.bookRefs.map((x) => (x as unknown as { source: Src }).source)), ...(mon ? [mon.source] : [])];

  return (
    <div className={`space-y-4 ${ready ? '' : 'opacity-60'}`}>
      <Card title="จุดตั้งต้น (จากหน้าจัดชุดตัวละคร)" right={<Link href="/build/" className="text-sm text-gem underline">แก้บิลด์</Link>}>
        <p className="text-sm">{b.race} · {b.job} · Lv.{b.level} · ของใส่ {Object.keys(b.gear).length} ชิ้น · แต้มใช้ {used}/{total}{' '}
          {STAT_KEYS.map((k) => <span key={k} className="mr-2 inline-block tabular-nums">{k} {b.alloc[k] + raceStats[k]}</span>)}</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><span className="mb-1 block text-xs text-faint">เป้าหมายของ optimizer</span>
            <Segmented value={ps.goal} onChange={(v) => savePs({ goal: v })} options={[{ value: 'dps', label: 'DPS / TTK' }, { value: 'avg', label: 'ดาเมจต่อการร่าย' }]} /></div>
          <label className="text-sm"><span className="text-xs text-faint">เป้า</span>
            <select className={`${inp} w-full`} value={b.target} onChange={(e) => b.setField('target', e.target.value)}>
              <option value="__dummy">หุ่นฝึก (ไม่มีป้องกัน)</option>
              {combat.monsters.map((m) => <option key={m.name} value={m.name}>{m.name} (Lv.{m.level ?? '?'})</option>)}
            </select></label>
        </div>
        <p className="mt-3 text-xs text-faint">สกิลที่ใช้ตี (ติ๊ก = นับใน optimizer · ตัวเลข = น้ำหนัก เช่นใช้บ่อย 2 เท่า = 2)</p>
        <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {attackSkills.map((s) => (
            <label key={s.name} className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-[var(--color-gem)]" checked={(focusMap[s.name] ?? 0) > 0} onChange={(e) => savePs({ focus: { ...focusMap, [s.name]: e.target.checked ? 1 : 0 } })} />
              <span className="min-w-0 flex-1 break-words">{s.name} <span className="text-xs text-faint">Lv.{b.skillLevels[s.name] || s.levels.at(-1)?.level}</span></span>
              {(focusMap[s.name] ?? 0) > 0 && <input type="number" min={0.1} max={10} step={0.5} className={`${inp} w-20 shrink-0`} value={focusMap[s.name]} onChange={(e) => { const v = Number(e.target.value); if (v > 0 && v <= 10) savePs({ focus: { ...focusMap, [s.name]: v } }); }} aria-label={`น้ำหนัก ${s.name}`} />}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm">ตอนนี้: <b className="tabular-nums">{fmt(curScore)}</b> {goalLabel}{ps.goal === 'dps' && curScore > 0 && target.hp ? <> · TTK ≈ <b>{fmt(target.hp / curScore, 1)}</b> วิ</> : null}</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="แต้มถัดไปควรลงสเตตัสไหน">
          <ul className="space-y-1.5">
            {marginal.map((m, i) => {
              const max = Math.max(...marginal.map((x) => x.gainPct ?? 0), 1e-9);
              return (
                <li key={m.stat} className="text-sm">
                  <div className="flex justify-between gap-2"><span className={i === 0 && (m.gainPct ?? 0) > 0 ? 'font-bold' : ''}>{i === 0 && (m.gainPct ?? 0) > 0 ? '' : ''}{m.stat}</span>
                    <span className="tabular-nums">{m.capped ? 'เต็ม 99' : `+${fmt(m.gainPct, 2)}% / แต้ม`}</span></div>
                  <div className="h-1.5 rounded bg-panel-2 "><div className="h-1.5 rounded bg-gem" style={{ width: `${Math.max(0, ((m.gainPct ?? 0) / max) * 100)}%` }} /></div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-faint">คิดจาก {goalLabel} ของสกิลที่ติ๊กกับเป้าที่เลือก · ยังไม่รวมผลของสกิล passive (Mastery) และบัฟ</p>
        </Card>

        <Card title="สกิลเป้าหมาย → สเตตัสขั้นต่ำ">
          <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
            {jobSkillsAll.map((s) => (
              <li key={s.name} className="flex min-h-10 items-center justify-between gap-2 text-sm">
                <span className="min-w-0 break-words">{s.name} <span className="text-xs text-faint">{s.group} · {s.scalingStat ?? '-'}</span></span>
                <select className={`${inp} w-28 shrink-0`} value={ps.targets[s.name] ?? 0} onChange={(e) => savePs({ targets: { ...ps.targets, [s.name]: Number(e.target.value) } })} aria-label={`เป้าเลเวล ${s.name}`}>
                  <option value={0}>—</option>
                  {Array.from({ length: SKILL.maxLevel }, (_, i) => i + 1).map((l) => <option key={l} value={l}>Lv.{l}</option>)}
                </select>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm">ล็อก: {STAT_KEYS.filter((k) => locks[k] > 0).map((k) => <span key={k} className={`mr-2 ${b.alloc[k] + raceStats[k] < locks[k] ? 'text-danger' : 'text-gem'}`}>{k} ≥ {locks[k]}</span>)}{STAT_KEYS.every((k) => !locks[k]) && <span className="text-faint">ยังไม่ได้ตั้ง</span>}</p>
        </Card>
      </div>

      <Card title="จัดแต้มอัตโนมัติ (optimizer)">
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} className={`${btn} bg-gem text-[#071311] disabled:opacity-50`} onClick={() => run(() => setOpt(optimize(ctx, b.level, locks)))}>{busy ? 'กำลังคำนวณ…' : `คำนวณแต้มที่ดีที่สุดที่ Lv.${b.level}`}</button>
          {opt?.ok && <button type="button" className={`${btn} border border-bronze-dim `} onClick={() => { if (confirm('แทนที่แต้มในหน้าจัดชุดตัวละคร ด้วยผลนี้?')) b.setField('alloc', opt.alloc); }}>ใช้กับบิลด์</button>}
        </div>
        {opt && (
          <div className="mt-3">
            {opt.notes.map((n) => <p key={n} className="text-sm text-ember ">{n}</p>)}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {STAT_KEYS.map((k) => {
                const d = opt.alloc[k] - b.alloc[k];
                return <div key={k} className="rounded-lg bg-panel-2 p-2 text-center "><div className="text-xs text-faint">{k}</div><div className="font-bold tabular-nums">{opt.alloc[k] + raceStats[k]}</div>{d !== 0 && <div className={`text-xs ${d > 0 ? 'text-gem' : 'text-danger'}`}>{d > 0 ? '+' : ''}{d}</div>}</div>;
              })}
            </div>
            <p className="mt-2 text-sm">{goalLabel}: {fmt(curScore)} → <b>{fmt(opt.score)}</b>{curScore > 0 && <span className={opt.score >= curScore ? 'text-gem' : 'text-danger'}> ({opt.score >= curScore ? '+' : ''}{fmt(((opt.score - curScore) / curScore) * 100, 1)}%)</span>}{opt.unspent > 0 && ` · เหลือ ${opt.unspent} แต้ม`}</p>
            <p className="text-xs text-faint">ใช้วิธี greedy (ลงทีละแต้มที่คุ้มสุด) — ใกล้เคียงค่าดีที่สุด แต่ไม่รับประกันว่าดีที่สุดทุกกรณี</p>
          </div>
        )}
      </Card>

      <Card title="แผนลงแต้มรายเลเวล">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm"><span className="block text-xs text-faint">จาก Lv.{b.level} ถึงเลเวล</span>
            <input type="number" min={b.level} max={100} className={`${inp} w-28`} value={ps.toLevel} onChange={(e) => { const v = Math.floor(Number(e.target.value)); if (v >= 1 && v <= 100) savePs({ toLevel: v }); }} /></label>
          <button type="button" disabled={busy || ps.toLevel <= b.level} className={`${btn} bg-gem text-[#071311] disabled:opacity-50`} onClick={() => run(() => setPlan2(levelPlan(ctx, b.level, ps.toLevel, b.alloc, locks)))}>สร้างแผน</button>
          {ps.toLevel <= b.level && <span className="text-xs text-faint">ใส่เลเวลที่มากกว่าเลเวลปัจจุบัน</span>}
        </div>
        {plan2 && (
          <ol className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {compress(plan2.steps).map((s) => <li key={s.from} className="rounded-lg bg-panel-2 px-2 py-1 "><b>Lv.{s.from}{s.to !== s.from ? `–${s.to}` : ''}</b> {s.text}{s.to !== s.from ? ' /เลเวล' : ''}</li>)}
          </ol>
        )}
      </Card>

      <Card title="แผนอัปสกิล & หนังสือ">
        {planRows.length === 0 ? <p className="text-sm text-faint">ตั้งเลเวลเป้าหมายของสกิลในการ์ด “สกิลเป้าหมาย” (มากกว่าเลเวลปัจจุบันในหน้าจัดชุดตัวละคร)</p> : (
          <ul className="space-y-2">
            {planRows.map((r) => (
              <li key={r.skill.name} className="rounded-lg border border-bronze-dim p-2 text-sm ">
                <div className="flex flex-wrap justify-between gap-2"><b className="flex items-center gap-2 break-words"><ItemIcon name={r.skill.name} size={24} />{r.skill.name} Lv.{r.from} → {r.to}</b>
                  <span className="tabular-nums">{r.gain > 0 ? `+${fmt(r.gainPerBook)} ${goalLabel}/เล่ม` : 'ไม่เพิ่มดาเมจโดยตรง'}</span></div>
                <p className="text-xs">หนังสือ: {(['I', 'II', 'III', 'IV'] as const).filter((t) => r.books[t]).map((t) => `${r.skill.name} ${t} ×${r.books[t]}`).join(' · ')} (รวม {r.totalBooks} เล่ม)</p>
                <p className={`text-xs ${r.statHave >= r.statNeeded ? 'text-gem' : 'text-danger'}`}>ต้องมี {r.skill.scalingStat} {r.statNeeded} (แต้มถาวร) — มี {r.statHave}</p>
                {r.bookRefs.length > 0 && (
                  <details className="mt-1 text-xs"><summary className="min-h-8 cursor-pointer py-1 text-faint">หาหนังสือได้ที่ไหน</summary>
                    {r.bookRefs.map((bk) => (
                      <div key={bk.name} className="mt-1"><ItemIcon name={bk.name} size={20} className="mr-1 align-middle" /><b>{bk.name}</b>{bk.buyPrice && ` · ร้าน ${bk.buyPrice}`}
                        {bk.drops.length > 0 && <ul className="ml-4 list-disc">{[...bk.drops].sort((x, y) => (y.ratePct ?? 0) - (x.ratePct ?? 0)).slice(0, 6).map((d) => <li key={d.monster}>{d.monster} {d.ratePct != null ? `${fmt(d.ratePct, 3)}% (1 ใน ${fmt(100 / d.ratePct)})` : ''} ต่อช่องดรอป</li>)}</ul>}
                      </div>
                    ))}
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
        {order.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">ลำดับอ่านหนังสือที่คุ้มที่สุด (ด้วยสเตตัสตอนนี้)</h3>
            <ol className="mt-1 flex flex-wrap gap-1.5 text-xs">{order.map((o, i) => <li key={i} className="rounded-full bg-panel-2 px-2 py-1 ">{i + 1}. {o.skill} Lv.{o.level} <span className="text-gem">+{fmt(o.gain)}</span></li>)}</ol>
          </div>
        )}
      </Card>

      {tableSkill && (
        <Card title="ตารางดาเมจ Lv.1–24" right={<select className={`${inp} w-auto`} value={tableSkill.name} onChange={(e) => savePs({ tableSkill: e.target.value })}>{attackSkills.map((s) => <option key={s.name}>{s.name}</option>)}</select>}>
          <table className="w-full table-fixed text-sm">
            <thead className="text-left text-xs text-faint"><tr><th className="w-14 py-1">Lv</th><th className="w-12">Tier</th><th className="hidden sm:table-cell">ต้องมี</th><th className="text-right">ต่อครั้งที่โดน</th><th className="text-right">ต่อการร่าย</th><th className="text-right">DPS</th></tr></thead>
            <tbody>
              {table.map((r) => {
                const cur = r.level === (b.skillLevels[tableSkill.name] ?? 0);
                return <tr key={r.level} className={cur ? 'bg-panel-2 font-semibold ' : 'border-t border-rune '}>
                  <td className="py-1">{cur ? '▶ ' : ''}{r.level}</td><td>{r.tier}</td><td className="hidden sm:table-cell">{tableSkill.scalingStat} {r.statRequired}</td>
                  <td className="text-right tabular-nums">{fmt(r.perHit)}</td><td className="text-right tabular-nums">{fmt(r.perCast)}</td><td className="text-right tabular-nums">{fmt(r.dps)}</td></tr>;
              })}
            </tbody>
          </table>
        </Card>
      )}
      <WikiCredit sources={sources} />
    </div>
  );
}

/** รวมเลเวลติดกันที่ลงเหมือนกัน: "Lv.43–47 INT +3" */
function compress(steps: { level: number; adds: Partial<Record<StatKey, number>> }[]) {
  const text = (a: Partial<Record<StatKey, number>>) => Object.entries(a).filter(([, n]) => n).map(([k, n]) => `${k} +${n}`).join(', ') || '—';
  const out: { from: number; to: number; text: string }[] = [];
  for (const s of steps) {
    const t = text(s.adds), last = out.at(-1);
    if (last && last.text === t && last.to === s.level - 1) last.to = s.level; else out.push({ from: s.level, to: s.level, text: t });
  }
  return out;
}
void emptyStats;
