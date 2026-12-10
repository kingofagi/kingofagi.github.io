'use client';
/** /compare/: เทียบ 1–10 build ข้างกัน (สเตตัส, DPS ต่อบอส, TTK, ทดสอบกับมอน, มอนฟาร์ม) */
import { useEffect, useMemo, useState } from 'react';
import type { BuildPageData, CombatData, PlannerData } from '@/lib/data.ts';
import { useBuild } from '@/lib/build-store.ts';
import { decodeCode, raceLookup, webFromState } from '@/lib/build-io.ts';
import { statsOf, dpsOf } from '@/lib/build-eval.ts';
import type { BuildData, BuildStats } from '@/engine/build-stats.ts';
import type { WebBuild } from '@/engine/build-share.ts';
import { monsterTarget, type SkillData, type Target } from '@/engine/combat.ts';
import type { DerivedKey } from '@/engine/stats.ts';
import { Card, fmtDuration, fmt } from '../ui.tsx';
import { WikiCredit } from '../WikiCredit.tsx';
import { ItemIcon, setImageMap } from '../ItemIcon.tsx';
import { ALL_SLOTS } from './GearBoard.tsx';
import { Diamond } from '../fantasy.tsx';
import { inputCls } from '../ui.tsx';
import { CompareArena, BUILD_COLORS } from './CompareArena.tsx';
import { PvpArena } from './PvpArena.tsx';
import { BuffCompare, ItemDetail, type DetailRef } from './CompareDetails.tsx';
import { Tabs, useHashTab } from '../Tabs.tsx';
import { COMPARE_MAX_BUILDS } from '@/lib/limits.ts';
import { GearImageButton, imgPiecesFrom } from './GearImage.tsx';

const inp = inputCls;
const KEYS: DerivedKey[] = ['M.ATK', 'P.ATK', 'Crit Rate', 'Crit Dmg', 'Dmg Up', 'Ign DEF', 'Cast Spd', 'Atk Spd', 'Max HP', 'Max MP', 'MP/s', 'DEF', 'MDEF', 'Move Spd', 'PvE Dmg', 'PvP Dmg', 'PvP Resist'];
const LOWER_IS_BETTER = new Set(['TTK']);
const MAX_BUILDS = COMPARE_MAX_BUILDS;
/** ผลเทียบแบ่งเป็นแท็บ (ไม่ต้องเลื่อนยาว) */
const VIEWS = ['monster', 'pvp', 'farm', 'gear', 'stats'] as const;

export function CompareBuilds({ build: bd, combat, plan }: { build: BuildPageData; combat: CombatData; plan: PlannerData }) {
  setImageMap(bd.images);
  const [ready, setReady] = useState(false);
  const [view, setView] = useHashTab(VIEWS, 'monster');
  const [hashCode, setHashCode] = useState('');
  useEffect(() => {
    Promise.resolve(useBuild.persist.rehydrate()).finally(() => setReady(true));
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (h) setHashCode(h);
  }, []);
  const b = useBuild();
  const [picks, setPicks] = useState<string[]>(['current', '']);
  const [pasted, setPasted] = useState<string[]>(['', '']);
  useEffect(() => { if (hashCode) setPicks((p) => [p[0] ?? 'current', 'hash', ...p.slice(2)]); }, [hashCode]);
  /** ปรับจำนวนช่อง 1–MAX_BUILDS (ช่องใหม่เลือกบิลด์ในคลังที่ยังไม่ถูกเลือกให้เอง) */
  const setCount = (n: number) => {
    const k = Math.min(MAX_BUILDS, Math.max(1, n));
    setPicks((p) => {
      if (k <= p.length) return p.slice(0, k);
      const used = new Set(p);
      const free = b.library.map((e) => `lib:${e.id}`).filter((v) => !used.has(v));
      return [...p, ...Array.from({ length: k - p.length }, (_, j) => free[j] ?? '')];
    });
    setPasted((p) => (k <= p.length ? p.slice(0, k) : [...p, ...Array(k - p.length).fill('')]));
  };
  const removeAt = (i: number) => { if (picks.length <= 1) return; setPicks(picks.filter((_, j) => j !== i)); setPasted(pasted.filter((_, j) => j !== i)); };
  const fillLibrary = () => { const lib = b.library.slice(0, MAX_BUILDS - 1).map((e) => `lib:${e.id}`); setPicks(['current', ...lib]); setPasted(Array(lib.length + 1).fill('')); };

  const data = useMemo<BuildData>(() => ({ items: bd.items as never, stones: combat.stones as never, pets: bd.pets, mounts: bd.mounts, titles: bd.titles, skills: bd.passiveSkills, buffFoods: bd.buffFoods, buffSkills: bd.buffSkills, ammo: bd.ammo }), [bd, combat.stones]);
  const options = [{ v: '', l: '— ไม่เลือก —' }, { v: 'current', l: `ตอนนี้: ${b.name}` }, ...(hashCode ? [{ v: 'hash', l: 'จากลิงก์ที่เปิดมา' }] : []), ...b.library.map((e) => ({ v: `lib:${e.id}`, l: `คลัง: ${e.name}` })), { v: 'paste', l: 'วางโค้ดเอง…' }];

  const builds = useMemo(() => picks.map((p, i): { w: WebBuild | null; err?: string } => {
    if (!p) return { w: null };
    if (p === 'current') return { w: webFromState(b) };
    const code = p === 'hash' ? hashCode : p === 'paste' ? pasted[i] : b.library.find((e) => `lib:${e.id}` === p)?.code ?? '';
    if (!code) return { w: null, err: p === 'paste' ? undefined : 'ไม่พบใน คลัง' };
    const r = decodeCode(code, bd.races);
    return r.ok ? { w: r.build } : { w: null, err: r.error };
  }), [picks, pasted, b, hashCode, bd.races]);

  const bosses = useMemo(() => combat.monsters.filter((m) => m.category === 'MiniBoss' || m.category === 'Boss'), [combat.monsters]);
  const results = useMemo(() => builds.map(({ w }) => {
    if (!w) return null;
    const st: BuildStats = statsOf(w, raceLookup(bd.races)(w.race), data);
    const perBoss = bosses.map((m) => { const t: Target = monsterTarget(m as never); return { m: m.name, ...dpsOf(w, st, plan.skills as SkillData[], t) }; });
    return { w, st, perBoss };
  }), [builds, bd.races, data, bosses, plan.skills]);
  const cols = results.map((r, i) => ({ r, i })).filter((x) => x.r);
  /** ช่องที่ i → ลำดับคอลัมน์ (ใช้สีประจำบิลด์ให้ตรงกันทุกการ์ด) · -1 = ยังไม่ได้เลือก */
  const colOf = picks.map((_, i) => cols.findIndex((c) => c.i === i));

  const row = (label: string, vals: (number | null)[], f: (v: number) => string = (v) => fmt(v, 1), icon?: React.ReactNode) => {
    const nums = vals.filter((v): v is number => v != null && Number.isFinite(v));
    const tie = nums.length > 1 && Math.max(...nums) - Math.min(...nums) < 1e-9;
    const best = nums.length > 1 && !tie ? (LOWER_IS_BETTER.has(label.split(' ')[0]) ? Math.min(...nums) : Math.max(...nums)) : null;
    return (
      <tr key={label} className="border-t border-rune ">
        <th className="py-1 pr-2 text-left text-xs font-normal text-faint break-words">{icon}{label}</th>
        {vals.map((v, j) => <td key={j} className={`text-right tabular-nums ${best != null && v === best ? 'font-bold text-ok' : ''}`}>{v == null || !Number.isFinite(v) ? '—' : f(v)}</td>)}
      </tr>
    );
  };

  return (
    <div className={`space-y-4 ${ready ? '' : 'opacity-60'}`}>
      <Card title="เลือกบิลด์ที่จะเทียบ" right={
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">จำนวน</span>
          <div className="flex items-center">
            <button type="button" aria-label="ลดจำนวนบิลด์" disabled={picks.length <= 1} onClick={() => setCount(picks.length - 1)} className="flex size-10 items-center justify-center border border-rune text-lg text-parchment hover:border-gem disabled:opacity-35">−</button>
            <select aria-label="จำนวนบิลด์ที่จะเทียบ" value={picks.length} onChange={(e) => setCount(Number(e.target.value))} className="h-10 border-y border-rune bg-panel-2 px-2 text-center font-display text-[17px] font-bold text-gem">
              {Array.from({ length: MAX_BUILDS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <button type="button" aria-label="เพิ่มจำนวนบิลด์" disabled={picks.length >= MAX_BUILDS} onClick={() => setCount(picks.length + 1)} className="flex size-10 items-center justify-center border border-rune text-lg text-parchment hover:border-gem disabled:opacity-35">+</button>
          </div>
          {b.library.length > 0 && <button type="button" onClick={fillLibrary} className="min-h-10 border border-gem/60 px-3 text-sm text-gem hover:bg-gem/10">ใส่ทั้งคลัง ({Math.min(b.library.length + 1, MAX_BUILDS)})</button>}
        </div>}>
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))' }}>
          {picks.map((pick, i) => {
            const ci = colOf[i];
            return (
              <div key={i} className="clip-oct-sm min-w-0 bg-panel-2/70 p-2.5" style={{ boxShadow: `inset 3px 0 0 ${ci >= 0 ? BUILD_COLORS[ci] : 'var(--color-rune)'}` }}>
                <div className="mb-1.5 flex items-center justify-between gap-2 pl-1">
                  <span className="flex items-center gap-1.5 text-xs text-faint"><Diamond size={8} color={ci >= 0 ? BUILD_COLORS[ci] : 'var(--color-faint)'} />บิลด์ที่ {i + 1}</span>
                  {picks.length > 1 && <button type="button" onClick={() => removeAt(i)} aria-label={`เอาบิลด์ที่ ${i + 1} ออก`} className="flex size-8 items-center justify-center text-faint hover:text-danger">✕</button>}
                </div>
                <select className={inp} value={pick} onChange={(e) => setPicks(picks.map((p, j) => (j === i ? e.target.value : p)))} aria-label={`บิลด์ที่ ${i + 1}`}>
                  {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
                {pick === 'paste' && <input className={`${inp} mt-1`} placeholder="วางโค้ด/ลิงก์" value={pasted[i] ?? ''} onChange={(e) => setPasted(pasted.map((p, j) => (j === i ? e.target.value.trim() : p)))} />}
                {builds[i]?.err && <p className="mt-1 text-xs text-danger">{builds[i].err}</p>}
                {builds[i]?.w && <p className="mt-1 pl-1 text-xs text-faint break-words"><ItemIcon name={builds[i].w!.race} size={16} className="mr-0.5 align-[-0.2em]" />{builds[i].w!.race} · <ItemIcon name={builds[i].w!.job} size={16} className="mr-0.5 align-[-0.2em]" />{builds[i].w!.job} · Lv.{builds[i].w!.level}</p>}
              </div>
            );
          })}
        </div>
      </Card>
      {cols.length === 0 ? <p className="text-sm text-faint">เลือกอย่างน้อย 1 บิลด์ — บันทึกบิลด์ลงคลังได้ที่หน้าจัดชุดตัวละคร</p> : (
        <>
          <Tabs label="ผลการเทียบ" value={view} onChange={setView} tabs={[
            { id: 'monster', label: 'ทดสอบกับมอน' }, { id: 'pvp', label: 'ดวล PvP' }, { id: 'farm', label: 'มอนแนะนำ' },
            { id: 'gear', label: 'ของที่ใส่' }, { id: 'stats', label: 'ตารางสเตตัส' },
          ]} />
          <div key={view} className="space-y-4 motion-safe:animate-[page-in_.25s_ease-out]">
            {(view === 'monster' || view === 'farm') && <CompareArena view={view} builds={cols.map((c) => ({ w: c.r!.w, st: c.r!.st }))} combat={combat} skills={plan.skills as SkillData[]} />}
            {view === 'pvp' && <PvpArena builds={cols.map((c) => ({ w: c.r!.w, st: c.r!.st }))} skills={plan.skills as SkillData[]} />}
            {view === 'gear' && <GearCompare builds={cols.map((c) => c.r!.w)} stats={cols.map((c) => c.r!.st)} />}
            {view === 'stats' && (
        <Card title="เทียบ">
          <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm" style={{ minWidth: `${180 + cols.length * 110}px` }}>
            <colgroup><col className="w-[180px]" />{cols.map((c) => <col key={c.i} />)}</colgroup>
            <thead><tr><th />{cols.map((c, j) => <th key={c.i} className="pb-1 text-right text-xs break-words"><Diamond size={7} color={BUILD_COLORS[j]} className="mr-1 inline" />{c.r!.w.name}</th>)}</tr></thead>
            <tbody>
              <tr><th colSpan={cols.length + 1} className="pt-2 text-left text-xs font-semibold">DPS (สกิลที่ลงไว้รวมกัน) / TTK (สกิลแรงสุด)</th></tr>
              {bosses.map((m, k) => row(`${m.name}`, cols.map((c) => c.r!.perBoss[k].total), (v) => fmt(v), <ItemIcon name={m.name} size={20} className="mr-1 align-middle" />))}
              {bosses.map((m, k) => row(`TTK ${m.name}`, cols.map((c) => c.r!.perBoss[k].ttk), (v) => fmtDuration(v)))}
              <tr><th colSpan={cols.length + 1} className="pt-2 text-left text-xs font-semibold">สเตตัส</th></tr>
              {KEYS.map((k) => row(k, cols.map((c) => c.r!.st.derived[k].value)))}
              {row('ปัญหาที่ตรวจพบ', cols.map((c) => c.r!.st.warnings.length), (v) => String(v))}
            </tbody>
          </table>
          </div>
          <p className="mt-2 text-xs text-faint">ตัวหนาสีเขียว = ดีที่สุดในแถว (TTK ยิ่งน้อยยิ่งดี) · DPS = สกิลโจมตีที่บิลด์นั้นลงไว้รวมกัน · TTK = ใช้สกิลแรงสุดอย่างเดียว · รวมบัฟที่เปิดในบิลด์และสกิลแฝง (Mastery) แล้ว · ไม่รวม Codex</p>
        </Card>
            )}
          </div>
        </>
      )}
      <WikiCredit sources={bosses.map((m) => m.source)} />
    </div>
  );
}

interface Cell { name: string; upgrade?: number; level?: number; stones: string[] }
function cellOf(w: WebBuild, id: string): Cell | null {
  if (id === 'Pet') return w.pet?.name ? { name: w.pet.name, level: w.pet.level, stones: [] } : null;
  if (id === 'Mount') return w.mount ? { name: w.mount, stones: [] } : null;
  const g = w.gear[id];
  return g?.item ? { name: g.item, upgrade: g.upgrade, stones: (g.stones ?? []).filter(Boolean) } : null;
}
const sig = (c: Cell | null) => (c ? `${c.name}|${c.upgrade ?? ''}|${c.level ?? ''}|${c.stones.join(',')}` : '');

/** ของที่ใส่ + หิน (Spirit Stone) ของแต่ละบิลด์ แถวละช่อง — แถวที่ต่างกันมีเพชรสีเขียวนำหน้า */
function GearCompare({ builds, stats }: { builds: WebBuild[]; stats: BuildStats[] }) {
  const [open, setOpen] = useState<DetailRef | null>(null);
  const rows = ALL_SLOTS.map((s) => ({ s, cells: builds.map((w) => cellOf(w, s.id)) })).filter((r) => r.cells.some(Boolean));
  const stoneCount = builds.map((w) => Object.values(w.gear).reduce((n, g) => n + (g.stones ?? []).filter(Boolean).length, 0));
  return (
    <>
    <Card title="ของที่ใส่ & หิน" right={<span className="text-xs text-faint">กดที่ของเพื่อดูสเตตัส · <Diamond size={8} color="var(--color-signal)" className="mr-1 inline" />= ช่องที่ต่างกัน</span>}>
      {rows.length === 0 ? <p className="text-sm text-faint">ยังไม่มีบิลด์ไหนใส่ของ</p> : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm" style={{ minWidth: `${150 + builds.length * 200}px` }}>
            <colgroup><col className="w-[120px] sm:w-[150px]" />{builds.map((_, i) => <col key={i} />)}</colgroup>
            <thead><tr><th />{builds.map((w, i) => <th key={i} className="pb-2 text-left align-top"><span className="block font-display text-[15px] font-bold break-words text-parchment-hi"><Diamond size={8} color={BUILD_COLORS[i]} className="mr-1.5 inline" />{w.name}</span><GearImageButton compact className="mt-1.5" pieces={imgPiecesFrom(stats[i].pieces)} buildName={w.name} /></th>)}</tr></thead>
            <tbody>
              {rows.map(({ s, cells }) => {
                const diff = builds.length > 1 && new Set(cells.map(sig)).size > 1;
                return (
                  <tr key={s.id} className={`border-t border-rune align-top ${diff ? 'bg-signal/[0.05]' : ''}`}>
                    <th className="py-2.5 pr-2 text-left text-[14px] font-normal text-bronze-hi">
                      {diff && <Diamond size={8} color="var(--color-signal)" className="mr-1.5 inline" />}{s.label}
                    </th>
                    {cells.map((c, i) => (
                      <td key={i} className="py-2.5 pr-3">
                        {c ? (
                          <button type="button" onClick={() => setOpen({ build: i, slot: s.id })} title="ดูสเตตัสของชิ้นนี้" className="-m-1.5 flex w-[calc(100%+12px)] min-w-0 flex-col gap-1.5 p-1.5 text-left transition hover:bg-panel-2 focus-visible:outline-2 focus-visible:outline-gem">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="flex size-9 shrink-0 items-center justify-center bg-card"><ItemIcon name={c.name} size={30} /></span>
                              <span className="min-w-0 break-words text-parchment">{c.name}</span>
                              {c.upgrade ? <span className="shrink-0 font-display text-[14px] font-bold text-signal">+{c.upgrade}</span> : null}<span aria-hidden className="ml-auto shrink-0 text-faint">›</span>
                              {c.level ? <span className="shrink-0 text-[14px] text-gem">Lv.{c.level}</span> : null}
                            </span>
                            {c.stones.length > 0 && (
                              <span className="flex flex-wrap gap-1 pl-11">
                                {c.stones.map((st, k) => <span key={k} className="clip-oct-sm flex items-center gap-1 bg-panel-2 px-1.5 py-0.5 text-[13px] text-muted"><ItemIcon name={st} size={16} />{st}</span>)}
                              </span>
                            )}
                          </button>
                        ) : <span className="text-faint">—</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t border-bronze-dim">
                <th className="py-2.5 text-left text-[14px] font-normal text-bronze-hi">หินที่ใส่รวม</th>
                {stoneCount.map((n, i) => <td key={i} className="py-2.5 font-display font-bold text-gem">{n} ก้อน</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Card>
    <BuffCompare builds={builds} stats={stats} />
    {open && <ItemDetail at={open} builds={builds} stats={stats} onClose={() => setOpen(null)} />}
    </>
  );
}
