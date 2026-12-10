'use client';
/** แบ่งของ: มอบของ (แต้ม DKP / ทอยเต๋า / ตามคิว / หัวหน้ามอบ) · ตารางแต้ม + ปรับแต้ม · ประวัติของที่แจก */
import { useMemo, useState } from 'react';
import { LOOT_TH, attendByUser, fmtDate, isOfficer, pointsByUser, rpc, type LootMethod } from './data.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { ItemPicker } from './ItemPicker.tsx';
import { Empty, Panel, Section, Who, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

export function LootTab({ d, reload, props }: TabProps) {
  const off = isOfficer(d.me);
  const pts = useMemo(() => pointsByUser(d.points), [d.points]);
  const att = useMemo(() => attendByUser(d.rsvps), [d.rsvps]);
  const lastLoot = useMemo(() => { const m = new Map<string, number>(); for (const l of d.loot) m.set(l.to_user, Math.max(m.get(l.to_user) ?? 0, Date.parse(l.created_at))); return m; }, [d.loot]);
  const lootCount = useMemo(() => { const m = new Map<string, number>(); for (const l of d.loot) m.set(l.to_user, (m.get(l.to_user) ?? 0) + 1); return m; }, [d.loot]);
  const events = d.events.filter((e) => Date.parse(e.starts_at) < Date.now() + 86400_000).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)).slice(0, 30);

  const [f, setF] = useState({ item: '', to: '', method: 'dkp' as LootMethod, cost: '10', event: '', note: '' });
  const [rolls, setRolls] = useState<{ id: string; n: number }[] | null>(null);
  const [adj, setAdj] = useState({ to: '', delta: '', reason: '' });
  const { busy, run, Msg } = useRun(reload);

  // ผู้มีสิทธิ์: คนที่มาจริงในนัดที่เลือก (ไม่เลือกนัด = ทุกคน)
  const pool = f.event ? d.rsvps.filter((r) => r.event_id === f.event && r.attended).map((r) => r.user_id) : d.members.map((m) => m.user_id);
  const nextInQueue = [...pool].sort((a, b) => (lastLoot.get(a) ?? 0) - (lastLoot.get(b) ?? 0))[0];
  const topDkp = [...pool].sort((a, b) => (pts.get(b) ?? 0) - (pts.get(a) ?? 0))[0];
  const roll = () => { const r = pool.map((id) => ({ id, n: 1 + Math.floor(Math.random() * 100) })).sort((a, b) => b.n - a.n); setRolls(r); if (r[0]) setF((x) => ({ ...x, to: r[0].id, method: 'roll', cost: '0' })); };
  const award = () => run(async () => {
    await rpc('award_loot', { g: d.guild.id, p_item: f.item.trim(), u: f.to, p_method: f.method, p_cost: f.method === 'dkp' ? Math.max(0, Math.round(Number(f.cost) || 0)) : 0, e: f.event || null, p_note: f.note.trim() });
    setF({ ...f, item: '', note: '' }); setRolls(null);
  }, 'บันทึกการแจกของแล้ว');

  const board = [...d.members].sort((a, b) => (pts.get(b.user_id) ?? 0) - (pts.get(a.user_id) ?? 0) || a.name.localeCompare(b.name));
  return (
    <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-10">
        {off && (
          <Section eyebrow="Award" title="มอบของให้สมาชิก">
            <Panel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="text-[13px] text-muted">ของ<ItemPicker className="mt-1" label="ของที่จะแจก" items={props.catalog} cats={['weapon', 'armor', 'acc', 'fashion', 'tool', 'material', 'food', 'stone', 'book', 'pet', 'mount', 'device']} value={f.item} onChange={(v) => setF({ ...f, item: v })} /></div>
                <label className="text-[13px] text-muted">จากนัด (ไม่บังคับ)<select className={`${inp} mt-1`} value={f.event} onChange={(e) => { setF({ ...f, event: e.target.value }); setRolls(null); }}>
                  <option value="">— ไม่ผูกกับนัด (ผู้มีสิทธิ์ = ทุกคน) —</option>{events.map((e) => <option key={e.id} value={e.id}>{fmtDate(e.starts_at)} · {e.title}{e.closed ? '' : ' (ยังไม่เช็คชื่อ)'}</option>)}
                </select></label>
                <label className="text-[13px] text-muted">วิธีแบ่ง<select className={`${inp} mt-1`} value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as LootMethod })}>{Object.entries(LOOT_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                {f.method === 'dkp' ? <label className="text-[13px] text-muted">หักแต้ม<input type="number" min={0} className={`${inp} mt-1 tabular-nums`} value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></label> : <span className="hidden sm:block" />}
                <label className="text-[13px] text-muted sm:col-span-2">ให้ใคร<select className={`${inp} mt-1`} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })}>
                  <option value="">— เลือกสมาชิก —</option>{d.members.filter((m) => pool.includes(m.user_id)).map((m) => <option key={m.user_id} value={m.user_id}>{m.name} · แต้ม {pts.get(m.user_id) ?? 0} · ได้ของ {lootCount.get(m.user_id) ?? 0} ชิ้น</option>)}
                </select></label>
                <label className="text-[13px] text-muted sm:col-span-2">หมายเหตุ<input className={`${inp} mt-1`} maxLength={200} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
                <span className="self-center text-faint">ตัวช่วย ({pool.length} คนมีสิทธิ์):</span>
                <button type="button" className={btnSecondary} disabled={!pool.length} onClick={roll}>ทอยเต๋า 1–100</button>
                <button type="button" className={btnSecondary} disabled={!nextInQueue} onClick={() => setF({ ...f, to: nextInQueue, method: 'queue', cost: '0' })}>เลือกคิวถัดไป</button>
                <button type="button" className={btnSecondary} disabled={!topDkp} onClick={() => setF({ ...f, to: topDkp, method: 'dkp' })}>เลือกแต้มสูงสุด</button>
              </div>
              {rolls && (
                <ol className="mt-3 flex flex-wrap gap-2">{rolls.slice(0, 12).map((r, i) => <li key={r.id} className={`flex items-center gap-2 px-2.5 py-1 text-[13px] ${i === 0 ? 'bg-parchment-hi text-black' : 'border border-rune text-muted'}`}><b className="tabular-nums">{r.n}</b>{d.members.find((m) => m.user_id === r.id)?.name}</li>)}</ol>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" className={btnPrimary} disabled={busy || !f.item.trim() || !f.to} onClick={award}>บันทึกการแจกของ</button>
                <Msg />
              </div>
            </Panel>
          </Section>
        )}

        <Section eyebrow="Log" title="ประวัติของที่แจก">
          {!off && <Msg />}
          {!d.loot.length ? <Empty>ยังไม่มีการแจกของ</Empty> : (
            <ul className="flex flex-col divide-y divide-bronze-dim border-y border-bronze-dim">
              {d.loot.slice(0, 100).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <span className="flex size-11 shrink-0 items-center justify-center bg-panel-2"><ItemIcon name={l.item} size={36} fallback={l.item.slice(0, 1)} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold text-parchment-hi">{l.item}</span><span className="block text-[12px] text-faint">{fmtDate(l.created_at)} · {LOOT_TH[l.method]}{l.cost ? ` · −${l.cost} แต้ม` : ''}{l.note ? ` · ${l.note}` : ''}</span></span>
                  <Who d={d} id={l.to_user} />
                  {off && <button type="button" className={btnGhost} disabled={busy} onClick={() => confirm(`ยกเลิกรายการ ${l.item}? แต้มที่หักจะคืนให้`) && run(() => rpc('undo_loot', { l: l.id }), 'ยกเลิกแล้ว')}>ยกเลิก</button>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <aside className="flex min-w-0 flex-col gap-10">
        <Section eyebrow="DKP" title="ตารางแต้ม">
          <ol className="flex flex-col border-y border-bronze-dim">
            {board.map((m, i) => (
              <li key={m.user_id} className="flex items-center gap-3 border-b border-bronze-dim py-2.5 last:border-0">
                <span className="w-6 text-right text-[13px] text-faint tabular-nums">{i + 1}</span>
                <Who d={d} id={m.user_id} size={26} sub={`เข้าร่วม ${att.get(m.user_id) ?? 0} · ได้ของ ${lootCount.get(m.user_id) ?? 0}`} />
                <span className="ml-auto font-display text-[18px] font-bold text-parchment-hi tabular-nums">{pts.get(m.user_id) ?? 0}</span>
              </li>
            ))}
          </ol>
        </Section>
        {off && (
          <Section eyebrow="Adjust" title="ปรับแต้ม">
            <div className="grid grid-cols-[1fr_100px] gap-2">
              <select className={inp} value={adj.to} onChange={(e) => setAdj({ ...adj, to: e.target.value })} aria-label="สมาชิก"><option value="">— สมาชิก —</option>{d.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select>
              <input type="number" className={`${inp} tabular-nums`} placeholder="+/−" value={adj.delta} onChange={(e) => setAdj({ ...adj, delta: e.target.value })} aria-label="จำนวนแต้ม" />
              <input className={`${inp} col-span-2`} maxLength={120} placeholder="เหตุผล เช่น ช่วยงานกิลด์" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
              <button type="button" className={`${btnPrimary} col-span-2`} disabled={busy || !adj.to || !Number(adj.delta)} onClick={() => run(async () => { await rpc('adjust_points', { g: d.guild.id, u: adj.to, d: Math.round(Number(adj.delta)), p_reason: adj.reason }); setAdj({ to: '', delta: '', reason: '' }); }, 'ปรับแต้มแล้ว')}>บันทึกการปรับแต้ม</button>
            </div>
            <ul className="mt-5 flex flex-col gap-1 text-[12px] text-faint">
              {d.points.slice(0, 15).map((p) => <li key={p.id} className="flex justify-between gap-3"><span className="truncate">{d.members.find((m) => m.user_id === p.user_id)?.name ?? '?'} · {p.reason}</span><span className={`tabular-nums ${p.delta < 0 ? 'text-danger' : 'text-parchment-hi'}`}>{p.delta > 0 ? '+' : ''}{p.delta}</span></li>)}
            </ul>
          </Section>
        )}
      </aside>
    </div>
  );
}
