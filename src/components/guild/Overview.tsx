'use client';
/** ดูภาพรวม: ตัวเลขหลัก · กิจกรรมถัดไป · ประกาศ/กฎ (หัวหน้า/รองโพสต์ได้) */
import { useState } from 'react';
import { EKIND_TH, fmtDate, isOfficer, pointsByUser, sb, tbl, type Post } from './data.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { Empty, Panel, Section, Stat, Who, btnDanger, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

export function Overview({ d, reload, go }: TabProps & { go: (t: 'events' | 'members') => void }) {
  const off = isOfficer(d.me);
  const pts = pointsByUser(d.points).get(d.me.user_id) ?? 0;
  const active7 = d.members.filter((m) => Date.now() - Date.parse(m.last_active) < 7 * 86400_000).length;
  const next = d.events.filter((e) => !e.closed && Date.parse(e.starts_at) > Date.now() - 3 * 3600_000).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const posts = [...d.posts].sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.created_at) - Date.parse(a.created_at));
  const [edit, setEdit] = useState<Partial<Post> | null>(null);
  const { busy, run, Msg } = useRun(reload);

  const save = () => run(async () => {
    const body = { kind: edit!.kind ?? 'news', title: (edit!.title ?? '').trim(), body: (edit!.body ?? '').trim(), pinned: !!edit!.pinned };
    if (edit!.id) await tbl(sb()!.from('guild_posts').update(body).eq('id', edit!.id));
    else await tbl(sb()!.from('guild_posts').insert({ ...body, guild_id: d.guild.id }));
    setEdit(null);
  }, 'บันทึกประกาศแล้ว');

  return (
    <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-w-0 flex-col gap-10">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Stat label="สมาชิก" value={d.members.length} sub={`ออนไลน์ใน 7 วัน ${active7} คน`} />
          <Stat label="กิจกรรมที่จะถึง" value={next.length} />
          <Stat label="แต้มของฉัน" value={pts} sub="DKP" />
          <Stat label="ของในคลัง" value={d.bank.reduce((s, b) => s + b.qty, 0)} sub={`${d.bank.length} รายการ`} />
        </div>

        <Section eyebrow="Announcements" title="ประกาศและกฎกิลด์" right={off && !edit && <button type="button" className={btnSecondary} onClick={() => setEdit({ kind: 'news' })}>เขียนประกาศ</button>}>
          {edit && (
            <Panel className="mb-4">
              <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                <select className={inp} value={edit.kind ?? 'news'} onChange={(e) => setEdit({ ...edit, kind: e.target.value as Post['kind'] })} aria-label="ประเภท">
                  <option value="news">ประกาศ</option><option value="rule">กฎกิลด์</option>
                </select>
                <input className={inp} placeholder="หัวข้อ" maxLength={120} value={edit.title ?? ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
                <textarea className={`${inp} min-h-32 py-2 sm:col-span-2`} placeholder="รายละเอียด" maxLength={4000} value={edit.body ?? ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
                <label className="flex items-center gap-2 text-[14px] text-muted"><input type="checkbox" className="size-4 accent-white" checked={!!edit.pinned} onChange={(e) => setEdit({ ...edit, pinned: e.target.checked })} />ปักหมุดไว้บนสุด</label>
                <div className="flex justify-end gap-2"><button type="button" className={btnGhost} onClick={() => setEdit(null)}>ยกเลิก</button><button type="button" className={btnPrimary} disabled={busy || !(edit.title ?? '').trim()} onClick={save}>บันทึกประกาศ</button></div>
              </div>
            </Panel>
          )}
          <Msg />
          {!posts.length ? <Empty>ยังไม่มีประกาศ{off ? ' — กด "เขียนประกาศ" เพื่อเริ่ม' : ''}</Empty> : (
            <ul className="flex flex-col divide-y divide-bronze-dim border-y border-bronze-dim">
              {posts.map((p) => (
                <li key={p.id} className="py-5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-faint">
                    {p.pinned && <span className="bg-parchment-hi px-1.5 py-0.5 font-semibold text-black">ปักหมุด</span>}
                    <span className={p.kind === 'rule' ? 'font-semibold text-signal' : ''}>{p.kind === 'rule' ? 'กฎกิลด์' : 'ประกาศ'}</span>
                    <span>· {fmtDate(p.created_at)}</span>
                    <span className="ml-auto inline-flex items-center gap-2"><Who d={d} id={p.author} size={18} /></span>
                  </div>
                  <h3 className="mt-2 text-[18px] font-bold text-parchment-hi">{p.title}</h3>
                  {p.body && <p className="mt-1 text-[14px] whitespace-pre-wrap text-muted">{p.body}</p>}
                  {off && (
                    <div className="mt-2 flex gap-1">
                      <button type="button" className={btnGhost} onClick={() => setEdit(p)}>แก้ไข</button>
                      <button type="button" className={btnDanger} disabled={busy} onClick={() => confirm(`ลบประกาศ "${p.title}"?`) && run(() => tbl(sb()!.from('guild_posts').delete().eq('id', p.id)), 'ลบแล้ว')}>ลบ</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <aside className="flex min-w-0 flex-col gap-10">
        <Section eyebrow="Next" title="กิจกรรมถัดไป" right={<button type="button" className={btnGhost} onClick={() => go('events')}>ดูทั้งหมด →</button>}>
          {!next.length ? <Empty>ยังไม่มีนัด</Empty> : (
            <ul className="flex flex-col gap-px bg-bronze-dim">
              {next.slice(0, 4).map((e) => {
                const yes = d.rsvps.filter((r) => r.event_id === e.id && r.status === 'yes').length;
                const my = d.rsvps.find((r) => r.event_id === e.id && r.user_id === d.me.user_id);
                return (
                  <li key={e.id} className="flex gap-3 bg-obsidian p-4">
                    {e.boss && <span className="flex size-12 shrink-0 items-center justify-center bg-panel-2"><ItemIcon name={e.boss} size={40} fallback={e.boss.slice(0, 1)} /></span>}
                    <div className="min-w-0">
                    <p className="text-[12px] text-faint">{EKIND_TH[e.kind]}{e.boss ? ` · ${e.boss}` : ''}</p>
                    <p className="text-[16px] font-bold text-parchment-hi">{e.title}</p>
                    <p className="mt-1 text-[13px] text-muted tabular-nums">{fmtDate(e.starts_at)} · ไป {yes} คน · {my ? (my.status === 'yes' ? 'คุณตอบไปแล้ว ✓' : my.status === 'maybe' ? 'คุณตอบว่าอาจไป' : 'คุณตอบว่าไม่ว่าง') : 'คุณยังไม่ตอบ'}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
        <Section eyebrow="About" title="เกี่ยวกับกิลด์">
          <p className="text-[14px] whitespace-pre-wrap text-muted">{d.guild.description || 'ยังไม่มีคำอธิบาย'}</p>
          {d.guild.discord_invite && /^https:\/\//.test(d.guild.discord_invite) && (
            <a href={d.guild.discord_invite} target="_blank" rel="noopener noreferrer" className={`${btnSecondary} mt-4 w-full`}>เปิด Discord ของกิลด์ ↗</a>
          )}
        </Section>
      </aside>
    </div>
  );
}
