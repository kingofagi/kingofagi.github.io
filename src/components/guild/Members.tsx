'use client';
/** จัดการสมาชิก: โปรไฟล์ของฉัน (อาชีพ/เผ่า/เลเวล/บิลด์) · รายชื่อ + ยศ + บิลด์ + ใช้งานล่าสุด · ตั้งยศ/เชิญออก */
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useBuild } from '@/lib/build-store.ts';
import { encodeState } from '@/lib/build-io.ts';
import { ROLE_TH, daysAgo, isOfficer, pointsByUser, attendByUser, rpc, sb, tbl, type Member, type Role } from './data.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { MemberGear } from './MemberGear.tsx';
import { Avatar, CopyBtn, Empty, Panel, RoleBadge, Section, btnDanger, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

function MyProfile({ d, reload, props }: TabProps) {
  const me = d.me;
  const [f, setF] = useState({ name: me.name, game_uid: me.game_uid ?? '', job: me.job, race: me.race, level: me.level, note: me.note, build_name: me.build_name, build_code: me.build_code });
  const lib = useBuild((s) => s.library);
  const [ready, setReady] = useState(false);
  useEffect(() => { Promise.resolve(useBuild.persist.rehydrate()).finally(() => setReady(true)); }, []);
  const { busy, run, Msg } = useRun(reload);
  const pickBuild = (v: string) => {
    if (v === '') return setF({ ...f, build_name: '', build_code: '' });
    if (v === '__current') { const s = useBuild.getState(); return setF({ ...f, build_name: s.name, build_code: encodeState(s, props.build.races), job: f.job || s.job, race: f.race || s.race, level: s.level || f.level }); }
    const e = lib.find((x) => x.id === v); if (e) setF({ ...f, build_name: e.name, build_code: e.code });
  };
  const save = () => run(() => tbl(sb()!.from('guild_members').update({ ...f, name: f.name.trim(), game_uid: f.game_uid.trim(), level: Math.max(1, Math.min(999, Math.round(f.level) || 1)) }).eq('guild_id', d.guild.id).eq('user_id', me.user_id)), 'บันทึกโปรไฟล์แล้ว');
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3"><Avatar m={me} size={44} />
        <div className="min-w-0"><p className="text-[16px] font-bold text-parchment-hi">โปรไฟล์ของฉัน <span className="text-[13px] font-normal text-faint">· {ROLE_TH[me.role]}</span></p>
          <p className="flex flex-wrap items-center gap-x-3 text-[12px] text-faint"><span>Discord: <b className="font-medium text-muted">{me.discord_name || me.discord || '-'}</b>{me.discord ? ` (@${me.discord})` : ''}</span>{me.discord_id && <span>Discord ID <CopyBtn value={me.discord_id} label="Discord ID" /></span>}</p>
          <p className="text-[12px] text-faint">ชื่อและรูป Discord อัปเดตเองทุกครั้งที่เปิดหน้า</p></div></div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-[13px] text-muted">ชื่อในเกม<input className={`${inp} mt-1`} maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="text-[13px] text-muted">UserID ในเกม<input className={`${inp} mt-1 font-mono`} maxLength={40} value={f.game_uid} onChange={(e) => setF({ ...f, game_uid: e.target.value.trim() })} placeholder="เช่น 1234567890" /></label>
        <label className="text-[13px] text-muted">อาชีพ<select className={`${inp} mt-1`} value={f.job} onChange={(e) => setF({ ...f, job: e.target.value })}><option value="">— ไม่ระบุ —</option>{props.jobs.map((j) => <option key={j}>{j}</option>)}</select></label>
        <label className="text-[13px] text-muted">เผ่า<select className={`${inp} mt-1`} value={f.race} onChange={(e) => setF({ ...f, race: e.target.value })}><option value="">— ไม่ระบุ —</option>{props.build.races.map((r) => <option key={r.name}>{r.name}</option>)}</select></label>
        <label className="text-[13px] text-muted">เลเวล<input type="number" min={1} max={999} className={`${inp} mt-1 tabular-nums`} value={f.level} onChange={(e) => setF({ ...f, level: Number(e.target.value) })} /></label>
        <label className="text-[13px] text-muted sm:col-span-2">แนบบิลด์<select className={`${inp} mt-1`} value="" onChange={(e) => pickBuild(e.target.value)} disabled={!ready}>
          <option value="">{f.build_code ? `ตอนนี้: ${f.build_name || 'บิลด์'} — เปลี่ยน…` : '— เลือกบิลด์ —'}</option>
          <option value="__current">บิลด์ที่เปิดอยู่ในหน้าจัดชุด</option>
          {lib.map((e) => <option key={e.id} value={e.id}>คลัง: {e.name}</option>)}
        </select></label>
        <label className="text-[13px] text-muted sm:col-span-2">หมายเหตุ<input className={`${inp} mt-1`} maxLength={200} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="เช่น ออนไลน์ 2 ทุ่ม–เที่ยงคืน" /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btnPrimary} disabled={busy} onClick={save}>บันทึกโปรไฟล์</button>
        {f.build_code && <button type="button" className={btnGhost} onClick={() => setF({ ...f, build_name: '', build_code: '' })}>เอาบิลด์ออก</button>}
        <Msg />
      </div>
    </Panel>
  );
}

export function Members(p: TabProps & { onLeft: () => void }) {
  const { d, reload, onLeft } = p;
  const off = isOfficer(d.me);
  const leader = d.me.role === 'leader';
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'' | Role>('');
  const [idle, setIdle] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const pts = useMemo(() => pointsByUser(d.points), [d.points]);
  const att = useMemo(() => attendByUser(d.rsvps), [d.rsvps]);
  const order: Record<Role, number> = { leader: 0, officer: 1, member: 2 };
  const list = d.members
    .filter((m) => (!role || m.role === role) && (!idle || daysAgo(m.last_active) >= 14) && (!q || `${m.name} ${m.discord} ${m.discord_name} ${m.discord_id} ${m.game_uid} ${m.job} ${m.race}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => order[a.role] - order[b.role] || b.level - a.level || a.name.localeCompare(b.name));
  const { busy, run, Msg } = useRun(reload);
  const leave = useRun();

  const act = (m: Member) => {
    const canKick = m.user_id !== d.me.user_id && (leader || (d.me.role === 'officer' && m.role === 'member'));
    return (
      <div className="flex flex-wrap items-center justify-end gap-1">
        {leader && m.user_id !== d.me.user_id && (
          <select aria-label={`ยศของ ${m.name}`} className={`${inp} !min-h-9 !w-auto !text-[13px]`} value={m.role} disabled={busy}
            onChange={(e) => { const r = e.target.value as Role; if (r === 'leader' && !confirm(`โอนหัวหน้ากิลด์ให้ ${m.name}? คุณจะกลายเป็นรองหัวหน้า`)) return; run(() => rpc('set_member_role', { g: d.guild.id, u: m.user_id, r }), 'เปลี่ยนยศแล้ว'); }}>
            <option value="member">สมาชิก</option><option value="officer">รองหัวหน้า</option><option value="leader">โอนหัวหน้า</option>
          </select>
        )}
        {canKick && <button type="button" className={btnDanger} disabled={busy} onClick={() => confirm(`เชิญ ${m.name} ออกจากกิลด์?`) && run(() => rpc('kick_member', { g: d.guild.id, u: m.user_id }), 'เชิญออกแล้ว')}>เชิญออก</button>}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-10">
      <MyProfile {...p} />
      <Section eyebrow="Members" title={`สมาชิกทั้งหมด ${d.members.length} คน`} right={
        <>
          <input className={`${inp} !min-h-10 !w-48`} placeholder="ค้นหาชื่อ/ID/อาชีพ" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาสมาชิก" />
          <select className={`${inp} !min-h-10 !w-auto`} value={role} onChange={(e) => setRole(e.target.value as Role | '')} aria-label="กรองยศ"><option value="">ทุกยศ</option><option value="leader">หัวหน้า</option><option value="officer">รองหัวหน้า</option><option value="member">สมาชิก</option></select>
          <label className="flex min-h-10 items-center gap-2 border border-rune px-3 text-[13px] text-muted"><input type="checkbox" className="accent-white" checked={idle} onChange={(e) => setIdle(e.target.checked)} />หายไป ≥ 14 วัน</label>
        </>
      }>
        <Msg />
        {!list.length ? <Empty>ไม่พบสมาชิกตามตัวกรอง</Empty> : (
          <div className="overflow-x-auto border border-bronze-dim">
            <table className="w-full min-w-[900px] text-left text-[14px]">
              <thead className="bg-panel text-[12px] text-faint"><tr>
                <th className="px-4 py-3 font-medium">ชื่อในเกม / Discord</th><th className="px-3 py-3 font-medium">UserID</th><th className="px-3 py-3 font-medium">ยศ</th><th className="px-3 py-3 font-medium">อาชีพ / เผ่า</th>
                <th className="px-3 py-3 text-right font-medium">เลเวล</th><th className="px-3 py-3 font-medium">ของ / บิลด์</th><th className="px-3 py-3 text-right font-medium">แต้ม</th>
                <th className="px-3 py-3 text-right font-medium">เข้าร่วม</th><th className="px-3 py-3 font-medium">ใช้งานล่าสุด</th>{off && <th className="px-4 py-3" />}
              </tr></thead>
              <tbody className="divide-y divide-bronze-dim">
                {list.map((m) => {
                  const days = daysAgo(m.last_active);
                  const isOpen = open === m.user_id;
                  return (
                    <Fragment key={m.user_id}>
                    <tr className={`hover:bg-panel/60 ${isOpen ? 'bg-panel/60' : ''}`}>
                      <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar m={m} size={32} /><div className="min-w-0"><p className="truncate font-semibold text-parchment-hi">{m.name}{m.user_id === d.me.user_id && <span className="ml-1 text-[12px] font-normal text-faint">(คุณ)</span>}</p><p className="truncate text-[12px] text-faint">{m.discord_name || m.discord}{m.discord && m.discord !== m.discord_name ? ` @${m.discord}` : ''}{m.note ? ` · ${m.note}` : ''}</p></div></div></td>
                      <td className="px-3 py-3">{m.game_uid ? <CopyBtn value={m.game_uid} label="UserID" /> : <span className="text-faint">-</span>}{m.discord_id && <span className="block text-[11px] text-faint" title="Discord ID">DC <CopyBtn value={m.discord_id} label="Discord ID" /></span>}</td>
                      <td className="px-3 py-3"><RoleBadge role={m.role} /></td>
                      <td className="px-3 py-3 text-muted">{m.job || '-'}{m.race ? <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-faint"><ItemIcon name={m.race} size={20} />{m.race}</span> : null}</td>
                      <td className="px-3 py-3 text-right text-parchment-hi tabular-nums">{m.level}</td>
                      <td className="px-3 py-3">{m.build_code ? <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : m.user_id)} className="inline-flex items-center gap-1.5 text-parchment-hi underline decoration-rune underline-offset-4 hover:decoration-parchment-hi">{isOpen ? 'ซ่อนของ' : `ดูของ${m.build_name ? ` · ${m.build_name}` : ''}`}<span aria-hidden className={`transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span></button> : <span className="text-faint">-</span>}</td>
                      <td className="px-3 py-3 text-right text-parchment-hi tabular-nums">{pts.get(m.user_id) ?? 0}</td>
                      <td className="px-3 py-3 text-right text-muted tabular-nums">{att.get(m.user_id) ?? 0}</td>
                      <td className={`px-3 py-3 tabular-nums ${days >= 14 ? 'text-danger' : 'text-muted'}`}>{days <= 0 ? 'วันนี้' : `${days} วันก่อน`}</td>
                      {off && <td className="px-4 py-3">{act(m)}</td>}
                    </tr>
                    {isOpen && <tr><td colSpan={off ? 10 : 9} className="bg-panel/40 px-4 py-4"><MemberGear m={m} props={p.props} /></td></tr>}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <div className="flex flex-wrap items-center gap-3 border-t border-bronze-dim pt-5">
        <button type="button" className={btnSecondary} disabled={leave.busy}
          onClick={() => confirm(d.me.role === 'leader' && d.members.length === 1 ? 'คุณเป็นสมาชิกคนสุดท้าย — ออกแล้วกิลด์จะถูกลบ ยืนยัน?' : 'ออกจากกิลด์นี้?') && leave.run(async () => { await rpc('leave_guild', { g: d.guild.id }); onLeft(); })}>
          ออกจากกิลด์
        </button>
        <leave.Msg />
        {d.me.role === 'leader' && d.members.length > 1 && <p className="text-[12px] text-faint">หัวหน้าต้องโอนตำแหน่งให้คนอื่นก่อนออก</p>}
      </div>
    </div>
  );
}
