'use client';
/** M6: Gear Planner (สเปก 8) — ชุดของ, จำลองตีบวก, Transmute, Identify Advisor, Spirit Stone Advisor */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useBuild, type GearSet } from '@/lib/build-store.ts';
import type { BuildPageData, CombatData, GearData, PlannerData } from '@/lib/data.ts';
import { computeBuild, stoneCategoryFor, type BuildData, type PieceInput } from '@/engine/build-stats.ts';
import { isAttackSkill, monsterTarget, type SkillData, type Target } from '@/engine/combat.ts';
import { STAT_KEYS, type TransmuteForm } from '@/engine/constants.ts';
import { score, attackerFromStats, type PlanContext } from '@/engine/planner.ts';
import { baseFromUpgraded, transmute, upgradedValue, stoneSlots } from '@/engine/gear.ts';
import { simulateUpgrade, breakdown, identifyOdds, identifyExpected, rarityOfIdentify, type UpStone } from '@/engine/gear-advisor.ts';
import type { StatBlock } from '@/engine/stats.ts';
import { Card, Segmented, Toggle, Unconfirmed, fmt } from '../ui.tsx';
import { Tabs, useHashTab } from '../Tabs.tsx';
import { WikiCredit, type Src } from '../WikiCredit.tsx';
import { ItemIcon, setImageMap } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';

const inp = 'min-h-10 min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm tabular-nums ';
const btn = 'min-h-10 rounded-lg px-3 text-sm font-medium';
const DUMMY: Target = { kind: 'custom', name: 'หุ่นฝึก', def: 0, mdef: 0, hp: 1_000_000, defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };
const pctTxt = (x: number) => `${fmt(x * 100, x < 0.01 ? 2 : 1)}%`;

export function GearPlanner({ build: bd, combat, plan, gear: gd }: { build: BuildPageData; combat: CombatData; plan: PlannerData; gear: GearData }) {
  setImageMap(bd.images);
  const [ready, setReady] = useState(false);
  useEffect(() => { Promise.resolve(useBuild.persist.rehydrate()).finally(() => setReady(true)); }, []);
  const b = useBuild();
  const [tab, setTab] = useHashTab(['sets', 'upgrade', 'transmute', 'identify', 'stones'] as const, 'sets');

  const race = bd.races.find((r) => r.name === b.race) ?? bd.races[0];
  const raceStats = useMemo(() => Object.fromEntries(STAT_KEYS.map((k) => [k, race?.stats[k] ?? 0])) as StatBlock, [race]);
  const data = useMemo<BuildData>(() => ({ items: bd.items as never, stones: combat.stones as never, pets: bd.pets, mounts: bd.mounts, titles: bd.titles, skills: bd.passiveSkills, buffFoods: bd.buffFoods, buffSkills: bd.buffSkills }), [bd, combat.stones]);
  const attackSkills = useMemo(() => (plan.skills as SkillData[]).filter((s) => isAttackSkill(s) && (s.group !== 'Job' || s.job === b.job)), [plan.skills, b.job]);
  const mon = combat.monsters.find((m) => m.name === b.target);
  const target = useMemo(() => (mon ? monsterTarget(mon as never) : DUMMY), [mon]);
  const focus = useMemo(() => {
    const learned = attackSkills.filter((s) => (b.skillLevels[s.name] ?? 0) > 0).map((s) => ({ skill: s, level: b.skillLevels[s.name], weight: 1 }));
    return learned.length ? learned : attackSkills.slice(0, 1).map((s) => ({ skill: s, level: s.levels.at(-1)?.level ?? 1, weight: 1 }));
  }, [attackSkills, b.skillLevels]);
  const ctxFor = (gear: Record<string, PieceInput>, extra: Partial<{ pet: GearSet['pet']; mount: string; title: string }> = {}, tgt: Target = target): PlanContext => ({
    build: { race: raceStats, gear, pet: extra.pet !== undefined ? extra.pet : b.pet, mount: (extra.mount ?? b.mount) || null, title: (extra.title ?? b.title) || null, mountIgnoresCap: b.mountIgnoresCap, skillLevels: b.skillLevels },
    data, target: tgt, goal: 'dps', focus,
  });
  const scoreGear = (gear: Record<string, PieceInput>, extra?: Parameters<typeof ctxFor>[1], tgt?: Target) => score(ctxFor(gear, extra, tgt), b.alloc, b.level);
  const baseScore = useMemo(() => scoreGear(b.gear), [b.gear, b.alloc, b.level, focus, target, raceStats, data, b.pet, b.mount, b.title]); // eslint-disable-line react-hooks/exhaustive-deps
  const focusTxt = focus.map((f) => `${f.skill.name} Lv.${f.level}`).join(', ');

  return (
    <div className={`grid items-start gap-5 lg:grid-cols-[minmax(280px,320px)_minmax(0,1fr)] ${ready ? '' : 'opacity-60'}`}>
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[92px]">
      <section className="clip-oct p-[2px]" style={{ background: 'linear-gradient(160deg, var(--color-bronze), var(--color-leather) 45%, var(--color-gem-deep))' }}>
        <div className="clip-oct bg-panel p-5">
          <p className="text-xs text-muted">DPS ตอนนี้</p>
          <p className="font-display text-[40px] leading-tight font-bold text-gem tabular-nums drop-shadow-[0_0_14px_color-mix(in_srgb,var(--color-gem)_35%,transparent)]">{fmt(baseScore)}</p>
          <p className="mt-1 text-sm text-muted">ของใส่ {Object.keys(b.gear).length} ชิ้น · คิดจาก {focusTxt || 'โจมตีปกติ'}</p>
          <label className="mt-3 block text-sm"><span className="text-xs text-muted">เป้า</span>
            <IconSelect aria-label="เป้า" className="mt-1" value={b.target} onChange={(v) => b.setField('target', v)}
              options={[{ value: '__dummy', label: 'หุ่นฝึก (ไม่มีป้องกัน)', icon: null }, ...combat.monsters.map((m) => ({ value: m.name, label: m.name, sub: `(Lv.${m.level ?? '?'})` }))]} /></label>
          <Link href="/build/" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-gem hover:underline">แก้บิลด์ในหน้าจัดชุดตัวละคร →</Link>
        </div>
      </section>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
      <Tabs label="เครื่องมือตีบวก" value={tab} onChange={setTab} tabs={[
        { id: 'sets', label: 'ชุดของ' }, { id: 'upgrade', label: 'ตีบวก' }, { id: 'transmute', label: 'Transmute' },
        { id: 'identify', label: 'Identify' }, { id: 'stones', label: 'หิน' }]} />
      <div key={tab} className="flex flex-col gap-4 motion-safe:animate-[page-in_.25s_ease-out]">

      {tab === 'sets' && <SetsTab bd={bd} data={data} scoreGear={scoreGear} raceStats={raceStats} />}
      {tab === 'upgrade' && <UpgradeTab gd={gd} bd={bd} scoreGear={scoreGear} baseScore={baseScore} />}
      {tab === 'transmute' && <TransmuteTab gd={gd} bd={bd} scoreGear={scoreGear} baseScore={baseScore} data={data} raceStats={raceStats} />}
      {tab === 'identify' && <IdentifyTab gd={gd} bd={bd} scoreGear={scoreGear} baseScore={baseScore} />}
      {tab === 'stones' && <StonesTab gd={gd} combat={combat} scoreGear={scoreGear} />}
      </div>

      <WikiCredit sources={[gd.upgrade.source, gd.transmute.source, gd.identify.source, gd.abyss.source, ...Object.values(b.gear).map((p) => (bd.items.find((i) => i.name === p.item)?.source)).filter(Boolean) as Src[]]} />
      </div>
    </div>
  );
}

type ScoreGear = (gear: Record<string, PieceInput>, extra?: Partial<{ pet: GearSet['pet']; mount: string; title: string }>, tgt?: Target) => number;

/* ---------- ชุดของ ---------- */
function SetsTab({ bd, data, scoreGear, raceStats }: { bd: BuildPageData; data: BuildData; scoreGear: ScoreGear; raceStats: StatBlock }) {
  const b = useBuild();
  const [name, setName] = useState('');
  const names = Object.keys(b.presets);
  const rows = useMemo(() => [{ n: '(ตอนนี้)', s: { gear: b.gear, pet: b.pet, mount: b.mount, title: b.title, savedAt: 0 } as GearSet }, ...names.map((n) => ({ n, s: b.presets[n] }))].map(({ n, s }) => {
    const st = computeBuild({ race: raceStats, level: b.level, alloc: b.alloc, gear: s.gear, pet: s.pet, mount: s.mount || null, title: s.title || null, mountIgnoresCap: b.mountIgnoresCap, skillLevels: b.skillLevels, buffs: b.buffs, codex: b.codex }, data);
    return { n, s, st, dps: scoreGear(s.gear, { pet: s.pet, mount: s.mount, title: s.title }) };
  }), [b.presets, b.gear, b.pet, b.mount, b.title, b.alloc, b.level, b.buffs, raceStats, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const KEYS = ['M.ATK', 'P.ATK', 'Crit Rate', 'Max HP', 'DEF', 'MDEF', 'Move Spd', 'PvE Dmg', 'PvP Resist'] as const;
  const save = () => {
    const n = name.trim().slice(0, 40);
    if (!n) return;
    if (b.presets[n] && !confirm(`ทับชุด "${n}"?`)) return;
    if (!b.presets[n] && names.length >= 20) { alert('บันทึกได้สูงสุด 20 ชุด'); return; }
    b.setField('presets', { ...b.presets, [n]: { gear: structuredClone(b.gear), pet: b.pet, mount: b.mount, title: b.title, savedAt: Date.now() } });
    setName('');
  };
  return (
    <Card title="ชุดของที่บันทึกไว้">
      <div className="flex flex-wrap gap-2">
        <input className={`${inp} flex-1`} list="preset-names" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อชุด เช่น ตีบอส" />
        <datalist id="preset-names">{['ฟาร์ม', 'ตีบอส', 'PvP', 'ขุดแร่', 'วิ่งไว'].map((x) => <option key={x} value={x} />)}</datalist>
        <button type="button" className={`${btn} bg-gem text-[#071311] disabled:opacity-50`} disabled={!name.trim()} onClick={save}>บันทึกชุดปัจจุบัน</button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-faint"><tr><th className="py-1">ชุด</th><th className="text-right">DPS</th>{KEYS.map((k) => <th key={k} className="text-right">{k}</th>)}<th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="border-t border-rune ">
                <td className="py-1.5 font-medium break-words">{r.n}<span className="block text-[12px] font-normal text-faint">{Object.keys(r.s.gear).length} ชิ้น</span></td>
                <td className="text-right font-semibold tabular-nums">{fmt(r.dps)}</td>
                {KEYS.map((k) => <td key={k} className="text-right tabular-nums">{fmt(r.st.derived[k].value, 1)}</td>)}
                <td className="text-right">{r.n !== '(ตอนนี้)' && (
                  <span className="inline-flex gap-1">
                    <button type="button" className="min-h-9 rounded-md px-2 text-xs text-gem" onClick={() => { if (confirm(`ใส่ชุด "${r.n}" แทนของตอนนี้?`)) { b.setField('gear', structuredClone(r.s.gear)); b.setField('pet', r.s.pet); b.setField('mount', r.s.mount); b.setField('title', r.s.title); } }}>ใส่</button>
                    <button type="button" className="min-h-9 rounded-md px-2 text-xs text-danger" onClick={() => { if (confirm(`ลบชุด "${r.n}"?`)) { const p = { ...b.presets }; delete p[r.n]; b.setField('presets', p); } }}>ลบ</button>
                  </span>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!names.length && <p className="mt-2 text-xs text-faint">ยังไม่มีชุดที่บันทึก — ใส่ของในหน้าจัดชุดตัวละคร แล้วกดบันทึก เช่น ชุดฟาร์ม / ตีบอส / PvP / ขุดแร่ / วิ่งไว</p>}
      <p className="mt-1 text-xs text-faint">ตารางเลื่อนซ้าย-ขวาได้บนจอเล็ก · DPS คิดกับเป้าและสกิลเดียวกันทุกชุด</p>
      {void bd}
    </Card>
  );
}

/* ---------- ตีบวก ---------- */
function UpgradeTab({ gd, bd, scoreGear, baseScore }: { gd: GearData; bd: BuildPageData; scoreGear: ScoreGear; baseScore: number }) {
  const b = useBuild();
  const slots = Object.keys(b.gear);
  const [slot, setSlot] = useState(slots[0] ?? '');
  const piece = b.gear[slot];
  const item = bd.items.find((i) => i.name === piece?.item);
  const [to, setTo] = useState(10);
  const [stone, setStone] = useState<UpStone>('Aurorite');
  const [opt, setOpt] = useState({ erenna: false, northernLights: false, starred: false });
  const from = piece?.upgrade ?? 0;
  const sim = useMemo(() => (piece ? simulateUpgrade({ levels: gd.upgrade.levels, downChance: gd.upgrade.downChance }, from, Math.max(from, to), stone, opt, 10000, 42) : null), [piece, from, to, stone, opt, gd.upgrade]);
  const tierCost = item?.tier ? gd.upgrade.tierBaseCost[item.tier] : undefined;
  // DPS ที่แต่ละระดับตีบวก (คงค่าก่อนตีบวกเดิม)
  const curve = useMemo(() => {
    if (!piece) return [];
    return Array.from({ length: 11 }, (_, lv) => {
      const shown = Object.fromEntries(Object.entries(piece.shown).map(([k, v]) => [k, upgradedValue(k, baseFromUpgraded(k, v, from), lv)]));
      return { lv, dps: scoreGear({ ...b.gear, [slot]: { ...piece, upgrade: lv, shown } }), slots: stoneSlots(piece.initialSlots, lv) };
    });
  }, [piece, from, slot, b.gear]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!slots.length) return <Card title="จำลองตีบวก"><p className="text-sm text-faint">ยังไม่ได้ใส่ของในหน้าจัดชุดตัวละคร</p></Card>;
  return (
    <Card title="จำลองตีบวก">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="col-span-2 text-sm"><span className="text-xs text-faint">ไอเท็ม</span><IconSelect aria-label="ไอเท็ม" value={slot} onChange={setSlot} options={slots.map((s) => ({ value: s, label: b.gear[s].item, icon: b.gear[s].item, sub: `+${b.gear[s].upgrade}` }))} /></label>
        <label className="text-sm"><span className="text-xs text-faint">เป้าหมาย</span><select className={`${inp} w-full`} value={to} onChange={(e) => setTo(Number(e.target.value))}>{Array.from({ length: 10 }, (_, i) => i + 1).filter((l) => l > from).map((l) => <option key={l} value={l}>+{l}</option>)}</select></label>
        <label className="text-sm"><span className="text-xs text-faint">หินตีบวก</span><IconSelect aria-label="หินตีบวก" value={stone} onChange={setStone} options={(['Solite', 'Lumite', 'Aurorite'] as const).map((x) => ({ value: x, label: x }))} /></label>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4">
        <Toggle label="เตา Erenna (+10% แต่ Tria ×2)" checked={opt.erenna} onChange={(v) => setOpt({ ...opt, erenna: v })} />
        <Toggle label="อากาศ Northern Lights (+10%)" checked={opt.northernLights} onChange={(v) => setOpt({ ...opt, northernLights: v })} />
        <Toggle label="ของติดดาว" checked={opt.starred} onChange={(v) => setOpt({ ...opt, starred: v })} />
      </div>
      {from >= 10 ? <p className="mt-2 text-sm">ตีบวกเต็ม +10 แล้ว</p> : sim && (
        <>
          {sim.blockedByStar ? <p className="mt-2 text-sm text-danger">ของติดดาวตีระดับที่ “แตกได้” (+9, +10) ไม่ได้ — ต้องเอาดาวออกก่อน</p> : (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label={`สำเร็จถึง +${sim.to}`} value={pctTxt(sim.successProb)} good={sim.successProb > 0.9} />
              <Stat label="โอกาสของแตก" value={pctTxt(sim.breakProb)} bad={sim.breakProb > 0.05} />
              <Stat label="หินคาดว่าใช้" value={`${fmt(sim.expectedStones, 1)} ก้อน`} />
              <Stat label="จำนวนครั้ง" value={fmt(sim.expectedAttempts, 1)} />
              <Stat label="หิน 50% / 90%" value={`${fmt(sim.stonesP50)} / ${fmt(sim.stonesP90)}`} />
              <Stat label={<>Tria ≈ <Unconfirmed /></>} value={tierCost ? fmt(sim.expectedAttempts * tierCost * (opt.erenna ? 2 : 1)) : '—'} />
            </div>
          )}
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs text-faint"><tr><th>ขั้น</th><th className="text-right">สำเร็จ</th><th className="text-right">หิน</th><th className="text-right">พลาดแล้ว</th></tr></thead>
            <tbody>{sim.perLevel.map((p) => <tr key={p.level} className="border-t border-rune "><td className="py-1">→ +{p.level}</td><td className="text-right tabular-nums">{pctTxt(p.success)}</td><td className="text-right">{p.stones}</td><td className={`text-right text-xs ${p.risk === 'break' ? 'text-danger' : p.risk === 'drop' ? 'text-ember' : 'text-gem'}`}>{p.risk === 'break' ? `แตก ${gd.upgrade.downChance[stone]}%` : p.risk === 'drop' ? `ลด 1 ขั้น ${gd.upgrade.downChance[stone]}%` : 'ปลอดภัย'}</td></tr>)}</tbody>
          </table>
        </>
      )}
      {curve.length > 0 && (
        <div className="mt-3">
          <h3 className="text-sm font-semibold">DPS ตามระดับตีบวก (คงค่าสุ่มเดิม)</h3>
          <ul className="mt-1 space-y-1">{curve.map((c) => (
            <li key={c.lv} className={`grid grid-cols-[3rem_minmax(0,1fr)_5.5rem] items-center gap-2 text-xs ${c.lv === from ? 'font-bold' : ''}`}>
              <span>+{c.lv}{c.lv === from ? ' ▶' : ''}</span>
              <span className="h-2 rounded bg-panel-2 "><span className="block h-2 rounded bg-gem" style={{ width: `${Math.min(100, (c.dps / Math.max(...curve.map((x) => x.dps), 1)) * 100)}%` }} /></span>
              <span className="text-right tabular-nums">{fmt(c.dps)} · {c.slots} ช่อง</span>
            </li>))}</ul>
        </div>
      )}
      <p className="mt-2 text-xs text-faint">โอกาส/ความเสี่ยงจากหน้า Upgrade ของวิกิ · ค่า Tria = ค่าฐานตาม Tier × จำนวนครั้ง (ยังไม่ยืนยันสูตรจริง) · DPS ตอนนี้ {fmt(baseScore)}</p>
    </Card>
  );
}

/* ---------- Transmute ---------- */
interface StatDiff { stat: string; before: number; after: number; roll: number | null }
const fmtStat = (v: number) => fmt(v, Number.isInteger(Math.round(v * 10) / 10) ? 0 : 1);
function TransmuteTab({ gd, bd, scoreGear, baseScore, data, raceStats }: { gd: GearData; bd: BuildPageData; scoreGear: ScoreGear; baseScore: number; data: BuildData; raceStats: StatBlock }) {
  const b = useBuild();
  const slot = ['Main Hand', 'Off Hand'].find((s) => b.gear[s] && gd.transmute.results[b.gear[s].item]) ?? '';
  const piece = b.gear[slot];
  const res = piece ? gd.transmute.results[piece.item] : null;
  const hearts = piece ? gd.transmute.eligible.find((e) => e.item === piece.item)?.heartsNeeded ?? null : null;
  const oldItem = bd.items.find((i) => i.name === piece?.item);
  const rows = useMemo(() => {
    if (!piece || !res || !oldItem) return [];
    return (Object.keys(res) as TransmuteForm[]).map((form) => {
      const newName = res[form], newItem = bd.items.find((i) => i.name === newName);
      if (!newItem) return { form, newName, dps: null as number | null, stats: null as null | Record<string, number>, diffs: [] as StatDiff[] };
      const t = transmute({ oldRanges: oldItem.stats, newRanges: newItem.stats, shown: piece.shown, upgradeLevel: piece.upgrade, form, kind: slot === 'Off Hand' ? 'shield' : 'weapon' });
      const shown = Object.fromEntries(Object.entries(t.stats).map(([k, v]) => [k, v.after]));
      // ค่าก่อน → หลังแปลง (รวมตีบวกแล้ว) ให้เห็นว่า P.ATK ฯลฯ ขึ้นเท่าไหร่ — user ขอ 2026-12-10
      const diffs: StatDiff[] = Object.entries(t.stats).filter(([, v]) => v.rollPct != null || v.after !== v.before).map(([stat, v]) => ({ stat, before: v.before, after: v.after, roll: v.rollPct })); // ค่าตายตัว (Attack Speed) ไม่เปลี่ยน → ไม่แสดง
      const gear = { ...b.gear, [slot]: { ...piece, item: newName, shown } };
      const st = computeBuild({ race: raceStats, level: b.level, alloc: b.alloc, gear, pet: b.pet, mount: b.mount || null, title: b.title || null, skillLevels: b.skillLevels, buffs: b.buffs, codex: b.codex }, data);
      return { form, newName, dps: scoreGear(gear), stats: { 'Max HP': st.derived['Max HP'].value, DEF: st.derived.DEF.value, 'Crit Rate': st.derived['Crit Rate'].value, 'PvP Dmg': st.derived['PvP Dmg'].value }, diffs };
    }).sort((x, y) => (y.dps ?? 0) - (x.dps ?? 0));
  }, [piece, res, oldItem, slot, b.gear, b.alloc, b.level, b.pet, b.mount, b.title, b.buffs, raceStats, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const noShown = !!piece && !Object.values(piece.shown ?? {}).some((v) => Number(v) > 0);
  const [form, setForm] = useState<TransmuteForm>('Azrael');
  const heart = gd.transmute.forms.find((f) => f.form === form)?.heart;
  const bk = useMemo(() => (heart && hearts ? breakdown(heart, hearts, gd.recipes) : null), [heart, hearts, gd.recipes]);
  if (!piece || !res) return <Card title="แปลงค่าของ (Transmute)"><p className="text-sm text-faint">ใส่อาวุธ/โล่ T4 ที่ Transmute ได้ในหน้าจัดชุดตัวละคร ก่อน ({gd.transmute.eligible.map((e) => e.item).join(', ')})</p></Card>;
  return (
    <Card title={`แปลงค่า: ${piece.item} +${piece.upgrade}`}>
      <p className="text-xs text-faint">ทำได้ครั้งเดียว · เก็บระดับตีบวก หิน ช่อง และความดีของค่าสุ่มเดิม · ต้องใช้ Heart {hearts ?? '?'} อัน</p>
      {noShown
        ? <p className="mt-2 rounded-lg bg-warn-bg px-3 py-2 text-xs text-ember">ยังไม่ได้กรอกค่าสเตตัสที่เห็นในเกมของ {piece.item} — กรอกที่ <Link href="/build/" className="underline">หน้าจัดชุดตัวละคร</Link> แล้วจะเห็นว่าหลังแปลง P.ATK/M.ATK ขึ้นเท่าไหร่</p>
        : <p className="mt-1 text-xs text-faint">ค่าหลังแปลง = ค่าสุ่มเดิมดีแค่ไหน (% ในช่วง) เทียบบนช่วงของร่างใหม่ แล้วคูณตีบวก +{piece.upgrade} · ยังไม่รวมโบนัสร่าง</p>}
      <ul className="mt-2 space-y-1.5">
        {rows.map((r) => (
          <li key={r.form} className="rounded-lg border border-bronze-dim p-2 text-sm ">
            <div className="flex flex-wrap justify-between gap-2"><b className="flex items-center gap-2"><ItemIcon name={r.newName} size={28} />{r.form}: {r.newName}</b>
              <span className="tabular-nums">{r.dps == null ? 'ไม่มีข้อมูลไอเท็ม' : `${fmt(r.dps)} DPS (${r.dps >= baseScore ? '+' : ''}${fmt(baseScore ? ((r.dps - baseScore) / baseScore) * 100 : 0, 1)}%)`}</span></div>
            {r.diffs.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                {r.diffs.map((d) => {
                  const dv = d.after - d.before;
                  return (
                    <li key={d.stat} className="tabular-nums" title={d.roll == null ? undefined : `ค่าสุ่มเดิมอยู่ที่ ${fmt(d.roll, 0)}% ของช่วง`}>
                      <span className="text-muted">{d.stat}</span> {fmtStat(d.before)} → <b className="text-parchment-hi">{fmtStat(d.after)}</b>{' '}
                      <span className={dv > 0 ? 'text-gem' : dv < 0 ? 'text-danger' : 'text-faint'}>({dv > 0 ? '+' : ''}{fmtStat(dv)})</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-faint">{gd.transmute.forms.find((f) => f.form === r.form)?.[slot === 'Off Hand' ? 'shieldBonus' : 'weaponBonus']}</p>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <h3 className="text-sm font-semibold">วัตถุดิบ Heart</h3>
        <div className="mt-1 max-w-xs"><IconSelect aria-label="วัตถุดิบ Heart" value={form} onChange={setForm} options={gd.transmute.forms.map((f) => ({ value: f.form as TransmuteForm, label: f.form, icon: f.heart, sub: `(${f.heart})` }))} /></div>
        {bk && (
          <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-faint">ของดิบที่ต้องหา</p><ul className="space-y-1">{[...bk.raw].map(([k, v]) => <li key={k} className="flex items-center gap-2"><ItemIcon name={k} size={24} />{k} × <b>{fmt(v)}</b></li>)}</ul></div>
            <div><p className="text-xs text-faint">ขั้นหลอม (Smelting)</p><ul className="space-y-1">{[...bk.steps].map(([k, v]) => <li key={k} className="flex items-center gap-2"><ItemIcon name={k} size={24} /><span>{k} × {v.qty} · {fmt(v.hours, 1)} ชม.</span></li>)}</ul>
              <p className="mt-1 text-xs">รวม {fmt([...bk.steps.values()].reduce((a, x) => a + x.hours, 0), 1)} ชม. ต่อ 1 crucible · เตามี 8 crucible ทำพร้อมกันได้</p></div>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ---------- Identify ---------- */
function IdentifyTab({ gd, bd, scoreGear, baseScore }: { gd: GearData; bd: BuildPageData; scoreGear: ScoreGear; baseScore: number }) {
  const b = useBuild();
  const idSlot = (s: string) => (gd.identify.slots as string[]).some((x) => x === s || (s === 'Hands' && x === 'Gloves') || (s === 'Feet' && x === 'Shoes'));
  const slots = Object.keys(b.gear).filter(idSlot);
  const [slot, setSlot] = useState(slots[0] ?? '');
  const piece = b.gear[slot];
  const [rarity, setRarity] = useState('Legendary');
  const [want, setWant] = useState('');
  const gainOf = (stat: string, v: number) => (piece ? scoreGear({ ...b.gear, [slot]: { ...piece, identify: { stat, value: v } } }) : 0);
  const withoutId = useMemo(() => (piece ? scoreGear({ ...b.gear, [slot]: { ...piece, identify: null } }) : 0), [piece, slot, b.gear]); // eslint-disable-line react-hooks/exhaustive-deps
  const ranked = useMemo(() => {
    if (!piece) return [];
    return gd.identify.statChance.map((s) => {
      const rg = gd.identify.valueByRarity[s.stat]?.[rarity];
      const v = rg ? (rg.min + rg.max) / 2 : 0;
      const g = rg ? gainOf(s.stat, v) - withoutId : 0;
      return { stat: s.stat, v, gain: g, pct: withoutId ? (g / withoutId) * 100 : 0, odds: identifyOdds(gd.identify, s.stat, rarity) };
    }).sort((x, y) => y.gain - x.gain);
  }, [piece, rarity, withoutId]); // eslint-disable-line react-hooks/exhaustive-deps
  const ev = useMemo(() => (piece ? identifyExpected(gd.identify, (st, v) => gainOf(st, v) - withoutId) : 0), [piece, withoutId]); // eslint-disable-line react-hooks/exhaustive-deps
  const curGain = piece?.identify ? baseScore - withoutId : 0;
  if (!slots.length) return <Card title="แนะนำการส่องค่า (Identify)"><p className="text-sm text-faint">ใส่ของช่องที่ส่องได้ก่อน: {gd.identify.slots.join(', ')}</p></Card>;
  const target = ranked.find((r) => r.stat === want) ?? ranked[0];
  return (
    <Card title="แนะนำการส่องค่า (Identify)">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm"><span className="text-xs text-faint">ช่อง</span><IconSelect aria-label="ช่อง" value={slot} onChange={setSlot} options={slots.map((s) => ({ value: s, label: b.gear[s].item }))} /></label>
        <label className="text-sm"><span className="text-xs text-faint">ประเมินที่ระดับ</span><select className={`${inp} w-full`} value={rarity} onChange={(e) => setRarity(e.target.value)}>{['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'].map((r) => <option key={r}>{r}</option>)}</select></label>
      </div>
      <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${curGain >= ev ? 'bg-ok-bg text-gem-hi ' : 'bg-warn-bg text-ember '}`}>
        {piece?.identify ? <>ค่าปัจจุบัน {piece.identify.stat} {fmt(piece.identify.value, 3)} ({rarityOfIdentify(gd.identify, piece.identify.stat, piece.identify.value) ?? '?'}) เพิ่ม {fmt(curGain)} DPS · ส่องใหม่เฉลี่ยได้ {fmt(ev)} → <b>{curGain >= ev ? 'เก็บไว้' : 'ส่องใหม่คุ้มกว่า (โดยเฉลี่ย)'}</b></>
          : <>ยังไม่ได้ส่อง · ส่อง 1 ครั้งเฉลี่ยเพิ่ม {fmt(ev)} DPS</>}
      </p>
      <h3 className="mt-3 text-sm font-semibold">ค่าที่ดีที่สุดสำหรับ build นี้ (ระดับ {rarity})</h3>
      <ul className="mt-1 space-y-1">{ranked.slice(0, 8).map((r) => (
        <li key={r.stat} className="flex justify-between gap-2 text-sm"><span>{r.stat} <span className="text-xs text-faint">≈{fmt(r.v, 3)}</span></span><span className="tabular-nums">{r.gain > 0 ? `+${fmt(r.pct, 2)}% DPS` : '—'}</span></li>))}</ul>
      <h3 className="mt-3 text-sm font-semibold">ต้องใช้แว่นขยายกี่อันถึงจะได้</h3>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
        <select className={`${inp}`} value={target?.stat ?? ''} onChange={(e) => setWant(e.target.value)}>{ranked.map((r) => <option key={r.stat}>{r.stat}</option>)}</select>
        <span>ระดับ {rarity} ขึ้นไป: โอกาส {target ? pctTxt(target.odds.p) : '—'}/ครั้ง · เฉลี่ย <b>{fmt(target?.odds.mean)}</b> · 50% ภายใน {fmt(target?.odds.p50)} · 90% ภายใน {fmt(target?.odds.p90)} ครั้ง</span>
      </div>
      {void bd}
    </Card>
  );
}

/* ---------- Spirit Stone Advisor ---------- */
function StonesTab({ gd, combat, scoreGear }: { gd: GearData; combat: CombatData; scoreGear: ScoreGear }) {
  const b = useBuild();
  const [mode, setMode] = useState<'target' | 'abyss'>('target');
  const [pool, setPool] = useState(0);
  const targets = useMemo(() => {
    if (mode === 'target') { const m = combat.monsters.find((x) => x.name === b.target); return [m ? monsterTarget(m as never) : DUMMY]; }
    const p = gd.abyss.pools[pool];
    return (p?.monsters ?? []).map((n) => combat.monsters.find((m) => m.name === n)).filter(Boolean).map((m) => monsterTarget(m as never));
  }, [mode, pool, b.target, combat.monsters, gd.abyss.pools]);
  const avg = (gear: Record<string, PieceInput>) => (targets.length ? targets.reduce((a, t) => a + scoreGear(gear, undefined, t), 0) / targets.length : 0);
  const slots = Object.keys(b.gear).filter((s) => stoneCategoryFor(s));
  const result = useMemo(() => slots.map((slot) => {
    const piece = b.gear[slot];
    const cat = stoneCategoryFor(slot)!;
    const max = stoneSlots(piece.initialSlots, piece.upgrade);
    const base = avg({ ...b.gear, [slot]: { ...piece, stones: [] } });
    const ranked = combat.stones.filter((s) => s.equipSlot === cat).map((s) => ({ s, v: avg({ ...b.gear, [slot]: { ...piece, stones: [s.name] } }) - base })).sort((x, y) => y.v - x.v);
    // ชุดที่ดีที่สุดสำหรับจำนวนช่อง: greedy ทีละก้อน (ใส่ซ้ำได้)
    const best: string[] = [];
    for (let i = 0; i < max; i++) {
      let pick = '', pv = -Infinity;
      for (const r of ranked.slice(0, 8)) { const v = avg({ ...b.gear, [slot]: { ...piece, stones: [...best, r.s.name] } }); if (v > pv) { pv = v; pick = r.s.name; } }
      if (pick) best.push(pick);
    }
    return { slot, piece, max, base, ranked: ranked.slice(0, 5), best, bestV: best.length ? avg({ ...b.gear, [slot]: { ...piece, stones: best } }) : base };
  }), [b.gear, targets]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card title="แนะนำหินวิญญาณ (Spirit Stone)">
      <Segmented value={mode} onChange={setMode} options={[{ value: 'target', label: 'เป้าที่เลือก' }, { value: 'abyss', label: 'ช่วงด่าน Abyss' }]} />
      {mode === 'abyss' && <>
        <select className={`${inp} mt-2 w-full`} value={pool} onChange={(e) => setPool(Number(e.target.value))}>{gd.abyss.pools.map((p, i) => <option key={i} value={i}>ด่าน {p.gates.min}–{p.gates.max}: {p.monsters.join(', ')}</option>)}</select>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">{(gd.abyss.pools[pool]?.monsters ?? []).map((m) => <li key={m} className="flex items-center gap-1.5"><ItemIcon name={m} size={24} />{m}</li>)}</ul>
      </>}
      <p className="mt-2 text-xs text-faint">{mode === 'abyss' ? `เฉลี่ย DPS กับมอน ${targets.length} ตัวในช่วงนี้` : 'คิดกับเป้าที่เลือกด้านบน'} · หินชนิดเดียวกันหลายก้อนนับซ้อน <Unconfirmed /></p>
      {!slots.length && <p className="mt-2 text-sm text-faint">ใส่อาวุธ/หมวก/เสื้อ/กางเกง/โล่ในหน้าจัดชุดตัวละคร ก่อน</p>}
      <ul className="mt-2 space-y-2">{result.map((r) => (
        <li key={r.slot} className="rounded-lg border border-bronze-dim p-2 text-sm ">
          <b className="break-words"><ItemIcon name={r.piece.item} size={24} className="mr-1 align-middle" />{r.piece.item} +{r.piece.upgrade}</b> <span className="text-xs text-faint">({r.max} ช่อง)</span>
          {r.max > 0 ? <p className="flex flex-wrap items-center gap-x-1">แนะนำ: <b className="flex flex-wrap items-center gap-x-1">{r.best.length ? r.best.map((n, i) => <span key={i} className="inline-flex items-center gap-1">{i > 0 && '+ '}<ItemIcon name={`SS: ${n}`} size={20} />{n}</span>) : '—'}</b> {r.base > 0 && <span className="text-gem">+{fmt(((r.bestV - r.base) / r.base) * 100, 1)}%</span>}</p> : <p className="text-xs text-faint">ยังไม่มีช่องหิน (+5 และ +10 ได้เพิ่มช่องละ 1)</p>}
          <ol className="mt-1 text-xs text-muted ">{r.ranked.map((x) => <li key={x.s.name}><ItemIcon name={`SS: ${x.s.name}`} size={18} className="mr-1 align-middle" />{x.s.name}: {r.base > 0 ? `+${fmt((x.v / r.base) * 100, 2)}%` : fmt(x.v)}</li>)}</ol>
        </li>))}</ul>
    </Card>
  );
}

function Stat({ label, value, good, bad }: { label: React.ReactNode; value: string; good?: boolean; bad?: boolean }) {
  return <div className="min-w-0 rounded-lg bg-panel-2 p-2 "><div className="text-[12px] text-faint">{label}</div><div className={`font-semibold tabular-nums ${good ? 'text-gem' : bad ? 'text-danger' : ''}`}>{value}</div></div>;
}
void attackerFromStats;
