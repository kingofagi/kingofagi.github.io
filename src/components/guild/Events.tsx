'use client';
/** นัดกิจกรรม: สร้างนัด (+ แจ้ง Discord) · ตอบรับ · จัดปาร์ตี้ (เทียบ DPS จากบิลด์) · เช็คชื่อ + ให้แต้ม */
import { useMemo, useState } from 'react';
import { sendDiscord } from '@/lib/timer-sync.ts';
import { fmt } from '../ui.tsx';
import { EKIND_TH, PROLE_TH, fmtDate, isOfficer, rpc, sb, tbl, toLocalInput, type EventKind, type GEvent, type PartyRole, type Rsvp } from './data.ts';
import { Avatar, Empty, Panel, Section, btnDanger, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';
import { usePower } from './power.ts';
import { ItemPicker } from './ItemPicker.tsx';
import { ItemIcon, imageUrl } from '../ItemIcon.tsx';

const STATUS_TH = { yes: 'ไป', maybe: 'อาจไป', no: 'ไม่ว่าง' } as const;

/** ส่งประกาศนัดเข้า Discord เป็นการ์ด (embed) */
async function announce(d: TabProps['d'], row: Pick<GEvent, 'kind' | 'title' | 'boss' | 'server' | 'starts_at' | 'note'>, mentions: string[]) {
  if (!d.webhook) throw new Error('ยังไม่ได้ใส่ webhook ในแท็บตั้งค่ากิลด์');
  const unix = Math.floor(Date.parse(row.starts_at) / 1000);
  const roleIds = mentions.filter((m) => /^\d+$/.test(m));
  const tag = [...(mentions.includes('everyone') ? ['@everyone'] : mentions.includes('here') ? ['@here'] : []), ...roleIds.map((id) => `<@&${id}>`)].join(' ');
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  const bossImg = row.boss ? imageUrl(row.boss, 128) : null;
  // แต่ละประกาศเป็นการ์ด (embed) แยกกัน มีแถบสีด้านซ้าย → อ่านง่าย ไม่ติดกันเป็นพรืด · แท็ก role ต้องอยู่ใน content ถึงจะเด้งแจ้งเตือน
  const embed = {
    color: 0xff2d55,
    author: { name: `${d.guild.name}${d.guild.tag ? ` [${d.guild.tag}]` : ''}`.slice(0, 250), ...(d.guild.emblem ? { icon_url: d.guild.emblem } : {}) },
    title: `📅 นัด${EKIND_TH[row.kind]} · ${row.title}`.slice(0, 250),
    url: `${location.origin}${base}/guild/#tab=events`,
    ...(row.note ? { description: `📢 ${row.note}`.slice(0, 3900) } : {}),
    fields: [
      { name: '🕒 เวลา', value: `<t:${unix}:F>\n(<t:${unix}:R>)`, inline: true },
      ...(row.boss ? [{ name: '👹 บอส / ดันเจี้ยน', value: row.boss.slice(0, 100), inline: true }] : []),
      ...(row.server ? [{ name: '🌐 เซิร์ฟ', value: row.server.slice(0, 100), inline: true }] : []),
    ],
    ...(bossImg ? { thumbnail: { url: bossImg } } : {}),
    footer: { text: 'ตอบรับ ไป / อาจไป / ไม่ว่าง ที่หน้า "จัดการกิลด์" · THE PORTAL TOOLKIT' },
  };
  await sendDiscord(d.webhook, { username: d.guild.name.slice(0, 32), avatar_url: d.guild.emblem || undefined, content: tag || undefined, embeds: [embed], allowed_mentions: { parse: mentions.includes('everyone') || mentions.includes('here') ? ['everyone'] : [], roles: roleIds } });
}

function EventForm({ d, reload, props, init, onDone }: TabProps & { init?: GEvent; onDone: () => void }) {
  const [f, setF] = useState({
    kind: (init?.kind ?? 'boss') as EventKind, title: init?.title ?? '', boss: init?.boss ?? '', server: init?.server ?? d.guild.server,
    at: toLocalInput(init ? new Date(init.starts_at) : new Date(Math.ceil(Date.now() / 1800_000) * 1800_000 + 3600_000)),
    points: init?.points == null ? '' : String(init.points), note: init?.note ?? '',
  });
  const roles = d.guild.discord_roles ?? [];
  const [mentions, setMentions] = useState<string[]>(init?.mentions ?? []);
  const toggle = (id: string) => setMentions(mentions.includes(id) ? mentions.filter((x) => x !== id) : [...mentions, id].slice(0, 10));
  const [notify, setNotify] = useState(!init && !!d.webhook);
  const { busy, run, Msg } = useRun(reload);
  const submit = () => run(async () => {
    const at = new Date(f.at);
    if (Number.isNaN(at.getTime())) throw new Error('เวลาไม่ถูกต้อง');
    const row = { kind: f.kind, title: (f.title.trim() || (f.boss ? `${EKIND_TH[f.kind]} ${f.boss}` : EKIND_TH[f.kind])).slice(0, 120), boss: f.boss.trim(), server: f.server.trim(), starts_at: at.toISOString(), note: f.note.trim(), mentions, points: f.points === '' ? null : Math.max(0, Math.min(1000, Math.round(Number(f.points)))) };
    if (init) await tbl(sb()!.from('guild_events').update(row).eq('id', init.id));
    else await tbl(sb()!.from('guild_events').insert({ ...row, guild_id: d.guild.id }));
    if (notify && d.webhook) {
      try { await announce(d, row, mentions); } catch (e) { throw new Error(`บันทึกนัดแล้ว แต่ส่ง Discord ไม่สำเร็จ: ${(e as Error).message}`); }
    }
    onDone();
  });
  return (
    <Panel className="mb-6">
      <p className="mb-3 text-[16px] font-bold text-parchment-hi">{init ? 'แก้ไขนัด' : 'สร้างนัดใหม่'}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-[13px] text-muted">ประเภท<select className={`${inp} mt-1`} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as EventKind })}>{Object.entries(EKIND_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <div className="text-[13px] text-muted">บอส / ดันเจี้ยน<ItemPicker className="mt-1" label="บอส" placeholder="พิมพ์หรือเลือกบอส" items={props.catalog} cats={['boss']} value={f.boss} onChange={(v) => setF({ ...f, boss: v })} /></div>
        <label className="text-[13px] text-muted">วันเวลา<input type="datetime-local" className={`${inp} mt-1`} value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></label>
        <label className="text-[13px] text-muted">เซิร์ฟ<input className={`${inp} mt-1`} maxLength={40} value={f.server} onChange={(e) => setF({ ...f, server: e.target.value })} /></label>
        <label className="text-[13px] text-muted sm:col-span-2">ชื่อนัด<input className={`${inp} mt-1`} maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="เว้นว่าง = ตั้งจากประเภท + บอส" /></label>
        <label className="text-[13px] text-muted lg:col-span-2">แต้มเข้าร่วม<input type="number" min={0} max={1000} className={`${inp} mt-1 tabular-nums`} value={f.points} onChange={(e) => setF({ ...f, points: e.target.value })} placeholder={`ค่าเริ่มต้น ${d.guild.dkp_attend}`} /></label>
        <label className="text-[13px] text-muted sm:col-span-2 lg:col-span-4">ข้อความถึงสมาชิก (เรื่องที่ต้องการบอก)<textarea className={`${inp} mt-1 min-h-24 py-2`} maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="เช่น รวมพลหน้าประตูพอร์ทัล 5 นาทีก่อนเวลา · เตรียมยาฟื้นพลัง 20 ขวด · แทงก์ใส่ชุดกันไฟ" /><span className="mt-0.5 block text-right text-[11px] text-faint tabular-nums">{f.note.length}/1000</span></label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-[13px] text-muted">แท็ก role ใน Discord {d.webhook ? '' : '(ใช้ได้เมื่อใส่ webhook แล้ว)'}</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {[{ id: 'everyone', name: 'everyone' }, { id: 'here', name: 'here' }, ...roles].map((r) => (
            <button key={r.id} type="button" aria-pressed={mentions.includes(r.id)} onClick={() => toggle(r.id)}
              className={`inline-flex min-h-9 items-center px-3 text-[13px] ${mentions.includes(r.id) ? 'bg-parchment-hi font-semibold text-black' : 'border border-rune text-muted hover:text-parchment-hi'}`}>@{r.name}</button>
          ))}
          {!roles.length && <span className="self-center text-[12px] text-faint">เพิ่ม role ของเซิร์ฟเวอร์ได้ที่ "ตั้งค่ากิลด์"</span>}
        </div>
      </fieldset>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {d.webhook ? <label className="flex items-center gap-2 text-[14px] text-muted"><input type="checkbox" className="size-4 accent-white" checked={notify} onChange={(e) => setNotify(e.target.checked)} />แจ้งเข้า Discord</label> : <span className="text-[12px] text-faint">ใส่ webhook ในแท็บตั้งค่ากิลด์เพื่อแจ้งเข้า Discord</span>}
        <span className="ml-auto flex gap-2"><button type="button" className={btnGhost} onClick={onDone}>ยกเลิก</button><button type="button" className={btnPrimary} disabled={busy} onClick={submit}>{init ? 'บันทึกการแก้ไข' : 'สร้างนัด'}</button></span>
      </div>
      <div className="mt-2"><Msg /></div>
    </Panel>
  );
}

function EventDetail({ e, ...p }: TabProps & { e: GEvent }) {
  const { d, reload, props } = p;
  const off = isOfficer(d.me);
  const rs = d.rsvps.filter((r) => r.event_id === e.id);
  const my = rs.find((r) => r.user_id === d.me.user_id);
  const [myRole, setMyRole] = useState<PartyRole>(my?.role ?? 'dps');
  const [mode, setMode] = useState<'' | 'party' | 'check' | 'edit'>('');
  const [checked, setChecked] = useState<Set<string>>(() => new Set(rs.some((r) => r.attended) ? rs.filter((r) => r.attended).map((r) => r.user_id) : rs.filter((r) => r.status === 'yes').map((r) => r.user_id)));
  const { busy, run, Msg } = useRun(reload);
  const power = usePower(d.members, e.boss, props);
  const byStatus = (s: Rsvp['status']) => rs.filter((r) => r.status === s);
  const memberOf = (id: string) => d.members.find((m) => m.user_id === id);
  const going = rs.filter((r) => r.status !== 'no' || r.party != null);
  const parties = useMemo(() => {
    const n = Math.max(2, ...going.map((r) => r.party ?? 0)) ;
    return Array.from({ length: n }, (_, i) => going.filter((r) => r.party === i + 1));
  }, [going]);
  const unassigned = going.filter((r) => r.party == null);
  const pts = e.points ?? d.guild.dkp_attend;

  const Person = ({ r, right }: { r: Rsvp; right?: React.ReactNode }) => {
    const m = memberOf(r.user_id); const pw = power.get(r.user_id);
    return (
      <li className="flex items-center gap-3 border border-bronze-dim bg-obsidian px-3 py-2">
        <Avatar m={m} size={28} />
        <span className="min-w-0 flex-1"><span className="block truncate text-[14px] text-parchment-hi">{m?.name ?? 'อดีตสมาชิก'}</span>
          <span className="block truncate text-[12px] text-faint">{PROLE_TH[r.role]}{m?.job ? ` · ${m.job}` : ''}{m ? ` · Lv.${m.level}` : ''}{pw ? ` · DPS ${fmt(pw.dps)}` : ''}</span></span>
        {right}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-5 border-t border-bronze-dim pt-4">
      {(e.note || e.mentions?.length > 0) && (
        <div className="border-l-2 border-signal bg-obsidian px-4 py-3">
          {e.mentions?.length > 0 && <p className="mb-1 flex flex-wrap gap-1.5 text-[12px] text-faint">แท็ก: {e.mentions.map((id) => <span key={id} className="border border-rune px-1.5 text-muted">@{id === 'everyone' || id === 'here' ? id : d.guild.discord_roles?.find((r) => r.id === id)?.name ?? id}</span>)}</p>}
          {e.note && <p className="text-[14px] whitespace-pre-wrap text-parchment-hi">{e.note}</p>}
        </div>
      )}
      {/* ตอบรับของฉัน */}
      {!e.closed && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-muted">คุณจะไปไหม:</span>
          <select aria-label="บทบาทของฉัน" className={`${inp} !min-h-10 !w-auto`} value={myRole} onChange={(x) => setMyRole(x.target.value as PartyRole)}>{Object.entries(PROLE_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          {(['yes', 'maybe', 'no'] as const).map((s) => (
            <button key={s} type="button" disabled={busy} aria-pressed={my?.status === s} onClick={() => run(() => rpc('rsvp', { e: e.id, p_status: s, p_role: myRole }))}
              className={my?.status === s ? `${btnPrimary} !min-h-10` : `${btnSecondary} !min-h-10`}>{STATUS_TH[s]}</button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(['yes', 'maybe', 'no'] as const).map((s) => (
          <div key={s}>
            <p className="mb-2 text-[13px] font-semibold text-parchment-hi">{STATUS_TH[s]} <span className="font-normal text-faint">{byStatus(s).length}</span></p>
            {byStatus(s).length ? <ul className="flex flex-col gap-1">{byStatus(s).map((r) => <Person key={r.user_id} r={r} right={r.attended ? <span className="text-[12px] text-parchment-hi">มาจริง ✓</span> : null} />)}</ul> : <p className="text-[13px] text-faint">—</p>}
          </div>
        ))}
      </div>

      {off && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={mode === 'party' ? btnPrimary : btnSecondary} onClick={() => setMode(mode === 'party' ? '' : 'party')}>จัดปาร์ตี้</button>
          <button type="button" className={mode === 'check' ? btnPrimary : btnSecondary} onClick={() => setMode(mode === 'check' ? '' : 'check')}>เช็คชื่อ{e.closed ? ' (แก้ไข)' : ''}</button>
          <button type="button" className={btnGhost} onClick={() => setMode(mode === 'edit' ? '' : 'edit')}>แก้ไขนัด</button>
          {d.webhook && <button type="button" className={btnGhost} disabled={busy} onClick={() => confirm('ส่งประกาศนัดนี้เข้า Discord อีกครั้ง?') && run(() => announce(d, e, e.mentions ?? []), 'ส่งประกาศเข้า Discord แล้ว')}>ส่งประกาศซ้ำ</button>}
          <button type="button" className={btnDanger} disabled={busy} onClick={() => confirm(`ลบนัด "${e.title}"? แต้มที่ให้จากนัดนี้จะถูกลบด้วย`) && run(() => tbl(sb()!.from('guild_events').delete().eq('id', e.id)), 'ลบนัดแล้ว')}>ลบนัด</button>
        </div>
      )}
      <Msg />
      {mode === 'edit' && <EventForm {...p} init={e} onDone={() => setMode('')} />}

      {(mode === 'party' || (!off && parties.some((x) => x.length))) && (
        <div>
          <p className="mb-2 text-[13px] text-muted">{e.boss && power.size ? `DPS ประเมินจากบิลด์ที่แนบ กับ ${e.boss}` : 'แนบบิลด์ในโปรไฟล์ + ใส่ชื่อบอสในนัด เพื่อดู DPS ประเมิน'}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {parties.map((list, i) => {
              const total = list.reduce((s, r) => s + (power.get(r.user_id)?.dps ?? 0), 0);
              const roles = list.reduce<Record<string, number>>((a, r) => ({ ...a, [r.role]: (a[r.role] ?? 0) + 1 }), {});
              return (
                <div key={i} className="border border-bronze-dim">
                  <div className="flex items-baseline justify-between bg-panel px-3 py-2"><p className="font-bold text-parchment-hi">ปาร์ตี้ {i + 1}</p><p className="text-[12px] text-faint tabular-nums">{list.length} คน{total ? ` · DPS ${fmt(total)}` : ''}</p></div>
                  <p className="px-3 py-1.5 text-[12px] text-faint">{Object.entries(roles).map(([k, v]) => `${PROLE_TH[k as PartyRole]} ${v}`).join(' · ') || 'ยังไม่มีคน'}</p>
                  <ul className="flex flex-col gap-1">{list.map((r) => <Person key={r.user_id} r={r} right={mode === 'party' && <button type="button" className={btnGhost} disabled={busy} onClick={() => run(() => rpc('set_party', { e: e.id, u: r.user_id, p: null }))} aria-label="เอาออกจากปาร์ตี้">✕</button>} />)}</ul>
                </div>
              );
            })}
          </div>
          {mode === 'party' && (
            <div className="mt-4">
              <p className="mb-2 text-[13px] font-semibold text-parchment-hi">ยังไม่ได้จัด <span className="font-normal text-faint">{unassigned.length}</span></p>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {unassigned.map((r) => (
                  <Person key={r.user_id} r={r} right={
                    <select aria-label="ใส่ปาร์ตี้" className={`${inp} !min-h-9 !w-auto`} value="" disabled={busy} onChange={(x) => run(() => rpc('set_party', { e: e.id, u: r.user_id, p: Number(x.target.value) }))}>
                      <option value="">ใส่ปาร์ตี้…</option>{Array.from({ length: parties.length + 1 }, (_, i) => <option key={i} value={i + 1}>ปาร์ตี้ {i + 1}{i === parties.length ? ' (ใหม่)' : ''}</option>)}
                    </select>} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {mode === 'check' && (
        <Panel>
          <p className="text-[14px] text-muted">ติ๊กคนที่มาจริง แล้วกดบันทึก — ได้คนละ <b className="text-parchment-hi">{pts}</b> แต้ม (บันทึกซ้ำได้ แต้มของนัดนี้คิดใหม่ทั้งหมด)</p>
          <div className="mt-3 flex gap-2"><button type="button" className={btnGhost} onClick={() => setChecked(new Set(d.members.map((m) => m.user_id)))}>เลือกทุกคน</button><button type="button" className={btnGhost} onClick={() => setChecked(new Set())}>ล้าง</button></div>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {d.members.map((m) => (
              <li key={m.user_id} className="border border-bronze-dim bg-obsidian">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3">
                  <input type="checkbox" className="size-4 accent-white" checked={checked.has(m.user_id)} onChange={(x) => { const n = new Set(checked); if (x.target.checked) n.add(m.user_id); else n.delete(m.user_id); setChecked(n); }} />
                  <Avatar m={m} size={24} /><span className="truncate text-[14px] text-parchment-hi">{m.name}</span>
                  <span className="ml-auto text-[12px] text-faint">{STATUS_TH[rs.find((r) => r.user_id === m.user_id)?.status ?? 'no'] ?? ''}</span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" className={`${btnPrimary} mt-4`} disabled={busy} onClick={() => run(() => rpc('set_attendance', { e: e.id, users: [...checked] }), `เช็คชื่อแล้ว ${checked.size} คน`).then((ok) => ok && setMode(''))}>บันทึกเช็คชื่อ ({checked.size} คน)</button>
        </Panel>
      )}
    </div>
  );
}

export function Events(p: TabProps) {
  const { d } = p;
  const off = isOfficer(d.me);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [show, setShow] = useState<'upcoming' | 'past'>('upcoming');
  const cut = Date.now() - 3 * 3600_000;
  const list = d.events.filter((e) => (show === 'upcoming' ? !e.closed && Date.parse(e.starts_at) >= cut : e.closed || Date.parse(e.starts_at) < cut))
    .sort((a, b) => (show === 'upcoming' ? 1 : -1) * (Date.parse(a.starts_at) - Date.parse(b.starts_at)));
  return (
    <Section eyebrow="Events" title="นัดกิจกรรม" right={
      <>
        <select className={`${inp} !min-h-10 !w-auto`} value={show} onChange={(e) => setShow(e.target.value as 'upcoming' | 'past')} aria-label="ช่วงเวลา"><option value="upcoming">ที่จะถึง</option><option value="past">ผ่านไปแล้ว / เช็คชื่อแล้ว</option></select>
        {off && !creating && <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>สร้างนัด</button>}
      </>
    }>
      {creating && <EventForm {...p} onDone={() => setCreating(false)} />}
      {!list.length ? <Empty>{show === 'upcoming' ? `ยังไม่มีนัดที่จะถึง${off ? ' — กด "สร้างนัด"' : ''}` : 'ยังไม่มีนัดที่ผ่านไป'}</Empty> : (
        <ul className="flex flex-col gap-4">
          {list.map((e) => {
            const rs = d.rsvps.filter((r) => r.event_id === e.id);
            const my = rs.find((r) => r.user_id === d.me.user_id);
            const isOpen = open === e.id;
            const when = new Date(e.starts_at);
            return (
              <li key={e.id} className="border border-bronze-dim bg-panel">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)} className="flex w-full items-center gap-4 p-4 text-left hover:bg-panel-2 sm:p-5">
                  <span className="flex w-16 shrink-0 flex-col items-center border-r border-bronze-dim pr-4 text-center">
                    <span className="text-[12px] text-faint">{when.toLocaleDateString('th-TH', { month: 'short' })}</span>
                    <span className="font-display text-[28px] leading-none font-bold text-parchment-hi tabular-nums">{when.getDate()}</span>
                    <span className="text-[12px] text-muted tabular-nums">{when.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>
                  </span>
                  {e.boss && <span className="hidden size-14 shrink-0 items-center justify-center bg-panel-2 sm:flex"><ItemIcon name={e.boss} size={48} fallback={e.boss.slice(0, 1)} /></span>}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] text-faint">{EKIND_TH[e.kind]}{e.boss ? ` · ${e.boss}` : ''}{e.server ? ` · เซิร์ฟ ${e.server}` : ''}{e.closed ? ' · เช็คชื่อแล้ว' : ''}</span>
                    <span className="block truncate text-[18px] font-bold text-parchment-hi">{e.title}</span>
                    <span className="block text-[13px] text-muted">ไป {rs.filter((r) => r.status === 'yes').length} · อาจไป {rs.filter((r) => r.status === 'maybe').length} · {my ? `คุณ: ${STATUS_TH[my.status]}` : 'คุณยังไม่ตอบ'}{e.note ? ` · 📢 ${e.note.split('\n')[0].slice(0, 60)}` : ''}</span>
                  </span>
                  <span aria-hidden className={`text-faint transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span>
                </button>
                {isOpen && <div className="px-4 pb-5 sm:px-5"><EventDetail {...p} e={e} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-[12px] text-faint">เวลาแสดงตามเวลาเครื่องของคุณ · ข้อมูลอัปเดตเองทุก 30 วินาที ({fmtDate(new Date().toISOString())})</p>
    </Section>
  );
}
