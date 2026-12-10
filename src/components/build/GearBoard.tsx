'use client';
/**
 * กระดานช่องใส่ของรอบตัวละคร (ดีไซน์มินิมอล: ภาพตัวละครประจำเว็บตรงกลาง)
 * แตะช่อง = เลือกช่อง (แผงขวาแสดงรายละเอียด) · ดับเบิลคลิก/แตะสองครั้ง = เปิดหน้าเปลี่ยนของ · ภาพตัวละครกลางเลือกได้ 6 ตัว ลากเพื่อเลื่อนมุมมอง
 */
import { useRef, useState, type PointerEvent } from 'react';
import type { BuildStats } from '@/engine/build-stats.ts';
import { imageUrl } from '../ItemIcon.tsx';
import { Diamond, OrnamentHeading } from '../fantasy.tsx';
import { CHARACTERS, charArt } from '@/lib/art.ts';
import { useChar } from '@/lib/use-char.ts';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const art = (f: string) => `${BASE}/art/${f}`;

export interface SlotDef { id: string; label: string; art: string | null }
export const LEFT: SlotDef[] = [
  { id: 'Head', label: 'หมวกเกราะ', art: 'slot-hat.jpg' }, { id: 'Hands', label: 'ถุงมือ', art: 'slot-gloves.jpg' }, { id: 'Chest', label: 'เสื้อ', art: 'slot-chest.jpg' },
  { id: 'Legs', label: 'กางเกง', art: 'slot-pants.jpg' }, { id: 'Feet', label: 'รองเท้า', art: 'slot-boots.jpg' },
];
export const RIGHT: SlotDef[] = [
  { id: 'Necklace', label: 'สร้อยคอ', art: 'slot-amulet.jpg' }, { id: 'Bracelet', label: 'กำไล', art: 'slot-bangle.jpg' }, { id: 'Main Hand', label: 'อาวุธ', art: 'slot-weapon.jpg' },
  { id: 'Off Hand', label: 'มือรอง', art: 'slot-shield.jpg' }, { id: 'Bag', label: 'กระเป๋า', art: 'slot-bag.jpg' },
];
export const BOTTOM: SlotDef[] = [
  { id: 'Mount', label: 'พาหนะ', art: 'slot-mount.jpg' }, { id: 'Pet', label: 'สัตว์เลี้ยง', art: 'slot-pet.jpg' }, { id: 'Wing', label: 'ปีก', art: null },
  { id: 'Upper Headgear', label: 'หมวก', art: null }, { id: 'Middle Headgear', label: 'หน้ากาก', art: null }, { id: 'Lower Headgear', label: 'ปิดปาก', art: null },
];
export const ALL_SLOTS = [...LEFT, ...RIGHT, ...BOTTOM];

/** กรอบไล่สีตาม rarity (Common = bronze) */
const RARITY_FRAME: Record<string, string> = {
  Common: 'linear-gradient(135deg,#d0d0d0,#8a8a8a 40%,#3a3a3c)',
  Uncommon: 'linear-gradient(135deg,#9be3a4,#4caf6a 40%,#24573a)',
  Rare: 'linear-gradient(135deg,#9fd3ff,#4a9be0 40%,#24476b)',
  Epic: 'linear-gradient(135deg,#d7b8ff,#9b6be0 40%,#4a2d6b)',
  Legendary: 'linear-gradient(135deg,#ffe49a,#e0b84a 40%,#6b5224)',
};
const SELECTED_FRAME = '#ffffff';

export interface SlotView { name: string; upgrade?: number; level?: number; rarity?: string | null; tier?: string | null; warn?: boolean }

/** ไอคอนช่องว่างที่ไม่มีภาพ: เพชร + บวก */
function EmptyGlyph() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="stroke-bronze" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      <path d="M12 3 21 12 12 21 3 12Z" /><path d="M12 9v6M9 12h6" />
    </svg>
  );
}

function Tile({ s, v, selected, onPick, onOpen, compact }: { s: SlotDef; v: SlotView | null; selected: boolean; onPick: (s: SlotDef) => void; onOpen?: (s: SlotDef) => void; compact?: boolean }) {
  const wiki = v ? imageUrl(v.name, 96) : null;
  const frame = selected ? SELECTED_FRAME : v ? RARITY_FRAME[v.rarity ?? 'Common'] ?? RARITY_FRAME.Common : '#2c2c2e';
  return (
    <button type="button" onClick={() => onPick(s)} onDoubleClick={onOpen ? () => onOpen(s) : undefined} aria-pressed={selected} aria-label={`${s.label}: ${v?.name ?? 'ว่าง'}`} title={`${s.label}: ${v?.name ?? 'ว่าง'}${onOpen ? ' · ดับเบิลคลิกเพื่อเปลี่ยนของ' : ''}`}
      className={`group flex min-w-0 cursor-pointer touch-manipulation flex-col items-stretch ${compact ? 'gap-1' : 'gap-1.5'} text-left transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gem motion-safe:hover:-translate-y-[3px]`}>
      <span className={`clip-oct relative block aspect-square p-[3px] ${v?.warn ? 'outline-2 outline-[#ff8a80]' : ''}`} style={{ background: frame }}>
        <span className={`clip-oct flex h-full w-full items-center justify-center overflow-hidden ${v || s.art ? 'bg-card' : 'bg-[#141414]'}`}>
          {v && wiki ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wiki} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-[82%] w-[82%] object-contain" />
          ) : s.art ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art(s.art)} alt="" loading="lazy" className={`h-full w-full object-cover ${v ? '' : 'opacity-25 grayscale'}`} />
          ) : <EmptyGlyph />}
        </span>
        {v?.upgrade ? <span className="absolute top-1.5 left-2 font-display text-[14px] font-bold text-obsidian sm:text-[14px]">+{v.upgrade}</span> : null}
        {v?.level ? <span className="absolute top-1.5 left-2 font-display text-[13px] font-bold text-obsidian">Lv.{v.level}</span> : null}
        {v?.tier && <span className={`clip-oct-sm absolute right-1 bottom-1 bg-obsidian px-1.5 font-medium text-gem ${compact ? 'text-[11px] leading-[15px]' : 'text-[12px] leading-[18px]'}`}>{v.tier}</span>}
        {v?.rarity === 'Legendary' && <span className="absolute top-1.5 right-1.5" title="ระดับตำนาน"><Diamond size={12} color="#ffd36a" /></span>}
      </span>
      <span className={`truncate text-center font-display font-bold ${compact ? 'text-[12px]' : 'text-[13px]'} ${v ? 'text-bronze-hi' : 'text-bronze'}`}>{s.label}</span>
      {!compact && <span className="-mt-1.5 truncate text-center text-[13px] text-[#e9e0cf]">{v?.name ?? 'ว่าง'}</span>}
    </button>
  );
}

export function GearBoard({ view, onPick, onOpen, selected, heroAlt, compact, plaque }: { view: (id: string) => SlotView | null; onPick: (s: SlotDef) => void; onOpen?: (s: SlotDef) => void; selected: string; heroAlt?: string; compact?: boolean; plaque?: { name: string; sub: string } }) {
  const filled = ALL_SLOTS.filter((s) => view(s.id)).length;
  const tile = (s: SlotDef) => <Tile key={s.id} s={s} v={view(s.id)} selected={selected === s.id} onPick={onPick} onOpen={onOpen} compact={compact} />;
  if (compact) {
    return (
      <section aria-label="ช่องใส่ของ" className="flex min-w-0 flex-col gap-3">
        <div className="grid grid-cols-[minmax(0,64px)_minmax(0,1fr)_minmax(0,64px)] gap-2.5">
          <div className="flex flex-col gap-2">{LEFT.map(tile)}</div>
          <Character plaque={plaque} filled={filled} total={ALL_SLOTS.length} alt={heroAlt} compact />
          <div className="flex flex-col gap-2">{RIGHT.map(tile)}</div>
        </div>
        <div className="grid grid-cols-6 gap-2">{BOTTOM.map(tile)}</div>
      </section>
    );
  }
  return (
    <section aria-label="ช่องใส่ของ" className="flex min-w-0 flex-col gap-4">
      <div className="grid grid-cols-[minmax(0,72px)_minmax(0,1fr)_minmax(0,72px)] gap-2.5 sm:grid-cols-[minmax(0,108px)_minmax(0,1fr)_minmax(0,108px)] sm:gap-4">
        <div className="flex flex-col gap-2.5 sm:gap-3.5">{LEFT.map(tile)}</div>
        <Character plaque={plaque} filled={filled} total={ALL_SLOTS.length} alt={heroAlt} />
        <div className="flex flex-col gap-2.5 sm:gap-3.5">{RIGHT.map(tile)}</div>
      </div>
      <OrnamentHeading full>สัตว์เลี้ยง · พาหนะ · แฟชั่น</OrnamentHeading>
      <div className="grid grid-cols-6 gap-2 sm:gap-3">{BOTTOM.map((s) => <Tile key={s.id} s={s} v={view(s.id)} selected={selected === s.id} onPick={onPick} onOpen={onOpen} compact />)}</div>
    </section>
  );
}

/** เวทีกลาง: ภาพตัวละครประจำเว็บ (เลือกได้ 6 ตัว จำไว้ในเครื่อง) · ลากเพื่อเลื่อนมุมมองซ้าย-ขวาเล็กน้อย */
function Character({ filled, total, alt, compact, plaque }: { filled: number; total: number; alt?: string; compact?: boolean; plaque?: { name: string; sub: string } }) {
  const [ch, setCh] = useChar();
  const info = CHARACTERS.find((c) => c.id === ch)!;
  const [deg, setDeg] = useState(0);
  const drag = useRef<{ x: number; d: number } | null>(null);
  const down = (e: PointerEvent) => { if ((e.target as Element).closest('button')) return; drag.current = { x: e.clientX, d: deg }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => { if (drag.current) setDeg(Math.max(-25, Math.min(25, drag.current.d + (e.clientX - drag.current.x) * 0.4))); };
  const up = () => { drag.current = null; };
  return (
    <figure className={`relative m-0 flex touch-pan-y items-end justify-center overflow-hidden bg-panel select-none ${compact ? 'min-h-[300px]' : 'min-h-[400px] sm:min-h-[600px]'}`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={ch} src={charArt(ch)} alt={alt ?? info.th} draggable={false} decoding="async"
        className="absolute inset-0 h-full w-full object-cover motion-safe:animate-[page-in_.4s_ease-out] motion-safe:transition-[object-position] motion-safe:duration-150"
        style={{ objectPosition: `${50 + deg * 0.6}% 22%` }} />
      <div aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.35) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 55%, rgba(0,0,0,.9) 100%)' }} />
      {plaque && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-3 sm:px-5 sm:pb-4">
          <div className="truncate font-display text-[20px] leading-tight font-bold tracking-tight text-parchment-hi sm:text-[26px]">{plaque.name}</div>
          <div className="mt-0.5 flex items-center gap-2 truncate text-[12px] text-muted sm:text-[13px]"><span aria-hidden className="h-3 w-[3px] shrink-0 bg-signal" />{plaque.sub}</div>
        </div>
      )}
      <figcaption className="absolute top-2 right-2 left-2 flex flex-wrap items-start justify-between gap-2 text-[12px] sm:top-3 sm:right-3 sm:left-3 sm:text-[13px]">
        <span role="group" aria-label="เลือกภาพตัวละคร" className="flex gap-1">
          {CHARACTERS.map((c) => (
            <button key={c.id} type="button" onClick={() => setCh(c.id)} aria-pressed={ch === c.id} title={c.th}
              className={`size-8 overflow-hidden border sm:size-9 ${ch === c.id ? 'border-parchment-hi' : 'border-transparent opacity-70 hover:opacity-100'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={charArt(c.id, 400)} alt="" aria-hidden className="h-full w-full object-cover" />
            </button>
          ))}
        </span>
        <span className="bg-obsidian/85 px-2.5 py-1 text-parchment-hi tabular-nums sm:px-3">ใส่แล้ว {filled} / {total} ช่อง</span>
      </figcaption>
    </figure>
  );
}

export function slotViewFrom(stats: BuildStats | null, id: string, gear: Record<string, { item: string; upgrade: number }>, extra: { pet?: { name: string; level: number } | null; mount?: string }): SlotView | null {
  if (id === 'Pet') return extra.pet?.name ? { name: extra.pet.name, level: extra.pet.level } : null;
  if (id === 'Mount') return extra.mount ? { name: extra.mount } : null;
  const g = gear[id];
  if (!g?.item) return null;
  const piece = stats?.pieces.find((p) => p.slot === id);
  const rolls = piece?.stats.filter((s) => s.rollPct != null).map((s) => s.rollPct!) ?? [];
  const avg = rolls.length ? rolls.reduce((a, b) => a + b, 0) / rolls.length : null;
  const rarity = avg == null ? null : avg >= 80 ? 'Legendary' : avg >= 60 ? 'Epic' : avg >= 40 ? 'Rare' : avg >= 20 ? 'Uncommon' : 'Common';
  return { name: g.item, upgrade: g.upgrade, rarity, tier: piece?.item.tier ?? null, warn: !!piece?.warnings.length };
}
