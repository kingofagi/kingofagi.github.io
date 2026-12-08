/**
 * M6 — Gear Planner (สเปก 8): จำลองตีบวก, Transmute, Identify Advisor, Spirit Stone Advisor, แตกวัตถุดิบ
 * ข้อมูลอัตรา/สูตรมาจาก /data (upgrade.json, identify.json, recipes.json)
 */
import { UPGRADE } from './constants.ts';
import { nbQuantile } from './prob.ts';

/* ---------- ตีบวก ---------- */
export type UpStone = 'Solite' | 'Lumite' | 'Aurorite';
export interface UpgradeLevelData {
  level: number; stones: number | null; successBySolite: number | null; successByLumite: number | null; successByAurorite: number | null; risk: string;
}
export interface UpgradeRules {
  levels: UpgradeLevelData[];
  /** โอกาสลดระดับ/แตกเมื่อพลาด (%) ตามชนิดหิน */
  downChance: Record<UpStone, number>;
}
export interface UpgradeOptions { erenna?: boolean; northernLights?: boolean; starred?: boolean }

export function riskOf(r: string): 'safe' | 'drop' | 'break' {
  return /break/i.test(r) ? 'break' : /drop/i.test(r) ? 'drop' : 'safe';
}
export function successPct(l: UpgradeLevelData, stone: UpStone, o: UpgradeOptions = {}): number {
  const base = (stone === 'Solite' ? l.successBySolite : stone === 'Lumite' ? l.successByLumite : l.successByAurorite) ?? 0;
  const fb = UPGRADE.forgeBonus;
  return Math.min(fb.maxSuccessPct, base + (o.erenna ? fb.erennaPct : 0) + (o.northernLights ? fb.northernLightsPct : 0));
}

export interface UpgradeSim {
  from: number; to: number;
  /** โอกาสถึงเป้าก่อนของแตก */
  successProb: number;
  breakProb: number;
  expectedAttempts: number;
  expectedStones: number;
  /** เปอร์เซ็นไทล์จำนวนหินที่ใช้ (จากการสุ่มจำลอง) เฉพาะรอบที่สำเร็จ */
  stonesP50: number; stonesP90: number;
  perLevel: { level: number; success: number; stones: number; risk: 'safe' | 'drop' | 'break'; blocked: boolean }[];
  blockedByStar: boolean;
}

/** สุ่มแบบกำหนด seed ได้ (ให้ test ได้ผลเดิมทุกครั้ง) */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Markov chain จาก from → to: สำเร็จ +1 · พลาด: safe = อยู่ที่เดิม, drop = ลด 1 ตามโอกาส, break = แตกตามโอกาส
 * ค่าคาดหมายคำนวณแบบ exact (วนแก้สมการจนลู่เข้า) · เปอร์เซ็นไทล์จาก Monte Carlo
 */
export function simulateUpgrade(rules: UpgradeRules, from: number, to: number, stone: UpStone | ((targetLevel: number) => UpStone), o: UpgradeOptions = {}, sims = 20000, seed = 1): UpgradeSim {
  const pick = typeof stone === 'function' ? stone : () => stone;
  const lo = Math.max(0, Math.min(Math.floor(from), UPGRADE.maxLevel)), hi = Math.max(lo, Math.min(Math.floor(to), UPGRADE.maxLevel));
  const L = (lvl: number) => rules.levels.find((x) => x.level === lvl);
  const mk = (t: number) => {
    const d = L(t);
    const risk = riskOf(d?.risk ?? 'safe');
    return { level: t, success: d ? successPct(d, pick(t), o) / 100 : 0, stones: d?.stones ?? t, risk, blocked: !!o.starred && risk === 'break' };
  };
  const perLevel = [] as ReturnType<typeof mk>[];
  for (let t = lo + 1; t <= hi; t++) perLevel.push(mk(t));
  const blockedByStar = perLevel.some((p) => p.blocked);
  const base0 = { from: lo, to: hi, successProb: lo === hi ? 1 : 0, breakProb: 0, expectedAttempts: 0, expectedStones: 0, stonesP50: 0, stonesP90: 0, perLevel, blockedByStar };
  if (lo === hi || blockedByStar || perLevel.some((p) => p.success <= 0)) return base0;

  // ลดระดับได้ต่ำกว่าจุดเริ่ม (แต่ไม่ต่ำกว่า +5) → สถานะเริ่มที่ min(lo, 5) ถ้ามีขั้นที่ลดระดับได้
  const hasDrop = perLevel.some((p) => p.risk === 'drop');
  const base = hasDrop ? Math.min(lo, 5) : lo;
  const steps = new Map<number, ReturnType<typeof mk>>();
  for (let t = base + 1; t <= hi; t++) steps.set(t - 1, mk(t)); // ความพยายามจาก level → level+1
  const down = (t: number) => rules.downChance[pick(t)] / 100;
  const n = hi - base;
  const S = new Array(n + 1).fill(0), A = new Array(n + 1).fill(0), K = new Array(n + 1).fill(0);
  S[n] = 1;
  for (let it = 0; it < 200000; it++) {
    let delta = 0;
    for (let i = n - 1; i >= 0; i--) {
      const s = steps.get(base + i)!, p = s.success, f = 1 - p, q = s.risk === 'safe' ? 0 : down(s.level);
      const back = Math.max(0, i - 1), brk = s.risk === 'break';
      const nS = p * S[i + 1] + f * (1 - q) * S[i] + (brk ? 0 : f * q * S[back]);
      const nA = 1 + p * A[i + 1] + f * (1 - q) * A[i] + (brk ? 0 : f * q * A[back]);
      const nK = s.stones + p * K[i + 1] + f * (1 - q) * K[i] + (brk ? 0 : f * q * K[back]);
      delta = Math.max(delta, Math.abs(nS - S[i]), Math.abs(nA - A[i]) / (1 + nA), Math.abs(nK - K[i]) / (1 + nK));
      S[i] = nS; A[i] = nA; K[i] = nK;
    }
    if (delta < 1e-12) break;
  }
  const start = lo - base;
  // Monte Carlo: เปอร์เซ็นไทล์จำนวนหินของรอบที่ถึงเป้า
  const rnd = mulberry32(seed);
  const used: number[] = [];
  for (let k = 0; k < sims; k++) {
    let lvl = lo, stones = 0, guard = 0, broke = false;
    while (lvl < hi && guard++ < 100000) {
      const s = steps.get(lvl)!;
      stones += s.stones;
      if (rnd() < s.success) { lvl++; continue; }
      if (s.risk !== 'safe' && rnd() < down(s.level)) {
        if (s.risk === 'break') { broke = true; break; }
        lvl = Math.max(base, lvl - 1);
      }
    }
    if (!broke) used.push(stones);
  }
  used.sort((x, y) => x - y);
  const pc = (q: number) => (used.length ? used[Math.min(used.length - 1, Math.floor(q * used.length))] : 0);
  return { ...base0, successProb: S[start], breakProb: Math.max(0, 1 - S[start]), expectedAttempts: A[start], expectedStones: K[start], stonesP50: pc(0.5), stonesP90: pc(0.9) };
}

/* ---------- แตกวัตถุดิบ ---------- */
export interface RecipeData { station: string; result: string; materials: { item: string; qty: number | null }[]; makes: number | null; time: string | null }
const hoursOf = (t: string | null) => {
  if (!t) return 0;
  const m = /([\d.]+)\s*(hour|hr|minute|min)/i.exec(t);
  return m ? Number(m[1]) / (/min/i.test(m[2]) ? 60 : 1) : 0;
};
/** แตกวัตถุดิบจนถึงของดิบ (ตามสูตร Smelting ก่อน) · คืนวัตถุดิบดิบ + ขั้นตอนหลอม + ชั่วโมงหลอมรวม (ไม่ขนาน) */
export function breakdown(item: string, qty: number, recipes: RecipeData[], depth = 0, acc?: { raw: Map<string, number>; steps: Map<string, { qty: number; hours: number; station: string }> }) {
  const a = acc ?? { raw: new Map<string, number>(), steps: new Map() };
  const r = recipes.find((x) => x.result === item && x.station === 'Smelting') ?? (depth > 0 ? null : recipes.find((x) => x.result === item));
  if (!r || depth > 8) { a.raw.set(item, (a.raw.get(item) ?? 0) + qty); return a; }
  const makes = r.makes ?? 1, crafts = Math.ceil(qty / makes);
  const prev = a.steps.get(item);
  a.steps.set(item, { qty: (prev?.qty ?? 0) + crafts, hours: (prev?.hours ?? 0) + crafts * hoursOf(r.time), station: r.station });
  for (const m of r.materials) breakdown(m.item, (m.qty ?? 1) * crafts, recipes, depth + 1, a);
  return a;
}

/* ---------- Identify ---------- */
export interface IdentifyData { statChance: { stat: string; pct: number }[]; rarityChance: { rarity: string; pct: number }[]; valueByRarity: Record<string, Record<string, { min: number; max: number }>> }
const RAR = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
/** โอกาสต่อการส่อง 1 ครั้ง ที่ได้สเตตัส S ระดับ ≥ R  และจำนวนแว่นที่คาดว่าต้องใช้ */
export function identifyOdds(d: IdentifyData, stat: string, minRarity: string) {
  const ps = (d.statChance.find((x) => x.stat === stat)?.pct ?? 0) / 100;
  const idx = RAR.indexOf(minRarity);
  const pr = d.rarityChance.filter((x) => RAR.indexOf(x.rarity) >= idx).reduce((a, x) => a + x.pct, 0) / 100;
  const p = ps * pr;
  return { p, mean: p > 0 ? 1 / p : Infinity, p50: nbQuantile(0.5, p, 1), p90: nbQuantile(0.9, p, 1) };
}
/** ค่าเฉลี่ยของการส่อง 1 ครั้ง ตามฟังก์ชันประเมินค่า (เช่น % ดาเมจที่เพิ่ม) — ใช้กลางเรนจ์ของแต่ละระดับ */
export function identifyExpected(d: IdentifyData, value: (stat: string, v: number) => number) {
  let ev = 0;
  for (const s of d.statChance) for (const r of d.rarityChance) {
    const rg = d.valueByRarity[s.stat]?.[r.rarity];
    if (!rg) continue;
    ev += (s.pct / 100) * (r.pct / 100) * value(s.stat, (rg.min + rg.max) / 2);
  }
  return ev;
}
export function rarityOfIdentify(d: IdentifyData, stat: string, v: number): string | null {
  const t = d.valueByRarity[stat];
  if (!t) return null;
  let best: string | null = null;
  for (const r of RAR) if (t[r] && v >= t[r].min - 1e-9) best = r;
  return best;
}
