/** M4 Boss Timer — สร้างการ์ดนับถอยหลังจากรายงานการฆ่า + หาการแจ้งเตือนที่ถึงเวลา (pure) */
import { activeWindowCheck, nextSpawn, spawnStatus, type DayCycle, type SpawnStatus } from './boss.ts';

export interface KillReport {
  id: string;
  boss: string;
  server: string;
  killedAt: number;
  reporter: string;
  createdAt: number;
  deleted?: boolean;
}
export interface BossInfo { name: string; respawnSec: number | null; active: 'Day' | 'Night' | 'Always'; zone: string | null; category: string }

export interface TimerCard {
  key: string;
  boss: BossInfo;
  server: string;
  last: KillReport;
  history: KillReport[];
  /** จำนวนครั้งที่ล่าทั้งหมดในการ์ดนี้ (history โชว์แค่ 10 ล่าสุด) */
  total: number;
  /** id รายงานทั้งหมดในการ์ด — ใช้ลบทั้งการ์ดในครั้งเดียว */
  ids: string[];
  nextSpawn: number | null;
  status: SpawnStatus;
  msLeft: number | null;
  /** บอสออกเฉพาะกลางวัน/คืน แต่เวลาเกิดตกช่วงที่ไม่ออก → เวลาที่น่าจะเห็นจริง */
  windowWarning: { nextWindowStart: number } | null;
}

export const normServer = (s: string) => s.trim().replace(/\s+/g, ' ').slice(0, 40) || 'ไม่ระบุ';
export const cardKey = (boss: string, server: string) => `${boss}@@${normServer(server).toLowerCase()}`;

/** รายงานล่าสุดต่อ (บอส, เซิร์ฟ) — ไม่นับรายงานที่ถูกลบ/เวลาในอนาคตเกิน 5 นาที (กรอกผิด) */
export function buildCards(reports: KillReport[], bosses: BossInfo[], now: number, cycle: DayCycle | null): TimerCard[] {
  const byBoss = new Map(bosses.map((b) => [b.name, b]));
  const groups = new Map<string, KillReport[]>();
  for (const r of reports) {
    if (r.deleted || !byBoss.has(r.boss) || !Number.isFinite(r.killedAt) || r.killedAt > now + 5 * 60_000) continue;
    const k = cardKey(r.boss, r.server);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const cards: TimerCard[] = [];
  for (const [key, list] of groups) {
    list.sort((a, b) => b.killedAt - a.killedAt || b.createdAt - a.createdAt);
    const last = list[0], boss = byBoss.get(last.boss)!;
    const ns = nextSpawn(last.killedAt, boss.respawnSec);
    const st = spawnStatus(now, ns);
    let windowWarning: TimerCard['windowWarning'] = null;
    if (ns != null && cycle && boss.active !== 'Always') {
      const w = activeWindowCheck(ns, boss.active, cycle);
      if (!w.inWindow) windowWarning = { nextWindowStart: w.nextWindowStart };
    }
    cards.push({ key, boss, server: normServer(last.server), last, history: list.slice(0, 10), total: list.length, ids: list.map((r) => r.id), nextSpawn: ns, status: st.status, msLeft: st.msLeft, windowWarning });
  }
  // รอเกิดที่ใกล้สุดก่อน แล้วค่อยที่น่าจะเกิดแล้ว
  return cards.sort((a, b) => rank(a) - rank(b) || (a.msLeft ?? 0) - (b.msLeft ?? 0));
}
const rank = (c: TimerCard) => (c.status === 'waiting' ? 0 : c.status === 'probablySpawned' ? 1 : 2);

/** การ์ดที่ควรแจ้งเตือนตอนนี้ (ก่อนเกิด X นาที) — notified = key+nextSpawn ที่แจ้งไปแล้ว กันแจ้งซ้ำ */
export const ALERT_GRACE_MS = 2 * 60_000;
export function dueAlerts(cards: TimerCard[], now: number, minutesBefore: number, notified: Set<string>) {
  const out: { id: string; card: TimerCard; at: number; kind: 'spawn' | 'window' }[] = [];
  const lead = Math.max(0, minutesBefore) * 60_000;
  // แจ้งในช่วง [เวลาเตือน, เวลาเกิด + 2 นาที] (เผื่อแท็บพื้นหลังโดนหน่วง timer ~1 นาที · เปิดหน้ามาทีหลังนานๆ ไม่แจ้งย้อนหลัง)
  const push = (c: TimerCard, at: number, kind: 'spawn' | 'window', id: string) => {
    if (now >= at - lead && now <= at + ALERT_GRACE_MS && !notified.has(id)) out.push({ id, card: c, at, kind });
  };
  for (const c of cards) {
    if (c.nextSpawn == null) continue;
    // เตือนตามเลขนับถอยหลังบนการ์ดเสมอ (user 2026-12-04: Queen Bakung เหลือ 3 นาทีแล้วไม่เด้ง เพราะเดิมรอช่วงกลางคืนที่ยังไม่ยืนยัน)
    push(c, c.nextSpawn, 'spawn', `${c.key}#${c.nextSpawn}`);
    // บอสกลางวัน/กลางคืนที่เกิดตกช่วงผิด → เตือนอีกรอบก่อนช่วงที่น่าจะออก
    if (c.windowWarning && c.windowWarning.nextWindowStart > c.nextSpawn) push(c, c.windowWarning.nextWindowStart, 'window', `${c.key}#${c.nextSpawn}#window`);
  }
  return out;
}

export function formatLeft(ms: number | null): string {
  if (ms == null) return '—';
  const neg = ms < 0, s = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const t = h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
  return neg ? `-${t}` : t;
}

/** ตรวจรายงานก่อนบันทึก */
export function validateReport(r: { boss: string; server: string; killedAt: number }, bosses: BossInfo[], now: number): string | null {
  if (!bosses.some((b) => b.name === r.boss)) return 'เลือกบอส';
  if (!Number.isFinite(r.killedAt)) return 'เวลาไม่ถูกต้อง';
  if (r.killedAt > now + 5 * 60_000) return 'เวลาฆ่าอยู่ในอนาคต';
  if (r.killedAt < now - 7 * 24 * 3600_000) return 'เวลาฆ่าเก่าเกิน 7 วัน';
  if (normServer(r.server).length > 40) return 'ชื่อเซิร์ฟยาวเกินไป';
  return null;
}

/** "12:30" → 750 วิ · "1:02:03" → 3723 · "15" → 15 นาที · ไม่ถูกต้อง → null */
export function parseDuration(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t) * 60);
  const m = /^(?:(\d+):)?(\d{1,3}):(\d{1,2})$/.exec(t);
  if (!m) return null;
  const [h, mi, se] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])];
  if (se >= 60 || (m[1] != null && mi >= 60)) return null;
  return h * 3600 + mi * 60 + se;
}
/** กรอก "เหลือเวลาก่อนเกิด" แทนเวลาฆ่า: killedAt = ตอนนี้ + เหลือ − รอบเกิด */
export function killedAtFromRemaining(now: number, remainingSec: number, respawnSec: number | null): { killedAt: number } | { error: string } {
  if (respawnSec == null) return { error: 'บอสนี้ไม่มีข้อมูลรอบเกิด — ใส่เวลาฆ่าแทน' };
  if (!(remainingSec >= 0)) return { error: 'เวลาที่เหลือไม่ถูกต้อง' };
  if (remainingSec > respawnSec) return { error: `เหลือได้ไม่เกินรอบเกิด ${Math.round(respawnSec / 60)} นาที` };
  return { killedAt: now + (remainingSec - respawnSec) * 1000 };
}
