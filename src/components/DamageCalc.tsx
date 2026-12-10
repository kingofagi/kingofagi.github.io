'use client';
/** หน้าเครื่องคำนวณดาเมจ (สเปก 6) */
import { CodexEditor } from './CodexEditor.tsx';
import { stoneEffectText } from '@/lib/stone-text.ts';
import { codexIsEmpty, codexPctFor } from '@/engine/codex.ts';
import { useEffect, useMemo, useState } from 'react';
import { jobSkills, resolveAction } from '@/lib/resolve-action.ts';
import { t } from '@/i18n/th.ts';
import { useCalc } from '@/lib/store.ts';
import { useAttacker, useHydrated, useTarget } from '@/lib/use-calc-inputs.ts';
import { evaluate, HIT_WORDS, maxSkillLevel, rankSkills, type SkillData } from '@/engine/combat.ts';
import { ELEMENTS, SIZES, WEAPON_TYPES, DUAL_WIELD_TYPES, UNCONFIRMED, SKILL, type WeaponType } from '@/engine/constants.ts';
import type { BuildPageData, CombatData } from '@/lib/data.ts';
import { BuildLinkCard } from './BuildLinkCard.tsx';
import { GemButton } from './fantasy.tsx';
import { Card, Field, NumberField, SelectField, Toggle, Segmented, Unconfirmed, fmt, fmtDuration } from './ui.tsx';
import { IconSelect } from './IconSelect.tsx';
import { WikiCredit, type Src } from './WikiCredit.tsx';
import { ItemIcon, setImageMap } from './ItemIcon.tsx';

/** embedded = ฝังในหน้าจัดชุดตัวละคร (ไม่ซ้ำการ์ดสรุป build/บัฟ ซึ่งหน้านั้นมีอยู่แล้ว) */
export function DamageCalc({ data, build, rules, embedded }: { data: CombatData; build: BuildPageData; rules: Src[]; embedded?: boolean }) {
  setImageMap(build.images);
  const hydrated = useHydrated();
  const s = useCalc();
  // แบ่งฝั่งกรอกค่าเป็นแท็บย่อย → ไม่ต้องเลื่อนยาว (ผลลัพธ์อยู่ข้างๆ เสมอ)
  const [sec, setSec] = useState<'attacker' | 'action' | 'target' | 'options'>('target');
  const attacker = useAttacker(data.stones);
  const target = useTarget(data.monsters);
  const skills = useMemo(() => jobSkills(data.skills as (SkillData & { source: Src })[], s.job), [data.skills, s.job]);
  const action = useMemo(() => resolveAction(skills, s.action), [s.action, skills]);
  // เขียนค่าที่ใช้จริงกลับ store (หลังโหลดค่าเดิมแล้ว) ให้หน้ามอนฟาร์มใช้สกิลเดียวกัน
  useEffect(() => {
    if (!hydrated) return;
    const want = action.kind === 'basic' ? { kind: 'basic' as const } : { kind: 'skill' as const, skill: action.skill.name, level: action.level };
    if (JSON.stringify(want) !== JSON.stringify(s.action)) s.set('action', want);
  }, [hydrated, action]); // eslint-disable-line react-hooks/exhaustive-deps

  const result = useMemo(() => evaluate(attacker, target, action, s.options), [attacker, target, action, s.options]);
  const ranking = useMemo(
    () => rankSkills(attacker, target, skills, (sk) => (action.kind === 'skill' && sk.name === action.skill.name ? action.level : Math.min(maxSkillLevel(sk), action.kind === 'skill' ? action.level : SKILL.maxLevel)), s.options),
    [attacker, target, skills, action, s.options],
  );

  const monster = data.monsters.find((m) => m.name === s.target.monster);
  const sources: Src[] = [
    ...(action.kind === 'skill' ? [(action.skill as SkillData & { source: Src }).source] : []),
    ...(s.target.kind === 'monster' && monster ? [monster.source] : []),
    ...attacker.stones.map((st) => (st as unknown as { source: Src }).source),
    ...rules,
  ];

  const A = s.attacker;
  const pa = (k: keyof typeof A) => (v: number) => s.patch('attacker', { [k]: v } as never);
  const weaponOpts = [{ value: '' as string, label: t.attacker.none }, ...WEAPON_TYPES.map((w) => ({ value: w as string, label: w }))];
  const canDual = !!A.weaponType && DUAL_WIELD_TYPES.includes(A.weaponType);

  return (
    <div className={`grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] ${hydrated ? '' : 'opacity-60'}`} aria-busy={!hydrated}>
      {/* ปุ่มรีเซ็ตอยู่บนสุดของเครื่องคำนวณ เห็นชัด กดง่าย (user 2026-12-08) */}
      <div className="flex justify-end lg:col-span-2">
        <GemButton variant="danger" size="sm" onClick={() => confirm('รีเซ็ตค่าเครื่องคำนวณดาเมจทั้งหมด?') && s.reset()}>รีเซ็ตค่าทั้งหมด</GemButton>
      </div>
      <div className="min-w-0 space-y-4">
        <BuildLinkCard build={build} stones={data.stones} target={target} compact={embedded} />
        <div role="tablist" aria-label="ส่วนที่กรอก" className="grid grid-cols-4 border border-bronze-dim">
          {([['target', 'เป้าหมาย'], ['action', 'การโจมตี'], ['attacker', 'ผู้โจมตี'], ['options', 'ตัวเลือก']] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={sec === k} onClick={() => setSec(k)}
              className={`min-h-11 text-[13px] ${sec === k ? 'bg-parchment-hi font-semibold text-black' : 'text-muted hover:text-parchment-hi'}`}>{l}</button>
          ))}
        </div>
        {sec === 'attacker' && <Card title={t.attacker.title}>
          <p className="mb-3 text-xs text-faint">{s.fromBuild ? 'ค่ามาจากหน้าจัดชุดตัวละคร (รวมบัฟแล้ว) — แก้เลขเองได้ แต่จะถูกทับเมื่อบิลด์เปลี่ยน' : t.attacker.hint}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label={t.attacker.job}><IconSelect aria-label={t.attacker.job} value={s.job} onChange={(v) => s.set('job', v)} options={data.jobs.map((j) => ({ value: j.name, label: j.name }))} /></Field>
            <NumberField label={t.attacker.pAtk} value={A.pAtk} onChange={pa('pAtk')} min={0} />
            <NumberField label={t.attacker.mAtk} value={A.mAtk} onChange={pa('mAtk')} min={0} />
            <NumberField label="DEF (ตัวเอง)" value={A.def ?? 0} onChange={pa('def')} min={0} />
            <NumberField label={t.attacker.critRate} value={A.critRate} onChange={pa('critRate')} min={0} />
            <NumberField label={t.attacker.critDmg} value={A.critDmg} onChange={pa('critDmg')} min={0} />
            <NumberField label={t.attacker.dmgUp} value={A.dmgUp} onChange={pa('dmgUp')} />
            <NumberField label={t.attacker.ignDef} value={A.ignDef} onChange={pa('ignDef')} min={0} />
            <NumberField label={t.attacker.atkSpd} value={A.atkSpd} onChange={pa('atkSpd')} min={0.01} />
            <NumberField label={t.attacker.maxHp} value={A.maxHp} onChange={pa('maxHp')} min={0} />
            <NumberField label={t.attacker.maxMp} value={A.maxMp} onChange={pa('maxMp')} min={0} />
            <NumberField label={t.attacker.mpRegen} value={A.mpRegen} onChange={pa('mpRegen')} min={0} />
            <NumberField label={t.attacker.pveDmg} value={A.pveDmg} onChange={pa('pveDmg')} />
            <NumberField label={t.attacker.pvpDmg} value={A.pvpDmg} onChange={pa('pvpDmg')} />
            <NumberField label={t.attacker.foodSize} value={A.foodSizePct} onChange={pa('foodSizePct')} min={0} />
            <SelectField label={t.attacker.weapon} value={A.weaponType ?? ''} onChange={(v) => s.patch('attacker', { weaponType: (v || null) as WeaponType | null, dualWield: v && DUAL_WIELD_TYPES.includes(v as WeaponType) ? A.dualWield : false })} options={weaponOpts} />
            <SelectField label={t.attacker.weaponElement} value={A.weaponElement} onChange={(v) => s.patch('attacker', { weaponElement: v })} options={ELEMENTS.map((e) => ({ value: e, label: e }))} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4">
            <Toggle label={t.attacker.dualWield} checked={canDual && A.dualWield} onChange={(v) => canDual && s.patch('attacker', { dualWield: v, offHandWeaponType: v ? A.offHandWeaponType ?? A.weaponType : null })} />
            <Toggle label={t.attacker.ranged} checked={A.ranged} onChange={(v) => s.patch('attacker', { ranged: v })} />
          </div>
          {canDual && A.dualWield && (
            <div className="mt-2 max-w-xs">
              <SelectField label={t.attacker.offHand} value={A.offHandWeaponType ?? A.weaponType ?? ''} onChange={(v) => s.patch('attacker', { offHandWeaponType: v as WeaponType })} options={DUAL_WIELD_TYPES.map((w) => ({ value: w as string, label: w }))} />
            </div>
          )}
          {s.fromBuild ? (
            <p className="mt-3 border-t border-rune pt-2 text-sm text-parchment">โคเด็กซ์ <span className="text-xs text-faint">ใช้ค่าจากการ์ด <a href="#codex" className="text-gem underline">โคเด็กซ์ (Codex)</a> ด้านบนอัตโนมัติ — กับเป้านี้ได้ {codexPctFor(A.codex, target.race, target.size)}%</span></p>
          ) : (
            <details className="mt-3 border-t border-rune pt-2" open={!codexIsEmpty(A.codex)}>
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-parchment">โคเด็กซ์ <span className="text-xs text-faint">(ดาเมจตามเผ่า/ขนาดของเป้า) — ตอนนี้ได้ {codexPctFor(A.codex, target.race, target.size)}%</span></summary>
              <p className="pt-1 text-xs text-faint">โบนัสสเตตัสจาก Codex (Crit, Ign DEF ฯลฯ) ในโหมดกรอกเองไม่บวกให้ — ใส่รวมในช่องผู้โจมตีเอง หรือเปิด “ใช้สเตตัสจากบิลด์ด้านบนอัตโนมัติ” (รวมให้แล้ว)</p>
              <div className="pt-2"><CodexEditor value={A.codex} onChange={(c) => s.patch('attacker', { codex: c })} /></div>
            </details>
          )}
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
            <span>{t.attacker.stones} ทั้งหมด {A.stoneNames.filter(Boolean).length} ก้อน (อาวุธ + ของสวมใส่)</span>
            {A.stoneNames.some(Boolean) && <button type="button" className="min-h-11 px-3 hover:text-gem" onClick={() => s.patch('attacker', { stoneNames: [] })}>ล้างหิน</button>}
          </div>
          <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: Math.min(40, Math.max(4, A.stoneNames.filter(Boolean).length + 1)) }, (_, i) => i).map((i) => (
              <Field key={i} label={`${t.attacker.stones} ${i + 1}`}><IconSelect aria-label={`${t.attacker.stones} ${i + 1}`} value={A.stoneNames.filter(Boolean)[i] ?? ''}
                onChange={(v) => { const arr = [...A.stoneNames.filter(Boolean)]; if (v) arr[i] = v; else arr.splice(i, 1); s.patch('attacker', { stoneNames: arr.filter(Boolean) }); }}
                options={[{ value: '', label: t.attacker.none, icon: null }, ...data.stones.map((st) => ({ value: st.name, label: stoneLabel(st), icon: `SS: ${st.name}`, sub: `· ${st.equipSlot ?? '-'}` }))]} /></Field>
            ))}
          </div>
          {!s.fromBuild && <p className="mt-2 text-xs text-faint">โหมดกรอกเอง: นับเฉพาะดาเมจ vs เผ่า/ขนาด ธาตุ และ proc ของหิน — ค่าสเตตัสของหิน เช่น P.ATK ให้ใส่รวมในช่องผู้โจมตีเอง</p>}
        </Card>}

        {sec === 'action' && <Card title={t.action.title}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.action.skill}><IconSelect aria-label={t.action.skill} value={action.kind === 'basic' ? '__basic' : action.skill.name}
              onChange={(v) => s.set('action', v === '__basic' ? { kind: 'basic' } : { kind: 'skill', skill: v, level: action.kind === 'skill' ? action.level : SKILL.maxLevel })}
              options={[{ value: '__basic', label: t.action.basic, icon: null }, ...skills.map((sk) => ({ value: sk.name, label: sk.name, sub: `(${sk.element ?? '-'}) · ${sk.group === 'Job' ? s.job : sk.group}` }))]} /></Field>
            {action.kind === 'skill' && (
              <SelectField label={t.action.level} value={String(action.level)} onChange={(v) => s.set('action', { kind: 'skill', skill: action.skill.name, level: Number(v) })}
                options={action.skill.levels.map((l) => ({ value: String(l.level), label: `Lv.${l.level}${l.statRequired != null ? ` (${action.skill.scalingStat} ${l.statRequired})` : ''}` }))} />
            )}
            {action.kind === 'skill' && <NumberField label={<>{t.action.charge} <Unconfirmed /></>} value={s.options.chargeSec} onChange={(v) => s.patch('options', { chargeSec: v })} min={0} max={60} />}
            {action.kind === 'skill' && result.hits > 1 && <NumberField label={HIT_WORDS[result.hitUnit].ratio} value={Math.round(s.options.hitRatio * 100)} onChange={(v) => s.patch('options', { hitRatio: v / 100 })} min={0} max={100} />}
          </div>
        </Card>}

        {sec === 'target' && <Card title={t.target.title}>
          <Segmented value={s.target.kind} onChange={(v) => s.patch('target', { kind: v })} options={[{ value: 'monster', label: t.target.monster }, { value: 'custom', label: t.target.custom }, { value: 'player', label: t.target.player }]} />
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {s.target.kind === 'monster' ? (
              <>
                <div className="col-span-2 sm:col-span-3">
                  <Field label={t.target.pick}><IconSelect aria-label={t.target.pick} value={s.target.monster} onChange={(v) => s.patch('target', { monster: v })}
                    options={data.monsters.map((m) => ({ value: m.name, label: m.name, sub: `(Lv.${m.level ?? '?'}) · ${t.categories[m.category]}` }))} /></Field>
                </div>
                <Info label={t.target.def} value={fmt(target.def)} /><Info label={t.target.mdef} value={fmt(target.mdef)} /><Info label={t.target.hp} value={fmt(target.hp)} />
                <Info label={t.target.element} value={target.defenceElement} /><Info label={t.target.race} value={target.race ?? '—'} /><Info label={t.target.size} value={target.size ?? '—'} />
                <p className="col-span-2 text-xs text-faint sm:col-span-3">{t.target.defNote} <Unconfirmed /></p>
              </>
            ) : (
              <>
                <NumberField label={t.target.def} value={s.target.def} onChange={(v) => s.patch('target', { def: v })} min={0} />
                <NumberField label={t.target.mdef} value={s.target.mdef} onChange={(v) => s.patch('target', { mdef: v })} min={0} />
                <NumberField label={t.target.hp} value={s.target.hp} onChange={(v) => s.patch('target', { hp: v })} min={1} />
                <SelectField label={t.target.element} value={s.target.element} onChange={(v) => s.patch('target', { element: v })} options={ELEMENTS.map((e) => ({ value: e, label: e }))} />
                <SelectField label={t.target.size} value={s.target.size} onChange={(v) => s.patch('target', { size: v })} options={SIZES.map((e) => ({ value: e, label: e }))} />
                <Field2 label={t.target.race}><input className="min-h-10 w-full min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm " value={s.target.race} maxLength={40} onChange={(e) => s.patch('target', { race: e.target.value })} placeholder="Demon" /></Field2>
                <NumberField label={t.target.physTaken} value={s.target.physDmgTakenPct} onChange={(v) => s.patch('target', { physDmgTakenPct: v })} />
                <NumberField label={t.target.magicTaken} value={s.target.magicDmgTakenPct} onChange={(v) => s.patch('target', { magicDmgTakenPct: v })} />
                <NumberField label={t.target.reduction} value={s.target.dmgReductionBuffPct} onChange={(v) => s.patch('target', { dmgReductionBuffPct: v })} min={0} />
                {s.target.kind === 'player' && <NumberField label={t.target.pvpResist} value={s.target.pvpResistPct} onChange={(v) => s.patch('target', { pvpResistPct: v })} />}
              </>
            )}
          </div>
        </Card>}

        {sec === 'options' && <Card title={t.unconfirmed.title}>
          <p className="mb-1 text-xs text-faint">{t.unconfirmed.hint}</p>
          <Toggle badge label={UNCONFIRMED.elementStoneChangesSkillElement.label} checked={s.options.stoneElementAppliesToSkills} onChange={(v) => s.patch('options', { stoneElementAppliesToSkills: v })} />
          <Toggle badge label={UNCONFIRMED.skillDamageIsPerHit.label} checked={s.options.skillDamageIsPerHit} onChange={(v) => s.patch('options', { skillDamageIsPerHit: v })} />
        </Card>}
      </div>

      <div id="result" className="min-w-0 scroll-mt-20 space-y-4 pb-16 lg:sticky lg:top-[84px] lg:self-start lg:pb-0">
        <Card title={<span className="flex items-center gap-2">{action.kind === 'skill' && <ItemIcon name={action.skill.name} size={28} />}{t.result.title}: {result.label}</span>}>
          {!result.supported ? (
            <p className="text-sm text-danger">{t.result.unsupported}: {result.reason}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label={t.result.min} value={fmt(result.perHit.min)} />
                <Stat label={t.result.avg} value={fmt(result.perHit.avg)} />
                <Stat label={t.result.max} value={fmt(result.perHit.max)} />
                <Stat label={t.result.crit} value={fmt(result.perHit.crit)} />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat big label={t.result.expected} value={fmt(result.perHit.expected)} />
                <Stat big label={`${t.result.perCast} (${HIT_WORDS[result.hitUnit].count(result.hits)})`} value={fmt(result.perCast)} />
                <Stat big label={`${t.result.dps} (${t.result.cycle} ${fmt(result.cycleSec, 2)} ${t.result.sec})`} value={fmt(result.dps)} />
                <Stat big label={t.result.ttk} value={fmtDuration(result.ttkSec)} />
              </div>
              {result.mpPerSec > 0 && (
                <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${result.sustainable ? 'bg-ok-bg text-gem-hi ' : 'bg-danger-bg text-danger '}`}>
                  {t.result.mp}: {t.result.mpUse} {fmt(result.mpPerSec, 2)}/{t.result.sec} · {t.result.mpRegen} {fmt(result.combatMpRegen, 2)}/{t.result.sec} → {result.sustainable ? t.result.sustain : t.result.noSustain}
                </p>
              )}
              {result.perHit.avg <= 0 && <p className="mt-2 text-sm text-ember ">{result.perHit.avg < 0 ? t.result.heal : 'ธาตุนี้ทำดาเมจไม่ได้ (0%)'}</p>}
              {result.notes.length > 0 && <ul className="mt-2 list-disc pl-5 text-xs text-faint">{result.notes.map((x) => <li key={x}>{x}</li>)}</ul>}
              <details className="mt-3 rounded-lg border border-bronze-dim ">
                <summary className="min-h-10 cursor-pointer px-3 py-2 text-sm font-medium">{t.result.breakdown} ({t.result.avg}, ไม่คริ)</summary>
                <ol className="divide-y divide-rune text-sm ">
                  {result.steps.map((st) => (
                    <li key={st.step} className={`flex items-baseline justify-between gap-3 px-3 py-1.5 ${st.skipped ? 'text-faint' : ''}`}>
                      <span className="min-w-0 break-words">{st.step}. {st.label}{st.note && <span className="block text-xs text-faint">{st.note}</span>}</span>
                      <span className="shrink-0 tabular-nums">{fmt(st.value)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            </>
          )}
        </Card>

        <Card title={t.result.best}>
          <ol className="space-y-1.5">
            {ranking.map((r, i) => (
              <li key={r.skill.name} className="text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 break-words"><ItemIcon name={r.skill.name} size={20} className="mr-1 align-middle" />{i + 1}. {r.skill.name} <span className="text-xs text-faint">({r.result.element}, Lv.{r.result.label.split('Lv.')[1]})</span></span>
                  <span className="shrink-0 tabular-nums">{fmt(r.result.dps)} DPS</span>
                </div>
                <div className="mt-0.5 h-2 rounded bg-panel-2 " title={`${fmt(r.pctOfBest)}% ${t.result.ofBest}`}>
                  <div className={`h-2 rounded ${i === 0 ? 'bg-gem' : r.pctOfBest < 40 ? 'bg-[#e05d5d]' : 'bg-gem'}`} style={{ width: `${Math.max(1, Math.min(100, r.pctOfBest))}%` }} />
                </div>
                <span className="text-xs text-faint">{fmt(r.pctOfBest)}% {t.result.ofBest}</span>
              </li>
            ))}
          </ol>
        </Card>
        <WikiCredit sources={sources} />
      </div>

      {/* มือถือ/แท็บเล็ต: แถบสรุปผลติดล่างจอ (ฟอร์มยาว) — แตะเพื่อเลื่อนไปดูผลเต็ม */}
      {result.supported && (
        <a href="#result" className="fixed inset-x-0 bottom-0 z-20 border-t border-bronze-dim bg-panel/95 px-3 py-2 backdrop-blur lg:hidden "
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
          <div className="mx-auto grid max-w-6xl grid-cols-3 gap-2 text-center text-xs">
            <span className="min-w-0"><span className="block text-faint">{t.result.expected}</span><b className="text-sm tabular-nums">{fmt(result.perHit.expected)}</b></span>
            <span className="min-w-0"><span className="block text-faint">{t.result.dps}</span><b className="text-sm tabular-nums">{fmt(result.dps)}</b></span>
            <span className="min-w-0"><span className="block text-faint">{t.result.ttk}</span><b className="text-sm tabular-nums">{fmtDuration(result.ttkSec)}</b></span>
          </div>
        </a>
      )}
    </div>
  );
}

function stoneLabel(st: CombatData['stones'][number]) {
  return `${st.name} — ${stoneEffectText(st)}`;
}
function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg bg-panel-2 px-2.5 py-2 ">
      <div className="text-[12px] leading-tight text-faint ">{label}</div>
      <div className={`break-words tabular-nums font-semibold ${big ? 'text-lg' : 'text-base'}`}>{value}</div>
    </div>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-faint">{label}</div>
      <div className="break-words text-sm font-medium tabular-nums">{value}</div>
    </div>
  );
}
function Field2({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1 text-sm"><span className="text-xs text-faint ">{label}</span>{children}</label>;
}
