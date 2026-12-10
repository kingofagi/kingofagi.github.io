/**
 * Damage pipeline 14 ขั้น (สเปก 3.4) — ปัดเศษลงทุกขั้น
 * pure function: รับค่าที่คำนวณแล้วทั้งหมด คืนดาเมจ + รายละเอียดแต่ละขั้น (ใช้แสดง "แจกแจง 14 ขั้น")
 */
import { CAPS, DAMAGE, BASE, type Element, type Size, type WeaponType } from './constants.ts';
import { clamp, effectiveDefence, elementPct, shareRemoved, sizePct } from './defence.ts';

export type DamageType = 'physical' | 'magic' | 'true';

export interface DamageInput {
  /** ป้ายขั้นที่ 1 เมื่อฐานดาเมจไม่ใช่ P.ATK/M.ATK ตรงๆ (เช่น DEF, Max HP) */
  atkLabel?: string;
  /** P.ATK (กายภาพ/true) หรือ M.ATK (เวท) — หรือค่าที่สกิลกำหนดแทน */
  atk: number;
  damageType: DamageType;
  /** 0.9–1.1 */
  roll?: number;
  dualWield?: boolean;
  /** % ดาเมจของสกิล — null/undefined = basic attack (ข้ามขั้น 3) */
  skillPct?: number | null;
  crit?: boolean;
  critDmg?: number;
  buffPct?: number;
  dmgUpPct?: number;
  attackElement?: Element;
  defenceElement?: Element;
  weaponType?: WeaponType | null;
  offHandWeaponType?: WeaponType | null;
  targetSize?: Size | null;
  targetDef?: number;
  targetMdef?: number;
  ignDefPct?: number;
  block?: 'none' | 'block' | 'perfect';
  /** 0..1 ตำแหน่งในช่วงที่ Block ลด (0 = ลดน้อยสุด) */
  blockRoll?: number;
  dmgReductionBuffPct?: number;
  physDmgTakenPct?: number;
  magicDmgTakenPct?: number;
  ranged?: boolean;
  rangedDmgTakenPct?: number;
  /** ขั้น 12: 'pve' = ผู้เล่น↔มอน, 'pvp' = ผู้เล่น↔ผู้เล่น, 'none' = ไม่มีผู้เล่น */
  playerMode?: 'pve' | 'pvp' | 'none';
  attackerModeDmgPct?: number;
  targetModeResistPct?: number;
  /** ขั้น 13: ตัวคูณจาก stoneMultiplier() */
  raceMult?: number;
  sizeMult?: number;
  raceResistMult?: number;
  codexMult?: number;
  targetIsPlayer?: boolean;
  /** UNCONFIRMED.perfectBlockIgnoresMinDamage */
  perfectBlockZero?: boolean;
}

export interface DamageStep { step: number; label: string; value: number; skipped?: boolean; note?: string }
export interface DamageResult { damage: number; heal: boolean; steps: DamageStep[] }

const f = Math.floor;

export function computeDamage(i: DamageInput): DamageResult {
  const steps: DamageStep[] = [];
  const isTrue = i.damageType === 'true';
  const push = (step: number, label: string, value: number, extra: Partial<DamageStep> = {}) => { steps.push({ step, label, value, ...extra }); return value; };

  let d = push(1, i.atkLabel ?? (i.damageType === 'magic' ? 'M.ATK' : 'P.ATK'), f(Math.max(0, i.atk)));
  const roll = clamp(i.roll ?? 1, DAMAGE.rollMin, DAMAGE.rollMax);
  d = f(d * roll);
  if (i.dualWield) d = f(d * DAMAGE.dualWieldMult);
  push(2, `สุ่ม ×${roll}${i.dualWield ? ' · dual wield ×0.8' : ''}`, d);

  if (i.skillPct == null) push(3, 'basic attack (ข้าม)', d, { skipped: true });
  else d = push(3, `สกิล ${i.skillPct}%`, f((d * i.skillPct) / 100));

  if (i.crit) {
    const cd = clamp(i.critDmg ?? BASE.critDmg, 0, CAPS.critDmg);
    d = push(4, `คริ ${cd}%`, f((d * cd) / 100));
  } else push(4, 'ไม่คริ', d, { skipped: true });

  const up = Math.min((i.buffPct ?? 0) + (i.dmgUpPct ?? 0), CAPS.dmgUp);
  d = push(5, `Dmg Up + บัฟ ${up}%`, f(d * (1 + up / 100)));

  const el = elementPct(i.attackElement ?? 'Neutral', i.defenceElement ?? 'Neutral');
  d = push(6, `ธาตุ ${el}%`, f((d * el) / 100));

  if (isTrue) push(7, 'ขนาด (true damage ข้าม)', d, { skipped: true });
  else {
    const sp = sizePct(i.weaponType, i.targetSize, i.dualWield ? i.offHandWeaponType : null);
    d = push(7, `ขนาด ${sp}%`, f((d * sp) / 100));
  }

  if (isTrue) push(8, 'ป้องกัน (true damage ข้าม)', d, { skipped: true });
  else {
    const def = effectiveDefence({ def: i.targetDef ?? 0, mdef: i.targetMdef ?? 0, magic: i.damageType === 'magic', ignDefPct: i.ignDefPct });
    const sr = shareRemoved(def);
    d = push(8, `ป้องกัน −${(sr * 100).toFixed(1)}%`, f(d * (1 - sr)), { note: `def ที่ใช้ ${def.toFixed(1)}` });
  }

  let perfect = false;
  if (i.block === 'perfect') { perfect = true; d = push(9, 'Perfect Block', 0); }
  else if (i.block === 'block') {
    const [lo, hi] = DAMAGE.blockReduction[i.damageType];
    const red = lo + (hi - lo) * clamp(i.blockRoll ?? 0.5, 0, 1);
    d = push(9, `Block −${red}%`, f(d * (1 - red / 100)));
  } else push(9, 'ไม่ Block', d, { skipped: true });

  d = push(10, 'ลดดาเมจจากบัฟ', f(d * (1 - clamp(i.dmgReductionBuffPct ?? 0, 0, CAPS.buffDmgReduction) / 100)));

  if (isTrue) push(11, 'Damage Taken (true damage ข้าม)', d, { skipped: true });
  else {
    const taken = i.damageType === 'magic' ? clamp(i.magicDmgTakenPct ?? 0, -CAPS.magicDmgTaken, CAPS.magicDmgTaken) : clamp(i.physDmgTakenPct ?? 0, -CAPS.physDmgTaken, CAPS.physDmgTaken);
    d = f(d * (1 + taken / 100));
    if (i.ranged) d = f(d * (1 + clamp(i.rangedDmgTakenPct ?? 0, -CAPS.rangedDmgTaken, CAPS.rangedDmgTaken) / 100));
    push(11, 'Damage Taken', d);
  }

  const mode = i.playerMode ?? 'none';
  if (mode === 'none') push(12, 'PvE/PvP (ไม่มีผู้เล่น)', d, { skipped: true });
  else {
    const capD = mode === 'pve' ? CAPS.pveDmg : CAPS.pvpDmg, capR = mode === 'pve' ? CAPS.pveResist : CAPS.pvpResist;
    d = push(12, mode === 'pve' ? 'PvE' : 'PvP', f(d * (1 + clamp(i.attackerModeDmgPct ?? 0, 0, capD) / 100) * (1 - clamp(i.targetModeResistPct ?? 0, 0, capR) / 100)));
  }

  d = push(13, 'เผ่า × ขนาด × ต้านเผ่า × Codex', f(d * (i.raceMult ?? 1) * (i.sizeMult ?? 1) * (i.raceResistMult ?? 1) * (i.codexMult ?? 1)));

  if (i.targetIsPlayer) d = push(14, 'เป้าเป็นผู้เล่น ÷10', f(d / DAMAGE.playerTargetDivisor));
  else push(14, 'เป้าไม่ใช่ผู้เล่น', d, { skipped: true });

  // ขั้นต่ำ 1 — ยกเว้นธาตุ 0% / ฮีล (ติดลบ) / Perfect Block (ตาม toggle)
  const heal = el < 0;
  if (el > 0 && d < DAMAGE.minDamage && !(perfect && (i.perfectBlockZero ?? true))) d = DAMAGE.minDamage;
  return { damage: d, heal, steps };
}

/** 3.7 ตัวคูณคริเฉลี่ย */
export function critMultiplier(critRate: number, critDmg: number): number {
  return 1 + (clamp(critRate, 0, CAPS.critRate) / 100) * (clamp(critDmg, 0, CAPS.critDmg) / 100 - 1);
}

/** Dmg Up + บัฟรวม ตัดที่ cap 150% */
export function totalDmgUp(dmgUpPct: number, buffPct: number) {
  const raw = dmgUpPct + buffPct;
  return { value: Math.min(raw, CAPS.dmgUp), lost: Math.max(0, raw - CAPS.dmgUp) };
}

/** สรุปดาเมจต่อครั้ง: ต่ำสุด/เฉลี่ย/สูงสุด/คริ + เฉลี่ยรวมคริ */
export function damageSummary(i: DamageInput, critRate: number = BASE.critRate) {
  const at = (roll: number, crit: boolean) => computeDamage({ ...i, roll, crit }).damage;
  const min = at(DAMAGE.rollMin, false), avg = at(1, false), max = at(DAMAGE.rollMax, false), crit = at(1, true);
  const pCrit = clamp(critRate, 0, CAPS.critRate) / 100;
  return { min, avg, max, crit, expected: avg * (1 - pCrit) + crit * pCrit };
}

/** ดาเมจรวมต่อการร่าย (หลายลูก) เป็นตัวคูณของ ATK: damagePct/100 × projectiles */
export function castMultiplier(damagePct: number, projectiles = 1): number {
  return Math.round((damagePct / 100) * projectiles * 1e6) / 1e6;
}
