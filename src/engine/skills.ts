/** สกิล: เลเวล/Tier/หนังสือ/สเตตัสที่ต้องมี (สเปก 3.8) */
import { SKILL } from './constants.ts';
import { clamp } from './defence.ts';

export type Tier = (typeof SKILL.tiers)[number];
export const tierOf = (level: number): Tier | null => (level < 1 ? null : SKILL.tiers[Math.min(SKILL.tiers.length - 1, Math.floor((Math.min(level, SKILL.maxLevel) - 1) / SKILL.levelsPerTier))]);
/** สเตตัสถาวรที่ต้องมี = เลเวลสกิล × 3 */
export const statRequiredFor = (skillLevel: number) => clamp(Math.floor(skillLevel), 0, SKILL.maxLevel) * SKILL.statRequiredPerLevel;
/** เลเวลสกิลสูงสุดที่สเตตัสถาวรนี้รองรับ */
export const maxSkillLevelForStat = (permanentStat: number) => clamp(Math.floor(permanentStat / SKILL.statRequiredPerLevel), 0, SKILL.maxLevel);

/** หนังสือที่ต้องใช้จากเลเวล from → to แยกตาม Tier (1 เล่ม = 1 เลเวล) */
export function booksNeeded(from: number, to: number): Record<Tier, number> {
  const out = { I: 0, II: 0, III: 0, IV: 0 } as Record<Tier, number>;
  const a = clamp(Math.floor(from), 0, SKILL.maxLevel), b = clamp(Math.floor(to), 0, SKILL.maxLevel);
  for (let l = a + 1; l <= b; l++) out[tierOf(l)!]++;
  return out;
}

export interface SkillCheck { ok: boolean; required: number; have: number; missing: number }
export function checkSkillRequirement(skillLevel: number, permanentStat: number): SkillCheck {
  const required = statRequiredFor(skillLevel);
  return { ok: permanentStat >= required, required, have: permanentStat, missing: Math.max(0, required - permanentStat) };
}

/** Mastery passive ใช้ได้เฉพาะถืออาวุธที่ตรง */
export function masteryActive(weaponRequired: string | null | undefined, equippedWeaponType: string | null | undefined): boolean {
  if (!weaponRequired) return true;
  if (!equippedWeaponType) return false;
  return equippedWeaponType.toLowerCase().includes(weaponRequired.toLowerCase().replace(/\s*mastery$/i, ''));
}
