/** M8 — เครื่องคำนวณเสริม (สเปก 10): ดรอป/กาชา, ความเร็วเดิน, พืช, หลอมแร่, ไฟฟ้า, ขุดแร่ — pure functions */
import { BASE, CAPS } from './constants.ts';
import { nbMean, nbQuantile } from './prob.ts';
import { breakdown, type RecipeData } from './gear-advisor.ts';

/* ---------- ดรอป / กาชา ---------- */
/** โอกาสได้ของ ≥1 ชิ้นต่อการฆ่า 1 ครั้ง จากอัตราต่อช่องดรอป + การกระจายจำนวนช่อง */
export function perKillChance(ratePctPerSlot: number, slots: { slots: number; chancePct: number }[], dropBonusPct = 0): number {
  const r = Math.min(1, Math.max(0, (ratePctPerSlot / 100) * (1 + dropBonusPct / 100)));
  if (!slots.length) return r;
  const tot = slots.reduce((a, s) => a + s.chancePct, 0) || 100;
  return slots.reduce((a, s) => a + (s.chancePct / tot) * (1 - Math.pow(1 - r, Math.max(0, s.slots))), 0);
}
export interface CurrencyRate { name: string; bahtPerUnit: number }
/** จำนวนครั้งที่ต้องลองจนได้ครบ need ชิ้น — เฉลี่ยและเปอร์เซ็นไทล์ + ค่าใช้จ่าย/เวลา */
export function dropPlan(p: number, need: number, o: { costPerTry?: number; currency?: string; rates?: CurrencyRate[]; triesPerHour?: number } = {}) {
  const qs = [0.25, 0.5, 0.75, 0.9, 0.95];
  const rows = qs.map((q) => ({ q, tries: nbQuantile(q, p, need) }));
  const rate = o.rates?.find((r) => r.name === o.currency)?.bahtPerUnit;
  const cost = (t: number) => (o.costPerTry ? t * o.costPerTry : null);
  return {
    mean: nbMean(p, need),
    rows: rows.map((r) => ({ ...r, cost: cost(r.tries), baht: cost(r.tries) != null && rate ? cost(r.tries)! * rate : null, hours: o.triesPerHour ? r.tries / o.triesPerHour : null })),
  };
}

/* ---------- ความเร็วเดิน ---------- */
export interface SpeedSource { name: string; flat?: number; pct?: number; mount?: boolean }
/** รวมความเร็วเดินทุกแหล่ง: (ฐาน + flat) × (1 + Σ%) · cap 32 (Mount ไม่โดน cap ตามตัวเลือกยังไม่ยืนยัน) */
export function moveSpeed(baseFromBuild: number, sources: SpeedSource[], mountIgnoresCap = true) {
  let flat = 0, pct = 0, mount = 0;
  for (const s of sources) { if (s.mount) mount += s.flat ?? 0; else { flat += s.flat ?? 0; pct += s.pct ?? 0; } }
  const raw = (baseFromBuild + flat) * (1 + pct / 100);
  const capped = Math.min(raw, CAPS.moveSpd);
  const value = mount ? (mountIgnoresCap ? capped + mount : Math.min(raw + mount, CAPS.moveSpd)) : capped;
  return { raw: raw + mount, value, lost: Math.max(0, raw + mount - value), base: BASE.moveSpd };
}
/** "+2 Move Spd" / "Move Speed -10%" → แหล่งความเร็ว */
export function parseSpeedEffect(name: string, text: string): SpeedSource | null {
  const m = /([+-]?[\d.]+)\s*(%)?\s*Move Sp/i.exec(text) ?? /Move Sp\w*\s*([+-]?[\d.]+)\s*(%)?/i.exec(text);
  if (!m) return null;
  return m[2] ? { name, pct: Number(m[1]) } : { name, flat: Number(m[1]) };
}

/* ---------- พืช ---------- */
export interface CropWeight { kg: number; chancePct: number; priceMult: number; growthMult: number | null }
export interface CropMutation { element: string; multiplier: number; adds: number }
/** ราคาต่อ 1 ผล: ราคาฐาน × (1 + (kg−1)×0.5) × (1 + Σ โบนัสกลายพันธุ์) — ใช้ตัวคูณจากตารางวิกิ */
export function cropValue(basePrice: number, weights: CropWeight[], mutations: CropMutation[], chosen: string[]) {
  const mutAdd = mutations.filter((m) => chosen.includes(m.element)).reduce((a, m) => a + m.adds, 0);
  const tot = weights.reduce((a, w) => a + w.chancePct, 0) || 100;
  const evMult = weights.reduce((a, w) => a + (w.chancePct / tot) * w.priceMult, 0);
  const evGrowth = weights.reduce((a, w) => a + (w.chancePct / tot) * (w.growthMult ?? 1), 0);
  return { perUnitAvg: basePrice * evMult * (1 + mutAdd), perUnitMin: basePrice * (1 + mutAdd), mutationMult: 1 + mutAdd, weightMult: evMult, growthMult: evGrowth };
}
export function cropIncome(o: { perUnit: number; harvestMin: number; harvestMax: number; growthHours: number; growthMult: number; plots: number; regrows: boolean }) {
  const perHarvest = o.perUnit * ((o.harvestMin + o.harvestMax) / 2) * o.plots;
  const hours = o.growthHours * o.growthMult;
  return { perHarvest, hours, perHour: hours > 0 ? perHarvest / hours : 0 };
}

/* ---------- หลอมแร่ ---------- */
export interface SmeltRules { crucibles: number; fuelTankHours: number; noBlowerMult: number; fuels: { name: string; burnHours: number }[] }
/**
 * แผนหลอม: แตกวัตถุดิบ → จำนวนรอบต่อขั้น (ขั้นละ crucibles ช่องทำพร้อมกัน) → เวลารวม
 * Blower 1 ตัวช่วย 2 crucible · crucible ที่ไม่มี Blower ใช้เวลา ×2 · เชื้อเพลิงเผาแยกทุก crucible
 */
export function smeltPlan(item: string, qty: number, recipes: RecipeData[], rules: SmeltRules, o: { blowers: number; crucibles?: number; fuel: string }) {
  const bk = breakdown(item, qty, recipes);
  const cru = Math.max(1, Math.min(o.crucibles ?? rules.crucibles, rules.crucibles));
  const fast = Math.min(cru, Math.max(0, Math.floor(o.blowers)) * 2);
  const fuel = rules.fuels.find((f) => f.name === o.fuel) ?? rules.fuels[0];
  const steps = [...bk.steps].map(([name, s]) => {
    const per = s.qty ? s.hours / s.qty : 0; // ชั่วโมงต่อ 1 ครั้งหลอม
    // แจกงานให้ crucible เร็วก่อน (simulation ง่าย: รอบละ cru ช่อง)
    const slowMult = rules.noBlowerMult;
    let left = s.qty, time = 0, crucibleHours = 0;
    while (left > 0) {
      const nFast = Math.min(left, fast), nSlow = Math.min(left - nFast, cru - fast);
      const round = nSlow > 0 ? per * slowMult : per;
      time += round; crucibleHours += nFast * per + nSlow * per * slowMult; left -= nFast + nSlow;
      if (nFast + nSlow === 0) break;
    }
    return { name, crafts: s.qty, hoursEach: per, wallHours: time, crucibleHours };
  });
  // ขั้นต้องทำตามลำดับ (วัตถุดิบก่อน) → เวลารวม = ผลรวมของแต่ละขั้น
  const wallHours = steps.reduce((a, s) => a + s.wallHours, 0);
  const crucibleHours = steps.reduce((a, s) => a + s.crucibleHours, 0);
  const fuelItems = fuel && fuel.burnHours > 0 ? Math.ceil(crucibleHours / fuel.burnHours) : null;
  return { raw: [...bk.raw], steps: steps.reverse(), wallHours, crucibleHours, fuel: fuel?.name ?? null, fuelItems, tankRefills: Math.ceil(wallHours / rules.fuelTankHours) };
}

/* ---------- ไฟฟ้า ---------- */
export interface PowerDevice { name: string; kind: 'generate' | 'consume' | 'store' | 'other'; watts: number | null; storageWh: number | null }
/**
 * สมดุลไฟต่อ 1 วันเกม: Solar ผลิตเฉพาะกลางวัน (× ประสิทธิภาพเมฆ), Generator ผลิตตาม RPM (เชิงเส้นจาก 110 W ที่ 96 RPM)
 * ผู้ใช้ไฟคิดตามชั่วโมงที่เปิด · Battery สำรองช่วงกลางคืน
 */
export function powerBalance(o: {
  devices: PowerDevice[]; counts: Record<string, number>; dayHours: number; nightHours: number; solarEfficiency: number; genRpm: number; useHours: Record<string, number>;
}) {
  let dayGen = 0, nightGen = 0, use = 0, storage = 0;
  for (const d of o.devices) {
    const n = Math.max(0, o.counts[d.name] ?? 0);
    if (!n) continue;
    if (d.kind === 'store') storage += n * (d.storageWh ?? 0);
    else if (d.kind === 'generate' && d.watts) {
      if (/solar/i.test(d.name)) dayGen += n * d.watts * Math.min(1, Math.max(0, o.solarEfficiency)) * o.dayHours;
      else { const w = n * d.watts * Math.max(0, o.genRpm) / 96; dayGen += w * o.dayHours; nightGen += w * o.nightHours; }
    } else if (d.kind === 'consume' && d.watts) use += n * d.watts * Math.min(o.dayHours + o.nightHours, Math.max(0, o.useHours[d.name] ?? 0));
  }
  const total = o.dayHours + o.nightHours;
  const avgUseW = total ? use / total : 0;
  const nightNeed = Math.max(0, avgUseW * o.nightHours - nightGen);
  return { dayGen, nightGen, use, net: dayGen + nightGen - use, storage, nightNeed, batteryOk: storage >= nightNeed, surplusDay: dayGen - avgUseW * o.dayHours };
}

/* ---------- ขุดแร่ ---------- */
/** แร่ต่อชั่วโมง = จำนวนครั้งที่ขุด/ชม. × โอกาสแร่ (ฐาน × (1 + Σ โบนัส%)) — ผู้ใช้กรอกค่าพื้นฐานเอง */
export function miningYield(o: { swingsPerMin: number; baseChancePct: number; bonusPct: number[]; valuePerMineral: number; hoursPerDay: number }) {
  const chance = Math.min(100, Math.max(0, o.baseChancePct * (1 + o.bonusPct.reduce((a, b) => a + b, 0) / 100))) / 100;
  const perHour = Math.max(0, o.swingsPerMin) * 60 * chance;
  return { chancePct: chance * 100, perHour, valuePerHour: perHour * o.valuePerMineral, perDay: perHour * o.hoursPerDay, valuePerDay: perHour * o.hoursPerDay * o.valuePerMineral };
}
