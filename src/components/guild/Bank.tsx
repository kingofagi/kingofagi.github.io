'use client';
/** จัดการคลัง: ของในคลังกิลด์ · ฝาก (ทุกคน) / เบิก (หัวหน้า/รอง) · ประวัติ */
import { useState } from 'react';
import { ItemIcon } from '../ItemIcon.tsx';
import { fmtDate, isOfficer, rpc } from './data.ts';
import { ItemPicker } from './ItemPicker.tsx';
import { Empty, Panel, Section, Who, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

export function Bank({ d, reload, props }: TabProps) {
  const off = isOfficer(d.me);
  const [f, setF] = useState({ item: '', qty: '1', note: '' });
  const [q, setQ] = useState('');
  const { busy, run, Msg } = useRun(reload);
  const move = (sign: 1 | -1) => run(async () => {
    const n = Math.round(Number(f.qty));
    if (!(n > 0)) throw new Error('จำนวนต้องมากกว่า 0');
    const left = await rpc<number>('bank_move', { g: d.guild.id, p_item: f.item.trim(), d: sign * n, p_note: f.note.trim() });
    setF({ ...f, note: '' });
    return left;
  }, sign > 0 ? 'ฝากของเข้าคลังแล้ว' : 'เบิกของแล้ว');
  const items = d.bank.filter((b) => !q || b.item.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Section eyebrow="Bank" title={`ของในคลัง ${d.bank.length} รายการ`} right={<input className={`${inp} !min-h-10 !w-52`} placeholder="ค้นหาของ" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาของในคลัง" />}>
        {!items.length ? <Empty>{d.bank.length ? 'ไม่พบของที่ค้นหา' : 'คลังยังว่าง — ฝากของชิ้นแรกได้จากแผงด้านข้าง'}</Empty> : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {items.map((b) => (
              <li key={b.item}>
                <button type="button" onClick={() => setF({ ...f, item: b.item })} className="flex w-full items-center gap-3 border border-bronze-dim bg-obsidian p-3 text-left hover:bg-panel" title="เลือกของนี้">
                  <span className="flex size-12 shrink-0 items-center justify-center bg-panel-2"><ItemIcon name={b.item} size={40} fallback={b.item.slice(0, 1)} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold text-parchment-hi">{b.item}</span><span className="block text-[12px] text-faint">อัปเดต {fmtDate(b.updated_at)}</span></span>
                  <span className="font-display text-[22px] font-bold text-parchment-hi tabular-nums">×{b.qty}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <aside className="flex min-w-0 flex-col gap-10">
        <Section eyebrow="Deposit / Withdraw" title="ฝาก / เบิกของ">
          <Panel>
            <div className="grid grid-cols-[1fr_96px] gap-2">
              <ItemPicker label="ชื่อของ" placeholder="ชื่อของ" items={props.catalog} cats={['material', 'food', 'stone', 'book', 'weapon', 'armor', 'acc', 'fashion', 'tool', 'pet', 'mount', 'device']} value={f.item} onChange={(v) => setF({ ...f, item: v })} />
              <input type="number" min={1} className={`${inp} tabular-nums`} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} aria-label="จำนวน" />
              <input className={`${inp} col-span-2`} maxLength={200} placeholder="หมายเหตุ เช่น ใช้คราฟต์อาวุธให้ปาร์ตี้ 1" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
              <button type="button" className={btnPrimary} disabled={busy || !f.item.trim()} onClick={() => move(1)}>ฝากเข้าคลัง</button>
              <button type="button" className={btnSecondary} disabled={busy || !f.item.trim() || !off} onClick={() => move(-1)} title={off ? '' : 'เบิกได้เฉพาะหัวหน้า/รอง'}>เบิก</button>
            </div>
            <div className="mt-2"><Msg /></div>
            {!off && <p className="mt-2 text-[12px] text-faint">สมาชิกฝากได้ · เบิกได้เฉพาะหัวหน้า/รองหัวหน้า</p>}
          </Panel>
        </Section>
        <Section eyebrow="History" title="ประวัติคลัง">
          {!d.bankLogs.length ? <Empty>ยังไม่มีประวัติ</Empty> : (
            <ul className="flex flex-col divide-y divide-bronze-dim border-y border-bronze-dim">
              {d.bankLogs.slice(0, 60).map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2.5 text-[13px]">
                  <span className={`w-14 shrink-0 text-right font-semibold tabular-nums ${l.delta < 0 ? 'text-danger' : 'text-parchment-hi'}`}>{l.delta > 0 ? '+' : ''}{l.delta}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-parchment-hi">{l.item}</span><span className="block truncate text-[12px] text-faint">{fmtDate(l.created_at)}{l.note ? ` · ${l.note}` : ''}</span></span>
                  <Who d={d} id={l.user_id} size={20} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </aside>
    </div>
  );
}
