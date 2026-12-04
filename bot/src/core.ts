/**
 * ตรรกะคำสั่งของ bot (pure — ไม่แตะ Discord/เน็ต) เพื่อให้ test ได้
 * /killed <boss> [server] [time] · /timers · /next <boss>
 */
import { buildCards, formatLeft, normServer, parseDuration, killedAtFromRemaining, validateReport, type BossInfo, type KillReport } from '../../src/engine/timers.ts';

/**
 * แปลงข้อความเวลาฆ่า:
 *  - ว่าง = ตอนนี้
 *  - "HH:MM" = เวลาวันนี้ (ถ้าเป็นอนาคต ถือเป็นเมื่อวาน) — ใช้ timezone ที่กำหนด (default ไทย UTC+7)
 *  - "เหลือ 12:30" / "left 12:30" = เหลือเวลาเกิดอีก
 */
export function parseKillTime(input: string | null | undefined, now: number, respawnSec: number | null, tzOffsetMin = 420): { killedAt: number } | { error: string } {
  const t = (input ?? '').trim();
  if (!t) return { killedAt: now };
  const left = /^(?:เหลือ|left|remain(?:ing)?)\s*(.+)$/i.exec(t);
  if (left) {
    const sec = parseDuration(left[1]);
    if (sec == null) return { error: 'รูปแบบเวลาที่เหลือไม่ถูกต้อง เช่น "เหลือ 12:30"' };
    return killedAtFromRemaining(now, sec, respawnSec);
  }
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return { error: 'รูปแบบเวลาไม่ถูกต้อง ใช้ HH:MM หรือ "เหลือ mm:ss"' };
  const local = new Date(now + tzOffsetMin * 60_000);
  let at = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), Number(m[1]), Number(m[2])) - tzOffsetMin * 60_000;
  if (at > now + 5 * 60_000) at -= 24 * 3600_000;
  return { killedAt: at };
}

const discordTs = (ms: number, style: 'R' | 't' = 'R') => `<t:${Math.floor(ms / 1000)}:${style}>`;

export function killedReply(boss: BossInfo, server: string, killedAt: number) {
  const next = boss.respawnSec != null ? killedAt + boss.respawnSec * 1000 : null;
  return `☠️ บันทึก **${boss.name}** (${normServer(server)}) ฆ่าเมื่อ ${discordTs(killedAt, 't')}${next ? ` · เกิดอีก ${discordTs(next)} (${discordTs(next, 't')})` : ''}`;
}

/** สรุปตัวจับเวลาทั้งหมด (ตัดให้ไม่เกิน 1900 ตัวอักษรของ Discord) */
export function timersReply(reports: KillReport[], bosses: BossInfo[], now: number): string {
  const cards = buildCards(reports, bosses, now, null);
  if (!cards.length) return 'ยังไม่มีรายงาน — ใช้ `/killed` เพื่อบันทึก';
  const lines = cards.map((c) => c.nextSpawn == null ? `• **${c.boss.name}** (${c.server}) — ไม่ทราบรอบเกิด`
    : c.status === 'waiting' ? `• **${c.boss.name}** (${c.server}) เกิด ${discordTs(c.nextSpawn)} · เหลือ ${formatLeft(c.msLeft)}`
      : `• **${c.boss.name}** (${c.server}) น่าจะเกิดแล้ว (${formatLeft(-(c.msLeft ?? 0))} ที่แล้ว)`);
  let out = '⏰ **Boss Timer**\n';
  for (const l of lines) { if ((out + l).length > 1900) { out += `…และอีก ${lines.length - out.split('\n').length + 2} รายการ`; break; } out += l + '\n'; }
  return out.trim();
}

export function nextReply(bossName: string, reports: KillReport[], bosses: BossInfo[], now: number): string {
  const boss = bosses.find((b) => b.name.toLowerCase() === bossName.toLowerCase());
  if (!boss) return `ไม่รู้จักบอส "${bossName}"`;
  const cards = buildCards(reports.filter((r) => r.boss === boss.name), bosses, now, null);
  if (!cards.length) return `ยังไม่มีรายงานของ **${boss.name}**`;
  const c = cards[0];
  return c.status === 'waiting' ? `**${boss.name}** (${c.server}) เกิดถัดไป ${discordTs(c.nextSpawn!)} (${discordTs(c.nextSpawn!, 't')})` : `**${boss.name}** (${c.server}) น่าจะเกิดแล้ว — ฆ่าล่าสุด ${discordTs(c.last.killedAt)}`;
}

export function buildReport(id: string, boss: BossInfo, server: string, killedAt: number, reporter: string, now: number, bosses: BossInfo[]): KillReport | { error: string } {
  const v = validateReport({ boss: boss.name, server, killedAt }, bosses, now);
  if (v) return { error: v };
  return { id, boss: boss.name, server: normServer(server), killedAt, reporter: reporter.slice(0, 40), createdAt: now };
}
