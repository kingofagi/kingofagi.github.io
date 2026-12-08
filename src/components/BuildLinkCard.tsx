'use client';
/**
 * หน้าคำนวณดาเมจ: แสดง/ซิงค์สเตตัสจากหน้าจัดชุดตัวละคร — บัฟอาหาร, สกิลบัฟ, หิน, Codex
 * เปิดโหมดซิงค์ = ค่าผู้โจมตีอัปเดตตาม build ทุกครั้งที่ build/บัฟเปลี่ยน (แก้เลขเองได้ จนกว่า build จะเปลี่ยนอีก)
 */
import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import type { BuildPageData, CombatData } from '@/lib/data.ts';
import { useBuildStats } from '@/lib/use-build-stats.ts';
import { calcPatchFromBuild } from '@/lib/build-to-calc.ts';
import { useCalc } from '@/lib/store.ts';
import { useHydrated } from '@/lib/use-calc-inputs.ts';
import { codexPctFor } from '@/engine/codex.ts';
import type { Target } from '@/engine/combat.ts';
import { BuffPanel } from './build/BuffPanel.tsx';
import { IconNames, ItemIcon } from './ItemIcon.tsx';
import { Card, Toggle, fmt } from './ui.tsx';

export function BuildLinkCard({ build, stones, target, compact }: { build: BuildPageData; stones: CombatData['stones']; target: Target; compact?: boolean }) {
  const { b, stats, ready, hasBuild } = useBuildStats(build, stones);
  const fromBuild = useCalc((s) => s.fromBuild);
  const set = useCalc((s) => s.set);
  const patch = useCalc((s) => s.patch);
  const calcPatch = useMemo(() => calcPatchFromBuild(stats, b.codex), [stats, b.codex]);
  const sig = useMemo(() => JSON.stringify([calcPatch, b.job]), [calcPatch, b.job]);
  const last = useRef('');
  const calcReady = useHydrated();

  // ซิงค์เฉพาะตอนค่าจาก build เปลี่ยนจริง (กันลูป/กันทับตัวเลขที่ผู้ใช้แก้เอง)
  useEffect(() => {
    if (!ready || !calcReady || !fromBuild || !hasBuild || sig === last.current) return;
    last.current = sig;
    set('job', b.job);
    patch('attacker', calcPatch);
  }, [ready, calcReady, fromBuild, hasBuild, sig, calcPatch, b.job, set, patch]);

  // Codex ผูกกับบัญชี (ไม่ขึ้นกับว่ามีของใส่ไหม) → ซิงค์แยก ให้ตรงกับการ์ด Codex ด้านบนเสมอเมื่อเปิดโหมดอัตโนมัติ
  useEffect(() => { if (ready && calcReady && fromBuild) patch('attacker', { codex: b.codex }); }, [ready, calcReady, fromBuild, b.codex, patch]);

  const turnOn = (v: boolean) => { set('fromBuild', v); if (v) last.current = ''; };
  const activeSkills = Object.entries(b.buffs.skills).filter(([, v]) => v.level > 0);
  const codexNow = codexPctFor(b.codex, target.race, target.size);
  const D = stats.derived;

  if (!ready) return <Card title="จากหน้าจัดชุดตัวละคร"><p className="text-sm text-faint">กำลังโหลดบิลด์…</p></Card>;
  if (!hasBuild) return (
    <Card title="จากหน้าจัดชุดตัวละคร">
      <p className="text-sm text-muted">ยังไม่มีบิลด์ — ไปใส่ของ/แจกแต้มที่ <Link href="/build/" className="text-gem underline">หน้าจัดชุดตัวละคร</Link> แล้วสเตตัส บัฟ หิน โคเด็กซ์ จะมาขึ้นที่นี่เอง</p>
    </Card>
  );

  if (compact) return (
    <Card title="ผู้โจมตี = บิลด์นี้">
      <Toggle checked={fromBuild} onChange={turnOn} label={<>ใช้สเตตัสจากบิลด์ด้านบนอัตโนมัติ <span className="text-xs text-faint">(รวมบัฟ หิน โคเด็กซ์ แล้ว)</span></>} />
      {!fromBuild && <p className="text-xs text-ember">ปิดอยู่ — ค่าผู้โจมตีด้านล่างเป็นค่าที่กรอกเอง</p>}
    </Card>
  );
  return (
    <Card title="จากหน้าจัดชุดตัวละคร" right={<Link href="/build/" className="inline-flex min-h-11 items-center px-2 text-sm text-gem underline">แก้บิลด์</Link>}>
      <Toggle checked={fromBuild} onChange={turnOn} label={<>ใช้สเตตัสจากบิลด์ <b className="text-parchment-hi">{b.name}</b> อัตโนมัติ <span className="text-xs text-faint">({b.job} · {b.race} · Lv.{b.level})</span></>} />
      {!fromBuild && <p className="text-xs text-ember">ปิดอยู่ — ค่าผู้โจมตีด้านล่างเป็นค่าที่กรอกเอง</p>}

      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Mini k="M.ATK" v={fmt(D['M.ATK'].value)} /><Mini k="P.ATK" v={fmt(D['P.ATK'].value)} />
        <Mini k="Crit" v={`${fmt(D['Crit Rate'].value, 1)}% / ${fmt(D['Crit Dmg'].value, 0)}%`} />
        <Mini k="Dmg Up" v={`${fmt(D['Dmg Up'].value, 1)}%${D['Dmg Up'].lost > 0 ? ` (เกิน cap)` : ''}`} />
      </dl>

      <ul className="mt-3 flex flex-col gap-1.5 text-sm">
        <Row label="บัฟอาหาร">
          {b.buffs.foods.length ? b.buffs.foods.map((f) => {
            const info = stats.buffs.find((x) => x.name === f);
            return <span key={f} className="inline-flex items-center gap-1.5"><ItemIcon name={f} size={22} /><span className="text-parchment-hi">{f}</span>{info?.effects.length ? <span className="text-xs text-gem">{info.effects.join(' · ')}</span> : null}</span>;
          }) : <span className="text-faint">ไม่ได้กิน</span>}
        </Row>
        <Row label="สกิลบัฟ">
          {activeSkills.length ? activeSkills.map(([name, v]) => {
            const info = stats.buffs.find((x) => x.name === `${name} Lv.${v.level}`);
            return <span key={name} className="inline-flex items-center gap-1.5"><ItemIcon name={name} size={22} /><span className="text-parchment-hi">{name} Lv.{v.level}</span>{info ? <span className="text-xs text-gem">{info.effects.join(' · ')}</span> : null}</span>;
          }) : <span className="text-faint">ไม่ได้เปิด</span>}
        </Row>
        <Row label="หินวิญญาณ">{stats.stones.length ? <span className="text-parchment">{stats.stones.length} ก้อน <IconNames className="text-xs text-faint" names={stats.stones.map((s) => s.name)} iconPrefix="SS: " /></span> : <span className="text-faint">ไม่มี</span>}</Row>
        <Row label="โคเด็กซ์">{codexNow > 0 ? <span className="text-gem">+{fmt(codexNow, 1)}% กับเป้านี้</span> : <span className="text-faint">0% กับเป้านี้</span>}</Row>
        {stats.dualWield && <Row label="อาวุธ"><span className="text-parchment">ถือคู่ {stats.weaponType} + {stats.offWeaponType}</span></Row>}
      </ul>

      <details className="mt-3 border-t border-rune pt-1">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm text-parchment">เปิด/ปิดบัฟจากหน้านี้</summary>
        <div className="pt-2">
          <BuffPanel foods={build.buffFoods} skills={build.buffSkills} buffs={b.buffs} stats={stats} onChange={(v) => b.setField('buffs', v)} />
        </div>
      </details>
    </Card>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="clip-oct-sm flex min-w-0 flex-col bg-panel-2 px-2.5 py-1.5">
      <dt className="text-[12px] text-muted">{k}</dt>
      <dd className="font-display text-[16px] font-bold break-words text-gem tabular-nums">{v}</dd>
    </div>
  );
}
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-1 border-b border-rune pb-1.5 sm:flex-row sm:gap-3">
      <span className="w-24 shrink-0 text-xs text-muted sm:pt-0.5">{label}</span>
      <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 break-words">{children}</span>
    </li>
  );
}
