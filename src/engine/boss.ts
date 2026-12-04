/** Boss timer / เวลาในเกม / สภาพอากาศ / Abyss (สเปก 3.10, 4) — เวลาทั้งหมดเป็น ms (epoch) */
import { ABYSS, TIME } from './constants.ts';

const H = 3_600_000;
export type SpawnStatus = 'waiting' | 'probablySpawned' | 'unknown';

export function nextSpawn(killedAt: number | null | undefined, respawnSec: number | null | undefined): number | null {
  if (killedAt == null || respawnSec == null || !isFinite(killedAt) || !(respawnSec >= 0)) return null;
  return killedAt + respawnSec * 1000;
}
export function spawnStatus(now: number, next: number | null): { status: SpawnStatus; msLeft: number | null } {
  if (next == null) return { status: 'unknown', msLeft: null };
  const left = next - now;
  return { status: left > 0 ? 'waiting' : 'probablySpawned', msLeft: left };
}

export interface DayCycle {
  /** เวลาจริงที่สังเกตว่า "เริ่มกลางวัน" (ผู้ใช้ปรับเทียบ) */
  dayStartAnchor: number;
  /** ชั่วโมงจริงต่อ 1 ชั่วโมงเกม (ยังไม่ยืนยัน default 0.5) */
  realHoursPerGameHour?: number;
  /** สัดส่วนกลางวันใน 1 วันเกม (ยังไม่ยืนยัน default 0.5) */
  dayFraction?: number;
}
/** ความยาว 1 วันเกม (24 ชม.เกม) เป็น ms จริง */
export const gameDayMs = (c: DayCycle) => 24 * (c.realHoursPerGameHour ?? TIME.realHoursPerGameHour) * H;
const mod = (a: number, b: number) => ((a % b) + b) % b;
export function isDay(t: number, c: DayCycle): boolean {
  return mod(t - c.dayStartAnchor, gameDayMs(c)) < gameDayMs(c) * (c.dayFraction ?? 0.5);
}
/** บอสที่ออกเฉพาะกลางวัน/กลางคืน: เวลาเกิดตกช่วงที่บอสไม่ออกไหม + ช่วงถัดไปที่บอสออก */
export function activeWindowCheck(spawnAt: number, active: 'Day' | 'Night' | 'Always', c: DayCycle) {
  if (active === 'Always') return { inWindow: true, nextWindowStart: spawnAt };
  const day = isDay(spawnAt, c), want = active === 'Day';
  if (day === want) return { inWindow: true, nextWindowStart: spawnAt };
  const len = gameDayMs(c), dayLen = len * (c.dayFraction ?? 0.5);
  const into = mod(spawnAt - c.dayStartAnchor, len), cycleStart = spawnAt - into;
  const nextWindowStart = want ? cycleStart + len : cycleStart + dayLen;
  return { inWindow: false, nextWindowStart };
}

/** สภาพอากาศเปลี่ยนทุก 2 ชม.จริง เหมือนกันทุกเซิร์ฟ — anchor = เวลาที่เห็นเปลี่ยนล่าสุด */
export function nextWeatherChange(now: number, anchor: number, everyHours: number = TIME.weatherChangeHours): number {
  const p = everyHours * H;
  return now + (p - mod(now - anchor, p));
}
/** ฤดูกาล/วันที่ในฤดู จาก anchor เริ่มฤดู Spring วันที่ 1 */
export function seasonAt(t: number, springAnchor: number) {
  const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
  const into = mod(t - springAnchor, 4 * TIME.seasonHours * H);
  const si = Math.floor(into / (TIME.seasonHours * H));
  const day = Math.floor((into - si * TIME.seasonHours * H) / (TIME.dayHours * H)) + 1;
  return { season: seasons[si], day };
}

/** Abyss: ด่านบอส 10/20/30/40/50 แล้ววนซ้ำ 60–100 ตามลำดับเดิม */
export function abyssBossAtGate(gate: number, bossGates: { gate: number; boss: string }[]): string | null {
  const exact = bossGates.find((b) => b.gate === gate);
  if (exact) return exact.boss;
  if (gate % 10 !== 0 || gate < 10 || gate > ABYSS.gates) return null;
  const firstCycle = bossGates.filter((b) => b.gate <= 50).sort((a, b) => a.gate - b.gate);
  if (!firstCycle.length) return null;
  return firstCycle[((gate / 10 - 1) % firstCycle.length)].boss;
}
export const abyssGateMinutes = (fractured: boolean) => (fractured ? ABYSS.fracturedTimeGateMinutes : ABYSS.gateMinutes);
