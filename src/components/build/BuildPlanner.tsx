'use client';
/**
 * หน้าจัดชุดตัวละคร (ธีมแฟนตาซี): หัวหน้า → กระดานช่องใส่ของ + แผงไอเท็มที่เลือก/สเตตัส → SKILL TOME
 * แตะช่อง = เลือก (แผงขวาเปลี่ยน) · ปุ่ม "เปลี่ยนของ" = เปิด PieceEditor
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { buildChecks, diffSummary } from '@/engine/build-share.ts';
import type { BuildStats } from '@/engine/build-stats.ts';
import { ShareCard, useShareActions } from './ShareCard.tsx';
import { attackerFromStats } from '@/engine/planner.ts';
import { ItemIcon, imageUrl, setImageMap } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { useBuild } from '@/lib/build-store.ts';
import { useCalc } from '@/lib/store.ts';
import type { BuildPageData, CombatData } from '@/lib/data.ts';
import { computeBuild, type BuildData } from '@/engine/build-stats.ts';
import { BuffPanel } from './BuffPanel.tsx';
import { calcPatchFromBuild } from '@/lib/build-to-calc.ts';
import { StatsSheet } from './StatsSheet.tsx';
import { CodexEditor } from '../CodexEditor.tsx';
import { STAT_KEYS } from '@/engine/constants.ts';
import { evaluate, HIT_WORDS, maxSkillLevel, monsterTarget, type Attacker, type SkillData, type Target } from '@/engine/combat.ts';
import { jobSkills } from '@/lib/resolve-action.ts';
import { GearBoard, ALL_SLOTS, slotViewFrom, art, type SlotDef } from './GearBoard.tsx';
import { PieceEditor } from './PieceEditor.tsx';
import { Card, IntInput, Unconfirmed, fmt, inputCls } from '../ui.tsx';
import { DamageCalc } from '../DamageCalc.tsx';
import { SKILL_POINTS } from '@/engine/constants.ts';
import { clampSkillLevel, skillCostsPoints, skillPointsFromLevel, skillPointsTotal, skillPointsUsed } from '@/engine/skill-points.ts';
import { Chip, Diamond, FrameCard, GemButton, OrnamentHeading, WarnRow, linkSecondaryCls } from '../fantasy.tsx';
import { WikiCredit, type Src } from '../WikiCredit.tsx';

const DUMMY: Target = { kind: 'custom', name: 'หุ่นฝึก', def: 0, mdef: 0, hp: 1_000_000, defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };

const WEAPON_TH: Record<string, string> = { Sword: 'ดาบ', Dagger: 'มีดสั้น', Blunt: 'กระบอง', Staff: 'คทา', Shooter: 'อาวุธยิง', Fist: 'หมัด' };

/** "Warrior · สายดาบโล่" จากอาวุธที่ใส่จริง */
function buildTitle(job: string, st: BuildStats, offIsShield: boolean): string {
  const w = st.weaponType;
  if (!w) return job;
  const kind = (t: string) => WEAPON_TH[t.replace(/^(1H|2H)\s*/, '')] ?? t;
  if (st.dualWield && st.offWeaponType) return `${job} · สาย${kind(w)}${kind(st.offWeaponType) === kind(w) ? 'คู่' : `+${kind(st.offWeaponType)}`}`;
  if (offIsShield) return `${job} · สาย${kind(w)}โล่`;
  return `${job} · สาย${kind(w)}${w.startsWith('2H') ? 'สองมือ' : 'มือเดียว'}`;
}

export function BuildPlanner({ data, combat, allSkills, rules }: { data: BuildPageData; combat: CombatData; allSkills: { name: string; group: string; scalingStat: string | null }[]; rules: Src[] }) {
  setImageMap(data.images);
  const [ready, setReady] = useState(false);
  useEffect(() => { Promise.resolve(useBuild.persist.rehydrate()).finally(() => setReady(true)); }, []);
  const b = useBuild();
  const [selected, setSelected] = useState('Main Hand');
  const [editing, setEditing] = useState<SlotDef | null>(null);
  const [toast, setToast] = useState('');
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (m: string) => { setToast(m); if (toastT.current) clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 3000); };
  const share = useShareActions(data.races, flash);
  // เครื่องคำนวณดาเมจละเอียด (รวมจากหน้าเดิม /damage/) — สร้างเมื่อเปิดเท่านั้น ประหยัด CPU
  const [calcOpen, setCalcOpen] = useState(false);
  useEffect(() => { if (location.hash === '#damage') setCalcOpen(true); }, []);

  const race = data.races.find((r) => r.name === b.race) ?? data.races[0];
  const raceStats = useMemo(() => Object.fromEntries(STAT_KEYS.map((k) => [k, race?.stats[k] ?? 0])) as Record<(typeof STAT_KEYS)[number], number>, [race]);
  const bd = useMemo<BuildData>(() => ({ items: data.items as never, stones: combat.stones as never, pets: data.pets, mounts: data.mounts, titles: data.titles, skills: data.passiveSkills, buffFoods: data.buffFoods, buffSkills: data.buffSkills }), [data, combat.stones]);
  const stats = useMemo(() => computeBuild({ race: raceStats, level: b.level, alloc: b.alloc, gear: b.gear, pet: b.pet, mount: b.mount || null, title: b.title || null, mountIgnoresCap: b.mountIgnoresCap, skillLevels: b.skillLevels, buffs: b.buffs, codex: b.codex }, bd), [raceStats, b.level, b.alloc, b.gear, b.pet, b.mount, b.title, b.mountIgnoresCap, b.skillLevels, b.buffs, b.codex, bd]);
  // สเตตัสแบบไม่มีบัฟ (ไว้โชว์ว่าบัฟเพิ่มอะไร) — คำนวณเพิ่มเฉพาะตอนเปิดบัฟ
  const hasBuffs = b.buffs.foods.length > 0 || Object.values(b.buffs.skills).some((v) => v.level > 0);
  const statsBase = useMemo(() => (hasBuffs ? computeBuild({ race: raceStats, level: b.level, alloc: b.alloc, gear: b.gear, pet: b.pet, mount: b.mount || null, title: b.title || null, mountIgnoresCap: b.mountIgnoresCap, skillLevels: b.skillLevels }, bd) : stats), [hasBuffs, stats, raceStats, b.level, b.alloc, b.gear, b.pet, b.mount, b.title, b.mountIgnoresCap, b.skillLevels, bd]);
  // จำนวนครั้งที่โดนจริง (ต่อสกิล: ลูก/ฟัน/ครั้ง) — ใช้คำนวณดาเมจรวมเมื่อโดนไม่ครบทุกลูก
  const [landed, setLanded] = useState<Record<string, number>>({});
  const attacker: Attacker = useMemo(() => attackerFromStats(stats), [stats]);
  const job = combat.jobs.find((j) => j.name === b.job);

  const skills = useMemo(() => jobSkills(combat.skills as (SkillData & { source: Src })[], b.job), [combat.skills, b.job]);
  const mon = combat.monsters.find((m) => m.name === b.target);
  const target = mon ? monsterTarget(mon as never) : DUMMY;
  const rows = useMemo(() => skills.map((s) => {
    // ยังไม่ลง = 0 (อัปสกิลใช้แต้มสกิล)
    const lv = Math.min(b.skillLevels[s.name] ?? 0, maxSkillLevel(s));
    const r = lv > 0 ? evaluate(attacker, target, { kind: 'skill', skill: s, level: lv }) : null;
    const st = s.scalingStat as (typeof STAT_KEYS)[number] | null;
    const need = lv * 3, have = st ? stats.permanent[st] : 0;
    return { s, lv, r, reqOk: !st || have >= need, need, have };
  }), [skills, b.skillLevels, attacker, target, stats.permanent]);

  // แต้มสกิล: นับสกิลโจมตีของอาชีพนี้ + passive (สกิลบัฟในแผงบัฟไม่นับ เพราะอาจเป็นบัฟจากเพื่อน)
  // สกิลบัฟ/ซัพพอร์ต/ติดตัว ของสายนี้ (General = ทุกสาย · Job = ตรงสาย หรือวิกิระบุว่าสายนี้ใช้ได้ด้วย)
  const support = useMemo(() => data.supportSkills.filter((s) => s.group !== 'Job' || s.job === b.job || new RegExp(`\\b${b.job}\\b`).test(s.description ?? ''))
    .sort((x, y) => Number(x.levels.length === 0) - Number(y.levels.length === 0) || Number(y.group === 'Job') - Number(x.group === 'Job') || x.name.localeCompare(y.name)), [data.supportSkills, b.job]);
  const costList = useMemo(() => [...skills.map((s) => ({ name: s.name, group: s.group, levels: s.levels })), ...support.map((s) => ({ name: s.name, group: s.group, levels: s.levels })), ...data.passiveSkills.map((s) => ({ name: s.name, group: s.group, levels: s.levels }))], [skills, support, data.passiveSkills]);
  const effLevels = b.skillLevels;
  const sp = useMemo(() => {
    const total = skillPointsTotal(b.level, b.skillRunes);
    const { used } = skillPointsUsed(effLevels, costList);
    return { total, used, left: total - used };
  }, [b.level, b.skillRunes, effLevels, costList]);
  const setSkill = (name: string, want: number) => {
    const c = costList.find((x) => x.name === name);
    const cur = effLevels[name] ?? 0;
    const v = clampSkillLevel(cur, want, sp.left, !!c && skillCostsPoints(c));
    if (v < want && want > cur) flash(sp.left <= 0 ? `แต้มสกิลไม่พอ (เหลือ ${Math.max(0, sp.left)}) — ลดสกิลอื่นหรือเพิ่มเลเวล` : `แต้มสกิลเหลือ ${sp.left} — ตั้งได้ถึง Lv.${v}`);
    if (v !== cur) b.setField('skillLevels', { ...b.skillLevels, [name]: v });
  };
  const pointsLeft = stats.points.left;
  const totalDps = rows.reduce((a, r) => a + (r.r?.supported ? r.r.dps : 0), 0);
  const checks = useMemo(() => buildChecks(stats, b.skillLevels, allSkills), [stats, b.skillLevels, allSkills]);
  // ส่วนต่างทุกครั้งที่แก้ build (สเปก 9)
  const prev = useRef<{ st: BuildStats; dps: number } | null>(null);
  const [diff, setDiff] = useState<string[]>([]);
  useEffect(() => {
    if (!ready) return;
    const cur = { st: stats, dps: totalDps };
    if (prev.current) { const d = diffSummary(prev.current, cur); if (d.length) setDiff(d); }
    prev.current = cur;
  }, [stats, totalDps, ready]);
  useEffect(() => { if (!diff.length) return; const t = setTimeout(() => setDiff([]), 4000); return () => clearTimeout(t); }, [diff]);
  const setAlloc = (k: (typeof STAT_KEYS)[number], v: number) => {
    const cur = b.alloc[k];
    let nv = Math.max(0, Math.min(Math.floor(v || 0), 99 - (raceStats[k] ?? 0)));
    if (nv > cur) nv = Math.min(nv, cur + Math.max(0, pointsLeft));
    b.setField('alloc', { ...b.alloc, [k]: nv });
  };
  const sendToCalc = () => {
    const c = useCalc.getState();
    c.set('job', b.job);
    c.set('fromBuild', true);
    c.patch('attacker', calcPatchFromBuild(stats, b.codex));
    setCalcOpen(true);
    requestAnimationFrame(() => document.getElementById('damage')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  // ---------- ช่องที่เลือก ----------
  const view = (id: string) => slotViewFrom(stats, id, b.gear, { pet: b.pet, mount: b.mount });
  const selDef = ALL_SLOTS.find((s) => s.id === selected) ?? ALL_SLOTS[0];
  const selView = view(selDef.id);
  const selPiece = stats.pieces.find((p) => p.slot === selDef.id);
  const offIsShield = !!b.gear['Off Hand'] && !stats.dualWield;
  const unequip = () => {
    if (selDef.id === 'Pet') b.setField('pet', null);
    else if (selDef.id === 'Mount') b.setField('mount', '');
    else b.setPiece(selDef.id, null);
    flash(`ถอด ${selDef.label} แล้ว`);
  };
  const selRows: { stat: string; value: string; range: string }[] = useMemo(() => {
    if (!selView) return [];
    if (selDef.id === 'Pet') {
      const p = data.pets.find((x) => x.name === b.pet?.name); const r = p?.bonusTable.find((x) => x.level === b.pet?.level);
      return p?.bonusStat ? [{ stat: p.bonusStat, value: r?.text ?? '—', range: `Lv.${b.pet?.level}` }] : [];
    }
    if (selDef.id === 'Mount') { const m = data.mounts.find((x) => x.name === b.mount); return [{ stat: 'Move Speed', value: m?.moveSpeed != null ? `+${m.moveSpeed}` : '—', range: '' }]; }
    if (!selPiece) return [];
    return selPiece.stats.map((s) => {
      const src = selPiece.item.stats.find((x) => x.stat === s.stat);
      const u = src?.isPercent ? '%' : '';
      return { stat: s.stat, value: `${s.shown > 0 ? '+' : ''}${fmt(s.shown, 2)}${u}`, range: src && src.min !== src.max ? `${fmt(src.min, 2)}–${fmt(src.max, 2)}${u}` : 'คงที่' };
    });
  }, [selView, selDef.id, selPiece, data.pets, data.mounts, b.pet, b.mount]);
  const selMeta = (() => {
    if (!selView) return '';
    if (selDef.id === 'Pet') return `สัตว์เลี้ยง · Lv.${b.pet?.level}`;
    if (selDef.id === 'Mount') return 'พาหนะ';
    const it = selPiece?.item;
    if (!it) return '';
    const hand = /2H|two/i.test(it.handType ?? '') ? 'สองมือ' : /1H|one/i.test(it.handType ?? '') ? 'มือเดียว' : '';
    return [it.tier, it.weaponType ? WEAPON_TH[it.weaponType] ?? it.weaponType : it.type, hand, it.statRequirement ? `ต้องการ ${it.statRequirement.stat} ${it.statRequirement.value}` : ''].filter(Boolean).join(' · ');
  })();
  const selIcon = selView ? imageUrl(selView.name, 96) ?? (selDef.art ? art(selDef.art) : null) : selDef.art ? art(selDef.art) : null;

  const sources: Src[] = [
    ...stats.pieces.map((p) => (p.item as unknown as { source: Src }).source), ...(race ? [race.source] : []),
    ...(b.pet ? [data.pets.find((p) => p.name === b.pet!.name)?.source] : []), ...(mon ? [mon.source] : []),
    ...rows.filter((r) => r.lv > 0).map((r) => r.s.source), ...support.filter((s) => (b.skillLevels[s.name] ?? 0) > 0).map((s) => s.source), ...(b.title ? [data.titleSource] : []),
  ].filter(Boolean) as Src[];

  return (
    <div className={ready ? '' : 'opacity-60'} aria-busy={!ready}>
      {/* ---------- หัวหน้า ---------- */}
      <section className="-mx-4 -mt-6 flex flex-col items-center gap-3 px-4 pt-10 pb-6 text-center md:-mx-[72px] md:px-[72px] md:pt-12"
        style={{ background: 'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(63,208,189,.10), transparent 70%)' }}>
        <OrnamentHeading>จัดชุดตัวละคร</OrnamentHeading>
        <div className="clip-hex max-w-full bg-bronze p-[2px]">
          <div className="clip-hex bg-panel px-8 py-2.5 sm:px-14">
            <h1 className="font-display text-[26px] leading-[1.3] font-bold tracking-[0.04em] text-parchment-hi sm:text-[40px]">
              {buildTitle(b.job, stats, offIsShield).split(' · ').map((part, i) => <span key={i}>{i > 0 && <span className="text-gem"> · </span>}{i === 0 && <ItemIcon name={b.job} size={32} className="mr-2 align-[-0.2em]" />}{part}</span>)}
            </h1>
          </div>
        </div>
        <p className="mt-2 max-w-[620px] text-[16px] text-muted sm:text-[17px]">ใส่ของทีละช่อง ดูค่าสเตตัสรวมได้ทันที แล้วแชร์เป็นลิงก์ให้เพื่อนในกิลด์เปิดดูบิลด์เดียวกัน</p>
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <Chip><ItemIcon name={b.job} size={20} />{b.job}{job?.role ? ` · ${job.role}` : ''}</Chip>
          {job?.primaryStat && <Chip>สเตตัสหลัก {job.primaryStat}</Chip>}
          <Chip>เผ่า <ItemIcon name={b.race} size={20} />{b.race}</Chip>
          <Chip>Lv.{b.level}</Chip>
          <Chip>แต้มสเตตัส {pointsLeft}/{stats.points.total}</Chip>
          <Chip>แต้มสกิล {sp.left}/{sp.total}</Chip>
        </div>
        <div className="mt-3 flex w-full flex-wrap justify-center gap-3">
          <GemButton onClick={sendToCalc} className="w-full sm:w-auto">คำนวณดาเมจละเอียด ↓</GemButton>
          <GemButton variant="secondary" onClick={share.copyLink}>คัดลอกลิงก์แชร์</GemButton>
          <span className="clip-hex inline-flex bg-bronze p-px"><Link href="/compare/" className={linkSecondaryCls()}>เทียบบิลด์</Link></span>
          <GemButton variant="secondary" onClick={share.saveLib}>บันทึกลงคลัง</GemButton>
          <GemButton variant="danger" onClick={() => confirm('ล้างบิลด์ทั้งหมด? (ของใส่ แต้ม สกิล บัฟ จะกลับเป็นค่าเริ่มต้น — บิลด์ในคลังไม่หาย)') && b.reset()}>ล้างบิลด์ทั้งหมด</GemButton>
        </div>
      </section>

      {/* ---------- ตรวจ build · คลัง (บนสุด) ---------- */}
      <div className="pt-6"><ShareCard races={data.races} checks={checks} flash={flash} /></div>

      {/* ---------- กระดาน + การ์ดแจกแต้ม | คอลัมน์ขวา ---------- */}
      <div className="flex flex-wrap items-start gap-8 pt-6 pb-16">
        <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-6">
          <GearBoard view={view} selected={selected} onPick={(s) => setSelected(s.id)} onOpen={(s) => { setSelected(s.id); setEditing(s); }} />
          <p className="-mt-3 text-center text-xs text-faint">แตะช่อง = ดูรายละเอียด · ดับเบิลคลิก/แตะสองครั้ง = เปลี่ยนของ</p>

          <Card title="ตัวละคร · แจกแต้มสเตตัส">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <L label="เผ่า"><IconSelect aria-label="เผ่า" value={race?.name ?? ''} onChange={(v) => b.setField('race', v)} options={data.races.map((r) => ({ value: r.name, label: r.name }))} /></L>
              <L label="สาย"><IconSelect aria-label="สาย" value={b.job} onChange={(v) => b.setField('job', v)} options={combat.jobs.map((j) => ({ value: j.name, label: j.name }))} /></L>
              <L label="เลเวล"><IntInput min={1} max={100} value={b.level} onChange={(v) => b.setField('level', v)} aria-label="เลเวลตัวละคร" /></L>
              <L label="ฉายา"><select className={inputCls} value={b.title} onChange={(e) => b.setField('title', e.target.value)}><option value="">— ไม่มี —</option>{data.titles.map((t) => <option key={t.name} value={t.name}>{t.name} ({t.bonus.map((x) => `${x.stat}+${x.value}`).join(' ')})</option>)}</select></L>
            </div>
            <div className="mt-5 flex items-center justify-between gap-2">
              <span className="font-display text-[12px] tracking-[0.25em] text-bronze">แจกแต้มสเตตัส</span>
              <span className={`clip-oct-sm px-3 py-1 text-xs font-semibold ${pointsLeft < 0 ? 'bg-[#c0392b] text-white' : 'bg-gem text-[#071311]'}`}>เหลือ {pointsLeft} แต้ม / {stats.points.total}</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STAT_KEYS.map((k) => (
                <div key={k} className="clip-oct-sm flex min-w-0 items-center gap-1.5 bg-panel-2 p-1.5">
                  <span className="w-10 shrink-0 pl-1 font-display text-sm font-bold text-parchment-hi">{k}</span>
                  <button type="button" className="clip-oct-sm size-11 shrink-0 bg-rune text-lg text-parchment hover:text-gem focus-visible:outline-2 focus-visible:outline-gem" onClick={() => setAlloc(k, b.alloc[k] - 1)} aria-label={`ลด ${k}`}>−</button>
                  <IntInput min={0} className={`${inputCls} px-1 text-center`} value={b.alloc[k]} onChange={(v) => setAlloc(k, v)} aria-label={`แต้ม ${k}`} />
                  <button type="button" className="clip-oct-sm size-11 shrink-0 bg-rune text-lg text-parchment hover:text-gem focus-visible:outline-2 focus-visible:outline-gem" onClick={() => setAlloc(k, b.alloc[k] + 1)} aria-label={`เพิ่ม ${k}`}>+</button>
                  <span className="w-14 shrink-0 pr-1 text-right text-xs text-muted tabular-nums" title="ถาวร (+ของใส่)">{stats.permanent[k]}{stats.bonusPoints[k] ? <span className="text-gem"> +{fmt(stats.bonusPoints[k], 1)}</span> : ''}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-[1_1_360px] flex-col gap-6">
          <FrameCard aria-live="polite" innerClassName="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-[12px] tracking-[0.2em] text-bronze">ช่องที่เลือก · {selDef.label}</span>
              {selView?.upgrade ? <span className="clip-oct-sm bg-gem px-2.5 py-0.5 font-display text-[13px] font-bold text-[#071311]">+{selView.upgrade}</span> : null}
            </div>
            {selView ? (
              <>
                <div className="flex items-center gap-4">
                  <span className="clip-oct size-[76px] flex-none bg-bronze p-[2px]">
                    <span className="clip-oct flex h-full w-full items-center justify-center bg-card">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {selIcon && <img src={selIcon} alt="" referrerPolicy="no-referrer" className="h-[86%] w-[86%] object-contain" />}
                    </span>
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <h2 className="font-display text-[22px] leading-tight font-bold break-words text-parchment-hi sm:text-[24px]">{selView.name}</h2>
                    <span className="text-[13px] text-muted">{selMeta}</span>
                  </div>
                </div>
                {selRows.length > 0 && (
                  <dl className="flex flex-col border-t border-bronze-dim">
                    {selRows.map((r) => (
                      <div key={r.stat} className="flex items-center gap-2.5 border-b border-rune py-2 text-sm">
                        <Diamond size={7} color="var(--color-bronze)" />
                        <dt className="min-w-0 flex-1 break-words">{r.stat}</dt>
                        <dd className="text-right text-gem tabular-nums">{r.value}{r.range && <span className="ml-1.5 text-xs text-faint">({r.range})</span>}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {selPiece?.warnings.length ? <ul className="space-y-1.5">{selPiece.warnings.map((w) => <WarnRow key={w}>{w}</WarnRow>)}</ul> : null}
                {selPiece && <span className="text-xs text-faint">ค่าที่ใส่ไว้ (ช่วงสุ่มจากวิกิ ก่อนตีบวก)</span>}
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <h2 className="font-display text-[24px] font-bold text-parchment-hi">ช่องว่าง</h2>
                <p className="text-muted">เลือกของสำหรับช่อง{selDef.label}จากรายการในวิกิ แล้วสเตตัสรวมจะอัปเดตทันที</p>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <GemButton size="sm" onClick={() => setEditing(selDef)}>{selView ? 'เปลี่ยนของ' : 'เลือกของ'}</GemButton>
              {selView && <GemButton variant="secondary" size="sm" onClick={unequip}>ถอดออก</GemButton>}
            </div>
          </FrameCard>

          <StatsSheet stats={stats} base={statsBase} race={b.race} codex={b.codex} />

        </aside>
      </div>

      {/* ---------- แต้มสกิล + สกิล + passive ---------- */}
      <section id="skills" className="-mx-4 border-t border-bronze-dim bg-night px-4 pt-12 pb-16 md:-mx-[72px] md:px-[72px]">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <OrnamentHeading>ตำราสกิล</OrnamentHeading>
          <h2 className="font-display text-[26px] font-bold text-parchment-hi sm:text-[32px]">สกิลของ {b.job}</h2>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid items-start gap-5 md:grid-cols-2">
              <Card title="แต้มสกิล" right={<span className={`clip-oct-sm px-3 py-1 text-xs font-semibold ${sp.left < 0 ? 'bg-[#c0392b] text-white' : 'bg-gem text-[#071311]'}`}>เหลือ {sp.left} / {sp.total}</span>}>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1 text-sm"><span className="text-xs text-muted">จากเลเวล {b.level}</span>
                    <span className="flex min-h-11 items-center font-semibold text-parchment-hi">{skillPointsFromLevel(b.level)} แต้ม</span></div>
                  <L label={`Runestone (0–${SKILL_POINTS.runestoneMax})`}><IntInput min={0} max={SKILL_POINTS.runestoneMax} value={b.skillRunes} onChange={(v) => b.setField('skillRunes', v)} aria-label="จำนวน Skill Point Runestone" /></L>
                </div>
                <p className="mt-2 text-[12px] text-faint">เลเวลอัปได้ 2 แต้ม (Lv.1 = 0 · Lv.15 = 28) · อัปสกิล 1 เลเวล = ใช้ 1 แต้ม (อ่านหนังสือสกิล 1 เล่ม) · ใช้ไป {sp.used} แต้ม · สกิลติดตัวอาชีพ/สกิลปีกไม่ใช้แต้ม · สกิลบัฟในแผงบัฟไม่นับ</p>
                {sp.left < 0 && <p className="mt-1 text-xs text-danger">ใช้แต้มสกิลเกิน {-sp.left} แต้ม — ลดสกิลลงหรือเพิ่มเลเวล/Runestone</p>}
              </Card>
            <label className="flex w-full flex-col gap-1 text-left text-sm"><span className="text-xs text-muted">เป้าหมาย (ใช้คำนวณดาเมจสกิล)</span>
              <IconSelect aria-label="เป้าหมาย" value={b.target} onChange={(v) => b.setField('target', v)} options={[{ value: '__dummy', label: 'หุ่นฝึก (ไม่มีป้องกัน, ธาตุ Neutral)', icon: null }, ...combat.monsters.map((m) => ({ value: m.name, label: m.name, sub: `(Lv.${m.level ?? '?'})` }))]} />
            </label>
          </div>
            <h3 className="font-display text-[13px] tracking-[0.25em] text-bronze">สกิลโจมตี</h3>
            <p className="-mt-3 text-xs text-faint">แสดงทุกสกิลที่ {b.job} อัปได้ — เลือกเองว่าจะลงสกิลไหน (เริ่มที่ “ไม่ลง”) แต้มสกิลจะลดตามเลเวลที่เลือก</p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-5">
              {rows.map(({ s, lv, r, reqOk, need, have }) => {
                const maxHits = r?.hits ?? 1;
                const hw = HIT_WORDS[r?.hitUnit ?? 'hit'];
                const n = Math.min(maxHits, Math.max(1, landed[s.name] ?? maxHits));
                const setN = (v: number) => setLanded((m) => ({ ...m, [s.name]: Math.min(maxHits, Math.max(1, Math.floor(v) || 1)) }));
                return (
                  <SkillCard key={s.name} name={s.name} tag={`${s.element ?? '—'} · ${s.scalingStat ?? '—'}`}
                    level={lv} levels={s.levels.map((l) => l.level)} onLevel={(v) => setSkill(s.name, v)} plusBlocked={sp.left <= 0}>
                    {lv > 0 && !reqOk && <p className="text-xs text-danger">ต้องมี {s.scalingStat} {need} (แต้มถาวร) — มี {have}</p>}
                    {r?.supported && (
                      <>
                        <dl className="grid grid-cols-2 gap-2">
                          <Num label={`ต่อ 1 ${hw.one}`} v={r.perHit.avg} hint={`${fmt(r.perHit.min)}–${fmt(r.perHit.max)}`} />
                          <Num label={`คริ ต่อ 1 ${hw.one}`} v={r.perHit.crit} />
                        </dl>
                        {maxHits > 1 && (
                          <div className="flex flex-col gap-1.5">
                            <span className="text-xs text-muted">{hw.ask} (จาก {hw.short(maxHits)})</span>
                            <div className="flex items-center gap-1.5">
                              <button type="button" className={stepBtn} disabled={n <= 1} onClick={() => setN(n - 1)} aria-label={`ลดจำนวนที่โดน ${s.name}`}>−</button>
                              <IntInput min={1} max={maxHits} className={`${inputCls} px-1 text-center`} value={n} onChange={setN} aria-label={`จำนวนที่โดน ${s.name}`} />
                              <button type="button" className={stepBtn} disabled={n >= maxHits} onClick={() => setN(n + 1)} aria-label={`เพิ่มจำนวนที่โดน ${s.name}`}>+</button>
                              <button type="button" className={`${stepBtn} w-auto px-3 text-xs`} disabled={n === maxHits} onClick={() => setN(maxHits)}>ครบ</button>
                            </div>
                          </div>
                        )}
                        <dl className="grid grid-cols-2 gap-2">
                          <Num label={maxHits > 1 ? `รวม ${hw.short(n)} (เฉลี่ยรวมคริ)` : 'ต่อการร่าย (เฉลี่ยรวมคริ)'} v={r.perHit.expected * n} strong />
                          <Num label="DPS" v={r.dps} />
                        </dl>
                        {maxHits > 1 && <p className="text-[11px] text-faint">ทั้งการร่าย ({hw.count(maxHits)}) ≈ {fmt(r.perCast)} · ตามตัวเลือก “% ต่อ 1 ครั้งที่โดน”</p>}
                      </>
                    )}
                  </SkillCard>
                );
              })}
            </div>
            <h3 className="mt-4 font-display text-[13px] tracking-[0.25em] text-bronze">สกิลบัฟ · ฮีล · ซัพพอร์ต</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-5">
              {support.map((s) => {
                const innate = s.levels.length === 0;
                const lv = innate ? 0 : Math.min(b.skillLevels[s.name] ?? 0, s.levels.length ? Math.max(...s.levels.map((l) => l.level)) : 0);
                const row = s.levels.find((l) => l.level === lv) ?? s.levels[0];
                const st = s.scalingStat as (typeof STAT_KEYS)[number] | null;
                const need = lv * 3, have = st ? stats.permanent[st] : 0;
                const fx = row ? [...Object.entries(row.extra).map(([k, v]) => `${k} ${typeof v === 'number' ? fmt(v, 2) : v}`), row.cooldown != null ? `CD ${row.cooldown} วิ` : '', row.mpCost != null ? `MP ${row.mpCost}` : ''].filter(Boolean) : [];
                return innate ? (
                  <SkillCard key={s.name} name={s.name} tag={`ติดตัวอาชีพ · ${s.scalingStat ?? '—'}`} level={0} levels={[]} onLevel={() => {}} fixed="ได้ตอนเลือกอาชีพ · ไม่ใช้แต้ม" />
                ) : (
                  <SkillCard key={s.name} name={s.name} tag={`${s.group === 'Job' ? b.job : 'ทุกสาย'} · ${s.scalingStat ?? '—'}`}
                    level={lv} levels={s.levels.map((l) => l.level)} onLevel={(v) => setSkill(s.name, v)} plusBlocked={sp.left <= 0}>
                    {lv > 0 && st && have < need && <p className="text-xs text-danger">ต้องมี {st} {need} (แต้มถาวร) — มี {have}</p>}
                    {fx.length > 0 && <p className="text-xs break-words text-muted"><span className="text-gem">{lv > 0 ? `Lv.${lv}: ` : 'ตัวอย่าง Lv.1: '}</span>{fx.join(' · ')}</p>}
                  </SkillCard>
                );
              })}
            </div>
            <p className="text-xs text-faint">เลือกอัปสกิลไหนก็ได้ตามแต้มที่มี · ผลบัฟต่อสเตตัส (Bless, Battle Cry ฯลฯ) เปิดใช้ได้ที่แผงบัฟในส่วนคำนวณดาเมจ</p>

            <h3 className="mt-4 font-display text-[13px] tracking-[0.25em] text-bronze">สกิลแฝง (Passive)</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-5">
              {data.passiveSkills.map((s) => {
                const lv = b.skillLevels[s.name] ?? 0;
                const info = stats.passives.find((p) => p.name === s.name);
                const st = s.scalingStat as (typeof STAT_KEYS)[number] | null;
                const need = lv * 3, have = st ? stats.permanent[st] : 0;
                return (
                  <SkillCard key={s.name} name={s.name} tag={`${s.weaponRequired ? `ถือ ${s.weaponRequired}` : 'ทุกอาวุธ'} · ${s.scalingStat ?? '—'}`}
                    level={lv} levels={s.levels.map((l) => l.level)} onLevel={(v) => setSkill(s.name, v)} plusBlocked={sp.left <= 0}>
                    {lv > 0 && st && have < need && <p className="text-xs text-danger">ต้องมี {st} {need} (แต้มถาวร) — มี {have}</p>}
                    {info && <p className={`flex items-start gap-2 text-sm ${info.active ? 'text-gem' : 'text-faint'}`}><Diamond size={8} color={info.active ? 'var(--color-gem)' : 'var(--color-faint)'} className="mt-1.5" />{info.active ? 'ทำงาน: ' : `ไม่ทำงาน (${info.reason}): `}{info.effects.join(', ')}</p>}
                  </SkillCard>
                );
              })}
            </div>
            <p className="text-xs text-faint">ค่า “Damage” ของ Mastery คิดเป็น Dmg Up % (วิกิไม่ระบุหน่วย) <Unconfirmed /> · ถือคู่ได้ Mastery ของทั้ง 2 มือ</p>
        </div>
      </section>

      {/* ---------- คำนวณดาเมจละเอียด (รวมจากหน้า /damage/ เดิม) ---------- */}
      <section id="damage" className="scroll-mt-4 pt-12">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <OrnamentHeading>เครื่องคำนวณ</OrnamentHeading>
          <h2 className="font-display text-[24px] font-bold text-parchment-hi sm:text-[28px]">คำนวณดาเมจละเอียด</h2>
          <p className="max-w-[620px] text-sm text-muted">บัฟอาหาร/สกิลบัฟ/โคเด็กซ์ · ใช้สเตตัสจากบิลด์นี้อัตโนมัติ · แจกแจงทุกขั้น, TTK, สกิลดีที่สุดต่อเป้า, เป้าแบบกำหนดเอง/ผู้เล่น</p>
        </div>
        {/* บัฟ + Codex มีผลกับสเตตัสทั้งหน้า → แสดงตลอด แม้ยังไม่เปิดเครื่องคำนวณ */}
        <div className="mb-6 grid items-start gap-6 lg:grid-cols-2">
          <BuffPanel foods={data.buffFoods} skills={data.buffSkills} buffs={b.buffs} stats={stats} onChange={(v) => b.setField('buffs', v)} />
          <div id="codex" className="scroll-mt-24">
            <Card title="โคเด็กซ์ (Codex)" right={<span className="text-xs text-faint">ดาเมจ + สเตตัสจากสมุดมอน</span>}>
              <CodexEditor value={b.codex} onChange={(c) => b.setField('codex', c)} />
              <p className="mt-3 text-[12px] text-faint">โบนัสดาเมจ (all/เผ่า/ขนาด) รวมเป็นตัวคูณเดียวกับเป้าที่ตรง <Unconfirmed /> · โบนัสสเตตัสบวกเข้าสเตตัสด้านบนแล้ว · ค่านี้ผูกกับบัญชี ไม่หายตอนล้างบิลด์</p>
            </Card>
          </div>
        </div>
        {calcOpen ? <DamageCalc data={combat} build={data} rules={rules} embedded />
          : <div className="flex justify-center"><GemButton onClick={() => setCalcOpen(true)}>เปิดเครื่องคำนวณดาเมจ</GemButton></div>}
      </section>

      <div className="pt-8"><WikiCredit sources={sources} /></div>

      {(diff.length > 0 || toast) && (
        <div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3">
          <div className="clip-oct-sm max-w-full bg-panel-2/95 px-5 py-2.5 text-center text-sm text-parchment shadow-lg">
            {toast ? <span className="text-gem">{toast}</span> : diff.map((d) => <span key={d} className={`mx-1.5 inline-block ${/\+/.test(d) ? 'text-gem' : 'text-danger'}`}>{d}</span>)}
          </div>
        </div>
      )}

      <PieceEditor slot={editing} data={data} stones={combat.stones}
        piece={editing ? b.gear[editing.id] : undefined} pet={b.pet} mount={b.mount}
        onPiece={(p) => editing && b.setPiece(editing.id, p)} onPet={(p) => b.setField('pet', p)} onMount={(m) => b.setField('mount', m)} onClose={() => setEditing(null)} />
    </div>
  );
}

/** การ์ดสกิล: กรอบ bronze-dim 1px 2 ชั้น + วงรูน 44px */
const stepBtn = 'clip-oct-sm size-11 shrink-0 bg-rune text-lg text-parchment hover:text-gem disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-gem';
function SkillCard({ name, tag, level, levels, onLevel, plusBlocked, fixed, children }: { name: string; tag: string; level: number; levels: number[]; onLevel: (v: number) => void; plusBlocked?: boolean; fixed?: string; children?: React.ReactNode }) {
  const icon = imageUrl(name, 96);
  const maxLv = levels.length ? Math.max(...levels) : 0;
  return (
    <article className="clip-oct bg-bronze-dim p-px">
      <div className="clip-oct flex h-full flex-col gap-3 bg-panel p-5">
        <div className="flex items-center gap-3">
          <span className="relative flex size-11 flex-none items-center justify-center">
            <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden className="absolute inset-0">
              <circle cx="22" cy="22" r="20" stroke="#c08a52" strokeWidth="1" /><circle cx="22" cy="22" r="15" stroke="#3fd0bd" strokeWidth="1" strokeDasharray="2 3" />
              {!icon && <path d="M15 29 29 15M26 14h4v4M17 25l2 2M14 30l2-2" stroke="#3fd0bd" strokeWidth="1.6" strokeLinecap="round" />}
            </svg>
            {icon && <ItemIcon name={name} size={24} className="relative rounded-full" />}
          </span>
          <div className="flex min-w-0 flex-col">
            <h3 className="font-display text-[18px] leading-tight font-bold break-words text-parchment-hi">{name}</h3>
            <span className="text-[12px] text-gem">{tag}</span>
          </div>
        </div>
        {fixed ? <p className="clip-oct-sm bg-panel-2 px-3 py-2.5 text-center text-sm text-gem">{fixed}</p> : <div className="flex items-center gap-1.5">
          <button type="button" className={stepBtn} disabled={level <= 0} onClick={() => onLevel(level - 1)} aria-label={`ลดเลเวล ${name}`}>−</button>
          <select className={`${inputCls} px-1 text-center`} value={level} onChange={(e) => onLevel(Number(e.target.value))} aria-label={`เลเวล ${name}`}>
            <option value={0}>ไม่ลง</option>
            {levels.map((l) => <option key={l} value={l}>Lv.{l}</option>)}
          </select>
          <button type="button" className={stepBtn} disabled={level >= maxLv || plusBlocked} onClick={() => onLevel(level + 1)} aria-label={`เพิ่มเลเวล ${name}`} title={plusBlocked ? 'แต้มสกิลหมด' : undefined}>+</button>
        </div>}
        {children}
      </div>
    </article>
  );
}
function Num({ label, v, hint, strong }: { label: string; v: number; hint?: string; strong?: boolean }) {
  return (
    <div className={`clip-oct-sm flex min-w-0 flex-col px-2.5 py-1.5 ${strong ? 'bg-gem-deep/40' : 'bg-panel-2'}`}>
      <dt className="text-[11px] leading-tight break-words text-muted">{label}</dt>
      <dd className={`font-display font-bold break-all tabular-nums ${strong ? 'text-[19px] text-gem-hi' : 'text-[17px] text-gem'}`}>{fmt(v)}</dd>
      {hint && <span className="text-[10px] text-faint tabular-nums">{hint}</span>}
    </div>
  );
}
function L({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1 text-sm"><span className="text-xs text-muted">{label}</span>{children}</label>;
}
const round = (v: number) => Math.round(v * 100) / 100;
