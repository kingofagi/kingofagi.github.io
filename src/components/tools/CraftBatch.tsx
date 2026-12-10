'use client';
/** ถ้าคราฟ N ชิ้น จะได้ออปชันอะไรบ้าง: แถบสีต่อออปชัน + ลองสุ่มจริงเป็นกองของ */
import { useMemo, useState } from 'react';
import { RARITY_NAMES, chanceWithin, craftChance, expectedOf, expectedSlots, slotChance, simulate, type CraftNeed, type CraftStat, type Piece } from '@/engine/craft.ts';
import { rarityOf } from '@/engine/gear.ts';
import { Card, fmt } from '../ui.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { TIER_COLORS } from '../build/GearImage.tsx';

const RAR_TH: Record<string, string> = { Common: 'ทั่วไป', Uncommon: 'เขียว', Rare: 'ฟ้า', Epic: 'ม่วง', Legendary: 'ทอง' };
const SLOT_COL = ['#3a3a3e', '#9a9aa0', '#ffffff'];
const ex = (v: number) => (v >= 10 ? fmt(v, 0) : v >= 1 ? fmt(v, 1) : v > 0 ? fmt(v, 1) : '0');
const MAX_TILES = 300;

function Thumb({ name, size }: { name: string; size: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center bg-panel-2 text-faint" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      <span aria-hidden>{name.slice(0, 1)}</span>
      <span className="absolute inset-0 flex items-center justify-center"><ItemIcon name={name} size={size} /></span>
    </span>
  );
}

/** แถบแบ่งสี: segs = [สี, จำนวน, ป้าย] · total = ความยาวเต็ม */
function Bar({ segs, total }: { segs: [string, number, string][]; total: number }) {
  return (
    <div className="flex h-7 w-full overflow-hidden bg-obsidian">
      {segs.filter(([, v]) => v > 0).map(([c, v, l], i) => {
        const w = (v / Math.max(total, 1e-9)) * 100;
        return (
          <div key={i} title={`${l} ${ex(v)}`} className="flex items-center justify-center border-r border-obsidian text-[12px] font-semibold tabular-nums last:border-r-0" style={{ width: `${w}%`, background: c, color: '#000' }}>
            {w >= 6 ? ex(v) : ''}
          </div>
        );
      })}
    </div>
  );
}

export function CraftBatch({ item, stats, needs, slots, n, onN, onMats }: { item: string; stats: CraftStat[]; needs: Record<string, CraftNeed>; slots: number; n: number; onN: (v: number) => void; onMats?: () => void }) {
  const [sim, setSim] = useState<{ key: string; pieces: Piece[] } | null>(null);
  const [mode, setMode] = useState<'avg' | 'sim'>('avg');
  const [pick, setPick] = useState<number | null>(null);
  const key = `${item}#${n}#${JSON.stringify(needs)}#${slots}`;
  const pieces = sim && sim.key === key ? sim.pieces : null;
  const showSim = mode === 'sim' && pieces != null;

  const exp = useMemo(() => expectedOf(stats, n), [stats, n]);
  const es = expectedSlots(n);
  const p = craftChance(stats, needs) * slotChance(slots);
  const anyNeed = slots > 0 || stats.some((s) => (needs[s.stat] ?? 'any') !== 'any');

  const act = useMemo(() => {
    if (!pieces) return null;
    const by: Record<string, { appear: number; r: Record<string, number> }> = {};
    for (const s of stats) by[s.stat] = { appear: 0, r: {} };
    const sl = [0, 0, 0];
    for (const pc of pieces) {
      sl[pc.slots]++;
      for (const s of stats) {
        const v = pc.rolls[s.stat];
        if (v == null) continue;
        by[s.stat].appear++;
        const r = s.max > s.min ? rarityOf(v) ?? 'Common' : 'Common';
        by[s.stat].r[r] = (by[s.stat].r[r] ?? 0) + 1;
      }
    }
    return { by, sl, ok: pieces.filter((x) => x.ok).length };
  }, [pieces, stats]);

  /** สีกรอบของแต่ละชิ้น = ระดับสูงสุดของสเตตัสที่เลือก (ไม่เลือก = ทุกสเตตัส) */
  const watch = stats.filter((s) => (needs[s.stat] ?? 'any') !== 'any');
  const tierOf = (pc: Piece) => {
    const list = (watch.length ? watch : stats).filter((s) => s.max > s.min);
    let best = -1;
    for (const s of list) { const v = pc.rolls[s.stat]; if (v != null) best = Math.max(best, v); }
    return best < 0 ? null : rarityOf(best);
  };
  const order = useMemo(() => {
    if (!pieces) return [];
    const score = (pc: Piece) => (pc.ok ? 1000 : 0) + pc.slots * 30 + stats.reduce((a, s) => a + (pc.rolls[s.stat] ?? -20), 0) / Math.max(1, stats.length);
    return pieces.map((pc, i) => ({ pc, i, sc: score(pc) })).sort((a, b) => b.sc - a.sc);
  }, [pieces, stats]);

  const run = () => { setSim({ key, pieces: simulate(stats, needs, slots, n) }); setMode('sim'); setPick(null); };
  const sel = pick != null && pieces ? pieces[pick] : null;

  return (
    <Card>
      {/* หัว: รูปของ + จำนวน + โหมด */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Thumb name={item} size={64} />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-faint">ถ้าคราฟ</p>
          <p className="flex flex-wrap items-center gap-2 text-[22px] font-bold text-parchment-hi">
            <span className="truncate">{item}</span>
            <span className="text-muted">×</span>
            <input type="number" aria-label="จำนวนชิ้น" min={1} max={10000} value={n} onChange={(e) => onN(Math.min(10000, Math.max(1, Math.floor(Number(e.target.value) || 1))))} className="h-10 w-24 border border-bronze-dim bg-obsidian px-2 text-[20px] text-parchment-hi tabular-nums" />
            <span>ชิ้น</span>
          </p>
          {onMats && <button type="button" onClick={onMats} className="mt-1 text-sm text-muted underline underline-offset-4 hover:text-parchment-hi">ดูของที่ต้องใช้สำหรับ {fmt(n)} ชิ้น →</button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 bg-panel-2 p-1" role="radiogroup" aria-label="ดูแบบ">
            <button type="button" role="radio" aria-checked={!showSim} onClick={() => setMode('avg')} className="min-h-9 px-3 text-sm text-muted">ค่าเฉลี่ย</button>
            <button type="button" role="radio" aria-checked={showSim} disabled={!pieces} onClick={() => setMode('sim')} className="min-h-9 px-3 text-sm text-muted disabled:opacity-40">ผลสุ่มจริง</button>
          </div>
          <button type="button" onClick={run} className="min-h-11 bg-parchment-hi px-4 text-sm font-semibold text-obsidian hover:bg-white">{pieces ? 'สุ่มใหม่' : `ลองสุ่ม ${fmt(n)} ชิ้น`}</button>
        </div>
      </div>

      {/* สรุปสำคัญ */}
      {anyNeed && (
        <div className="mt-5 grid gap-px border border-bronze-dim bg-bronze-dim sm:grid-cols-3">
          <div className="bg-obsidian p-3"><p className="text-xs text-faint">ได้ของที่ต้องการ (เฉลี่ย)</p><p className="text-[26px] font-bold text-parchment-hi tabular-nums">~{ex(n * p)} <span className="text-sm text-muted">ชิ้น</span></p></div>
          <div className="bg-obsidian p-3"><p className="text-xs text-faint">โอกาสได้อย่างน้อย 1 ชิ้น</p><p className="text-[26px] font-bold text-ok tabular-nums">{fmt(chanceWithin(p, n) * 100, 1)}%</p></div>
          <div className="bg-obsidian p-3"><p className="text-xs text-faint">สุ่มรอบนี้ได้จริง</p><p className={`text-[26px] font-bold tabular-nums ${act ? (act.ok ? 'text-ok' : 'text-signal') : 'text-faint'}`}>{act ? `${act.ok} ชิ้น` : '—'}</p></div>
        </div>
      )}

      {/* ออปชันทีละตัว */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-parchment-hi">{showSim ? `ผลสุ่มจริง ${fmt(n)} ชิ้น` : `เฉลี่ยแล้วใน ${fmt(n)} ชิ้น`} — แต่ละออปชันออกกี่ชิ้น และได้สีไหน</p>
        <p className="flex flex-wrap gap-3 text-xs text-muted">{RARITY_NAMES.map((r) => <span key={r} className="inline-flex items-center gap-1"><span className="inline-block size-2.5" style={{ background: TIER_COLORS[r] }} />{RAR_TH[r]}</span>)}<span className="inline-flex items-center gap-1"><span className="inline-block size-2.5 border border-rune bg-obsidian" />ไม่ออก</span></p>
      </div>
      <div className="mt-2 flex flex-col divide-y divide-rune border-y border-rune">
        {exp.map((row) => {
          const s = stats.find((x) => x.stat === row.stat)!;
          const a = act?.by[row.stat];
          const appear = showSim && a ? a.appear : row.appear;
          const ranged = s.max > s.min;
          const segs: [string, number, string][] = ranged
            ? RARITY_NAMES.map((r) => [TIER_COLORS[r], showSim && a ? (a.r[r] ?? 0) : row.byRarity![r], RAR_TH[r]])
            : [['#d0d0d4', appear, 'ออก']];
          const chosen = (needs[row.stat] ?? 'any') !== 'any';
          return (
            <div key={row.stat} className="grid items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[180px_1fr_120px]">
              <p className="flex items-center gap-2 text-[14px] text-parchment-hi">{chosen && <span className="inline-block h-3 w-0.5 bg-signal" />}{row.stat}</p>
              <Bar segs={segs} total={n} />
              <p className="text-right text-[13px] text-muted tabular-nums">ออก <b className="text-parchment-hi">{ex(appear)}</b> / {fmt(n)}</p>
            </div>
          );
        })}
        <div className="grid items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[180px_1fr_120px]">
          <p className="text-[14px] text-parchment-hi">ช่องหิน (รู)</p>
          <Bar total={n} segs={[0, 1, 2].map((k) => [SLOT_COL[k], showSim && act ? act.sl[k] : es[k as 0 | 1 | 2], k ? `${k} รู` : 'ไม่มีรู'])} />
          <p className="text-right text-[13px] text-muted tabular-nums">มีรู <b className="text-parchment-hi">{ex(showSim && act ? act.sl[1] + act.sl[2] : es[1] + es[2])}</b> / {fmt(n)}</p>
        </div>
      </div>
      <p className="mt-1.5 text-xs text-faint">ช่องหิน: <span className="inline-block size-2 align-middle" style={{ background: SLOT_COL[0] }} /> ไม่มีรู · <span className="inline-block size-2 align-middle" style={{ background: SLOT_COL[1] }} /> 1 รู · <span className="inline-block size-2 align-middle" style={{ background: SLOT_COL[2] }} /> 2 รู · ตัวเลขในแถบ = จำนวนชิ้น</p>

      {/* กองของที่สุ่มได้ */}
      {pieces && (
        <div className="mt-6">
          <p className="text-sm font-semibold text-parchment-hi">ของที่คราฟได้ทั้งหมด <span className="font-normal text-muted">— เรียงจากดีสุด · ✓ = ตรงเงื่อนไข · สีกรอบ = สีสูงสุดของออปชันที่เลือก · จุดขาว = รู · กดดูสเตตัส</span></p>
          <div className="mt-2 flex flex-wrap gap-1">
            {order.slice(0, MAX_TILES).map(({ pc, i }) => {
              const t = tierOf(pc);
              return (
                <button key={i} type="button" aria-expanded={pick === i} onClick={() => setPick(pick === i ? null : i)} title={`ชิ้นที่ ${i + 1}`}
                  className="relative p-[3px]" style={{ background: t ? TIER_COLORS[t] : '#2c2c2e', boxShadow: pick === i ? '0 0 0 2px #fff' : undefined }}>
                  <Thumb name={item} size={34} />
                  {pc.ok && <span className="absolute -top-1 -left-1 flex size-4 items-center justify-center bg-ok text-[10px] font-bold text-black">✓</span>}
                  {pc.slots > 0 && <span className="absolute right-0.5 bottom-0.5 flex gap-px">{Array.from({ length: pc.slots }, (_, k) => <span key={k} className="size-1.5 rounded-full border border-black bg-white" />)}</span>}
                </button>
              );
            })}
            {pieces.length > MAX_TILES && <span className="self-center px-2 text-xs text-faint">+{fmt(pieces.length - MAX_TILES)} ชิ้น</span>}
          </div>
          {sel && (
            <div className="mt-3 flex flex-wrap items-start gap-4 border border-bronze-dim bg-obsidian p-4">
              <Thumb name={item} size={56} />
              <div className="min-w-[220px] flex-1">
                <p className="flex flex-wrap items-center justify-between gap-2 text-sm"><b className="text-parchment-hi">{item} · ชิ้นที่ {pick! + 1}</b><span className={sel.ok ? 'font-semibold text-ok' : 'text-faint'}>{sel.ok ? 'ตรงเงื่อนไข' : 'ไม่ตรงเงื่อนไข'} · {sel.slots ? `${sel.slots} รู` : 'ไม่มีรู'}</span></p>
                <div className="mt-2 grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
                  {stats.map((s) => {
                    const r = sel.rolls[s.stat];
                    const rar = r != null && s.max > s.min ? rarityOf(r) : null;
                    return (
                      <p key={s.stat} className="flex justify-between gap-2">
                        <span className={r == null ? 'text-faint' : ''}>{s.stat}</span>
                        {r == null ? <span className="text-faint">ไม่ออก</span> : <span className="tabular-nums" style={{ color: rar ? TIER_COLORS[rar] : undefined }}>{fmt(s.min + (r / 100) * (s.max - s.min), 1)}{rar ? ` · ${RAR_TH[rar]}` : ''}</span>}
                      </p>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
