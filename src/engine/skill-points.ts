/** แต้มสกิล: ได้ตามเลเวลตัวละคร + Runestone · ใช้ 1 แต้มต่อ 1 เลเวลสกิล (ดู SKILL_POINTS ใน constants) */
import { SKILL_POINTS } from './constants.ts';

export interface SkillCostInfo { name: string; group?: string | null; levels: { level: number }[] }

/** สกิลนี้ใช้แต้มไหม — สกิลปีก/สกิลติดตัว (ไม่มีหนังสือ ไม่มีเลเวล) ฟรี */
export const skillCostsPoints = (s: SkillCostInfo) => s.levels.length > 0 && !(SKILL_POINTS.freeGroups as readonly string[]).includes(s.group ?? '');

export const clampRunes = (n: number) => Math.max(0, Math.min(SKILL_POINTS.runestoneMax, Math.floor(Number.isFinite(n) ? n : 0)));
export const safePerLevel = (n: number) => ((SKILL_POINTS.perLevelChoices as readonly number[]).includes(n) ? n : SKILL_POINTS.perLevelDefault);

/** แต้มสกิลทั้งหมด = floor(เลเวล × แต้มต่อเลเวล) + Runestone */
export function skillPointsTotal(level: number, perLevel: number = SKILL_POINTS.perLevelDefault, runes = 0): number {
  const lv = Math.max(1, Math.min(100, Math.floor(Number.isFinite(level) ? level : 1)));
  return Math.floor(lv * safePerLevel(perLevel)) + clampRunes(runes);
}

export interface SkillPointRow { name: string; level: number; cost: number }
/** แต้มที่ใช้ไป (นับเฉพาะสกิลในรายการ — กันสกิลของอาชีพเก่าที่ค้างใน state มานับซ้ำ) */
export function skillPointsUsed(levels: Record<string, number>, skills: SkillCostInfo[]): { used: number; rows: SkillPointRow[] } {
  const rows: SkillPointRow[] = [];
  const seen = new Set<string>();
  for (const s of skills) {
    if (seen.has(s.name)) continue;
    seen.add(s.name);
    const lv = Math.max(0, Math.floor(levels[s.name] ?? 0));
    if (lv <= 0) continue;
    rows.push({ name: s.name, level: lv, cost: skillCostsPoints(s) ? lv : 0 });
  }
  return { used: rows.reduce((a, r) => a + r.cost, 0), rows };
}

/** เลเวลที่ตั้งได้จริงเมื่อแต้มเหลือ left (ลดได้เสมอ, เพิ่มได้ไม่เกินแต้มที่เหลือ) */
export function clampSkillLevel(cur: number, want: number, left: number, costs: boolean): number {
  const w = Math.max(0, Math.floor(want));
  if (!costs || w <= cur) return w;
  return Math.min(w, cur + Math.max(0, left));
}
