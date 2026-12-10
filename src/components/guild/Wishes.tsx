'use client';
/** ลงของที่ต้องการ: สมาชิกลงของที่ตามหา/อยากขาย/อยากแลก · รวมรายการเป็นรูปโพสต์ตลาดของกิลด์ (1:1 ดีไซน์เดียวกับเว็บ) */
import { useEffect, useMemo, useRef, useState } from 'react';
import { imageUrl, ItemIcon } from '../ItemIcon.tsx';
import { SANS, fit, loadImg } from '../build/GearImage.tsx';
import { WISH_TH, fmtDate, isOfficer, sb, tbl, type Wish, type WishKind } from './data.ts';
import { ItemPicker } from './ItemPicker.tsx';
import { Empty, Panel, Section, Who, btnDanger, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

interface Row { item: string; qty: number; people: number }

async function drawPoster(cv: HTMLCanvasElement, guild: string, kind: WishKind, rows: Row[], note: string) {
  const W = 1080, P = 56, COLS = 3, GAP = 16, cw = (W - P * 2 - GAP * (COLS - 1)) / COLS, ch = 260;
  const head = 250, foot = 120;
  const H = Math.max(W, P + head + Math.ceil(Math.max(1, rows.length) / COLS) * (ch + GAP) + foot + P);
  cv.width = W; cv.height = H; cv.style.aspectRatio = `${W} / ${H}`;
  const c = cv.getContext('2d')!;
  await Promise.all(['800 60px Inter', '700 60px "Noto Sans Thai"', '500 20px "Noto Sans Thai"'].map((f) => document.fonts?.load(f, 'กขค ABC')));
  const icons = await Promise.all(rows.map((r) => { const u = imageUrl(r.item, 256); return u ? loadImg(u) : Promise.resolve(null); }));
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ff2d55'; c.fillRect(0, 0, W, 6);
  const ls = (v: string) => { if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = v; };
  c.font = `600 18px ${SANS}`; c.fillStyle = '#a2a2a2'; ls('5px'); c.fillText(`GUILD · ${guild.toUpperCase()}`.slice(0, 60), P, P + 26); ls('0px');
  c.fillStyle = '#ff2d55'; c.fillRect(P, P + 58, 7, 84);
  c.font = `800 84px ${SANS}`; c.fillStyle = '#fff'; c.fillText(fit(c, WISH_TH[kind], W - P * 2 - 30), P + 26, P + 132);
  c.font = `600 24px ${SANS}`; c.fillStyle = '#bdbdbd'; c.fillText(fit(c, note || guild, W - P * 2 - 30), P + 26, P + 176);
  const top = P + head;
  if (!rows.length) { c.font = `24px ${SANS}`; c.fillStyle = '#a2a2a2'; c.fillText('ยังไม่มีรายการ', P, top + 40); }
  rows.forEach((r, i) => {
    const x = P + (i % COLS) * (cw + GAP), y = top + Math.floor(i / COLS) * (ch + GAP);
    c.fillStyle = '#111'; c.fillRect(x, y, cw, ch); c.strokeStyle = '#2c2c2e'; c.lineWidth = 1.5; c.strokeRect(x + 0.75, y + 0.75, cw - 1.5, ch - 1.5);
    c.fillStyle = '#1c1c1e'; c.fillRect(x + 16, y + 16, cw - 32, 150);
    const im = icons[i];
    if (im) { const s = 130; c.drawImage(im, x + (cw - s) / 2, y + 26, s, s); }
    else { c.font = `800 64px ${SANS}`; c.fillStyle = '#e8e8e8'; c.textAlign = 'center'; c.fillText(r.item.slice(0, 1), x + cw / 2, y + 116); c.textAlign = 'left'; }
    c.font = `700 24px ${SANS}`; c.fillStyle = '#fff'; c.fillText(fit(c, r.item, cw - 32), x + 16, y + 200);
    c.font = `500 18px ${SANS}`; c.fillStyle = '#bdbdbd'; c.fillText(`จำนวน ${r.qty}${r.people > 1 ? ` · ${r.people} คน` : ''}`, x + 16, y + 232);
    c.fillStyle = '#ff2d55'; c.fillRect(x, y, 4, ch);
  });
  const fy = H - P - 40;
  c.fillStyle = '#2c2c2e'; c.fillRect(P, fy - 40, W - P * 2, 1.5);
  c.textAlign = 'right'; c.font = `800 30px ${SANS}`; c.fillStyle = '#fff'; c.fillText('THE PORTAL TOOLKIT', W - P, fy + 8);
  c.font = `600 14px ${SANS}`; c.fillStyle = '#a2a2a2'; ls('5px'); c.fillText('BY KINGOFAGI', W - P - 5, fy + 34); ls('0px'); c.textAlign = 'left';
  c.font = `500 18px ${SANS}`; c.fillStyle = '#a2a2a2'; c.fillText(new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }), P, fy + 8);
}

function Poster({ d, wishes, onClose }: { d: TabProps['d']; wishes: Wish[]; onClose: () => void }) {
  const [kind, setKind] = useState<WishKind>('buy');
  const [note, setNote] = useState('ติดต่อในกิลด์ / Discord');
  const cv = useRef<HTMLCanvasElement>(null);
  const rows = useMemo(() => {
    const m = new Map<string, Row & { users: Set<string> }>();
    for (const w of wishes) if (!w.done && w.kind === kind) { const r = m.get(w.item) ?? { item: w.item, qty: 0, people: 0, users: new Set() }; r.qty += w.qty; r.users.add(w.user_id); r.people = r.users.size; m.set(w.item, r); }
    return [...m.values()].sort((a, b) => b.people - a.people || a.item.localeCompare(b.item)).slice(0, 24);
  }, [wishes, kind]);
  useEffect(() => { if (cv.current) drawPoster(cv.current, d.guild.name, kind, rows, note); }, [kind, rows, note, d.guild.name]);
  const save = () => cv.current?.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `guild-${kind}-${new Date().toISOString().slice(0, 10)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
  return (
    <Panel className="mb-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <p className="text-[16px] font-bold text-parchment-hi">สร้างรูปโพสต์ของกิลด์</p>
          <label className="text-[13px] text-muted">ประเภท<select className={`${inp} mt-1`} value={kind} onChange={(e) => setKind(e.target.value as WishKind)}>{Object.entries(WISH_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-[13px] text-muted">ข้อความใต้หัวข้อ<input className={`${inp} mt-1`} maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <p className="text-[12px] text-faint">รวม {rows.length} รายการ (สูงสุด 24) จากของที่ยังไม่ได้ติ๊กว่าได้แล้ว</p>
          <div className="flex gap-2"><button type="button" className={btnPrimary} onClick={save}>ดาวน์โหลดรูป PNG</button><button type="button" className={btnGhost} onClick={onClose}>ปิด</button></div>
        </div>
        <canvas ref={cv} className="w-full max-w-[640px] border border-bronze-dim" aria-label="ตัวอย่างรูปโพสต์" />
      </div>
    </Panel>
  );
}

export function Wishes({ d, reload, props }: TabProps) {
  const off = isOfficer(d.me);
  const [f, setF] = useState({ kind: 'buy' as WishKind, item: '', qty: '1', note: '' });
  const [show, setShow] = useState<'open' | 'mine' | 'done'>('open');
  const [poster, setPoster] = useState(false);
  const { busy, run, Msg } = useRun(reload);
  const list = d.wishes.filter((w) => (show === 'done' ? w.done : !w.done) && (show !== 'mine' || w.user_id === d.me.user_id));
  const add = () => run(async () => {
    await tbl(sb()!.from('guild_wishes').insert({ guild_id: d.guild.id, kind: f.kind, item: f.item.trim(), qty: Math.max(1, Math.min(9999, Math.round(Number(f.qty)) || 1)), note: f.note.trim(), image: imageUrl(f.item.trim(), 128) || '' }));
    setF({ ...f, item: '', qty: '1', note: '' });
  }, 'ลงรายการแล้ว — แจ้งเข้าห้อง Discord ของกิลด์ให้อัตโนมัติ (ถ้าตั้งห้องไว้)');
  return (
    <Section eyebrow="Wishlist" title="ของที่สมาชิกต้องการ" right={
      <>
        <select className={`${inp} !min-h-10 !w-auto`} value={show} onChange={(e) => setShow(e.target.value as typeof show)} aria-label="แสดง"><option value="open">ยังไม่ได้ของ</option><option value="mine">ของฉัน</option><option value="done">ได้แล้ว</option></select>
        <button type="button" className={btnSecondary} onClick={() => setPoster(!poster)}>สร้างรูปโพสต์ของกิลด์</button>
      </>
    }>
      {poster && <Poster d={d} wishes={d.wishes} onClose={() => setPoster(false)} />}
      <Panel className="mb-6">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr_96px] lg:grid-cols-[160px_1fr_96px_1fr_auto]">
          <select className={inp} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as WishKind })} aria-label="ประเภท">{Object.entries(WISH_TH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <ItemPicker label="ชื่อของ" placeholder="ชื่อของ" items={props.catalog} cats={['weapon', 'armor', 'acc', 'fashion', 'tool', 'material', 'food', 'stone', 'book', 'pet', 'mount', 'device']} value={f.item} onChange={(v) => setF({ ...f, item: v })} />
          <input type="number" min={1} className={`${inp} tabular-nums`} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} aria-label="จำนวน" />
          <input className={`${inp} sm:col-span-2 lg:col-span-1`} maxLength={200} placeholder="หมายเหตุ เช่น ค่าสุ่ม T3 ขึ้นไป" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} aria-label="หมายเหตุ" />
          <button type="button" className={btnPrimary} disabled={busy || !f.item.trim()} onClick={add}>ลงรายการ</button>
        </div>
        <div className="mt-2"><Msg /></div>
      </Panel>
      {!list.length ? <Empty>ยังไม่มีรายการ</Empty> : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((w) => {
            const mine = w.user_id === d.me.user_id;
            return (
              <li key={w.id} className="flex items-start gap-3 border border-bronze-dim bg-obsidian p-4">
                <span className="flex size-12 shrink-0 items-center justify-center bg-panel-2"><ItemIcon name={w.item} size={40} fallback={w.item.slice(0, 1)} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] text-faint">{WISH_TH[w.kind]} · {fmtDate(w.created_at, false)}</span>
                  <span className="block truncate text-[16px] font-semibold text-parchment-hi">{w.item} <span className="text-muted tabular-nums">×{w.qty}</span></span>
                  {w.note && <span className="block truncate text-[13px] text-muted">{w.note}</span>}
                  <span className="mt-2 block"><Who d={d} id={w.user_id} size={20} /></span>
                </span>
                {(mine || off) && (
                  <span className="flex flex-col items-end gap-1">
                    <button type="button" className={btnGhost} disabled={busy} onClick={() => run(() => tbl(sb()!.from('guild_wishes').update({ done: !w.done }).eq('id', w.id)))}>{w.done ? 'ยังไม่ได้' : 'ได้แล้ว ✓'}</button>
                    <button type="button" className={btnDanger} disabled={busy} onClick={() => confirm(`ลบ ${w.item}?`) && run(() => tbl(sb()!.from('guild_wishes').delete().eq('id', w.id)))}>ลบ</button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
