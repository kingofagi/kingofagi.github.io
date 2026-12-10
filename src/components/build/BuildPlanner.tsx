'use client';
/**
 * หน้าจัดชุดตัวละคร (ธีมแฟนตาซี): หัวหน้า → กระดานช่องใส่ของ + แผงไอเท็มที่เลือก/สเตตัส → SKILL TOME
 * แตะช่อง = เลือก (แผงขวาเปลี่ยน) · ปุ่ม "เปลี่ยนของ" = เปิด PieceEditor
 */
import { SlotGlyph } from './SlotGlyph.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { buildChecks, diffSummary } from '@/engine/build-share.ts';
import type { BuildStats } from '@/engine/build-stats.ts';
import { ChecksChip, LibraryMenu, PasteRow, useShareActions } from './ShareCard.tsx';
import { GearImageButton, imgPiecesFrom } from './GearImage.tsx';
import { CharacterCardButton, barPct, type CardData } from './CharacterCard.tsx';
import { attackerFromStats } from '@/engine/planner.ts';
import { ItemIcon, imageUrl, setImageMap } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { useBuild } from '@/lib/build-store.ts';
import { useCalc } from '@/lib/store.ts';
import type { BuildPageData, CombatData } from '@/lib/data.ts';
import { computeBuild, petBonusesAt, type BuildData } from '@/engine/build-stats.ts';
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
import { Tabs, useHashTab, type TabDef } from '../Tabs.tsx';
import { Icon } from '../shell/icons.tsx';

const BUILD_TABS = ['gear', 'char', 'stats', 'skills', 'buff', 'codex', 'damage'] as const;
type BuildTab = (typeof BUILD_TABS)[number];

const DUMMY: Target = { kind: 'custom', name: 'หุ่นฝึก', def: 0, mdef: 0, hp: 1_000_000, defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: 0 };

const WEAPON_TH: Record<string, string> = { Sword: 'ดาบ', Dagger: 'มีดสั้น', Blunt: 'กระบอง', Staff: 'คทา', Shooter: 'หนังสติ๊ก', Bow: 'ธนู', Fist: 'หมัด' };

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
  const [tab, setTab] = useHashTab(BUILD_TABS, 'gear', { damage: 'damage', codex: 'codex', skills: 'skills', buffs: 'buff' });
  const [skillGroup, setSkillGroup] = useState<'attack' | 'support' | 'passive'>('attack');
  const tabsRef = useRef<HTMLDivElement>(null);

  const race = data.races.find((r) => r.name === b.race) ?? data.races[0];
  const raceStats = useMemo(() => Object.fromEntries(STAT_KEYS.map((k) => [k, race?.stats[k] ?? 0])) as Record<(typeof STAT_KEYS)[number], number>, [race]);
  const bd = useMemo<BuildData>(() => ({ items: data.items as never, stones: combat.stones as never, pets: data.pets, mounts: data.mounts, titles: data.titles, skills: data.passiveSkills, buffFoods: data.buffFoods, buffSkills: data.buffSkills, ammo: data.ammo }), [data, combat.stones]);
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
    goTab('damage');
  };

  // ---------- ช่องที่เลือก ----------
  const view = (id: string) => slotViewFrom(stats, id, b.gear, { pet: b.pet, mount: b.mount });
  const selDef = ALL_SLOTS.find((s) => s.id === selected) ?? ALL_SLOTS[0];
  const selView = view(selDef.id);
  const selPiece = stats.pieces.find((p) => p.slot === selDef.id);
  const offIsShield = !!b.gear['Off Hand'] && !stats.dualWield;
  const imgPieces = useMemo(() => imgPiecesFrom(stats.pieces), [stats.pieces]);
  const plaque = { name: b.name || 'บิลด์ของฉัน', sub: `${b.race} · ${buildTitle(b.job, stats, offIsShield)} · Lv.${b.level}` };
  const cardData: CardData = useMemo(() => {
    const D = stats.derived;
    return {
      name: b.name || 'บิลด์ของฉัน', race: b.race, job: b.job, level: b.level, roleTitle: buildTitle(b.job, stats, offIsShield), title: b.title || '',
      stats: [
        { key: 'HP', value: fmt(D['Max HP'].value), pct: barPct(D['Max HP'].value, 3000) }, { key: 'MP', value: fmt(D['Max MP'].value), pct: barPct(D['Max MP'].value, 1500) },
        { key: 'PATK', value: fmt(D['P.ATK'].value), pct: barPct(D['P.ATK'].value, 600) }, { key: 'MATK', value: fmt(D['M.ATK'].value), pct: barPct(D['M.ATK'].value, 600) },
        { key: 'DEF', value: fmt(D.DEF.value), pct: barPct(D.DEF.value, 400) }, { key: 'MDEF', value: fmt(D.MDEF.value), pct: barPct(D.MDEF.value, 400) },
        { key: 'CRIT', value: `${fmt(D['Crit Rate'].value, 1)}%`, pct: barPct(D['Crit Rate'].value, 100) }, { key: 'ASPD', value: `${fmt(D['Atk Spd'].value, 2)}x`, pct: barPct(D['Atk Spd'].value, 3) },
      ],
      gear: imgPieces,
      skills: Object.entries(b.skillLevels).filter(([, lv]) => lv > 0).sort((x, y) => y[1] - x[1]).map(([name, level]) => ({ name, level })),
    };
  }, [stats, b.name, b.race, b.job, b.level, b.title, b.skillLevels, imgPieces, offIsShield]);
  // ความสูงหัวหน้าเปลี่ยนได้ (ชื่อยาว/ชิปขึ้นบรรทัดใหม่) → พื้นที่ทำงานบนจอคอมสูงพอดีจอเสมอ
  // ทางลัดจากหน้าแรก: /build/#open=library|market|card → เปิดหน้าต่างนั้นทันที (แล้วล้าง hash)
  const [openHash, setOpenHash] = useState('');
  useEffect(() => {
    const read = () => {
      const m = /^#open=(library|market|card)$/.exec(location.hash);
      if (!m) return;
      setOpenHash(''); setTimeout(() => setOpenHash(m[1]), 0); // เปิดซ้ำได้แม้เป็นค่าเดิม
      try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const headerRef = useRef<HTMLElement>(null);
  const [hdr, setHdr] = useState(124);
  useEffect(() => {
    const el = headerRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setHdr(Math.round(el.offsetHeight + 140)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const unequip = () => {
    if (selDef.id === 'Pet') b.setField('pet', null);
    else if (selDef.id === 'Mount') b.setField('mount', '');
    else b.setPiece(selDef.id, null);
    flash(`ถอด ${selDef.label} แล้ว`);
  };
  const selRows: { stat: string; value: string; range: string }[] = useMemo(() => {
    if (!selView) return [];
    if (selDef.id === 'Pet') {
      const p = data.pets.find((x) => x.name === b.pet?.name);
      return petBonusesAt(p, b.pet?.level ?? 1).map(({ stat, row }) => ({ stat, value: row?.text ?? '—', range: `Lv.${b.pet?.level}` }));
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
  const selIcon = selView ? imageUrl(selView.name, 96) : null;

  const sources: Src[] = [
    ...stats.pieces.map((p) => (p.item as unknown as { source: Src }).source), ...(race ? [race.source] : []),
    ...(b.pet ? [data.pets.find((p) => p.name === b.pet!.name)?.source] : []), ...(mon ? [mon.source] : []),
    ...rows.filter((r) => r.lv > 0).map((r) => r.s.source), ...support.filter((s) => (b.skillLevels[s.name] ?? 0) > 0).map((s) => s.source), ...(b.title ? [data.titleSource] : []),
  ].filter(Boolean) as Src[];

  // ---------- แท็บ ----------
  const goTab = (t: BuildTab) => {
    setTab(t);
    if (t === 'damage') setCalcOpen(true);
    // มือถือ: เลื่อนให้แถบแท็บอยู่บนจอ (จอคอมเห็นอยู่แล้ว)
    if (typeof window !== 'undefined' && window.innerWidth < 1280) requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  useEffect(() => { if (tab === 'damage') setCalcOpen(true); }, [tab]);
  const equipped = ALL_SLOTS.filter((s) => view(s.id)).length;
  const codexDone = Object.values(b.codex?.tiers ?? {}).filter((v) => v > 0).length;
  const tabs: TabDef<BuildTab>[] = [
    { id: 'gear', label: 'ใส่ของ', badge: `${equipped}/${ALL_SLOTS.length}`, tone: equipped > 0 ? 'done' : 'todo' },
    { id: 'char', label: 'ตั้งค่าตัวละคร', badge: pointsLeft > 0 ? `เหลือ ${pointsLeft}` : pointsLeft < 0 ? `เกิน ${-pointsLeft}` : '', tone: pointsLeft === 0 ? 'done' : 'todo' },
    { id: 'stats', label: 'ดูสเตตัส' },
    { id: 'skills', label: 'อัปสกิล', badge: sp.left > 0 ? `เหลือ ${sp.left}` : sp.left < 0 ? `เกิน ${-sp.left}` : '', tone: sp.left === 0 ? 'done' : 'todo' },
    { id: 'buff', label: 'เปิดบัฟ', badge: (b.buffs?.foods?.length ?? 0) + Object.values(b.buffs?.skills ?? {}).filter((v) => v.level > 0).length || '' },
    { id: 'codex', label: 'ลงโคเด็กซ์', badge: codexDone || '' },
    { id: 'damage', label: 'คำนวณดาเมจ' },
  ];
  // ขั้นถัดไปที่ควรทำ (บอกผู้ใช้ว่าต้องทำอะไรต่อ)
  const next: { id: BuildTab; text: string } | null =
    equipped === 0 ? { id: 'gear', text: 'ใส่ของอย่างน้อย 1 ชิ้น — กดช่องบนกระดานแล้วเลือกของ' }
      : pointsLeft !== 0 ? { id: 'char', text: pointsLeft > 0 ? `แจกแต้มสเตตัสอีก ${pointsLeft} แต้ม` : `แต้มสเตตัสเกิน ${-pointsLeft} แต้ม — ลดลงให้พอดี` }
        : sp.left !== 0 ? { id: 'skills', text: sp.left > 0 ? `อัปสกิลอีก ${sp.left} แต้ม` : `แต้มสกิลเกิน ${-sp.left} แต้ม — ลดลงให้พอดี` }
          : { id: 'damage', text: 'บิลด์พร้อมแล้ว — ดูดาเมจกับมอน/บอส' };
  // แท็บที่ต้องการพื้นที่กว้าง (ตาราง/ฟอร์มหลายคอลัมน์) → ซ่อนกระดานบนจอคอม
  const wide = tab === 'damage' || tab === 'buff' || tab === 'codex';
  const pickSlot = (s: SlotDef) => { setSelected(s.id); if (tab !== 'gear') goTab('gear'); };
  const D = stats.derived;
  const quick: { k: string; v: string; gem?: boolean }[] = [
    { k: 'P.ATK', v: fmt(D['P.ATK'].value), gem: true }, { k: 'M.ATK', v: fmt(D['M.ATK'].value), gem: true },
    { k: 'Crit', v: `${fmt(D['Crit Rate'].value, 1)}%`, gem: true }, { k: 'ASPD', v: `${fmt(D['Atk Spd'].value, 2)}x`, gem: true },
    { k: 'HP', v: fmt(D['Max HP'].value) }, { k: 'DEF', v: fmt(D.DEF.value) }, { k: 'MDEF', v: fmt(D.MDEF.value) },
    { k: 'DPS', v: totalDps > 0 ? fmt(totalDps) : '—', gem: true },
  ];

  const gearTab = (
    <div className="max-w-3xl">
      <FrameCard aria-live="polite" innerClassName="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-display text-[14px] font-bold text-bronze">ช่องที่เลือก · {selDef.label}</span>
          {selView?.upgrade ? <span className="clip-oct-sm bg-gem px-2.5 py-0.5 font-display text-[14px] font-bold text-[#071311]">+{selView.upgrade}</span> : null}
        </div>
        {selView ? (
          <>
            <div className="flex items-center gap-4">
              <span key={selView.name} className="size-[76px] flex-none bg-bronze-dim p-px motion-safe:animate-[pop-in_.35s_ease-out]">
                <span className="flex h-full w-full items-center justify-center bg-[#1c1c1e]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {selIcon ? <img src={selIcon} alt="" referrerPolicy="no-referrer" className="h-[86%] w-[86%] object-contain" /> : <SlotGlyph slot={selDef.id} className="h-[58%] w-[58%] text-parchment" />}
                </span>
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 className="font-display text-[22px] leading-tight font-bold break-words text-parchment-hi">{selView.name}</h2>
                <span className="text-[14px] text-muted">{selMeta}</span>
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
            <h2 className="font-display text-[22px] font-bold text-parchment-hi">ช่องว่าง</h2>
            <p className="text-muted">เลือกของสำหรับช่อง <b className="text-parchment-hi">{selDef.label}</b> จากรายการในวิกิ แล้วสเตตัสรวมจะอัปเดตทันที</p>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <GemButton size="sm" onClick={() => setEditing(selDef)}>{selView ? 'เปลี่ยนของ' : 'เลือกของ'}</GemButton>
          {selView && <GemButton variant="secondary" size="sm" onClick={unequip}>ถอดออก</GemButton>}
        </div>
      </FrameCard>

    </div>
  );

  const charTab = (
    <Card title="ตัวละคร · แจกแต้มสเตตัส" right={<span className={`clip-oct-sm px-3 py-1 text-xs font-semibold ${pointsLeft < 0 ? 'bg-[#c0392b] text-white' : 'bg-gem text-[#071311]'}`}>เหลือ {pointsLeft} แต้ม / {stats.points.total}</span>}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <L label="เผ่า"><IconSelect aria-label="เผ่า" value={race?.name ?? ''} onChange={(v) => b.setField('race', v)} options={data.races.map((r) => ({ value: r.name, label: r.name }))} /></L>
        <L label="สาย"><IconSelect aria-label="สาย" value={b.job} onChange={(v) => b.setField('job', v)} options={combat.jobs.map((j) => ({ value: j.name, label: j.name }))} /></L>
        <L label="เลเวล"><IntInput min={1} max={100} value={b.level} onChange={(v) => b.setField('level', v)} aria-label="เลเวลตัวละคร" /></L>
        <L label="ฉายา"><select className={inputCls} value={b.title} onChange={(e) => b.setField('title', e.target.value)}><option value="">— ไม่มี —</option>{data.titles.map((t) => <option key={t.name} value={t.name}>{t.name} ({t.bonus.map((x) => `${x.stat}+${x.value}`).join(' ')})</option>)}</select></L>
      </div>
      <OrnamentHeading full align="left" className="mt-5 mb-3">แจกแต้มสเตตัส</OrnamentHeading>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-3">
        {STAT_KEYS.map((k) => {
          const perm = stats.permanent[k] ?? 0;
          const pct = Math.min(100, (perm / 99) * 100);
          const bonus = stats.bonusPoints[k] ?? 0;
          return (
            <div key={k} className="clip-oct-sm relative flex min-w-0 flex-col gap-2.5 overflow-hidden bg-panel-2 px-3.5 pt-3 pb-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-[18px] font-bold text-parchment-hi">{k}</span>
                <span className="text-right whitespace-nowrap tabular-nums" title="สเตตัสถาวร (เผ่า + แต้มที่แจก) · +เขียว = จากของใส่/หิน/ฉายา">
                  <span className="font-display text-[24px] leading-none font-bold text-gem"><Flash v={perm} /></span>
                  {bonus ? <span className="ml-1 text-[14px] text-gem">+{fmt(bonus, 1)}</span> : null}
                  <span className="ml-1 text-[13px] text-faint">/ 99</span>
                </span>
              </div>
              <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-rune">
                <div className="h-full rounded-full bg-gem transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" className={stepBtn} onClick={() => setAlloc(k, b.alloc[k] - 1)} disabled={b.alloc[k] <= 0} aria-label={`ลด ${k}`}>−</button>
                <IntInput min={0} className={`${inputCls} min-w-[3.5rem] flex-1 px-1 text-center text-[18px] font-semibold`} value={b.alloc[k]} onChange={(v) => setAlloc(k, v)} aria-label={`แต้มที่แจกให้ ${k}`} />
                <button type="button" className={stepBtn} onClick={() => setAlloc(k, b.alloc[k] + 1)} disabled={pointsLeft <= 0} aria-label={`เพิ่ม ${k}`}>+</button>
                <button type="button" className={`${stepBtn} w-auto px-3 text-[14px]`} onClick={() => setAlloc(k, b.alloc[k] + 10)} disabled={pointsLeft <= 0} aria-label={`เพิ่ม ${k} 10 แต้ม`}>+10</button>
              </div>
              <span className="text-[13px] text-muted">เผ่า {raceStats[k] ?? 0} + แจก {b.alloc[k]}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-faint">ตัวเลขใหญ่ = สเตตัสถาวร (เผ่า + แจก) เต็ม 99 · <span className="text-gem">+เขียว</span> = จากของใส่/หิน/ฉายา · ช่องกลาง = แต้มที่แจก พิมพ์ตัวเลขได้</p>
    </Card>
  );

  const skillsTab = (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid items-end gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="clip-oct flex flex-wrap items-center gap-x-5 gap-y-2 bg-panel px-5 py-3.5">
          <span className={`clip-oct-sm px-3 py-1 text-sm font-semibold ${sp.left < 0 ? 'bg-[#c0392b] text-white' : 'bg-gem text-[#071311]'}`}>แต้มสกิลเหลือ {sp.left} / {sp.total}</span>
          <span className="text-sm text-muted">จากเลเวล {b.level}: <b className="text-parchment-hi">{skillPointsFromLevel(b.level)}</b> · ใช้ไป {sp.used}</span>
          <label className="flex items-center gap-2 text-sm text-muted">Runestone
            <IntInput min={0} max={SKILL_POINTS.runestoneMax} value={b.skillRunes} onChange={(v) => b.setField('skillRunes', v)} aria-label="จำนวน Skill Point Runestone" className={`${inputCls} w-20 text-center`} /></label>
        </div>
        <label className="flex w-full flex-col gap-1 text-left text-sm"><span className="text-xs text-muted">เป้าหมาย (ใช้คำนวณดาเมจสกิล)</span>
          <IconSelect aria-label="เป้าหมาย" value={b.target} onChange={(v) => b.setField('target', v)} options={[{ value: '__dummy', label: 'หุ่นฝึก (ไม่มีป้องกัน, ธาตุ Neutral)', icon: null }, ...combat.monsters.map((m) => ({ value: m.name, label: m.name, sub: `(Lv.${m.level ?? '?'})` }))]} />
        </label>
      </div>
      {sp.left < 0 && <p className="text-xs text-danger">ใช้แต้มสกิลเกิน {-sp.left} แต้ม — ลดสกิลลงหรือเพิ่มเลเวล/Runestone</p>}
      <Tabs size="sm" label="กลุ่มสกิล" value={skillGroup} onChange={setSkillGroup} tabs={[
        { id: 'attack', label: 'สกิลโจมตี', badge: rows.filter((r) => r.lv > 0).length || '' },
        { id: 'support', label: 'บัฟ · ฮีล · ซัพพอร์ต', badge: support.filter((s) => (b.skillLevels[s.name] ?? 0) > 0).length || '' },
        { id: 'passive', label: 'สกิลแฝง', badge: data.passiveSkills.filter((s) => (b.skillLevels[s.name] ?? 0) > 0).length || '' },
      ]} />
      {skillGroup === 'attack' && (
        <>
          <p className="text-xs text-faint">ทุกสกิลที่ {b.job} อัปได้ — เริ่มที่ “ไม่ลง” แต้มสกิลจะลดตามเลเวลที่เลือก · ตัวเลขคิดกับเป้าที่เลือกด้านบน</p>
          <div className={skillGrid}>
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
                      {maxHits > 1 && <p className="text-[12px] text-faint">ทั้งการร่าย ({hw.count(maxHits)}) ≈ {fmt(r.perCast)} · ตามตัวเลือก “% ต่อ 1 ครั้งที่โดน”</p>}
                    </>
                  )}
                </SkillCard>
              );
            })}
          </div>
        </>
      )}
      {skillGroup === 'support' && (
        <>
          <div className={skillGrid}>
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
          <p className="text-xs text-faint">ผลบัฟต่อสเตตัส (Bless, Battle Cry ฯลฯ) เปิดใช้ได้ที่แท็บ <button type="button" className="text-gem underline" onClick={() => goTab('buff')}>บัฟ · โคเด็กซ์</button></p>
        </>
      )}
      {skillGroup === 'passive' && (
        <>
          <div className={skillGrid}>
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
        </>
      )}
    </div>
  );

  const buffTab = (
    <div className="flex flex-col gap-4">
      <BuffPanel foods={data.buffFoods} skills={data.buffSkills} ammo={data.ammo} buffs={b.buffs} stats={stats} onChange={(v) => b.setField('buffs', v)} />
      <button type="button" onClick={() => goTab('codex')} className="flex items-center justify-between gap-3 border border-bronze-dim bg-panel px-4 py-3 text-left hover:bg-panel-2">
        <span className="text-[14px] text-muted">โคเด็กซ์ (Codex) ย้ายไปแท็บ <b className="text-parchment-hi">ลงโคเด็กซ์</b> · ผ่านแล้ว <b className="text-parchment-hi tabular-nums">{codexDone}</b> ตัว</span>
        <span className="text-parchment-hi">ไปที่ ลงโคเด็กซ์ →</span>
      </button>
    </div>
  );

  const codexTab = (
    <div className="flex flex-col gap-4">
      <div id="codex" className="scroll-mt-24">
        <Card title="โคเด็กซ์ (Codex)" right={<span className="text-xs text-faint">ดาเมจ + สเตตัสจากสมุดมอน</span>}>
          <CodexEditor value={b.codex} onChange={(c) => b.setField('codex', c)} />
          <p className="mt-3 text-[13px] text-faint">โบนัสดาเมจ (all/เผ่า/ขนาด) รวมเป็นตัวคูณเดียวกับเป้าที่ตรง <Unconfirmed /> · โบนัสสเตตัสบวกเข้าสเตตัสแล้ว · ค่านี้ผูกกับบัญชี ไม่หายตอนล้างบิลด์</p>
        </Card>
      </div>
    </div>
  );

  const damageTab = (
    <div id="damage" className="flex flex-col gap-4">
      <p className="text-sm text-muted">ใช้สเตตัสจากบิลด์นี้อัตโนมัติ (รวมบัฟและโคเด็กซ์) · แจกแจงทุกขั้น, TTK, สกิลดีที่สุดต่อเป้า, เป้าแบบกำหนดเอง/ผู้เล่น</p>
      {calcOpen ? <DamageCalc data={combat} build={data} rules={rules} embedded /> : null}
    </div>
  );


  const panels: Record<BuildTab, React.ReactNode> = {
    gear: gearTab, char: charTab, stats: <><StatsSheet stats={stats} base={statsBase} race={b.race} codex={b.codex} /><div className="mt-5"><WikiCredit sources={sources} /></div></>,
    skills: skillsTab, buff: buffTab, codex: codexTab, damage: damageTab,
  };

  return (
    <div className={ready ? '' : 'opacity-60'} aria-busy={!ready}>
      {/* ---------- หัวหน้า 1 แถว ---------- */}
      <header ref={headerRef} className="mb-4 flex flex-col gap-2.5">
        {/* แถว 1: ชื่อบิลด์ + คลัง | ปุ่มทำงาน */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <div className="max-w-full border border-bronze-dim">
              <div className="bg-panel px-5 py-1.5 sm:px-6">
                <h1 className="sr-only">{b.name || 'บิลด์ของฉัน'} — {buildTitle(b.job, stats, offIsShield)}</h1>
                <label className="group flex items-center gap-2" title="คลิกเพื่อเปลี่ยนชื่อบิลด์">
                  <span className="sr-only">ชื่อบิลด์</span>
                  <input value={b.name} maxLength={80} placeholder="บิลด์ของฉัน" onChange={(e) => b.setField('name', e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur(); }}
                    size={Math.min(28, Math.max(6, (b.name || 'บิลด์ของฉัน').length + 1))}
                    className="min-w-0 border-b border-dashed border-transparent bg-transparent font-display text-[22px] leading-[1.3] font-bold text-parchment-hi outline-none placeholder:text-faint group-hover:border-bronze focus:border-gem sm:text-[26px]" />
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-bronze transition-colors group-hover:text-gem"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>
                </label>
              </div>
            </div>
            <LibraryMenu races={data.races} flash={flash} autoOpen={openHash === 'library'} />
          </div>
          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
  <GemButton size="sm" onClick={sendToCalc}><Icon name="calc" size={18} className="mr-2" />คำนวณดาเมจ</GemButton>
          <GearImageButton pieces={imgPieces} buildName={b.name} autoOpen={openHash === 'market'} />
          <CharacterCardButton data={cardData} autoOpen={openHash === 'card'} />
          <GemButton size="sm" variant="secondary" onClick={share.copyLink} title="แชร์บิลด์ (คัดลอกลิงก์)"><Icon name="share" size={18} /><span className="sr-only">แชร์บิลด์</span></GemButton>
          <span className="inline-flex"><Link href="/compare/" title="เปรียบเทียบบิลด์" className={linkSecondaryCls('sm')}><Icon name="compare" size={18} /><span className="sr-only">เปรียบเทียบบิลด์</span></Link></span>
          <GemButton size="sm" variant="secondary" onClick={share.saveLib} title="บันทึกบิลด์"><Icon name="save" size={18} /><span className="sr-only">บันทึกบิลด์</span></GemButton>
          <GemButton size="sm" variant="danger" aria-label="รีเซ็ตค่าบิลด์" title="รีเซ็ตค่าบิลด์" onClick={() => confirm('ล้างบิลด์ทั้งหมด? (ของใส่ แต้ม สกิล บัฟ จะกลับเป็นค่าเริ่มต้น — บิลด์ในคลังไม่หาย)') && b.reset()}><Icon name="reset" size={18} /><span className="sr-only">ล้างบิลด์</span></GemButton>
          </div>
        </div>
        {/* แถว 2: วางโค้ด/ลิงก์ | สรุปบิลด์ */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PasteRow races={data.races} flash={flash} />
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip><ItemIcon name={b.job} size={18} />{buildTitle(b.job, stats, offIsShield)}{job?.role ? ` · ${job.role}` : ''}</Chip>
            {job?.primaryStat && <Chip>สเตตัสหลัก {job.primaryStat}</Chip>}
            <Chip>เผ่า <ItemIcon name={b.race} size={18} />{b.race}</Chip>
            <Chip>Lv.{b.level}</Chip>
            <ChecksChip checks={checks} />
          </div>
        </div>
      </header>

      {/* ---------- พื้นที่ทำงาน: กระดาน (ซ้าย) | แท็บ (ขวา) ---------- */}
      <div style={{ ["--hdr" as string]: `${hdr}px` }} className={`flex flex-col gap-5 xl:grid xl:h-[calc(100dvh/var(--z,1)-var(--hdr,124px))] xl:min-h-[640px] xl:gap-6 ${wide ? 'xl:grid-cols-1' : 'xl:grid-cols-[minmax(380px,460px)_minmax(0,1fr)]'}`}>
        {/* จอเล็ก: กระดานของ + ค่าสถานะ แสดงเฉพาะแท็บ "ใส่ของ" (แท็บอื่นไม่ต้องเลื่อนผ่านกระดาน) */}
        <div className={`flex min-w-0 flex-col gap-3 xl:overflow-y-auto xl:pr-1 ${wide ? 'xl:hidden' : ''} ${tab !== 'gear' ? 'max-xl:hidden' : ''}`}>
          <div className="xl:hidden"><GearBoard plaque={plaque} view={view} selected={selected} onPick={pickSlot} onOpen={(s) => { setSelected(s.id); setEditing(s); }} /></div>
          <div className="hidden xl:block"><GearBoard compact plaque={plaque} view={view} selected={selected} onPick={pickSlot} onOpen={(s) => { setSelected(s.id); setEditing(s); }} /></div>
          <p className="text-center text-[12px] text-faint xl:hidden">แตะช่อง = ดูรายละเอียด · ดับเบิลคลิก = เปลี่ยนของ</p>
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-parchment-hi"><Diamond size={9} />ค่าสถานะ <span className="font-sans text-[12px] font-medium tracking-[.18em] text-faint" lang="en">STATS</span></h2>
          <dl className="grid grid-cols-4 gap-1.5 min-[1880px]:grid-cols-8">
            {quick.map((q) => (
              <div key={q.k} className="clip-oct-sm flex min-w-0 flex-col bg-panel px-2 py-1.5 min-[1880px]:px-1.5" title={q.k}>
                <dt className="truncate text-[11.5px] text-muted">{q.k}</dt>
                <dd className={`truncate font-display text-[15px] leading-tight font-bold tabular-nums ${q.gem ? 'text-gem' : 'text-parchment-hi'}`}><Flash v={q.v} /></dd>
              </div>
            ))}
          </dl>
        </div>

        <div ref={tabsRef} className="flex min-h-0 min-w-0 scroll-mt-14 flex-col lg:scroll-mt-[68px]">
          <div className="sticky top-14 z-20 -mx-3 bg-obsidian/95 px-3 backdrop-blur sm:-mx-5 sm:px-5 lg:top-[68px] lg:-mx-10 lg:px-10 xl:static xl:mx-0 xl:bg-transparent xl:px-0">
            <Tabs label="ส่วนของบิลด์" tabs={tabs} value={tab} onChange={goTab} />
          </div>
          <div key={tab} role="tabpanel" aria-label={tabs.find((t) => t.id === tab)?.label as string} className="min-h-0 flex-1 pt-4 motion-safe:animate-[page-in_.25s_ease-out] xl:overflow-y-auto xl:pr-2 xl:pb-6">
            {next && (
              <div className={`mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 px-4 py-2.5 ${next.id === tab ? 'border-warn bg-warn/10' : next.id === 'damage' ? 'border-ok bg-ok/10' : 'border-parchment-hi/60 bg-panel'}`} role="status">
                <span className={`text-[12px] font-semibold tracking-[0.16em] ${next.id === tab ? 'text-warn' : next.id === 'damage' ? 'text-ok' : 'text-faint'}`} lang="en">{next.id === tab ? 'TO DO' : next.id === 'damage' ? 'READY' : 'NEXT'}</span>
                <span className="min-w-0 flex-1 text-[14px] text-parchment-hi">{next.id === tab ? 'ต้องทำ: ' : next.id === 'damage' ? '' : 'ขั้นถัดไป: '}{next.text}</span>
                {next.id !== tab && <button type="button" onClick={() => goTab(next.id)} className="inline-flex min-h-10 items-center gap-2 bg-parchment-hi px-4 text-[13px] font-semibold text-black hover:bg-[#d6d6d6]">ไปที่ {tabs.find((x) => x.id === next.id)?.label} →</button>}
              </div>
            )}
            {panels[tab]}
          </div>
        </div>
      </div>

      {(diff.length > 0 || toast) && (
        <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[84px] z-40 flex justify-center px-3 lg:bottom-5 lg:pl-60">
          <div className="clip-oct-sm max-w-full bg-panel-2/95 px-5 py-2.5 text-center text-sm text-parchment shadow-lg motion-safe:animate-[pop-in_.3s_ease-out]">
            {toast ? <span className="text-ok">✓ {toast}</span> : diff.map((d) => <span key={d} className={`mx-1.5 inline-block ${/\+/.test(d) ? 'text-ok' : 'text-danger'}`}>{d}</span>)}
          </div>
        </div>
      )}

      <PieceEditor slot={editing} data={data} stones={combat.stones}
        piece={editing ? b.gear[editing.id] : undefined} pet={b.pet} mount={b.mount}
        onPiece={(p) => editing && b.setPiece(editing.id, p)} onPet={(p) => b.setField('pet', p)} onMount={(m) => b.setField('mount', m)} onClose={() => setEditing(null)} />
    </div>
  );
}

const skillGrid = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-4';

/** ตัวเลขที่กะพริบเรืองแสงเมื่อค่าเปลี่ยน */
function Flash({ v }: { v: string | number }) {
  const first = useRef(true);
  const [n, setN] = useState(0);
  useEffect(() => { if (first.current) { first.current = false; return; } setN((x) => x + 1); }, [v]);
  return <span key={n} className={n ? 'inline-block animate-flash' : undefined}>{v}</span>;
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
              <circle cx="22" cy="22" r="20" className="stroke-bronze" strokeWidth="1" /><circle cx="22" cy="22" r="15" className="stroke-gem" strokeWidth="1" strokeDasharray="2 3" />
              {!icon && <path d="M15 29 29 15M26 14h4v4M17 25l2 2M14 30l2-2" className="stroke-gem" strokeWidth="1.6" strokeLinecap="round" />}
            </svg>
            {icon && <ItemIcon name={name} size={24} className="relative rounded-full" />}
          </span>
          <div className="flex min-w-0 flex-col">
            <h3 className="font-display text-[18px] leading-tight font-bold break-words text-parchment-hi">{name}</h3>
            <span className="text-[13px] text-gem">{tag}</span>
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
      <dt className="text-[12px] leading-tight break-words text-muted">{label}</dt>
      <dd className={`font-display font-bold break-all tabular-nums ${strong ? 'text-[19px] text-gem-hi' : 'text-[17px] text-gem'}`}>{fmt(v)}</dd>
      {hint && <span className="text-[11px] text-faint tabular-nums">{hint}</span>}
    </div>
  );
}
function L({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1 text-sm"><span className="text-xs text-muted">{label}</span>{children}</label>;
}
const round = (v: number) => Math.round(v * 100) / 100;
