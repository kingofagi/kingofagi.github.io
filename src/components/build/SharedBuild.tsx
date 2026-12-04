'use client';
/** หน้า /b/#<code>: เปิดลิงก์ build ที่แชร์ → ดูสรุป → นำเข้า/บันทึกลงคลัง/ไปเทียบ */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { BuildPageData, CombatData, PlannerData } from '@/lib/data.ts';
import { useBuild } from '@/lib/build-store.ts';
import { applyWeb, decodeCode, newId, raceLookup } from '@/lib/build-io.ts';
import { statsOf, dpsOf } from '@/lib/build-eval.ts';
import type { BuildData } from '@/engine/build-stats.ts';
import type { WebBuild } from '@/engine/build-share.ts';
import { monsterTarget, type SkillData, type Target } from '@/engine/combat.ts';
import { DERIVED_KEYS } from '@/engine/stats.ts';
import { STAT_KEYS } from '@/engine/constants.ts';
import { Card, fmt } from '../ui.tsx';
import { WikiCredit, type Src } from '../WikiCredit.tsx';
import { ItemIcon, setImageMap } from '../ItemIcon.tsx';

const btn = 'min-h-10 rounded-lg px-3 text-sm font-medium';
const DUMMY: Target = { kind: 'custom', name: 'หุ่นฝึก', def: 0, mdef: 0, hp: 1_000_000, defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };

export function SharedBuild({ build: bd, combat, plan }: { build: BuildPageData; combat: CombatData; plan: PlannerData }) {
  setImageMap(bd.images);
  const router = useRouter();
  const [state, setState] = useState<{ w: WebBuild; warnings: string[]; code: string } | { error: string } | null>(null);
  useEffect(() => {
    Promise.resolve(useBuild.persist.rehydrate());
    const read = () => {
      const code = decodeURIComponent(location.hash.replace(/^#/, ''));
      if (!code) { setState({ error: 'ลิงก์ไม่มีโค้ด build' }); return; }
      const r = decodeCode(code, bd.races);
      setState(r.ok ? { w: r.build, warnings: r.warnings, code } : { error: r.error });
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [bd.races]);
  const data = useMemo<BuildData>(() => ({ items: bd.items as never, stones: combat.stones as never, pets: bd.pets, mounts: bd.mounts, titles: bd.titles, skills: bd.passiveSkills, buffFoods: bd.buffFoods, buffSkills: bd.buffSkills }), [bd, combat.stones]);
  const ok = state && 'w' in state ? state : null;
  const st = useMemo(() => (ok ? statsOf(ok.w, raceLookup(bd.races)(ok.w.race), data) : null), [ok, bd.races, data]);
  const mon = ok ? combat.monsters.find((m) => m.name === ok.w.target) : undefined;
  const dps = useMemo(() => (ok && st ? dpsOf(ok.w, st, plan.skills as SkillData[], mon ? monsterTarget(mon as never) : DUMMY) : null), [ok, st, plan.skills, mon]);

  if (!state) return <p className="text-sm text-faint">กำลังอ่านลิงก์…</p>;
  if ('error' in state) return <Card title="เปิด build ไม่ได้"><p className="text-sm text-danger">{state.error}</p><Link href="/build/" className="mt-2 inline-block text-sm text-gem underline">ไปหน้าจัดชุดตัวละคร</Link></Card>;
  const { w, warnings, code } = state;
  const b = useBuild.getState();
  return (
    <div className="space-y-4">
      <Card title={w.name}>
        <p className="text-sm">{w.race} · {w.job} · Lv.{w.level} · ของ {Object.keys(w.gear).length} ชิ้น{w.pet ? ` · ${w.pet.name} Lv.${w.pet.level}` : ''}{w.mount ? ` · ${w.mount}` : ''}{w.title ? ` · ฉายา ${w.title}` : ''}</p>
        {st && st.buffs.length > 0 && <p className="mt-1 text-xs break-words text-gem">บัฟ: {st.buffs.map((x) => x.name).join(' · ')}</p>}
        {warnings.map((x) => <p key={x} className="text-xs text-ember">{x}</p>)}
        {st?.warnings.slice(0, 5).map((x) => <p key={x} className="text-xs text-ember">{x}</p>)}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={`${btn} bg-gem text-[#071311]`} onClick={() => { if (confirm('ใช้ build นี้แทน build ปัจจุบันของคุณ?')) { applyWeb(w); router.push('/build/'); } }}>ใช้ build นี้</button>
          <button type="button" className={`${btn} border border-bronze-dim `} onClick={() => {
            const lib = useBuild.getState().library;
            if (lib.some((e) => e.code === code)) { alert('มีในคลังแล้ว'); return; }
            if (lib.length >= 50) { alert('คลังเต็ม (50)'); return; }
            useBuild.getState().setField('library', [{ id: newId(), name: w.name, code, savedAt: Date.now() }, ...lib]); alert('บันทึกลงคลังแล้ว');
          }}>บันทึกลงคลัง</button>
          <Link href={`/compare/#${encodeURIComponent(code)}`} className={`${btn} inline-flex items-center border border-bronze-dim `}>เทียบกับ build ของฉัน</Link>
        </div>
        {void b}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="ของใส่">
          <ul className="space-y-1 text-sm">{Object.entries(w.gear).map(([slot, p]) => (
            <li key={slot} className="flex flex-wrap justify-between gap-2 border-b border-dashed border-bronze-dim py-1 "><span className="text-faint">{slot}</span><span className="flex items-center justify-end gap-2 break-words text-right"><ItemIcon name={p.item} size={24} />{p.item} +{p.upgrade}{p.stones.filter(Boolean).length ? ` · ${p.stones.filter(Boolean).join(', ')}` : ''}</span></li>))}</ul>
          <p className="mt-2 text-sm">แต้ม: {STAT_KEYS.map((k) => <span key={k} className="mr-2 inline-block tabular-nums">{k} {st?.permanent[k]}</span>)}</p>
          <p className="text-sm">สกิล: {Object.entries(w.skillLevels).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(', ') || '—'}</p>
        </Card>
        <Card title="สเตตัส">
          {dps && <p className="mb-2 text-sm">DPS {mon ? `กับ ${mon.name}` : 'กับหุ่นฝึก'}: <b>{fmt(dps.total)}</b> · แรงสุด {dps.best.name} {fmt(dps.best.dps)}</p>}
          <dl className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">{DERIVED_KEYS.map((k) => (
            <div key={k} className="flex justify-between border-b border-dashed border-bronze-dim py-1 text-sm "><dt className="text-faint">{k}</dt><dd className="tabular-nums">{fmt(st?.derived[k].value, 2)}</dd></div>))}</dl>
        </Card>
      </div>
      <WikiCredit sources={Object.values(w.gear).map((p) => bd.items.find((i) => i.name === p.item)?.source).filter(Boolean) as Src[]} />
    </div>
  );
}
