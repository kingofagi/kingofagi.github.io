'use client';
/**
 * หน้าเทียบบิลด์ — ส่วน "สนามทดสอบ"
 * 1) สรุปจุดต่าง (ใครแรงกว่ากับเป้านี้ / สเตตัสที่ต่างมากสุด)
 * 2) ทดสอบดาเมจกับมอนที่เลือก: ทุกสกิลที่ลงไว้ + ตีปกติ, DPS, ดาเมจต่อครั้ง, ตีกี่ทีตาย, TTK
 * 3) มอนแนะนำให้ฟาร์มของแต่ละบิลด์ (EXP ต่อ HP ที่ต้องตีจริง) + มอนที่ทุกบิลด์ฟาร์มด้วยกันได้
 */
import { useEffect, useMemo, useState } from 'react';
import type { BuildStats } from '@/engine/build-stats.ts';
import type { WebBuild } from '@/engine/build-share.ts';
import { damageFactor, farmTable, monsterTarget, type FarmProfile, type MonsterData, type SkillData } from '@/engine/combat.ts';
import type { DerivedKey } from '@/engine/stats.ts';
import type { CombatData } from '@/lib/data.ts';
import { skillRowsOf, type SkillRow } from '@/lib/build-eval.ts';
import { attackerFromStats } from '@/engine/planner.ts';
import { Card, fmt, fmtDuration, NumberField } from '../ui.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { Diamond } from '../fantasy.tsx';

export interface ArenaBuild { w: WebBuild; st: BuildStats }
type Monster = CombatData['monsters'][number];

/** สีประจำบิลด์ (คอลัมน์ 1/2/3) */
export const BUILD_COLORS = ['var(--color-gem)', 'var(--color-bronze-hi)', '#b9a3ff', '#ff8fa3', '#7fc8ff', '#ffd36a', '#9be37a', '#ff9f5a', '#e58bff', '#c9d1d9'];
const TARGET_KEY = 'portal-compare-target-v1';
const CAT_LABEL: Record<string, string> = { Normal: 'Normal', Elite: 'Elite', MiniBoss: 'Mini Boss', Boss: 'Boss' };
const DIFF_KEYS: DerivedKey[] = ['P.ATK', 'M.ATK', 'DEF', 'MDEF', 'Max HP', 'Crit Rate', 'Crit Dmg', 'Dmg Up', 'Ign DEF', 'Atk Spd', 'Cast Spd', 'PvE Dmg'];

const pctDiff = (v: number, base: number) => (base > 0 ? ((v - base) / base) * 100 : 0);
const signed = (p: number) => `${p > 0 ? '+' : p < 0 ? '−' : '±'}${fmt(Math.abs(p), Math.abs(p) < 10 ? 1 : 0)}%`;

function BuildTag({ i, name }: { i: number; name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Diamond size={9} color={BUILD_COLORS[i]} />
      <span className="min-w-0 truncate font-display text-[15px] font-bold text-parchment-hi">{name}</span>
    </span>
  );
}

export function CompareArena({ builds, combat, skills, view = 'monster' }: { builds: ArenaBuild[]; combat: CombatData; skills: SkillData[]; view?: 'monster' | 'farm' }) {
  const monsters = useMemo(() => [...combat.monsters].sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name)), [combat.monsters]);
  const [targetName, setTargetName] = useState('');
  useEffect(() => {
    let saved = '';
    try { saved = localStorage.getItem(TARGET_KEY) ?? ''; } catch { /* ไม่มี storage */ }
    setTargetName(monsters.some((m) => m.name === saved) ? saved : (monsters.find((m) => m.category === 'MiniBoss') ?? monsters[0])?.name ?? '');
  }, [monsters]);
  const pickTarget = (n: string) => { setTargetName(n); try { localStorage.setItem(TARGET_KEY, n); } catch { /* ไม่มี storage */ } };
  const mon = monsters.find((m) => m.name === targetName) ?? null;
  const target = useMemo(() => (mon ? monsterTarget(mon as never) : null), [mon]);

  const rows = useMemo(() => (target ? builds.map((b) => skillRowsOf(b.w, b.st, skills, target)) : []), [builds, skills, target]);
  const bestOf = (r: SkillRow[]) => r[0] ?? null;
  const bestDps = rows.map((r) => bestOf(r)?.result.dps ?? 0);
  const topDps = Math.max(0, ...bestDps);
  const quick = useMemo(() => monsters.filter((m) => m.category === 'MiniBoss' || m.category === 'Boss' || m.category === 'Elite'), [monsters]);

  if (!builds.length) return null;
  if (view === 'farm') return <FarmCompare builds={builds} rows={rows} monsters={monsters} />;
  return (
    <>
      {target && mon && <Summary builds={builds} rows={rows} mon={mon} />}

      <Card title="ทดสอบดาเมจกับมอน" right={<span className="text-xs text-faint">ใช้สกิลที่แต่ละบิลด์ลงไว้ · รวมบัฟที่เปิดในบิลด์</span>}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
          <div className="min-w-0 lg:w-80 lg:shrink-0">
            <IconSelect aria-label="เลือกมอนที่จะทดสอบ" value={targetName} onChange={pickTarget} size={28}
              options={monsters.map((m) => ({ value: m.name, label: m.name, sub: `Lv.${m.level ?? '?'} · ${CAT_LABEL[m.category] ?? m.category}` }))} />
            <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
              {quick.map((m) => (
                <button key={m.name} type="button" onClick={() => pickTarget(m.name)} title={m.name}
                  className={`clip-oct-sm flex min-h-9 shrink-0 items-center gap-1 px-2 text-xs ${m.name === targetName ? 'bg-gem text-[#071311]' : 'bg-panel-2 text-muted hover:text-gem'}`}>
                  <ItemIcon name={m.name} size={18} />{m.name}
                </button>
              ))}
            </div>
          </div>
          {mon && target && (
            <dl className="grid min-w-0 flex-1 grid-cols-3 gap-2 text-sm sm:grid-cols-6">
              {([['เลเวล', `${mon.level ?? '?'}`], ['HP', fmt(mon.maxHp)], ['เผ่า', mon.race ?? '—'], ['ขนาด', mon.size ?? '—'], ['ธาตุ', target.defenceElement], ['DEF / MDEF', `${fmt(target.def)} / ${fmt(target.mdef)}`]] as const).map(([k, v]) => (
                <div key={k} className="clip-oct-sm min-w-0 bg-panel-2 px-2.5 py-2">
                  <dt className="text-[12px] text-faint">{k}</dt>
                  <dd className="truncate font-semibold text-parchment-hi" title={v}>{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {target && (
          <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 300px), 1fr))` }}>
            {builds.map((b, i) => {
              const r = rows[i] ?? [];
              const best = bestOf(r);
              const perCast = best?.result.perCast ?? 0;
              const hitsToKill = perCast > 0 ? Math.ceil(target.hp / perCast) : null;
              const top = Math.max(1, ...rows.flat().map((x) => x.result.dps));
              const rel = i > 0 && bestDps[0] > 0 ? pctDiff(bestDps[i], bestDps[0]) : null;
              const isTop = builds.length > 1 && bestDps[i] === topDps && topDps > 0;
              return (
                <section key={i} className="clip-oct-sm flex min-w-0 flex-col gap-3 bg-panel-2/70 p-3.5" style={{ boxShadow: `inset 0 3px 0 ${BUILD_COLORS[i]}` }}>
                  <div className="flex items-center justify-between gap-2">
                    <BuildTag i={i} name={b.w.name} />
                    {isTop ? <span className="shrink-0 bg-gem px-1.5 py-px text-[12px] font-bold text-[#071311]">แรงสุด</span>
                      : rel != null ? <span className={`shrink-0 text-[13px] font-semibold ${rel >= 0 ? 'text-gem' : 'text-danger'}`}>{signed(rel)} เทียบบิลด์ 1</span> : null}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Big label="DPS สูงสุด" value={fmt(best?.result.dps ?? 0)} />
                    <Big label="ตีกี่ทีตาย" value={hitsToKill == null ? '—' : fmt(hitsToKill)} />
                    <Big label="TTK" value={fmtDuration(best?.result.ttkSec ?? null)} />
                  </div>
                  {best && <p className="text-[13px] text-muted">สกิลหลัก <b className="text-parchment">{best.name}{best.level ? ` Lv.${best.level}` : ''}</b> · {best.result.damageType === 'magic' ? 'เวท' : 'กายภาพ'} ธาตุ {best.result.element} · ต่อครั้ง ~{fmt(perCast)}</p>}
                  <ul className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-1">
                    {r.map((x) => (
                      <li key={x.name} className="min-w-0">
                        <div className="flex items-baseline justify-between gap-2 text-[13px]">
                          <span className="flex min-w-0 items-center gap-1.5 truncate text-parchment">{x.skill ? <ItemIcon name={x.name} size={18} /> : null}{x.name}{x.level ? <span className="text-faint"> Lv.{x.level}</span> : null}</span>
                          <span className="shrink-0 tabular-nums text-muted">{fmt(x.result.dps)}<span className="text-faint">/s</span></span>
                        </div>
                        <div className="mt-0.5 h-1.5 bg-rune"><div className="h-full" style={{ width: `${Math.max(1.5, (x.result.dps / top) * 100)}%`, background: BUILD_COLORS[i] }} /></div>
                      </li>
                    ))}
                  </ul>
                  {r.length <= 1 && <p className="text-xs text-faint">บิลด์นี้ยังไม่ได้ลงสกิลโจมตี — ใช้ตีปกติ</p>}
                </section>
              );
            })}
          </div>
        )}
        <p className="mt-3 text-xs text-faint">TTK / ตีกี่ทีตาย คิดจากสกิลหลัก (DPS สูงสุด) ใช้อย่างเดียว · ดาเมจเป็นค่าเฉลี่ยรวมโอกาสคริ · หลอดเทียบกับค่าสูงสุดของทุกบิลด์</p>
      </Card>
    </>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 bg-obsidian/50 px-2 py-1.5">
      <div className="text-[12px] text-faint">{label}</div>
      <div className="font-display text-[16px] leading-tight font-bold break-words text-parchment-hi tabular-nums sm:text-[19px]">{value}</div>
    </div>
  );
}

/** สรุปจุดต่างอัตโนมัติ */
function Summary({ builds, rows, mon }: { builds: ArenaBuild[]; rows: SkillRow[][]; mon: Monster }) {
  if (builds.length < 2) return null;
  const dps = rows.map((r) => r[0]?.result.dps ?? 0);
  const order = dps.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
  const [w1, w2] = order;
  const lead = w2.v > 0 ? pctDiff(w1.v, w2.v) : null;
  const statDiffs = DIFF_KEYS.map((k) => {
    const vals = builds.map((b) => b.st.derived[k].value);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    return { k, vals, rel: hi > 0 ? (hi - lo) / Math.max(Math.abs(hi), 1) : 0, hiIdx: vals.indexOf(hi) };
  }).filter((d) => d.rel > 0.001).sort((a, b) => b.rel - a.rel).slice(0, 4);
  const elems = builds.map((_, i) => rows[i]?.[0]?.result.element ?? '—');
  const tough = builds.map((b) => attackerFromStats(b.st).maxHp);
  const tankIdx = tough.indexOf(Math.max(...tough));

  return (
    <Card title="สรุปจุดต่าง">
      <ul className="grid gap-2 text-[15px] md:grid-cols-2">
        <li className="clip-oct-sm flex items-start gap-2 bg-panel-2 px-3 py-2.5">
          <Diamond size={9} color={BUILD_COLORS[w1.i]} className="mt-1.5" />
          <span>กับ <b className="text-parchment-hi">{mon.name}</b>: <b style={{ color: BUILD_COLORS[w1.i] }}>{builds[w1.i].w.name}</b> {lead == null ? 'ตีได้ฝ่ายเดียว' : lead < 0.5 ? 'แรงพอๆ กับบิลด์อื่น' : <>แรงกว่าอันดับถัดไป <b className="text-gem">{signed(lead)}</b></>}</span>
        </li>
        <li className="clip-oct-sm flex items-start gap-2 bg-panel-2 px-3 py-2.5">
          <Diamond size={9} color={BUILD_COLORS[tankIdx]} className="mt-1.5" />
          <span>อึดสุด (Max HP): <b style={{ color: BUILD_COLORS[tankIdx] }}>{builds[tankIdx].w.name}</b> {fmt(tough[tankIdx])} HP</span>
        </li>
        {new Set(elems).size > 1 && (
          <li className="clip-oct-sm flex items-start gap-2 bg-panel-2 px-3 py-2.5 md:col-span-2">
            <Diamond size={9} color="var(--color-ember)" className="mt-1.5" />
            <span>ธาตุสกิลหลักต่างกัน: {builds.map((b, i) => <span key={i} className="mr-2"><b style={{ color: BUILD_COLORS[i] }}>{b.w.name}</b> {elems[i]}</span>)} — เทียบมอนธาตุ {mon.defenceElement ?? 'Neutral'}</span>
          </li>
        )}
        {statDiffs.map((d) => (
          <li key={d.k} className="flex items-center gap-2 border-b border-rune/70 px-1 py-1.5 text-[14px]">
            <span className="w-20 shrink-0 text-bronze-hi">{d.k}</span>
            <span className="flex min-w-0 flex-wrap gap-x-3">{d.vals.map((v, i) => <span key={i} className={`tabular-nums ${i === d.hiIdx ? 'font-bold' : 'text-muted'}`} style={i === d.hiIdx ? { color: BUILD_COLORS[i] } : undefined}>{fmt(v, 1)}</span>)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** มอนแนะนำให้ฟาร์ม (EXP ต่อ HP ที่ต้องตีจริง) ของแต่ละบิลด์ */
function FarmCompare({ builds, rows, monsters }: { builds: ArenaBuild[]; rows: SkillRow[][]; monsters: Monster[] }) {
  const lvls = builds.map((b) => b.w.level || 1);
  const [lo, setLo] = useState(() => Math.max(1, Math.min(...lvls) - 15));
  const [hi, setHi] = useState(() => Math.max(...lvls) + 5);
  const [onlyNormal, setOnlyNormal] = useState(true);
  const pool = useMemo(() => monsters.filter((m) => m.exp != null && (m.level == null || (m.level >= Math.min(lo, hi) && m.level <= Math.max(lo, hi))) && (!onlyNormal || m.category === 'Normal' || m.category === 'Elite')), [monsters, lo, hi, onlyNormal]);

  const lists = useMemo(() => builds.map((b, i) => {
    const a = attackerFromStats(b.st);
    const best = rows[i]?.[0]?.result;
    const p: FarmProfile = { damageType: best?.damageType === 'magic' ? 'magic' : 'physical', element: best?.element ?? 'Neutral', ignDef: a.ignDef, weaponType: a.weaponType, stones: a.stones, codexPct: 0, codex: a.codex ?? null, pveDmg: a.pveDmg };
    return farmTable(pool as MonsterData[], p).filter((r) => r.expPerEffHp != null).slice(0, 6).map((r) => ({ ...r, factor: damageFactor(p, r.monster) }));
  }), [builds, rows, pool]);
  const common = builds.length > 1 ? lists.reduce<Set<string>>((acc, l, i) => { const s = new Set(l.map((r) => r.monster.name)); return i === 0 ? s : new Set([...acc].filter((n) => s.has(n))); }, new Set()) : new Set<string>();

  return (
    <Card title="มอนแนะนำให้ฟาร์ม" right={<span className="text-xs text-faint">เรียงตาม EXP ต่อ HP ที่ต้องตีจริง (หลังธาตุ/ขนาด/ป้องกัน)</span>}>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-28"><NumberField label="เลเวลมอนต่ำสุด" value={lo} onChange={setLo} min={1} max={999} step={1} /></div>
        <div className="w-28"><NumberField label="สูงสุด" value={hi} onChange={setHi} min={1} max={999} step={1} /></div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={onlyNormal} onChange={(e) => setOnlyNormal(e.target.checked)} className="size-4 accent-[var(--color-gem)]" />
          เฉพาะมอนทั่วไป + Elite (ไม่รวมบอส)
        </label>
      </div>
      {common.size > 0 && (
        <p className="mb-3 flex flex-wrap items-center gap-1.5 bg-ok-bg px-3 py-2 text-sm text-parchment">
          <Diamond size={8} />ทุกบิลด์ฟาร์มด้วยกันได้ดี: {[...common].map((n) => <span key={n} className="flex items-center gap-1 font-semibold text-gem"><ItemIcon name={n} size={18} />{n}</span>)}
        </p>
      )}
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 300px), 1fr))` }}>
        {builds.map((b, i) => (
          <section key={i} className="min-w-0">
            <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-bronze-dim pb-1.5">
              <BuildTag i={i} name={b.w.name} />
              <span className="shrink-0 text-[12px] text-faint">{rows[i]?.[0]?.name ?? '—'} · {rows[i]?.[0]?.result.element ?? ''}</span>
            </div>
            {lists[i].length === 0 ? <p className="py-3 text-sm text-faint">ไม่มีมอนในช่วงเลเวลนี้</p> : (
              <ol className="flex flex-col">
                {lists[i].map((r, k) => (
                  <li key={r.monster.name} className={`flex items-center gap-2 border-b border-rune/60 py-1.5 ${common.has(r.monster.name) ? 'bg-gem/[0.05]' : ''}`}>
                    <span className={`w-5 shrink-0 text-center font-display text-[15px] font-bold ${k < 3 ? 'text-bronze-hi' : 'text-faint'}`}>{k + 1}</span>
                    <ItemIcon name={r.monster.name} size={28} fallback="·" />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate text-sm text-parchment">{r.monster.name} <span className="text-faint">Lv.{r.monster.level ?? '?'}</span></div>
                      <div className="truncate text-[12px] text-faint">{r.monster.zone ?? '—'} · ดาเมจเข้า {fmt(r.factor * 100)}%</div>
                    </div>
                    <span className="shrink-0 text-right text-[13px] tabular-nums text-muted" title="EXP ต่อ HP ที่ต้องตีจริง ×1000">{fmt((r.expPerEffHp ?? 0) * 1000, 1)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
      <p className="mt-3 text-xs text-faint">ตัวเลขขวา = EXP ต่อ HP จริง ×1000 (ยิ่งมากยิ่งคุ้ม) · ใช้ประเภทดาเมจและธาตุของสกิลหลักของแต่ละบิลด์ · ดูตารางเต็มได้ที่หน้าฟาร์ม</p>
    </Card>
  );
}
