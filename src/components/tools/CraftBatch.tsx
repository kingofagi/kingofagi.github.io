'use client';
/** ถ้าคราฟ N ชิ้น จะได้ออปชันอะไรบ้าง: ค่าคาดหมาย + ลองสุ่มจริง */
import { useMemo, useState } from 'react';
import { RARITY_NAMES, chanceWithin, craftChance, expectedOf, expectedSlots, slotChance, simulate, type CraftNeed, type CraftStat, type Piece } from '@/engine/craft.ts';
import { rarityOf } from '@/engine/gear.ts';
import { Card, fmt } from '../ui.tsx';
import { TIER_COLORS } from '../build/GearImage.tsx';

const RAR_TH: Record<string, string> = { Common: 'ทั่วไป', Uncommon: 'เขียว', Rare: 'ฟ้า', Epic: 'ม่วง', Legendary: 'ทอง' };
const ex = (v: number) => (v >= 10 ? fmt(v, 0) : v >= 1 ? fmt(v, 1) : v > 0 ? fmt(v, 2) : '0');

export function CraftBatch({ stats, needs, slots, n, onN }: { stats: CraftStat[]; needs: Record<string, CraftNeed>; slots: number; n: number; onN: (v: number) => void }) {
  const [sim, setSim] = useState<Piece[] | null>(null);
  const exp = useMemo(() => expectedOf(stats, n), [stats, n]);
  const es = expectedSlots(n);
  const p = craftChance(stats, needs) * slotChance(slots);
  const anyNeed = slots > 0 || stats.some((s) => (needs[s.stat] ?? 'any') !== 'any');
  const key = stats.map((s) => s.stat).join('|');
  const [simKey, setSimKey] = useState('');
  const live = sim && simKey === `${key}#${n}#${JSON.stringify(needs)}#${slots}` ? sim : null;

  const actual = useMemo(() => {
    if (!live) return null;
    const by: Record<string, { appear: number; r: Record<string, number> }> = {};
    for (const s of stats) by[s.stat] = { appear: 0, r: {} };
    const sl = { 0: 0, 1: 0, 2: 0 } as Record<number, number>;
    for (const pc of live) {
      sl[pc.slots]++;
      for (const s of stats) {
        const v = pc.rolls[s.stat];
        if (v == null) continue;
        by[s.stat].appear++;
        if (s.max > s.min) { const r = rarityOf(v) ?? 'Common'; by[s.stat].r[r] = (by[s.stat].r[r] ?? 0) + 1; }
      }
    }
    return { by, sl, ok: live.filter((x) => x.ok).length };
  }, [live, stats]);

  const best = useMemo(() => {
    if (!live) return [];
    const score = (pc: Piece) => (pc.ok ? 1000 : 0) + pc.slots * 30 + stats.reduce((a, s) => a + (pc.rolls[s.stat] ?? -20), 0) / Math.max(1, stats.length);
    return [...live].sort((a, b) => score(b) - score(a)).slice(0, 6);
  }, [live, stats]);

  const run = () => { setSim(simulate(stats, needs, slots, n)); setSimKey(`${key}#${n}#${JSON.stringify(needs)}#${slots}`); };
  const cell = (e: number, a?: number) => (
    <span className="tabular-nums">{a != null ? <><b className="text-parchment-hi">{a}</b><span className="ml-1 text-[11px] text-faint">/~{ex(e)}</span></> : <span className="text-parchment-hi">~{ex(e)}</span>}</span>
  );

  return (
    <Card title={<>ถ้าคราฟ <input type="number" aria-label="จำนวนชิ้น" min={1} max={10000} value={n} onChange={(e) => onN(Math.min(10000, Math.max(1, Math.floor(Number(e.target.value) || 1))))} className="mx-1 inline-block h-10 w-24 border border-bronze-dim bg-obsidian px-2 align-middle text-[20px] text-parchment-hi tabular-nums" /> ชิ้น <span>จะได้อะไรบ้าง</span></>}
      right={<div className="flex items-center gap-3"><span className="text-xs text-faint">{actual ? 'ตัวหนา = สุ่มจริง · /~ = ค่าเฉลี่ย' : '~ = ค่าเฉลี่ยที่ควรได้'}</span><button type="button" onClick={run} className="min-h-10 bg-parchment-hi px-4 text-sm font-semibold text-obsidian hover:bg-white">{actual ? 'สุ่มใหม่' : `ลองสุ่ม ${fmt(n)} ชิ้น`}</button></div>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-faint">
              <th className="py-1.5 font-normal">ออปชัน</th>
              <th className="text-right font-normal">ออก (ชิ้น)</th>
              {RARITY_NAMES.map((r) => <th key={r} className="text-right font-normal"><span className="mr-1 inline-block size-2" style={{ background: TIER_COLORS[r] }} />{RAR_TH[r]}</th>)}
            </tr>
          </thead>
          <tbody>
            {exp.map((row) => {
              const a = actual?.by[row.stat];
              return (
                <tr key={row.stat} className="border-t border-rune">
                  <td className="py-1.5 text-parchment">{row.stat}</td>
                  <td className="text-right">{cell(row.appear, a?.appear)}</td>
                  {RARITY_NAMES.map((r) => <td key={r} className="text-right">{row.byRarity ? cell(row.byRarity[r], a ? (a.r[r] ?? 0) : undefined) : <span className="text-faint">—</span>}</td>)}
                </tr>
              );
            })}
            <tr className="border-t border-rune">
              <td className="py-1.5 text-parchment">ช่องหิน (รู)</td>
              <td colSpan={6} className="text-right text-muted">
                <span className="mr-4">ไม่มีรู {cell(es[0], actual?.sl[0])}</span>
                <span className="mr-4">1 รู {cell(es[1], actual?.sl[1])}</span>
                <span>2 รู {cell(es[2], actual?.sl[2])}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {anyNeed && (
        <p className="mt-4 border-t border-rune pt-3 text-sm text-muted">
          ตรงเงื่อนไขที่เลือก: เฉลี่ย <b className="text-parchment-hi tabular-nums">~{ex(n * p)}</b> ชิ้น · โอกาสได้อย่างน้อย 1 ชิ้น <b className="text-ok tabular-nums">{fmt(chanceWithin(p, n) * 100, 1)}%</b>
          {actual && <> · สุ่มรอบนี้ได้ <b className={actual.ok ? 'text-ok' : 'text-signal'}>{actual.ok} ชิ้น</b></>}
        </p>
      )}

      {actual && (
        <div className="mt-4">
          <p className="text-xs text-faint">ชิ้นที่ดีที่สุดในรอบนี้</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {best.map((pc, i) => (
              <div key={i} className="border border-bronze-dim bg-obsidian p-3 text-[13px]" style={pc.ok ? { boxShadow: 'inset 2px 0 0 #3ccf8e' } : undefined}>
                <p className="mb-1 flex justify-between text-xs text-faint"><span>{pc.ok ? <b className="text-ok">ตรงเงื่อนไข</b> : 'ไม่ตรงเงื่อนไข'}</span><span>{pc.slots ? '○'.repeat(pc.slots) + ` ${pc.slots} รู` : 'ไม่มีรู'}</span></p>
                {stats.filter((s) => pc.rolls[s.stat] != null).map((s) => {
                  const r = pc.rolls[s.stat]!;
                  const rar = s.max > s.min ? rarityOf(r) : null;
                  return (
                    <p key={s.stat} className="flex justify-between gap-2">
                      <span className="truncate">{s.stat}</span>
                      <span className="tabular-nums" style={{ color: rar ? TIER_COLORS[rar] : undefined }}>{fmt(s.min + (r / 100) * (s.max - s.min), 1)}</span>
                    </p>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
