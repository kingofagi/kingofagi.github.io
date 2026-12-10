'use client';
/** ของที่สมาชิกใส่ (จากบิลด์ที่แนบ) แบ่งหมวด: อาวุธ · ชุดเกราะ · เครื่องประดับ · แฟชั่น · สัตว์เลี้ยง/พาหนะ/ฉายา */
import { useMemo, useState } from 'react';
import { decodeCode, shareUrl } from '@/lib/build-io.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import type { Member } from './data.ts';
import type { GuildProps } from './GuildApp.tsx';
import { Empty } from './parts.tsx';

const CATS = [
  { id: 'weapon', label: 'อาวุธ', slots: [['Main Hand', 'อาวุธ'], ['Off Hand', 'มือรอง']] },
  { id: 'armor', label: 'ชุดเกราะ', slots: [['Head', 'หมวกเกราะ'], ['Chest', 'เสื้อ'], ['Hands', 'ถุงมือ'], ['Legs', 'กางเกง'], ['Feet', 'รองเท้า']] },
  { id: 'acc', label: 'เครื่องประดับ', slots: [['Necklace', 'สร้อยคอ'], ['Bracelet', 'กำไล'], ['Bag', 'กระเป๋า']] },
  { id: 'fashion', label: 'แฟชั่น', slots: [['Wing', 'ปีก'], ['Upper Headgear', 'หมวก'], ['Middle Headgear', 'หน้ากาก'], ['Lower Headgear', 'ปิดปาก']] },
  { id: 'other', label: 'สัตว์เลี้ยง / พาหนะ / ฉายา', slots: [['__pet', 'สัตว์เลี้ยง'], ['__mount', 'พาหนะ'], ['__title', 'ฉายา']] },
] as const;
type Cat = 'all' | (typeof CATS)[number]['id'];

export function MemberGear({ m, props }: { m: Member; props: GuildProps }) {
  const [cat, setCat] = useState<Cat>('all');
  const rows = useMemo(() => {
    if (!m.build_code) return null;
    try {
      const r = decodeCode(m.build_code, props.build.races);
      if (!r.ok) return null;
      const b = r.build;
      const val = (slot: string): { name: string; up: number; sub?: string } | null => {
        if (slot === '__pet') return b.pet?.name ? { name: b.pet.name, up: 0, sub: b.pet.level ? `Lv.${b.pet.level}` : '' } : null;
        if (slot === '__mount') return b.mount ? { name: b.mount, up: 0 } : null;
        if (slot === '__title') return b.title ? { name: b.title, up: 0 } : null;
        const g = b.gear[slot]; return g?.item ? { name: g.item, up: g.upgrade || 0 } : null;
      };
      return CATS.map((c) => ({ ...c, items: c.slots.map(([s, label]) => ({ slot: s, label, v: val(s) })).filter((x) => x.v) }));
    } catch { return null; }
  }, [m.build_code, props.build.races]);
  if (!rows) return <Empty>ยังไม่ได้แนบบิลด์ — แนบได้ที่ "โปรไฟล์ของฉัน"</Empty>;
  const shown = rows.filter((c) => (cat === 'all' || c.id === cat) && c.items.length);
  const total = rows.reduce((s, c) => s + c.items.length, 0);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="หมวดของ">
        {[{ id: 'all' as Cat, label: 'ทั้งหมด', n: total }, ...rows.map((c) => ({ id: c.id as Cat, label: c.label, n: c.items.length }))].map((c) => (
          <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} disabled={!c.n && c.id !== 'all'}
            className={`inline-flex min-h-9 items-center gap-1.5 px-3 text-[13px] disabled:opacity-35 ${cat === c.id ? 'bg-parchment-hi font-semibold text-black' : 'border border-rune text-muted hover:text-parchment-hi'}`}>
            {c.label}<span className="tabular-nums opacity-70">{c.n}</span>
          </button>
        ))}
        <a href={shareUrl(m.build_code)} target="_blank" rel="noopener" className="ml-auto text-[13px] text-parchment-hi underline decoration-rune underline-offset-4 hover:decoration-parchment-hi">เปิดบิลด์เต็ม ↗</a>
      </div>
      {!shown.length ? <Empty>ไม่มีของในหมวดนี้</Empty> : (
        <div className="flex flex-col gap-4">
          {shown.map((c) => (
            <div key={c.id}>
              <p className="mb-1.5 text-[12px] font-semibold text-faint">{c.label}</p>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {c.items.map((x) => (
                  <li key={x.slot} className="flex items-center gap-3 border border-bronze-dim bg-obsidian p-2.5">
                    <span className="flex size-11 shrink-0 items-center justify-center bg-panel-2"><ItemIcon name={x.v!.name} size={36} fallback={x.v!.name.slice(0, 1)} /></span>
                    <span className="min-w-0"><span className="block truncate text-[14px] text-parchment-hi">{x.v!.name}{x.v!.up > 0 && <b className="ml-1 text-signal">+{x.v!.up}</b>}</span><span className="block text-[12px] text-faint">{x.label}{x.v!.sub ? ` · ${x.v!.sub}` : ''}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
