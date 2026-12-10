'use client';
/** M8: เครื่องคำนวณเสริม (สเปก 10) — ดรอป/กาชา, ความเร็วเดิน, พืช, หลอมแร่, ไฟฟ้า, ขุดแร่ */
import { useEffect, useMemo, useState } from 'react';
import type { ToolsData } from '@/lib/data.ts';
import { perKillChance, dropPlan, moveSpeed, parseSpeedEffect, cropValue, cropIncome, smeltPlan, powerBalance, miningYield, type SpeedSource } from '@/engine/tools.ts';
import { BASE, CAPS, PER_POINT } from '@/engine/constants.ts';
import { Card, NumberField, Segmented, Toggle, Unconfirmed, fmt, fmtDuration } from '../ui.tsx';
import { WikiCredit } from '../WikiCredit.tsx';
import { Tabs, useHashTab } from '../Tabs.tsx';
import { ItemIcon, setImageMap } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { CraftTab } from './CraftTab.tsx';

const inp = 'min-h-10 w-full min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm ';
type Tab = 'craft' | 'drop' | 'speed' | 'crop' | 'smelt' | 'power' | 'mining';
const KEY = 'portal-tools-v1';

/** state ต่อแท็บเก็บใน localStorage (ค่าเสีย = ค่าเริ่มต้น) */
function useSaved<T extends object>(name: string, init: T): [T, (p: Partial<T>) => void] {
  const [v, setV] = useState<T>(init);
  useEffect(() => { try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); if (all[name] && typeof all[name] === 'object') setV({ ...init, ...all[name] }); } catch { /* ignore */ } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<T>) => setV((o) => { const n = { ...o, ...p }; try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); all[name] = n; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ } return n; });
  return [v, set];
}

export function Tools({ data }: { data: ToolsData }) {
  setImageMap(data.images);
  const [tab, setTab] = useHashTab<Tab>(['craft', 'drop', 'speed', 'crop', 'smelt', 'power', 'mining'], 'craft');
  return (
    <div className="flex flex-col gap-4">
      <Tabs label="เครื่องมือ" value={tab} onChange={setTab} tabs={[
        { id: 'craft', label: 'คราฟของ' }, { id: 'drop', label: 'ดรอป/กาชา' }, { id: 'speed', label: 'ความเร็วเดิน' }, { id: 'crop', label: 'ฟาร์มพืช' },
        { id: 'smelt', label: 'หลอมแร่' }, { id: 'power', label: 'ไฟฟ้า' }, { id: 'mining', label: 'ขุดแร่' }]} />
      <div key={tab} className="motion-safe:animate-[page-in_.25s_ease-out]">
      {tab === 'craft' && <CraftTab data={data} />}
      {tab === 'drop' && <DropTab data={data} />}
      {tab === 'speed' && <SpeedTab data={data} />}
      {tab === 'crop' && <CropTab data={data} />}
      {tab === 'smelt' && <SmeltTab data={data} />}
      {tab === 'power' && <PowerTab data={data} />}
      {tab === 'mining' && <MiningTab data={data} />}
      </div>
      <WikiCredit sources={[data.smelting.source, data.cropRules.source, data.weatherSource, ...data.electricals.map((e) => e.source)]} />
    </div>
  );
}

/* ---------- ดรอป / กาชา ---------- */
function DropTab({ data }: { data: ToolsData }) {
  const [s, set] = useSaved('drop', { mode: 'monster' as 'monster' | 'manual', monster: data.monsters[0]?.name ?? '', item: '', manualPct: 1.45, need: 7, bonus: 0, perHour: 60, cost: 0, currency: 'Goblin Coin',
    rates: { 'Goblin Coin': 0, Lumen: 0, Robux: 0.35, บาท: 1 } as Record<string, number> });
  const mon = data.monsters.find((m) => m.name === s.monster) ?? data.monsters[0];
  const options = mon ? [...mon.drops.map((d) => ({ ...d, kind: 'slot' as const })), ...mon.everyKillRolls.map((d) => ({ ...d, kind: 'kill' as const }))] : [];
  const pick = options.find((o) => o.item === s.item) ?? options[0];
  const p = s.mode === 'manual' ? Math.min(1, Math.max(0, s.manualPct / 100))
    : pick ? (pick.kind === 'slot' ? perKillChance(pick.ratePct ?? 0, mon.dropSlots, s.bonus) : Math.min(1, ((pick.ratePct ?? 0) / 100) * (1 + s.bonus / 100))) : 0;
  const plan = useMemo(() => (p > 0 && s.need >= 1 ? dropPlan(p, Math.floor(s.need), { costPerTry: s.cost || undefined, currency: s.currency, rates: Object.entries(s.rates).map(([name, bahtPerUnit]) => ({ name, bahtPerUnit })), triesPerHour: s.perHour || undefined }) : null), [p, s]);
  return (
    <Card title="โอกาสดรอป / กาชา">
      <Segmented value={s.mode} onChange={(v) => set({ mode: v })} options={[{ value: 'monster', label: 'จากมอน' }, { value: 'manual', label: 'กรอก % เอง' }]} />
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {s.mode === 'monster' ? (
          <>
            <label className="text-sm"><span className="text-xs text-faint">มอน</span><IconSelect aria-label="มอน" value={mon?.name ?? ''} onChange={(v) => set({ monster: v, item: '' })} options={data.monsters.map((m) => ({ value: m.name, label: m.name, sub: m.level != null ? `(Lv.${m.level})` : undefined }))} /></label>
            <label className="text-sm"><span className="text-xs text-faint">ของที่อยากได้</span><IconSelect aria-label="ของที่อยากได้" value={pick?.item ?? ''} onChange={(v) => set({ item: v })} options={options.filter((o, i) => options.findIndex((x) => x.item === o.item) === i).map((o) => ({ value: o.item, label: o.item, sub: `(${o.rate}${o.kind === 'slot' ? '' : ' ต่อการฆ่า'})` }))} /></label>
            <NumberField label={<>โบนัสดรอป % (อากาศ ฯลฯ) <Unconfirmed /></>} value={s.bonus} onChange={(v) => set({ bonus: v })} min={0} max={500} />
          </>
        ) : <NumberField label="โอกาสต่อครั้ง (%)" value={s.manualPct} onChange={(v) => set({ manualPct: v })} min={0} max={100} />}
        <NumberField label="ต้องการกี่ชิ้น" value={s.need} onChange={(v) => set({ need: Math.max(1, Math.floor(v)) })} min={1} max={10000} step={1} />
        <NumberField label="ครั้ง/ชั่วโมง (ฆ่า/สุ่ม)" value={s.perHour} onChange={(v) => set({ perHour: v })} min={0} />
        <NumberField label="ค่าใช้จ่ายต่อครั้ง (0 = ไม่มี)" value={s.cost} onChange={(v) => set({ cost: v })} min={0} />
        <label className="text-sm"><span className="text-xs text-faint">สกุลเงินที่จ่าย</span><IconSelect aria-label="สกุลเงินที่จ่าย" value={s.currency} onChange={(v) => set({ currency: v })} options={Object.keys(s.rates).map((c) => ({ value: c, label: c }))} /></label>
      </div>
      <details className="mt-2 text-sm"><summary className="min-h-10 cursor-pointer py-2">เรตแลกเป็นบาท (กรอกเอง)</summary>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries(s.rates).map(([k, v]) => <NumberField key={k} label={`1 ${k} = ? บาท`} value={v} onChange={(x) => set({ rates: { ...s.rates, [k]: x } })} min={0} />)}</div>
      </details>
      {mon && s.mode === 'monster' && <p className="mt-2 flex items-center gap-2 text-xs text-faint"><ItemIcon name={mon.name} size={24} />ช่องดรอปต่อการฆ่า: {mon.dropSlots.map((d) => `${d.slots} ช่อง ${d.chancePct}%`).join(' · ') || '—'}</p>}
      <p className="mt-2 text-sm">โอกาสต่อครั้ง: <b>{fmt(p * 100, 4)}%</b> {p > 0 && `(1 ใน ${fmt(1 / p, 1)})`}</p>
      {plan ? (
        <>
          <p className="text-sm">เฉลี่ย <b>{fmt(plan.mean, 1)}</b> ครั้ง</p>
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-faint"><tr><th>โอกาสได้ครบ</th><th className="text-right">ครั้ง</th><th className="text-right">เวลา</th><th className="text-right">ค่าใช้จ่าย</th></tr></thead>
            <tbody>{plan.rows.map((r) => <tr key={r.q} className="border-t border-rune "><td className="py-1">{r.q * 100}%</td><td className="text-right tabular-nums">{fmt(r.tries)}</td><td className="text-right">{r.hours != null ? fmtDuration(r.hours * 3600) : '—'}</td><td className="text-right tabular-nums">{r.cost != null ? `${fmt(r.cost)} ${s.currency}${r.baht ? ` ≈ ${fmt(r.baht)} บาท` : ''}` : '—'}</td></tr>)}</tbody>
          </table>
        </>
      ) : <p className="text-sm text-faint">โอกาสเป็น 0 — ไม่มีวันได้</p>}
    </Card>
  );
}

/* ---------- ความเร็วเดิน ---------- */
function SpeedTab({ data }: { data: ToolsData }) {
  const foods = data.buffFoods.map((f) => ({ name: f.name, src: f.affects.map((a) => parseSpeedEffect(f.name, a)).find(Boolean) as SpeedSource | undefined })).filter((f) => f.src);
  const weathers = data.weather.map((w) => ({ name: w.name, src: w.effects.map((e) => parseSpeedEffect(w.name, e)).find(Boolean) as SpeedSource | undefined })).filter((w) => w.src);
  const [s, set] = useSaved('speed', { agi: 0, gear: 0, food: '', weather: '', mount: 0, mountIgnoresCap: true });
  const base = BASE.moveSpd * (1 + (Math.min(99, s.agi) * PER_POINT.AGI.moveSpdPctOfBase) / 100);
  const sources: SpeedSource[] = [{ name: 'ของใส่/สัตว์/หิน', flat: s.gear }];
  const food = foods.find((f) => f.name === s.food); if (food?.src) sources.push(food.src);
  const wx = weathers.find((w) => w.name === s.weather); if (wx?.src) sources.push(wx.src);
  if (s.mount) sources.push({ name: 'พาหนะ', flat: s.mount, mount: true });
  const r = moveSpeed(base, sources, s.mountIgnoresCap);
  return (
    <Card title="ความเร็วเดิน (Move Spd)">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumberField label="AGI (แต้มถาวร)" value={s.agi} onChange={(v) => set({ agi: v })} min={0} max={99} step={1} />
        <NumberField label="Move Spd จากของใส่/สัตว์/หิน" value={s.gear} onChange={(v) => set({ gear: v })} />
        <NumberField label="พาหนะ (Move Speed)" value={s.mount} onChange={(v) => set({ mount: v })} min={0} />
        <label className="text-sm"><span className="text-xs text-faint">อาหารบัฟ</span><IconSelect aria-label="อาหารบัฟ" value={s.food} onChange={(v) => set({ food: v })} options={[{ value: '', label: '— ไม่มี —', icon: null }, ...foods.map((f) => ({ value: f.name, label: f.name, sub: `(${f.src?.flat != null ? `+${f.src.flat}` : `${f.src?.pct}%`})` }))]} /></label>
        <label className="text-sm"><span className="text-xs text-faint">สภาพอากาศ</span><select className={inp} value={s.weather} onChange={(e) => set({ weather: e.target.value })}><option value="">— ปกติ —</option>{weathers.map((w) => <option key={w.name} value={w.name}>{w.name} ({w.src?.pct}%)</option>)}</select></label>
      </div>
      <Toggle badge label="พาหนะไม่โดน cap 32" checked={s.mountIgnoresCap} onChange={(v) => set({ mountIgnoresCap: v })} />
      <p className="mt-2 text-sm">ฐานจาก AGI: {fmt(base, 2)} · รวม: <b className="text-lg">{fmt(r.value, 2)}</b>{r.lost > 0 && <span className="text-danger"> (เกิน cap {CAPS.moveSpd} เสีย {fmt(r.lost, 2)})</span>}</p>
      <p className="text-xs text-faint">สูตร: (ฐาน + ค่าคงที่) × (1 + %อากาศ) · บัฟอาหารนับเป็นค่าคงที่ <Unconfirmed /></p>
    </Card>
  );
}

/* ---------- ฟาร์มพืช ---------- */
function CropTab({ data }: { data: ToolsData }) {
  const [s, set] = useSaved('crop', { crop: data.crops[0]?.name ?? '', plots: 10, mutations: [] as string[], price: 0 });
  const c = data.crops.find((x) => x.name === s.crop) ?? data.crops[0];
  const base = s.price > 0 ? s.price : c?.sellPrice ?? 0;
  const v = cropValue(base, data.cropRules.weights, data.cropRules.mutations, s.mutations);
  const inc = c ? cropIncome({ perUnit: v.perUnitAvg, harvestMin: c.harvestRange?.min ?? 1, harvestMax: c.harvestRange?.max ?? 1, growthHours: c.growthHours ?? 0, growthMult: v.growthMult, plots: s.plots, regrows: /^yes/i.test(c.regrows) }) : null;
  const rows = data.crops.map((x) => {
    const vv = cropValue(x.sellPrice ?? 0, data.cropRules.weights, data.cropRules.mutations, s.mutations);
    return { x, inc: cropIncome({ perUnit: vv.perUnitAvg, harvestMin: x.harvestRange?.min ?? 1, harvestMax: x.harvestRange?.max ?? 1, growthHours: x.growthHours ?? 0, growthMult: vv.growthMult, plots: s.plots, regrows: /^yes/i.test(x.regrows) }) };
  }).sort((a, b) => b.inc.perHour - a.inc.perHour);
  return (
    <Card title="ฟาร์มพืช">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="text-sm"><span className="text-xs text-faint">พืช</span><IconSelect aria-label="พืช" value={c?.name ?? ''} onChange={(v) => set({ crop: v, price: 0 })} options={data.crops.map((x) => ({ value: x.name, label: x.name }))} /></label>
        <NumberField label="จำนวนแปลง" value={s.plots} onChange={(v) => set({ plots: Math.max(1, Math.floor(v)) })} min={1} step={1} />
        <NumberField label={`ราคาฐาน (วิกิ: ${c?.sellPrice ?? '—'})`} value={s.price || c?.sellPrice || 0} onChange={(v) => set({ price: v })} min={0} />
      </div>
      <p className="mt-2 text-xs text-faint">กลายพันธุ์ (ติ๊กได้หลายธาตุ)</p>
      <div className="flex flex-wrap gap-x-4">{data.cropRules.mutations.map((m) => <Toggle key={m.element} label={`${m.element} ×${m.multiplier}`} checked={s.mutations.includes(m.element)} onChange={(on) => set({ mutations: on ? [...s.mutations, m.element] : s.mutations.filter((x) => x !== m.element) })} />)}</div>
      {c && inc && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm"><ItemIcon name={c.name} size={32} />ราคาเฉลี่ย/ผล <b>{fmt(v.perUnitAvg, 1)}</b> (น้ำหนักเฉลี่ย ×{fmt(v.weightMult, 2)}, กลายพันธุ์ ×{fmt(v.mutationMult, 2)}) · ต่อรอบ <b>{fmt(inc.perHarvest)}</b> Tria ทุก {fmt(inc.hours, 2)} ชม. · <b>{fmt(inc.perHour)}</b>/ชม. · ฤดู {c.seasons.join(', ')} · {c.regrows}</p>
      )}
      <h3 className="mt-3 text-sm font-semibold">เทียบทุกพืช (Tria/ชม. ที่ {s.plots} แปลง)</h3>
      <ol className="mt-1 space-y-1 text-sm">{rows.map((r) => <li key={r.x.name} className="flex justify-between gap-2"><span className="flex items-center gap-2"><ItemIcon name={r.x.name} size={20} />{r.x.name} <span className="text-xs text-faint">{r.x.seasons.join(', ')}</span></span><span className="tabular-nums">{fmt(r.inc.perHour)}</span></li>)}</ol>
      <p className="mt-2 text-xs text-faint">ราคา = ฐาน × (1 + (kg−1)×0.5) × (1 + Σกลายพันธุ์) ตามหน้า Crops · เวลาโตยาวขึ้นตามน้ำหนัก · ยังไม่คิดค่าเมล็ด/รดน้ำ และ Punk Lamb</p>
    </Card>
  );
}

/* ---------- หลอมแร่ ---------- */
function SmeltTab({ data }: { data: ToolsData }) {
  const results = [...new Set(data.recipes.map((r) => r.result))].sort();
  const [s, set] = useSaved('smelt', { item: results.includes('Steel Ingot') ? 'Steel Ingot' : results[0], qty: 8, blowers: 2, fuel: data.smelting.fuels[0]?.name ?? '' });
  const plan = useMemo(() => smeltPlan(s.item, Math.max(1, s.qty), data.recipes, data.smelting, { blowers: s.blowers, fuel: s.fuel }), [s, data]);
  return (
    <Card title="หลอมแร่ (Smelter)">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="col-span-2 text-sm sm:col-span-1"><span className="text-xs text-faint">ทำอะไร</span><IconSelect aria-label="ทำอะไร" value={s.item} onChange={(v) => set({ item: v })} options={results.map((r) => ({ value: r, label: r }))} /></label>
        <NumberField label="จำนวน" value={s.qty} onChange={(v) => set({ qty: Math.max(1, Math.floor(v)) })} min={1} max={10000} step={1} />
        <NumberField label="Blower (ตัว)" value={s.blowers} onChange={(v) => set({ blowers: Math.max(0, Math.floor(v)) })} min={0} max={10} step={1} />
        <label className="text-sm"><span className="text-xs text-faint">เชื้อเพลิง</span><IconSelect aria-label="เชื้อเพลิง" value={s.fuel} onChange={(v) => set({ fuel: v })} options={data.smelting.fuels.map((f) => ({ value: f.name, label: f.name, sub: `(${fmt(f.burnHours * 60)} นาที/ชิ้น)` }))} /></label>
      </div>
      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div><p className="text-xs text-faint">ของดิบที่ต้องหา</p><ul>{plan.raw.map(([k, v]) => <li key={k} className="flex items-center gap-2"><ItemIcon name={k} size={20} />{k} × <b>{fmt(v)}</b></li>)}</ul></div>
        <div><p className="text-xs text-faint">ขั้นหลอม (ทำตามลำดับ)</p><ul className="space-y-1">{plan.steps.map((st) => <li key={st.name} className="flex items-center gap-2"><ItemIcon name={st.name} size={20} /><span>{st.name} × {st.crafts} ครั้ง · {fmt(st.wallHours, 2)} ชม.</span></li>)}</ul></div>
      </div>
      <p className="mt-2 text-sm">เวลารวม ≈ <b>{fmtDuration(plan.wallHours * 3600)}</b> (เตา {data.smelting.crucibles} crucible) · เชื้อเพลิง {plan.fuel} ≈ <b>{fmt(plan.fuelItems)}</b> ชิ้น · เติมถัง ~{plan.tankRefills} ครั้ง (ถังจุ {data.smelting.fuelTankHours} ชม.)</p>
      <p className="text-xs text-faint">Blower 1 ตัวช่วย 2 crucible · crucible ที่ไม่มี Blower ใช้เวลา ×{data.smelting.noBlowerMult} · เชื้อเพลิงคิดแยกทุก crucible <Unconfirmed /></p>
    </Card>
  );
}

/* ---------- ไฟฟ้า ---------- */
function PowerTab({ data }: { data: ToolsData }) {
  const devs = data.electricals.filter((d) => d.kind !== 'other');
  const [s, set] = useSaved('power', { counts: { 'Solar Panel': 2, Battery: 1, Blower: 2 } as Record<string, number>, useHours: { Blower: 12, Conveyor: 2, 'Conveyor Corner': 2 } as Record<string, number>, eff: 80, rpm: 96, dayHours: 6 });
  const r = powerBalance({ devices: devs, counts: s.counts, dayHours: s.dayHours, nightHours: 12 - s.dayHours, solarEfficiency: s.eff / 100, genRpm: s.rpm, useHours: s.useHours });
  return (
    <Card title="ไฟฟ้า (ต่อ 1 วันเกม ≈ 12 ชม.จริง)">
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{devs.map((d) => (
        <li key={d.name} className="flex flex-wrap items-center gap-2 border border-bronze-dim bg-obsidian p-2.5 text-sm">
          <span className="flex min-w-40 flex-1 items-center gap-2"><ItemIcon name={d.name} size={24} /><span className="break-words">{d.name} <span className="text-xs text-faint">{d.kind === 'store' ? `${d.storageWh} Wh` : `${d.watts} W`} · สูงสุด {d.maxPerPlot ?? '?'}/แปลง</span></span></span>
          <input type="number" min={0} max={d.maxPerPlot ?? 99} className={`${inp} !w-20`} value={s.counts[d.name] ?? 0} onChange={(e) => { const v = Math.max(0, Math.min(d.maxPerPlot ?? 99, Math.floor(Number(e.target.value) || 0))); set({ counts: { ...s.counts, [d.name]: v } }); }} aria-label={`จำนวน ${d.name}`} />
          {d.kind === 'consume' && <label className="flex items-center gap-1 text-xs">เปิด <input type="number" min={0} max={12} className={`${inp} !w-16`} value={s.useHours[d.name] ?? 0} onChange={(e) => set({ useHours: { ...s.useHours, [d.name]: Math.max(0, Math.min(12, Number(e.target.value) || 0)) } })} aria-label={`ชั่วโมงเปิด ${d.name}`} /> ชม.</label>}
        </li>))}</ul>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <NumberField label={<>Solar ได้กี่ % (เมฆ) <Unconfirmed /></>} value={s.eff} onChange={(v) => set({ eff: v })} min={0} max={100} />
        <NumberField label="Generator RPM" value={s.rpm} onChange={(v) => set({ rpm: v })} min={0} />
        <NumberField label={<>ชม.กลางวัน <Unconfirmed /></>} value={s.dayHours} onChange={(v) => set({ dayHours: Math.min(12, Math.max(0, v)) })} min={0} max={12} />
      </div>
      <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${r.net >= 0 && r.batteryOk ? 'bg-ok-bg text-gem-hi ' : 'bg-danger-bg text-danger '}`}>
        ผลิต {fmt(r.dayGen + r.nightGen)} Wh · ใช้ {fmt(r.use)} Wh · สุทธิ <b>{r.net >= 0 ? '+' : ''}{fmt(r.net)}</b> Wh · กลางคืนต้องใช้แบต {fmt(r.nightNeed)} / มี {fmt(r.storage)} Wh → {r.batteryOk ? 'พอ' : 'ไม่พอ'}
      </p>
    </Card>
  );
}

/* ---------- ขุดแร่ ---------- */
function MiningTab({ data }: { data: ToolsData }) {
  const mineralWeather = data.weather.map((w) => ({ name: w.name, pct: Number(/Mineral Chance\s*([+-][\d.]+)%/.exec(w.effects.join(' '))?.[1] ?? NaN) })).filter((w) => Number.isFinite(w.pct));
  const [s, set] = useSaved('mining', { swings: 30, base: 5, tool: 0, hat: 0, weather: '', value: 10, hours: 2 });
  const wx = mineralWeather.find((w) => w.name === s.weather);
  const r = miningYield({ swingsPerMin: s.swings, baseChancePct: s.base, bonusPct: [s.tool, s.hat, wx?.pct ?? 0], valuePerMineral: s.value, hoursPerDay: s.hours });
  return (
    <Card title="ขุดแร่">
      <p className="mb-2 text-xs text-faint">วิกิยังไม่มีค่าพื้นฐานของการขุด — กรอกจากที่เห็นในเกม</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberField label="ขุดกี่ครั้ง/นาที" value={s.swings} onChange={(v) => set({ swings: v })} min={0} />
        <NumberField label="โอกาสได้แร่ฐาน (%)" value={s.base} onChange={(v) => set({ base: v })} min={0} max={100} />
        <NumberField label="Mineral Chance จากพลั่ว (%)" value={s.tool} onChange={(v) => set({ tool: v })} />
        <NumberField label="จากหมวก (%)" value={s.hat} onChange={(v) => set({ hat: v })} />
        <label className="text-sm"><span className="text-xs text-faint">อากาศ</span><select className={inp} value={s.weather} onChange={(e) => set({ weather: e.target.value })}><option value="">— ปกติ —</option>{mineralWeather.map((w) => <option key={w.name} value={w.name}>{w.name} (+{w.pct}%)</option>)}</select></label>
        <NumberField label="ราคาแร่/ชิ้น (Tria)" value={s.value} onChange={(v) => set({ value: v })} min={0} />
        <NumberField label="ขุดวันละกี่ชม." value={s.hours} onChange={(v) => set({ hours: v })} min={0} max={24} />
      </div>
      <p className="mt-3 text-sm">โอกาสจริง {fmt(r.chancePct, 2)}% · <b>{fmt(r.perHour, 1)}</b> ชิ้น/ชม. ({fmt(r.valuePerHour)} Tria) · วันละ <b>{fmt(r.perDay, 1)}</b> ชิ้น ≈ <b>{fmt(r.valuePerDay)}</b> Tria</p>
      <p className="text-xs text-faint">โบนัส % รวมกันแล้วคูณกับโอกาสฐาน <Unconfirmed /></p>
    </Card>
  );
}
