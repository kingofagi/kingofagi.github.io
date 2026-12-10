'use client';
/** หน้าต่างแก้ช่องของ: เลือกไอเท็ม → ตีบวก, กรอกค่าที่เห็นในเกม, ช่องหิน, Identify */
import { useEffect, useMemo, useRef, useState } from 'react';
import { stoneEffectText } from '@/lib/stone-text.ts';
import type { BuildPageData, CombatData } from '@/lib/data.ts';
import type { PieceInput } from '@/engine/build-stats.ts';
import { petBonusesAt, stoneCategoryFor, weaponTypeOf } from '@/engine/build-stats.ts';
import { DUAL_WIELD_TYPES } from '@/engine/constants.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { baseFromUpgraded, rarityOf, rollPct, stoneSlots, upgradedValue } from '@/engine/gear.ts';
import type { SlotDef } from './GearBoard.tsx';
import { fmt } from '../ui.tsx';

const RARITY_TXT: Record<string, string> = { Common: 'text-faint', Uncommon: 'text-gem', Rare: 'text-[#7cc4ff]', Epic: 'text-[#c4a5ff]', Legendary: 'text-ember' };
const btn = 'min-h-10 rounded-lg border border-bronze-dim px-3 text-sm hover:bg-panel-2 ';
const inp = 'min-h-10 w-full min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm tabular-nums ';

export function PieceEditor({ slot, data, stones, piece, pet, mount, onPiece, onPet, onMount, onClose }: {
  slot: SlotDef | null; data: BuildPageData; stones: CombatData['stones'];
  piece: PieceInput | undefined; pet: { name: string; level: number } | null; mount: string;
  onPiece: (p: PieceInput | null) => void; onPet: (p: { name: string; level: number } | null) => void; onMount: (m: string) => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [extraSlot, setExtraSlot] = useState(false);
  useEffect(() => { setExtraSlot(false); }, [slot?.id]);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (slot && !d.open) { setQ(''); d.showModal(); } else if (!slot && d.open) d.close();
  }, [slot]);

  // มือรอง: โล่ + อาวุธมือเดียวที่ถือคู่ได้ (Blunt/Dagger/Staff/Sword) ตามหน้า Weapon Rules
  const items = useMemo(() => {
    if (!slot) return [];
    if (slot.id === 'Off Hand') return data.items.filter((i) => i.slot === 'Off Hand' || (i.type === 'Weapon' && (DUAL_WIELD_TYPES as readonly string[]).includes(weaponTypeOf(i) ?? '')));
    return data.items.filter((i) => i.slot === slot.id);
  }, [slot, data.items]);
  const shownItems = items.filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()));
  const item = piece ? data.items.find((i) => i.name === piece.item) : undefined;
  const up = piece?.upgrade ?? 0;
  const maxSlots = stoneSlots(piece?.initialSlots ?? 0, up);
  const cat = slot ? stoneCategoryFor(item?.type === 'Weapon' ? 'Main Hand' : slot.id) : null;
  const stoneOpts = stones.filter((s) => !cat || s.equipSlot === cat);
  const canIdentify = slot ? (data.identify.slots as string[]).some((x) => x === slot.id || (slot.id === 'Hands' && x === 'Gloves') || (slot.id === 'Feet' && x === 'Shoes')) : false;
  const patch = (p: Partial<PieceInput>) => piece && onPiece({ ...piece, ...p });
  const choose = (name: string) => {
    const it = data.items.find((i) => i.name === name)!;
    // ค่าเริ่มต้น: Primary กลางเรนจ์, Secondary ยังไม่ติ๊ก (ออกตามโอกาส)
    const shown: Record<string, number> = {};
    for (const s of it.stats) if (s.type === 'Primary' && s.min !== s.max) shown[s.stat] = round(upgradedValue(s.stat, (s.min + s.max) / 2, piece?.upgrade ?? 0));
    onPiece({ item: name, upgrade: piece?.upgrade ?? 0, shown, initialSlots: 0, stones: [], identify: null });
  };

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto max-h-[calc(92dvh/var(--z,1))] w-[min(640px,calc(100vw/var(--z,1)-16px))] overflow-hidden rounded-2xl bg-panel p-0 text-parchment shadow-2xl backdrop:bg-black/50 ">
      {slot && (
        <div className="flex max-h-[calc(92dvh/var(--z,1))] flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-bronze-dim px-4 py-3 ">
            <h2 className="flex min-w-0 items-center gap-2 font-semibold break-words">{item && <ItemIcon name={item.name} size={32} />} {slot.label}{item ? `: ${item.name}` : ''}</h2>
            <button type="button" className="size-10 shrink-0 rounded-lg hover:bg-panel-2 " onClick={() => ref.current?.close()} aria-label="ปิด">✕</button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {slot.id === 'Pet' ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="col-span-2 text-sm sm:col-span-1"><span className="text-xs text-faint">สัตว์เลี้ยง</span>
                  <IconSelect aria-label="สัตว์เลี้ยง" size={28} value={pet?.name ?? ''} onChange={(v) => onPet(v ? { name: v, level: pet?.level ?? 20 } : null)}
                    options={[{ value: '', label: '— ไม่มี —', icon: null }, ...data.pets.map((p) => ({ value: p.name, label: p.name, sub: `(${(p.bonuses?.length ? p.bonuses.map((x) => x.stat) : [p.bonusStat ?? '-']).join(' + ')})` }))]} /></label>
                {pet && <label className="text-sm"><span className="text-xs text-faint">เลเวล (1–20)</span>
                  <select className={inp} value={pet.level} onChange={(e) => onPet({ ...pet, level: Number(e.target.value) })}>
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((l) => <option key={l} value={l}>Lv.{l}</option>)}
                  </select></label>}
                {pet && (() => { const p = data.pets.find((x) => x.name === pet.name); const bs = petBonusesAt(p, pet.level); return <p className="col-span-2 flex items-center gap-2 text-sm"><ItemIcon name={pet.name} size={40} /><span className="flex min-w-0 flex-wrap gap-x-3">โบนัส: {bs.length ? bs.map(({ stat, row }) => <b key={stat} className="whitespace-nowrap">{stat} {row?.text ?? '—'}</b>) : '—'}</span></p>; })()}
              </div>
            ) : slot.id === 'Mount' ? (
              <label className="block text-sm"><span className="text-xs text-faint">พาหนะ</span>
                <IconSelect aria-label="พาหนะ" size={28} value={mount} onChange={onMount}
                  options={[{ value: '', label: '— ไม่มี —', icon: null }, ...data.mounts.map((m) => ({ value: m.name, label: m.name, sub: `(Move Speed +${m.moveSpeed ?? '?'})` }))]} />{mount && <span className="mt-2 flex items-center gap-2"><ItemIcon name={mount} size={48} />{mount}</span>}</label>
            ) : (
              <>
                <div>
                  <input className={inp} placeholder={`ค้นหา (${items.length} ชิ้น)`} value={q} onChange={(e) => setQ(e.target.value)} />
                  <ul className="mt-2 grid max-h-44 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                    {shownItems.map((i) => (
                      <li key={i.name}>
                        <button type="button" onClick={() => choose(i.name)}
                          className={`w-full rounded-lg px-2 py-1.5 text-left text-sm ${piece?.item === i.name ? 'bg-gem text-[#071311]' : 'hover:bg-panel-2 '}`}>
                          <span className="flex items-center gap-2"><ItemIcon name={i.name} size={28} /><span className="min-w-0"><span className="break-words">{i.name}</span> <span className="text-xs opacity-70">{i.tier}{i.type === 'Weapon' ? ` · ${weaponTypeOf(i)}` : ''}{i.statRequirement ? ` · ${i.statRequirement.stat} ${i.statRequirement.value}` : ''}</span></span></span>
                        </button>
                      </li>
                    ))}
                    {!shownItems.length && <li className="text-sm text-faint">ไม่พบไอเท็ม</li>}
                  </ul>
                </div>
                {piece && item && (
                  <>
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="text-sm"><span className="block text-xs text-faint">ตีบวก</span>
                        <select className={inp} value={up} onChange={(e) => {
                          const nu = Number(e.target.value);
                          // คงค่าก่อนตีบวกเดิม → แปลงค่าที่แสดงตามระดับใหม่
                          const shown = Object.fromEntries(Object.entries(piece.shown).map(([k, v]) => [k, round(upgradedValue(k, baseFromUpgraded(k, v, up), nu))]));
                          patch({ upgrade: nu, shown });
                        }}>{Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>+{i}</option>)}</select></label>
                      <label className="text-sm"><span className="block text-xs text-faint">ช่องหินตอนได้มา</span>
                        <select className={inp} value={piece.initialSlots} onChange={(e) => patch({ initialSlots: Number(e.target.value) })}>
                          {[0, 1, 2].map((n) => <option key={n} value={n}>{n} ช่อง</option>)}</select></label>
                      <button type="button" className={`${btn} text-danger`} onClick={() => onPiece(null)}>ถอดออก</button>
                    </div>
                    <div>
                      <h3 className="mb-1 text-sm font-semibold">ค่าสเตตัส <span className="text-xs font-normal text-faint">(กรอกตัวเลขที่เห็นในเกม หลังตีบวก)</span></h3>
                      <ul className="space-y-2">
                        {item.stats.map((s) => {
                          const fixed = s.min === s.max;
                          const has = s.type !== 'Secondary' || piece.shown[s.stat] != null;
                          const val = fixed ? upgradedValue(s.stat, s.min, up) : piece.shown[s.stat] ?? upgradedValue(s.stat, (s.min + s.max) / 2, up);
                          const rp = fixed ? null : rollPct(baseFromUpgraded(s.stat, val, up), s.min, s.max);
                          const rar = rarityOf(rp);
                          return (
                            <li key={s.stat} className="rounded-lg border border-bronze-dim p-2 ">
                              <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
                                <label className="flex min-h-8 items-center gap-2">
                                  {s.type === 'Secondary' && <input type="checkbox" className="size-5 accent-[var(--color-gem)]" checked={has} onChange={(e) => {
                                    const shown = { ...piece.shown };
                                    if (e.target.checked) shown[s.stat] = round(upgradedValue(s.stat, (s.min + s.max) / 2, up)); else delete shown[s.stat];
                                    patch({ shown });
                                  }} />}
                                  <span className="break-words">{s.stat}</span>
                                </label>
                                <span className="text-xs text-faint">{s.type} · {fmt(s.min, 3)}–{fmt(s.max, 3)}{s.isPercent ? '%' : ''} {s.type === 'Secondary' ? `(${s.chance})` : ''}</span>
                              </div>
                              {has && !fixed && (
                                <div className="mt-1 flex items-center gap-2">
                                  <input type="number" inputMode="decimal" step="any" className={`${inp} max-w-36`} value={round(val)}
                                    onChange={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(v)) patch({ shown: { ...piece.shown, [s.stat]: v } }); }} />
                                  <button type="button" className={btn} onClick={() => patch({ shown: { ...piece.shown, [s.stat]: round(upgradedValue(s.stat, s.max, up)) } })}>สูงสุด</button>
                                  <span className={`text-xs font-semibold ${RARITY_TXT[rar ?? ''] ?? ''}`}>{rp == null ? '' : `${fmt(rp, 1)}% ${rar}`}</span>
                                </div>
                              )}
                              {fixed && <div className="mt-1 text-sm tabular-nums">{fmt(val, 3)}{s.isPercent ? '%' : ''} <span className="text-xs text-faint">(ค่าตายตัว)</span></div>}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    {(() => {
                      // แสดงหินที่ใส่ไว้ทุกก้อนแม้เกินช่องตามกฎ (ผู้ใช้ใส่ตามที่เห็นในเกม) · สูงสุด 4
                      const filled = piece.stones.filter(Boolean).length;
                      const shown = Math.min(4, Math.max(maxSlots, filled, extraSlot ? filled + 1 : 0));
                      return (
                        <div>
                          <h3 className="mb-1 text-sm font-semibold">Spirit Stone ({maxSlots} ช่องตามกฎตีบวก{cat ? ` · หินช่อง ${cat}` : ''})</h3>
                          {shown > 0 && (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {Array.from({ length: shown }, (_, i) => (
                                <IconSelect key={i} aria-label={`หินช่อง ${i + 1}`} className={i >= maxSlots ? 'border-ember' : ''} value={piece.stones[i] ?? ''}
                                  onChange={(v) => { const st = [...Array(shown)].map((_, j) => piece.stones[j] ?? ''); st[i] = v; patch({ stones: st }); }}
                                  options={[{ value: '', label: `— ช่อง ${i + 1} ว่าง —`, icon: null }, ...stoneOpts.map((s) => ({ value: s.name, label: s.name, icon: `SS: ${s.name}`, sub: `— ${stoneEffectText(s)}` }))]} />
                              ))}
                            </div>
                          )}
                          {shown < 4 && <button type="button" className="mt-2 min-h-11 px-2 text-xs text-muted hover:text-gem" onClick={() => setExtraSlot(true)}>+ เพิ่มช่องหิน (ถ้าในเกมใส่ได้มากกว่านี้)</button>}
                          {filled > maxSlots && <p className="mt-1 text-xs text-ember">ใส่เกินช่องตามกฎ — ยังนับให้ทุกก้อน</p>}
                        </div>
                      );
                    })()}
                    {canIdentify && (
                      <div>
                        <h3 className="mb-1 text-sm font-semibold">Identify (ส่องได้ 1 ค่า)</h3>
                        <div className="flex flex-wrap gap-2">
                          <select className={`${inp} max-w-48`} value={piece.identify?.stat ?? ''} onChange={(e) => patch({ identify: e.target.value ? { stat: e.target.value, value: piece.identify?.value ?? 0 } : null })}>
                            <option value="">— ไม่มี —</option>
                            {data.identify.stats.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                          {piece.identify && <input type="number" step="any" className={`${inp} max-w-28`} value={piece.identify.value}
                            onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) patch({ identify: { ...piece.identify!, value: v } }); }} />}
                          {piece.identify && data.identify.valueByRarity[piece.identify.stat] && (
                            <span className="text-xs text-faint">Legendary {fmt(data.identify.valueByRarity[piece.identify.stat].Legendary?.min, 3)}–{fmt(data.identify.valueByRarity[piece.identify.stat].Legendary?.max, 3)}</span>
                          )}
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-faint">ข้อมูล: <a className="underline" href={item.source.url} target="_blank" rel="noopener noreferrer">{item.name} — The Portal Wiki</a> (CC BY-SA 3.0)</p>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
const round = (v: number) => Math.round(v * 1000) / 1000;
