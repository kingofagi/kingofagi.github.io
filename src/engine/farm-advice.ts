/**
 * คำแนะนำฟาร์มตามเลเวล + ของที่ใส่ (หน้าแชร์ build)
 * ใช้ TTK จริงของ build ต่อมอนแต่ละตัว (ผู้เรียกคำนวณด้วย evaluate) → EXP/นาที = EXP ÷ (TTK + เวลาเดินหามอน)
 * ⚠️ วิกิไม่บอกว่ามอนเลเวลต่างจากเรามากๆ แล้ว EXP ลดไหม → จำกัดช่วงเลเวลไว้ก่อน (ค่าเดา)
 */
export interface FarmMonster {
  name: string; category: string; zone: string | null; level: number; maxHp: number; exp: number; tria?: number;
  active: string; respawnSec?: number; race?: string | null; defenceElement?: string | null;
}
export interface FarmPick {
  monster: FarmMonster;
  ttkSec: number;
  expPerMin: number;
  triaPerMin: number;
  /** มอนเลเวลสูงกว่าเรา ≥ 5 = เสี่ยงตาย */
  risky: boolean;
  why: string[];
}
export const FARM = { searchSec: 4, maxTtkSec: 45, below: 15, above: 8, riskyGap: 5 } as const;

const ACTIVE_TH: Record<string, string> = { Day: 'กลางวัน', Night: 'กลางคืน', Always: 'ทั้งวัน' };
export const activeTh = (a: string) => ACTIVE_TH[a] ?? a;

/** จัดอันดับมอนฟาร์มสำหรับเลเวลนี้ — ttkOf คืนวินาทีที่ฆ่าได้ (null = ตีไม่เข้า/ไม่มีดาเมจ) */
export function rankFarm(level: number, monsters: FarmMonster[], ttkOf: (m: FarmMonster) => number | null) {
  const rows: FarmPick[] = [];
  for (const m of monsters) {
    if (m.category !== 'Normal' && m.category !== 'Elite') continue;
    if (!(m.exp > 0) || !(m.maxHp > 0)) continue;
    if (m.level < level - FARM.below || m.level > level + FARM.above) continue;
    const ttk = ttkOf(m);
    if (ttk == null || !Number.isFinite(ttk) || ttk <= 0) continue;
    // Elite เกิดช้า (respawn นาน) → นับเวลารอเกิดเฉลี่ยครึ่งหนึ่งเข้าไปด้วย
    const wait = m.category === 'Elite' ? Math.max(0, (m.respawnSec ?? 0) / 2) : 0;
    const cycle = ttk + FARM.searchSec + wait;
    const risky = m.level - level >= FARM.riskyGap;
    const why: string[] = [];
    if (ttk <= 3) why.push('ตายเร็ว (≤3 วิ)');
    if (m.level >= level) why.push('เลเวลเท่า/สูงกว่าเรา');
    if (m.category === 'Elite') why.push(`Elite เกิดใหม่ทุก ${Math.round((m.respawnSec ?? 0) / 60)} นาที`);
    if (risky) why.push('มอนเลเวลสูงกว่ามาก ระวังตาย');
    rows.push({ monster: m, ttkSec: ttk, expPerMin: (m.exp / cycle) * 60, triaPerMin: ((m.tria ?? 0) / cycle) * 60, risky, why });
  }
  // ปลอดภัยก่อน (มอนไม่สูงกว่าเรามาก + ตีไม่นานเกิน) แล้วค่อยเรียง EXP/นาที
  const bad = (p: FarmPick) => Number(p.ttkSec > FARM.maxTtkSec) * 2 + Number(p.risky);
  return rows.sort((a, b) => bad(a) - bad(b) || b.expPerMin - a.expPerMin);
}

export interface NextStop { atLevel: number; monster: FarmMonster; ttkSec: number | null }
/** มอนถัดไปเมื่อเลเวลขึ้น — เรียงตามเลเวลมอน ตัดตัวที่อยู่ในช่วงฟาร์มปัจจุบันแล้ว */
export function nextFarmStops(level: number, monsters: FarmMonster[], ttkOf: (m: FarmMonster) => number | null, max = 4): NextStop[] {
  const out: NextStop[] = [];
  const seen = new Set<number>();
  for (const m of [...monsters].filter((x) => x.category === 'Normal' && x.exp > 0 && x.level > level + 2).sort((a, b) => a.level - b.level || b.exp - a.exp)) {
    if (seen.has(m.level)) continue;
    seen.add(m.level);
    out.push({ atLevel: Math.max(level + 1, m.level - 2), monster: m, ttkSec: ttkOf(m) });
    if (out.length >= max) break;
  }
  return out;
}

/* ---------- ของชิ้นถัดไป ---------- */
export interface GearItem { name: string; slot: string | null; tier: string | null; weaponType: string | null; handType: string | null; statRequirement: { stat: string; value: number } | null }
export interface GearStep { slot: string; current: string | null; next: GearItem[]; stat: string | null; need: number; have: number; levelsAway: number }
const tierNum = (t: string | null) => { const m = /^T(\d+)$/.exec(t ?? ''); return m ? Number(m[1]) : -1; };

/**
 * ของชิ้นถัดไปต่อช่อง: tier ถัดไปที่สูงกว่าของเดิม (อาวุธ = ชนิด/มือเดียวกัน)
 * levelsAway = ต้องขึ้นกี่เลเวลถ้าลงแต้มสเตตัสนั้นทั้งหมด (3 แต้ม/เลเวล)
 */
export function nextGear(slots: string[], equipped: Record<string, string | undefined>, items: GearItem[], permanent: Record<string, number>, pointsPerLevel = 3): GearStep[] {
  const out: GearStep[] = [];
  for (const slot of slots) {
    const cur = items.find((i) => i.name === equipped[slot]) ?? null;
    const curTier = cur ? tierNum(cur.tier) : -1;
    const pool = items.filter((i) => i.slot === slot && tierNum(i.tier) > curTier && i.statRequirement
      && (slot !== 'Main Hand' || !cur || (i.weaponType === cur.weaponType && i.handType === cur.handType)));
    if (!pool.length) continue;
    const t = Math.min(...pool.map((i) => tierNum(i.tier)));
    const next = pool.filter((i) => tierNum(i.tier) === t).sort((a, b) => a.name.localeCompare(b.name));
    // เลือกตัวที่ต้องการสเตตัสที่เรามีมากสุด (ใส่ได้เร็วสุด)
    const best = [...next].sort((a, b) => (permanent[b.statRequirement!.stat] ?? 0) - (permanent[a.statRequirement!.stat] ?? 0))[0];
    const stat = best.statRequirement!.stat, need = best.statRequirement!.value, have = permanent[stat] ?? 0;
    out.push({ slot, current: cur?.name ?? null, next: next.slice(0, 3), stat, need, have, levelsAway: Math.max(0, Math.ceil((need - have) / pointsPerLevel)) });
  }
  return out;
}
