'use client';
/** คราฟ/สุ่มสเตตัส: ต้องทำกี่ชิ้นถึงมีโอกาสได้สเตตัสที่ต้องการ + ใช้ของอะไรกี่ชิ้น */
import { useEffect, useMemo, useState } from 'react';
import type { ToolsData } from '@/lib/data.ts';
import { slotChance, chanceOf, chanceWithin, craftChance, craftsFor, minValueAt, statChance, type CraftNeed } from '@/engine/craft.ts';
import { breakdown } from '@/engine/gear-advisor.ts';
import { Card, Unconfirmed, fmt } from '../ui.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { TIER_COLORS } from '../build/GearImage.tsx';
import { CraftBatch } from './CraftBatch.tsx';

type Item = ToolsData['craftables'][number];
const KEY = 'portal-craft-v1';
const LEVELS: { v: CraftNeed; label: string; color?: string }[] = [
  { v: 'any', label: 'ไม่สน' }, { v: 'has', label: 'ต้องมี' },
  { v: 20, label: 'เขียว+', color: TIER_COLORS.Uncommon }, { v: 40, label: 'ฟ้า+', color: TIER_COLORS.Rare },
  { v: 60, label: 'ม่วง+', color: TIER_COLORS.Epic }, { v: 80, label: 'ทอง', color: TIER_COLORS.Legendary },
];
const CONF = [0.5, 0.75, 0.9, 0.99];
const pct = (p: number) => (p >= 0.995 ? fmt(p * 100, 0) : p >= 0.1 ? fmt(p * 100, 1) : fmt(p * 100, 2)) + '%';
const n = (x: number) => (Number.isFinite(x) ? fmt(x) : '∞');

interface Saved { tier: string; item: string; needs: Record<string, CraftNeed>; conf: number; have: number; slots: number; batch: number; mat: 'need' | 'custom' }

export function CraftTab({ data }: { data: ToolsData }) {
  const items = data.craftables;
  const tiers = useMemo(() => [...new Set(items.map((i) => i.tier))].filter(Boolean), [items]);
  const first = items.find((i) => i.tier === 'T4' && i.recipe.length) ?? items[0];
  const [s, setS] = useState<Saved>({ tier: first?.tier ?? '', item: first?.name ?? '', needs: {}, conf: 0.9, have: 10, slots: 0, batch: 100, mat: 'need' });
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object' && items.some((i) => i.name === v.item)) setS((o) => ({ ...o, ...v })); } catch { /* ignore */ } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<Saved>) => setS((o) => { const nx = { ...o, ...p }; try { localStorage.setItem(KEY, JSON.stringify(nx)); } catch { /* ignore */ } return nx; });

  const list = items.filter((i) => i.tier === s.tier);
  const it: Item | undefined = items.find((i) => i.name === s.item) ?? list[0];
  const rolled = (it?.stats ?? []).filter((x) => x.type !== 'Fixed' || x.max > x.min);
  const fixed = (it?.stats ?? []).filter((x) => x.type === 'Fixed' && x.max === x.min);
  const needs = s.needs;
  const p = it ? craftChance(rolled, needs) * slotChance(s.slots ?? 0) : 0;
  const N = craftsFor(p, s.conf);
  const picked = [...rolled.filter((x) => (needs[x.stat] ?? 'any') !== 'any'), ...((s.slots ?? 0) > 0 ? [null] : [])];

  // ของที่ต้องใช้ต่อ 1 ชิ้น
  const perPiece = useMemo(() => {
    if (!it) return [] as { item: string; qty: number }[];
    if (it.recipe.length) return it.recipe;
    const t = it.transmuteFrom;
    if (!t) return [];
    return [...(t.baseRecipe.length ? t.baseRecipe : [{ item: t.base, qty: 1 }]), { item: t.heart, qty: t.qty }];
  }, [it]);
  const needN = Number.isFinite(N) && picked.length ? N : 0;
  const custom = (s.mat ?? 'need') === 'custom' || !needN;
  const total = custom ? (s.batch ?? 100) : needN;
  const raw = useMemo(() => {
    const acc = { raw: new Map<string, number>(), steps: new Map<string, { qty: number; hours: number; station: string }>() };
    for (const m of perPiece) breakdown(m.item, m.qty * total, data.recipes, 1, acc);
    return [...acc.raw.entries()].sort((a, b) => b[1] - a[1]);
  }, [perPiece, total, data.recipes]);
  const smelted = perPiece.some((m) => data.recipes.some((r) => r.result === m.item));

  const pickTier = (t: string) => { const f = items.find((i) => i.tier === t); set({ tier: t, item: f?.name ?? '', needs: {} }); };

  return (
    <div className="flex flex-col gap-4">
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Card title="อยากได้ของแบบไหน" right={<span className="text-xs text-faint">1 · เลือกของ + สเตตัส</span>}>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Tier">
          {tiers.map((t) => <button key={t} type="button" role="radio" aria-checked={s.tier === t} onClick={() => pickTier(t)} className="min-h-10 min-w-12 border border-bronze-dim px-3 text-sm text-muted hover:text-parchment-hi">{t}</button>)}
        </div>
        <div className="mt-3">
          <IconSelect aria-label="เลือกของ" value={it?.name ?? ''} onChange={(v) => set({ item: v, needs: {} })} size={28}
            options={list.map((i) => ({ value: i.name, label: i.name, sub: `${i.slot}${i.recipe.length ? ' · คราฟ' : i.transmuteFrom ? ' · Transmute' : i.via[0] ? ` · ${i.via[0]}` : ''}` }))} />
        </div>
        {it && (
          <div className="mt-4 flex flex-col">
            {rolled.map((x) => {
              const need = needs[x.stat] ?? 'any';
              const ch = chanceOf(x);
              return (
                <div key={x.stat} className={`border-t border-rune py-3 ${need !== 'any' ? 'bg-panel-2' : ''}`} style={need !== 'any' ? { boxShadow: 'inset 2px 0 0 #ff2d55' } : undefined}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-2">
                    <span className="text-[15px] font-semibold text-parchment-hi">{x.stat}</span>
                    <span className="text-xs text-faint tabular-nums">
                      {x.type === 'Primary' ? 'ออกทุกชิ้น' : `โอกาสออก ${fmt(ch * 100)}%`} · {fmt(x.min, 1)}–{fmt(x.max, 1)}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1 px-2 sm:grid-cols-6">
                    {LEVELS.filter((l) => !(x.type === 'Primary' && l.v === 'has')).map((l) => (
                      <button key={String(l.v)} type="button" aria-pressed={need === l.v} onClick={() => set({ needs: { ...needs, [x.stat]: l.v } })}
                        className="min-h-9 border border-bronze-dim px-2 text-[13px] text-muted hover:text-parchment-hi">
                        {l.color && <span className="mr-1.5 inline-block size-2 align-middle" style={{ background: l.color }} />}{l.label}
                      </button>
                    ))}
                  </div>
                  {need !== 'any' && (
                    <p className="mt-1.5 px-2 text-xs text-muted tabular-nums">
                      {typeof need === 'number' ? <>ต้องได้ ≥ <b className="text-parchment-hi">{fmt(minValueAt(x, need), 1)}</b> · </> : null}
                      โอกาสผ่านต่อชิ้น <b className="text-parchment-hi">{pct(statChance(x, need))}</b>
                    </p>
                  )}
                </div>
              );
            })}
            <div className={`border-t border-rune py-3 ${(s.slots ?? 0) > 0 ? 'bg-panel-2' : ''}`} style={(s.slots ?? 0) > 0 ? { boxShadow: 'inset 2px 0 0 #ff2d55' } : undefined}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-2">
                <span className="text-[15px] font-semibold text-parchment-hi">ช่องหิน (รู)</span>
                <span className="text-xs text-faint tabular-nums">1 รู {fmt(slotChance(1) * 100 - slotChance(2) * 100)}% · 2 รู {fmt(slotChance(2) * 100)}% · ไม่มีรู {fmt(100 - slotChance(1) * 100)}%</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1 px-2">
                {[{ v: 0, label: 'ไม่สน' }, { v: 1, label: '1 รูขึ้นไป' }, { v: 2, label: '2 รู' }].map((o) => (
                  <button key={o.v} type="button" aria-pressed={(s.slots ?? 0) === o.v} onClick={() => set({ slots: o.v })} className="min-h-9 border border-bronze-dim px-2 text-[13px] text-muted hover:text-parchment-hi">
                    {o.v > 0 && <span className="mr-1.5 inline-flex gap-0.5 align-middle">{Array.from({ length: o.v }, (_, i) => <span key={i} className="inline-block size-2 rounded-full border border-current" />)}</span>}{o.label}
                  </button>
                ))}
              </div>
              {(s.slots ?? 0) > 0 && <p className="mt-1.5 px-2 text-xs text-muted tabular-nums">โอกาสผ่านต่อชิ้น <b className="text-parchment-hi">{pct(slotChance(s.slots))}</b> · ตีบวก +5 และ +10 ได้รูเพิ่มอย่างละ 1 (สูงสุด 4)</p>}
            </div>
            {fixed.length > 0 && <p className="border-t border-rune px-2 pt-3 text-xs text-faint">ค่าคงที่ (ได้ทุกชิ้น): {fixed.map((f) => `${f.stat} ${fmt(f.min, 2)}`).join(' · ')}</p>}
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-4">
        <Card title="ต้องทำกี่ชิ้น" right={<span className="text-xs text-faint">2 · ผลลัพธ์</span>}>
          {picked.length === 0 ? (
            <p className="text-sm text-muted">เลือกสเตตัสที่ต้องการทางซ้ายก่อน (กด “ต้องมี” หรือระดับสี)</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
                <div>
                  <p className="text-xs text-faint">ทำประมาณ ({fmt(s.conf * 100)}% จะได้อย่างน้อย 1 ชิ้น)</p>
                  <p className="font-display text-[44px] leading-none font-bold text-parchment-hi tabular-nums">{n(N)} <span className="text-[18px] font-semibold text-muted">ชิ้น</span></p>
                </div>
                <div className="text-sm tabular-nums">
                  <p className="text-xs text-faint">โอกาสต่อ 1 ชิ้น</p>
                  <p><b className="text-parchment-hi">{pct(p)}</b> · เฉลี่ย 1 ใน {p > 0 ? n(Math.round(1 / p)) : '∞'}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-1" role="radiogroup" aria-label="ความมั่นใจ">
                {CONF.map((q) => (
                  <button key={q} type="button" role="radio" aria-checked={s.conf === q} onClick={() => set({ conf: q })} className="min-h-14 border border-bronze-dim px-2 text-left text-muted hover:text-parchment-hi">
                    <span className="block text-xs">มั่นใจ {fmt(q * 100)}%</span>
                    <b className="tabular-nums">{n(craftsFor(p, q))} ชิ้น</b>
                  </button>
                ))}
              </div>
              <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
                ถ้าทำ
                <input type="number" min={1} max={100000} value={s.have} onChange={(e) => set({ have: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} className="h-9 w-24 border border-bronze-dim bg-obsidian px-2 text-parchment-hi tabular-nums" />
                ชิ้น → โอกาสได้ <b className="text-ok tabular-nums">{pct(chanceWithin(p, s.have))}</b>
              </label>
            </>
          )}
        </Card>

        <div id="craft-mats" className="scroll-mt-24" />
        <Card title="ต้องใช้ของ" right={<span className="text-xs text-faint">3 · วัตถุดิบ × {n(total)} ชิ้น</span>}>
          <div className="mb-4 grid grid-cols-2 gap-1" role="radiogroup" aria-label="คิดจากกี่ชิ้น">
            <button type="button" role="radio" aria-checked={!custom} disabled={!needN} onClick={() => set({ mat: 'need' })} className="min-h-14 border border-bronze-dim px-3 text-left text-muted hover:text-parchment-hi disabled:opacity-40">
              <span className="block text-xs">ตามที่ต้องทำ (มั่นใจ {fmt(s.conf * 100)}%)</span>
              <b className="tabular-nums">{needN ? `${n(needN)} ชิ้น` : 'ยังไม่ได้เลือกสเตตัส'}</b>
            </button>
            <div role="radio" aria-checked={custom} tabIndex={0} onClick={() => set({ mat: 'custom' })} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') set({ mat: 'custom' }); }} className="flex min-h-14 cursor-pointer flex-col justify-center border border-bronze-dim px-3 text-muted hover:text-parchment-hi">
              <span className="block text-xs">กำหนดเอง</span>
              <span className="flex items-center gap-2"><input type="number" aria-label="จำนวนชิ้นที่จะคราฟ" min={1} max={10000} value={s.batch ?? 100} onFocus={() => set({ mat: 'custom' })} onChange={(e) => set({ mat: 'custom', batch: Math.min(10000, Math.max(1, Math.floor(Number(e.target.value) || 1))) })} className="h-8 w-24 border border-bronze-dim bg-obsidian px-2 font-semibold text-parchment-hi tabular-nums" /><b>ชิ้น</b></span>
            </div>
          </div>
          {perPiece.length === 0 ? (
            <p className="text-sm text-muted">ของชิ้นนี้ไม่มีสูตรคราฟในวิกิ · ได้จาก {it?.via.join(', ') || '—'}</p>
          ) : (
            <>
              {it?.transmuteFrom && !it.recipe.length && (
                <p className="mb-3 text-sm text-muted">ได้จาก Transmute: คราฟ <b className="text-parchment-hi">{it.transmuteFrom.base}</b> แล้วใช้ {it.transmuteFrom.heart} ×{it.transmuteFrom.qty} (ค่าสุ่มเดิมติดไปด้วย) <Unconfirmed /></p>
              )}
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-faint"><th className="py-1 font-normal">ของ</th><th className="text-right font-normal">ต่อชิ้น</th><th className="text-right font-normal">รวม</th></tr></thead>
                <tbody>{perPiece.map((m) => (
                  <tr key={m.item} className="border-t border-rune">
                    <td className="py-1.5"><span className="flex items-center gap-2"><ItemIcon name={m.item} size={24} />{m.item}</span></td>
                    <td className="text-right text-muted tabular-nums">×{fmt(m.qty)}</td>
                    <td className="text-right font-semibold text-parchment-hi tabular-nums">{total ? fmt(m.qty * total) : '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
              {smelted && total > 0 && (
                <div className="mt-4">
                  <p className="text-xs text-faint">แตกเป็นของดิบ (ตามสูตรหลอม)</p>
                  <ul className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">{raw.map(([k, v]) => <li key={k} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><ItemIcon name={k} size={20} />{k}</span><b className="tabular-nums">{fmt(v)}</b></li>)}</ul>
                </div>
              )}
            </>
          )}
        </Card>
        <p className="text-xs text-faint">คิดจากโอกาสออกของแต่ละสเตตัสในวิกิ · รูสุ่มตอนคราฟ 1 รู 10% / 2 รู 1% (ตามวิกิ) และสมมติว่าค่าสุ่มกระจายเท่ากันในช่วง (ระดับสีตามช่วง 20/40/60/80%) · สเตตัสแต่ละตัวสุ่มแยกกัน <Unconfirmed /></p>
      </div>
    </div>
    {it && <CraftBatch item={it.name} stats={rolled} needs={needs} slots={s.slots ?? 0} n={s.batch ?? 100} onN={(v) => set({ batch: v })} onMats={() => { set({ mat: 'custom' }); document.getElementById('craft-mats')?.scrollIntoView({ behavior: 'smooth' }); }} />}
    </div>
  );
}
