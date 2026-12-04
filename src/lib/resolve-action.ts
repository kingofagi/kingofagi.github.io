/** เลือกการโจมตีที่ใช้จริง: ถ้าสกิลที่บันทึกไว้ไม่อยู่ในสายปัจจุบัน/ไม่มีเลเวลนั้น → สกิลแรกของสาย / เลเวลสูงสุด (ใช้ร่วมกันทุกหน้า) */
import { attackSkillsFor, maxSkillLevel, type SkillData } from '@/engine/combat.ts';

export type StoredAction = { kind: 'basic' } | { kind: 'skill'; skill: string; level: number };

export function jobSkills<T extends SkillData>(all: T[], job: string): T[] {
  return (attackSkillsFor(all, job) as T[]).sort((x, y) => Number(y.group === 'Job') - Number(x.group === 'Job'));
}
export function resolveAction<T extends SkillData>(skills: T[], a: StoredAction): { kind: 'basic' } | { kind: 'skill'; skill: T; level: number } {
  if (a.kind === 'basic') return { kind: 'basic' };
  const sk = skills.find((x) => x.name === a.skill) ?? skills[0];
  if (!sk) return { kind: 'basic' };
  const lv = sk.levels.some((l) => l.level === a.level) ? a.level : maxSkillLevel(sk);
  return { kind: 'skill', skill: sk, level: lv };
}
