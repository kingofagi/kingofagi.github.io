'use client';
/**
 * หน้า /b/#<code>: เปิดลิงก์ build ที่แชร์ → สรุปแบบอ่านง่าย
 * เผ่า/อาชีพ/เลเวลตัวใหญ่ · สเตตัสของแต่ละชิ้น · ตารางแต้มสเตตัส/สกิล · ฟาร์มที่ไหนดี · แผนต่อไป (ของ/สกิล/สเตตัส)
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { BuildPageData, CombatData, PlannerData } from '@/lib/data.ts';
import { useBuild } from '@/lib/build-store.ts';
import { applyWeb, decodeCode, newId, raceLookup } from '@/lib/build-io.ts';
import { statsOf, dpsOf } from '@/lib/build-eval.ts';
import type { BuildData } from '@/engine/build-stats.ts';
import type { WebBuild } from '@/engine/build-share.ts';
import { isAttackSkill, monsterTarget, type SkillData, type Target } from '@/engine/combat.ts';
import { DERIVED_KEYS } from '@/engine/stats.ts';
import { STAT_KEYS, type StatKey } from '@/engine/constants.ts';
import { statRequiredFor } from '@/engine/skills.ts';
import { skillPointsFromLevel, skillPointsTotal, skillPointsUsed } from '@/engine/skill-points.ts';
import { activeTh, FARM, nextFarmStops, nextGear, rankFarm, type FarmMonster } from '@/engine/farm-advice.ts';
import { Card, Unconfirmed, fmt } from '../ui.tsx';
import { WikiCredit, type Src } from '../WikiCredit.tsx';
import { IconNames, ItemIcon, setImageMap } from '../ItemIcon.tsx';
import { ALL_SLOTS } from './GearBoard.tsx';

const btn = 'inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium';
const DUMMY: Target = { kind: 'custom', name: 'หุ่นฝึก', def: 0, mdef: 0, hp: 1_000_000, defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };
const SLOT_TH = Object.fromEntries(ALL_SLOTS.map((s) => [s.id, s.label])) as Record<string, string>;
const SLOT_ORDER = ALL_SLOTS.map((s) => s.id);
/** ช่องหลักที่ควรมีของ (ไม่รวมแฟชั่น) */
const CORE_SLOTS = ['Main Hand', 'Off Hand', 'Head', 'Chest', 'Hands', 'Legs', 'Feet', 'Necklace', 'Bracelet'];
const fmtSec = (s: number | null) => (s == null ? '—' : s < 60 ? `${fmt(s, 1)} วิ` : `${fmt(s / 60, 1)} นาที`);

export function SharedBuild({ build: bd, combat, plan }: { build: BuildPageData; combat: CombatData; plan: PlannerData }) {
  setImageMap(bd.images);
  const router = useRouter();
  const [state, setState] = useState<{ w: WebBuild; warnings: string[]; code: string } | { error: string } | null>(null);
  useEffect(() => {
    Promise.resolve(useBuild.persist.rehydrate());
    const read = () => {
      const code = decodeURIComponent(location.hash.replace(/^#/, ''));
      if (!code) { setState({ error: 'ลิงก์ไม่มีโค้ดบิลด์' }); return; }
      const r = decodeCode(code, bd.races);
      setState(r.ok ? { w: r.build, warnings: r.warnings, code } : { error: r.error });
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [bd.races]);
  const data = useMemo<BuildData>(() => ({ items: bd.items as never, stones: combat.stones as never, pets: bd.pets, mounts: bd.mounts, titles: bd.titles, skills: bd.passiveSkills, buffFoods: bd.buffFoods, buffSkills: bd.buffSkills, ammo: bd.ammo }), [bd, combat.stones]);
  const ok = state && 'w' in state ? state : null;
  const race = useMemo(() => (ok ? raceLookup(bd.races)(ok.w.race) : null), [ok, bd.races]);
  const st = useMemo(() => (ok ? statsOf(ok.w, race, data) : null), [ok, race, data]);
  const mon = ok ? combat.monsters.find((m) => m.name === ok.w.target) : undefined;
  const dps = useMemo(() => (ok && st ? dpsOf(ok.w, st, plan.skills as SkillData[], mon ? monsterTarget(mon as never) : DUMMY) : null), [ok, st, plan.skills, mon]);
  const job = ok ? combat.jobs.find((j) => j.name === ok.w.job) : undefined;

  // ---------- แต้มสกิล ----------
  const skillTable = useMemo(() => {
    if (!ok || !st) return null;
    const mine = plan.skills.filter((s) => s.group !== 'Job' || s.job === ok.w.job);
    const { used, rows } = skillPointsUsed(ok.w.skillLevels, mine);
    const total = skillPointsTotal(ok.w.level, ok.w.skillRunes ?? 0);
    return {
      used, total, left: total - used,
      rows: rows.map((r) => {
        const s = mine.find((x) => x.name === r.name)!;
        const stat = s.scalingStat as StatKey | null;
        const need = statRequiredFor(r.level);
        return { ...r, group: s.group, stat, need, have: stat ? st.permanent[stat] : 0 };
      }).sort((a, b) => b.level - a.level),
    };
  }, [ok, st, plan.skills]);

  // ---------- ฟาร์ม (คำนวณ TTK ต่อมอนครั้งเดียวแล้ว cache) ----------
  const farm = useMemo(() => {
    if (!ok || !st) return null;
    const cache = new Map<string, number | null>();
    const ttkOf = (m: FarmMonster) => {
      if (!cache.has(m.name)) cache.set(m.name, dpsOf(ok.w, st, plan.skills as SkillData[], monsterTarget(m as never)).ttk);
      return cache.get(m.name)!;
    };
    const mons = combat.monsters as unknown as FarmMonster[];
    return { picks: rankFarm(ok.w.level, mons, ttkOf).slice(0, 4), next: nextFarmStops(ok.w.level, mons, ttkOf) };
  }, [ok, st, plan.skills, combat.monsters]);

  // ---------- ของชิ้นถัดไป + คำแนะนำ ----------
  const gearNext = useMemo(() => (ok && st ? nextGear(CORE_SLOTS.filter((s) => !(s === 'Off Hand' && /2H/.test(st.weaponType ?? ''))), Object.fromEntries(Object.entries(ok.w.gear).map(([k, v]) => [k, v.item])), bd.items as never, st.permanent) : []), [ok, st, bd.items]);
  const tips = useMemo(() => {
    if (!ok || !st || !skillTable) return [];
    const out: string[] = [];
    const prim = job?.primaryStat as StatKey | undefined;
    if (st.points.left > 0) out.push(`ยังเหลือแต้มสเตตัส ${st.points.left} แต้ม — ลง ${prim ?? 'สเตตัสหลัก'} ก่อน (สเตตัสหลักของ ${ok.w.job})`);
    if (prim && st.permanent[prim] < 99) out.push(`เลเวลละ 3 แต้ม — ลง ${prim} ต่อ: ตอนนี้ ${st.permanent[prim]} · อีก ~${Math.ceil((99 - st.permanent[prim]) / 3)} เลเวลถึงตัน 99 (ถ้าลงอย่างเดียว)`);
    if (skillTable.left > 0) out.push(`เหลือแต้มสกิล ${skillTable.left} แต้ม — อัป${dps?.best.name ? `สกิลแรงสุด (${dps.best.name.replace(/ Lv\.\d+$/, '')})` : 'สกิลโจมตีหลัก'} ก่อน แล้วค่อย Mastery ของอาวุธที่ถือ`);
    if (skillTable.left < 0) out.push(`ใช้แต้มสกิลเกิน ${-skillTable.left} แต้ม — ในเกมจะอัปไม่ได้ ต้องรอเลเวล/ใช้ Runestone`);
    for (const r of skillTable.rows) if (r.stat && r.have < r.need) out.push(`${r.name} Lv.${r.level} ต้องมี ${r.stat} ${r.need} — ขาดอีก ${r.need - r.have} แต้ม (~${Math.ceil((r.need - r.have) / 3)} เลเวล)`);
    const empty = CORE_SLOTS.filter((s) => !ok.w.gear[s] && !(s === 'Off Hand' && /2H/.test(st.weaponType ?? '')));
    if (empty.length) out.push(`ช่องที่ยังว่าง: ${empty.map((s) => SLOT_TH[s] ?? s).join(', ')} — ใส่ของอะไรก็ได้ก่อน ดีกว่าว่าง`);
    const wpn = ok.w.gear['Main Hand'];
    if (wpn && wpn.upgrade < 5) out.push(`ตีบวกอาวุธ (${wpn.item}) จาก +${wpn.upgrade} เป็น +5 ก่อนชิ้นอื่น — เพิ่มดาเมจตรงสุด`);
    const low = Object.entries(ok.w.gear).filter(([s, p]) => s !== 'Main Hand' && CORE_SLOTS.includes(s) && p.upgrade < 3);
    if (low.length >= 3) out.push(`เกราะ ${low.length} ชิ้นยังต่ำกว่า +3 — ตีถึง +3 ได้ HP/DEF เพิ่ม ช่วยฟาร์มมอนเลเวลสูงได้ปลอดภัยขึ้น`);
    for (const x of st.warnings.slice(0, 3)) out.push(x);
    return out.slice(0, 10);
  }, [ok, st, skillTable, job, dps]);

  if (!state) return <p className="text-sm text-faint">กำลังอ่านลิงก์…</p>;
  if ('error' in state) return <Card title="เปิดบิลด์ไม่ได้"><p className="text-sm text-danger">{state.error}</p><Link href="/build/" className="mt-2 inline-block text-sm text-gem underline">ไปหน้าจัดชุดตัวละคร</Link></Card>;
  const { w, warnings, code } = state;
  const gearList = Object.entries(w.gear).sort(([a], [b]) => SLOT_ORDER.indexOf(a) - SLOT_ORDER.indexOf(b));

  return (
    <div className="space-y-5">
      {/* ---------- หัว: ชื่อ + เผ่า/อาชีพ/เลเวล ตัวใหญ่ ---------- */}
      <Card title={<span className="text-lg break-words">{w.name}</span>}>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Big label="เผ่า" value={w.race} icon={w.race} />
          <Big label="อาชีพ" value={w.job} icon={w.job} sub={job?.primaryStat ? `สเตตัสหลัก ${job.primaryStat}` : undefined} />
          <Big label="เลเวล" value={`Lv.${w.level}`} />
        </div>
        <p className="mt-3 text-sm break-words text-muted">
          ของ {gearList.length} ชิ้น{w.pet ? ` · สัตว์เลี้ยง ${w.pet.name} Lv.${w.pet.level}` : ''}{w.mount ? ` · พาหนะ ${w.mount}` : ''}{w.title ? ` · ฉายา ${w.title}` : ''}
        </p>
        {st && st.buffs.length > 0 && <p className="mt-1 text-xs break-words text-gem">บัฟที่เปิด: {st.buffs.map((x) => x.name).join(' · ')}</p>}
        {warnings.map((x) => <p key={x} className="text-xs text-ember">{x}</p>)}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={`${btn} bg-gem text-[#071311]`} onClick={() => { if (confirm('ใช้บิลด์นี้แทนบิลด์ปัจจุบันของคุณ?')) { applyWeb(w); router.push('/build/'); } }}>ใช้บิลด์นี้</button>
          <button type="button" className={`${btn} border border-bronze-dim`} onClick={() => {
            const lib = useBuild.getState().library;
            if (lib.some((e) => e.code === code)) { alert('มีในคลังแล้ว'); return; }
            if (lib.length >= 50) { alert('คลังเต็ม (50)'); return; }
            useBuild.getState().setField('library', [{ id: newId(), name: w.name, code, savedAt: Date.now() }, ...lib]); alert('บันทึกลงคลังแล้ว');
          }}>บันทึกลงคลัง</button>
          <Link href={`/compare/#${encodeURIComponent(code)}`} className={`${btn} border border-bronze-dim`}>เทียบกับบิลด์ของฉัน</Link>
        </div>
      </Card>

      {/* ---------- ของใส่ + สเตตัสแต่ละชิ้น ---------- */}
      <Card title={`ของใส่ (${gearList.length} ชิ้น) · สเตตัสแต่ละชิ้น`}>
        {gearList.length === 0 ? <p className="text-sm text-faint">ไม่ได้ใส่ของ</p> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {gearList.map(([slot, p]) => {
              const piece = st?.pieces.find((x) => x.slot === slot);
              const it = bd.items.find((i) => i.name === p.item);
              return (
                <section key={slot} className="min-w-0 rounded-lg border border-bronze-dim bg-panel-2/60 p-3">
                  <div className="flex items-center gap-3">
                    <ItemIcon name={p.item} size={40} />
                    <div className="min-w-0">
                      <p className="text-xs text-bronze">{SLOT_TH[slot] ?? slot}{it?.tier ? ` · ${it.tier}` : ''}</p>
                      <h3 className="text-base font-semibold break-words text-parchment-hi">{p.item} <span className="text-gem">+{p.upgrade}</span></h3>
                    </div>
                  </div>
                  {piece && piece.stats.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-sm">
                      {piece.stats.map((s) => {
                        const pct = it?.stats.find((x) => x.stat === s.stat)?.isPercent ? '%' : '';
                        return <li key={s.stat} className="flex justify-between gap-2 border-b border-dashed border-rune py-0.5"><span className="min-w-0 break-words text-muted">{s.stat}</span><span className="text-gem tabular-nums">{s.shown > 0 ? '+' : ''}{fmt(s.shown, 2)}{pct}</span></li>;
                      })}
                    </ul>
                  )}
                  {it?.statRequirement && <p className="mt-1 text-xs text-faint">ต้องการ {it.statRequirement.stat} {it.statRequirement.value}</p>}
                  {p.stones.filter(Boolean).length > 0 && <p className="mt-1 flex flex-wrap items-center gap-x-1 text-xs break-words text-parchment">หิน: <IconNames names={p.stones.filter(Boolean)} iconPrefix="SS: " /></p>}
                  {p.identify && <p className="text-xs text-parchment">Identify: {p.identify.stat} +{fmt(p.identify.value, 2)}</p>}
                  {piece?.warnings.map((x) => <p key={x} className="text-xs text-ember">{x}</p>)}
                </section>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ---------- ตารางแต้มสเตตัส ---------- */}
        <Card title="ตารางแต้มสเตตัส">
          {st && (
            <table className="w-full text-sm tabular-nums">
              <thead><tr className="text-xs text-muted"><th className="px-1 py-1.5 text-left">สเตตัส</th><th className="px-1 text-right">เผ่า</th><th className="px-1 text-right">แจก</th><th className="px-1 text-right">ถาวร</th><th className="px-1 text-right">+ของ</th></tr></thead>
              <tbody>
                {STAT_KEYS.map((k) => (
                  <tr key={k} className={`border-t border-rune ${k === job?.primaryStat ? 'text-gem' : ''}`}>
                    <td className="px-1 py-1.5 font-semibold">{k}{k === job?.primaryStat ? ' ★' : ''}</td>
                    <td className="px-1 text-right">{race?.[k] ?? 0}</td><td className="px-1 text-right">{w.alloc[k]}</td>
                    <td className="px-1 text-right font-semibold">{st.permanent[k]}</td><td className="px-1 text-right">{st.bonusPoints[k] ? `+${fmt(st.bonusPoints[k], 1)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-bronze-dim text-xs"><td colSpan={5} className="px-1 pt-2">ใช้ {st.points.used} / {st.points.total} แต้ม · <span className={st.points.left < 0 ? 'text-danger' : 'text-gem'}>เหลือ {st.points.left}</span> (เลเวลละ 3 แต้ม · ★ = สเตตัสหลัก)</td></tr></tfoot>
            </table>
          )}
        </Card>

        {/* ---------- ตารางแต้มสกิล ---------- */}
        <Card title="ตารางแต้มสกิล">
          {skillTable && (skillTable.rows.length === 0 ? <p className="text-sm text-faint">ยังไม่ได้ลงสกิล · มี {skillTable.total} แต้ม</p> : (
            <table className="w-full table-fixed text-sm tabular-nums">
              <colgroup><col /><col className="w-10" /><col className="w-12" /><col className="w-[34%]" /></colgroup>
              <thead><tr className="text-xs text-muted"><th className="px-1 py-1.5 text-left">สกิล</th><th className="px-1 text-right">เลเวล</th><th className="px-1 text-right">แต้ม</th><th className="px-1 text-right">ต้องมี</th></tr></thead>
              <tbody>
                {skillTable.rows.map((r) => (
                  <tr key={r.name} className="border-t border-rune">
                    <td className="px-1 py-1.5 break-words">{r.name}</td>
                    <td className="px-1 text-right font-semibold">{r.level}</td>
                    <td className="px-1 text-right">{r.cost || 'ฟรี'}</td>
                    <td className={`px-1 text-right text-xs ${r.stat && r.have < r.need ? 'text-danger' : 'text-gem'}`}>{r.stat ? `${r.stat} ${r.need} ${r.have >= r.need ? '✓' : `(มี ${r.have})`}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-bronze-dim text-xs"><td colSpan={4} className="px-1 pt-2">ใช้ {skillTable.used} / {skillTable.total} แต้มสกิล · <span className={skillTable.left < 0 ? 'text-danger' : 'text-gem'}>เหลือ {skillTable.left}</span> · จากเลเวล {skillPointsFromLevel(w.level)}{w.skillRunes ? ` + Runestone ${w.skillRunes}` : ''}</td></tr></tfoot>
            </table>
          ))}
        </Card>
      </div>

      {/* ---------- ฟาร์มที่ไหนดี ---------- */}
      <Card title={`ฟาร์มที่ไหนดี (Lv.${w.level} กับของชุดนี้)`}>
        {!farm || farm.picks.length === 0 ? <p className="text-sm text-faint">ไม่พบมอนในช่วงเลเวลนี้ที่บิลด์นี้ตีเข้า — ลองลงสกิลโจมตี/ใส่อาวุธก่อน</p> : (
          <>
            <ol className="grid gap-3 md:grid-cols-2">
              {farm.picks.map((p, i) => (
                <li key={p.monster.name} className={`min-w-0 rounded-lg border p-3 ${i === 0 ? 'border-gem bg-gem-deep/20' : 'border-bronze-dim bg-panel-2/60'}`}>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-xl font-bold text-gem">{i + 1}</span>
                    <ItemIcon name={p.monster.name} size={36} />
                    <div className="min-w-0">
                      <h3 className="font-semibold break-words text-parchment-hi">{p.monster.name} <span className="text-xs text-muted">Lv.{p.monster.level}{p.monster.category === 'Elite' ? ' · Elite' : ''}</span></h3>
                      <p className="text-xs break-words text-muted">{p.monster.zone ?? '—'} · ออก{activeTh(p.monster.active)}</p>
                    </div>
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                    <Mini k="ตายใน" v={fmtSec(p.ttkSec)} /><Mini k="EXP/นาที" v={fmt(p.expPerMin, 0)} /><Mini k="Tria/นาที" v={fmt(p.triaPerMin, 0)} />
                  </dl>
                  {p.why.length > 0 && <p className={`mt-1.5 text-xs ${p.risky ? 'text-ember' : 'text-faint'}`}>{p.why.join(' · ')}</p>}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-faint">
              คิดจาก DPS สกิลแรงสุดของบิลด์นี้ต่อมอนแต่ละตัว (ธาตุ/ขนาด/เผ่า/ป้องกัน) + เดินหามอน ~{FARM.searchSec} วิ/ตัว · ดูมอนเลเวล {Math.max(1, w.level - FARM.below)}–{w.level + FARM.above} ·
              มอนเลเวลห่างจากเรามากอาจได้ EXP ลดลง <Unconfirmed /> · มอน “กลางวัน/กลางคืน” ออกตามเวลาในเกมเท่านั้น
            </p>
          </>
        )}
      </Card>

      {/* ---------- แผนต่อไป ---------- */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="เลเวลขึ้นแล้วไปฟาร์มตัวไหนต่อ">
          {!farm || farm.next.length === 0 ? <p className="text-sm text-faint">ไม่มีมอนเลเวลสูงกว่านี้ในข้อมูลวิกิแล้ว — ฟาร์มบอส/ทำของต่อ</p> : (
            <ul className="space-y-2 text-sm">
              {farm.next.map((n) => (
                <li key={n.monster.name} className="flex min-w-0 items-start gap-3 border-b border-rune pb-2">
                  <span className="clip-oct-sm shrink-0 bg-gem px-2 py-0.5 text-xs font-bold text-[#071311]">Lv.{n.atLevel}</span>
                  <span className="min-w-0 break-words">ไป <b className="text-parchment-hi">{n.monster.name}</b> (Lv.{n.monster.level}, {n.monster.zone ?? '—'}, ออก{activeTh(n.monster.active)}) · EXP {fmt(n.monster.exp)}/ตัว
                    <span className="block text-xs text-faint">ของชุดนี้ตายใน ~{fmtSec(n.ttkSec)}{n.ttkSec != null && n.ttkSec > FARM.maxTtkSec ? ' — ยังช้าไป ควรเปลี่ยนของ/ตีบวกก่อน' : ''}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="ควรทำอะไรต่อ">
          {tips.length === 0 ? <p className="text-sm text-gem">บิลด์นี้ลงแต้มครบ ไม่มีจุดที่ต้องแก้ด่วน</p> : (
            <ul className="list-disc space-y-1.5 pl-5 text-sm break-words">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
          {gearNext.length > 0 && (
            <>
              <h3 className="mt-4 mb-2 font-display text-[13px] font-bold text-bronze">ของชิ้นถัดไป</h3>
              <ul className="space-y-1.5 text-sm">
                {gearNext.map((g) => (
                  <li key={g.slot} className="min-w-0 border-b border-rune pb-1.5 break-words">
                    <span className="text-muted">{SLOT_TH[g.slot] ?? g.slot}:</span> {g.current ?? 'ว่าง'} → <b className="text-parchment-hi">{g.next.map((x) => x.name).join(' / ')}</b> <span className="text-xs text-faint">({g.next[0].tier})</span>
                    <span className={`block text-xs ${g.levelsAway === 0 ? 'text-ok' : 'text-faint'}`}>ต้องการ {g.stat} {g.need} — {g.levelsAway === 0 ? 'ใส่ได้แล้วตอนนี้' : `มี ${g.have} ขาด ${g.need - g.have} (~${g.levelsAway} เลเวลถ้าลง ${g.stat} อย่างเดียว)`}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      {/* ---------- สเตตัสรวม ---------- */}
      <Card title="สเตตัสรวม">
        {dps && <p className="mb-2 text-sm">DPS {mon ? `กับ ${mon.name}` : 'กับหุ่นฝึก'}: <b className="text-gem">{fmt(dps.total)}</b> · แรงสุด {dps.best.name} {fmt(dps.best.dps)}</p>}
        <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{DERIVED_KEYS.map((k) => (
          <div key={k} className="flex justify-between border-b border-dashed border-bronze-dim py-1 text-sm"><dt className="text-faint">{k}</dt><dd className="tabular-nums">{fmt(st?.derived[k].value, 2)}</dd></div>))}</dl>
      </Card>

      <WikiCredit sources={[
        ...Object.values(w.gear).map((p) => bd.items.find((i) => i.name === p.item)?.source),
        ...(farm?.picks ?? []).map((p) => combat.monsters.find((m) => m.name === p.monster.name)?.source),
        ...plan.skills.filter((s) => (w.skillLevels[s.name] ?? 0) > 0 && (isAttackSkill(s as SkillData) || s.type === 'Passive')).map((s) => s.source),
      ].filter(Boolean) as Src[]} />
    </div>
  );
}

function Big({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon?: string }) {
  return (
    <div className="clip-oct-sm flex min-w-0 flex-col items-center bg-panel-2 px-2 py-2.5 text-center">
      <span className="text-[12px] text-muted sm:text-xs">{label}</span>
      {icon && <ItemIcon name={icon} size={40} />}
      <span className="font-display text-[19px] leading-tight font-bold break-words text-parchment-hi sm:text-[28px]">{value}</span>
      {sub && <span className="text-[12px] text-gem sm:text-xs">{sub}</span>}
    </div>
  );
}
function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex min-w-0 flex-col rounded bg-obsidian/50 px-1 py-1">
      <dt className="text-[11px] text-muted">{k}</dt>
      <dd className="text-sm font-semibold break-words text-gem tabular-nums">{v}</dd>
    </div>
  );
}
