import { describe, it, expect } from 'vitest';
import { buildCards, dueAlerts, formatLeft, validateReport, cardKey, type BossInfo, type KillReport } from '../../src/engine/timers.ts';
import { loadList } from './data.ts';

const t0 = Date.UTC(2026, 11, 1, 0, 0, 0);
const monsters = loadList('monsters') as any[];
const bosses: BossInfo[] = monsters.filter((m) => m.category !== 'Normal').map((m) => ({ name: m.name, respawnSec: m.respawnSec, active: m.active, zone: m.zone, category: m.category }));
const rep = (o: Partial<KillReport>): KillReport => ({ id: Math.random().toString(36), boss: 'Junk King', server: 'A', killedAt: t0, reporter: 'x', createdAt: t0, ...o });

describe('boss data', () => {
  it('Sir Brankal กลางวัน / Queen Bakung กลางคืน / มี respawn', () => {
    expect(bosses.find((b) => b.name === 'Sir Brankal')!.active).toBe('Day');
    expect(bosses.find((b) => b.name === 'Queen Bakung')!.active).toBe('Night');
    expect(bosses.find((b) => b.name === 'Junk King')!.respawnSec).toBe(900);
  });
});

describe('buildCards', () => {
  it('ใช้รายงานล่าสุดต่อบอส+เซิร์ฟ, แยกเซิร์ฟ, ไม่นับที่ลบ/อนาคต', () => {
    const cards = buildCards([
      rep({ killedAt: t0 }), rep({ killedAt: t0 + 60_000 }), rep({ server: ' a ' , killedAt: t0 + 120_000, deleted: true }),
      rep({ server: 'B', killedAt: t0 }), rep({ server: 'C', killedAt: t0 + 3600_000 }), rep({ boss: 'Nope' }),
    ], bosses, t0 + 5 * 60_000, null);
    expect(cards).toHaveLength(2);
    const a = cards.find((c) => c.key === cardKey('Junk King', 'a'))!;
    expect(a.last.killedAt).toBe(t0 + 60_000);
    expect(a.nextSpawn).toBe(t0 + 60_000 + 900_000);
    expect(a.status).toBe('waiting');
  });
  it('นับจำนวนที่ล่าทั้งหมด (เกิน 10 ก็นับครบ) + ids ครบสำหรับลบทั้งการ์ด', () => {
    const list = Array.from({ length: 15 }, (_, i) => rep({ id: `k${i}`, killedAt: t0 - i * 60_000 }));
    const c = buildCards([...list, rep({ id: 'gone', deleted: true }), rep({ id: 'other', server: 'B' })], bosses, t0, null).find((x) => x.server === 'A')!;
    expect(c.total).toBe(15);
    expect(c.history).toHaveLength(10);
    expect(new Set(c.ids)).toEqual(new Set(list.map((r) => r.id)));
  });
  it('สถานะน่าจะเกิดแล้ว + เรียงลำดับ', () => {
    const cards = buildCards([rep({ server: 'old', killedAt: t0 - 3600_000 }), rep({ server: 'new', killedAt: t0 })], bosses, t0 + 1000, null);
    expect(cards.map((c) => [c.server, c.status])).toEqual([['new', 'waiting'], ['old', 'probablySpawned']]);
  });
  it('บอสกลางคืนเกิดตอนกลางวัน → เตือน + เวลาที่น่าจะเห็น', () => {
    const cycle = { dayStartAnchor: t0 };
    const c = buildCards([rep({ boss: 'Queen Bakung', killedAt: t0 })], bosses, t0, cycle)[0];
    expect(c.windowWarning).not.toBeNull();
    expect(c.windowWarning!.nextWindowStart).toBe(t0 + 6 * 3600_000);
  });
});

describe('dueAlerts', () => {
  it('แจ้งก่อน X นาที ครั้งเดียว ไม่แจ้งย้อนหลังนานๆ', () => {
    const cards = buildCards([rep({ killedAt: t0 })], bosses, t0, null);
    const notified = new Set<string>();
    expect(dueAlerts(cards, t0 + 5 * 60_000, 5, notified)).toHaveLength(0);
    const due = dueAlerts(cards, t0 + 10 * 60_000, 5, notified);
    expect(due).toHaveLength(1);
    notified.add(due[0].id);
    expect(dueAlerts(cards, t0 + 11 * 60_000, 5, notified)).toHaveLength(0);
    expect(dueAlerts(cards, t0 + 60 * 60_000, 5, new Set())).toHaveLength(0);
  });
});

describe('helpers', () => {
  it('formatLeft', () => { expect(formatLeft(65_000)).toBe('1:05'); expect(formatLeft(3_725_000)).toBe('1:02:05'); expect(formatLeft(-5000)).toBe('-0:05'); expect(formatLeft(null)).toBe('—'); });
  it('validateReport', () => {
    expect(validateReport({ boss: 'Junk King', server: 'A', killedAt: t0 }, bosses, t0)).toBeNull();
    expect(validateReport({ boss: 'X', server: 'A', killedAt: t0 }, bosses, t0)).toMatch(/บอส/);
    expect(validateReport({ boss: 'Junk King', server: 'A', killedAt: t0 + 3600_000 }, bosses, t0)).toMatch(/อนาคต/);
    expect(validateReport({ boss: 'Junk King', server: 'A', killedAt: NaN }, bosses, t0)).toMatch(/เวลา/);
  });
});

describe('เวลาที่เหลือ (แก้ตาม user 2026-12-03)', () => {
  it('parseDuration', async () => {
    const { parseDuration } = await import('../../src/engine/timers.ts');
    expect(parseDuration('12:30')).toBe(750); expect(parseDuration('1:02:03')).toBe(3723); expect(parseDuration('15')).toBe(900);
    expect(parseDuration('0:00')).toBe(0); expect(parseDuration('12:75')).toBeNull(); expect(parseDuration('abc')).toBeNull(); expect(parseDuration('')).toBeNull();
  });
  it('killedAtFromRemaining → การ์ดนับถอยหลังเท่ากับที่กรอก', async () => {
    const { killedAtFromRemaining } = await import('../../src/engine/timers.ts');
    const r = killedAtFromRemaining(t0, 600, 900);
    expect(r).toEqual({ killedAt: t0 - 300_000 });
    const c = buildCards([rep({ killedAt: (r as any).killedAt })], bosses, t0, null)[0];
    expect(c.msLeft).toBe(600_000);
    expect('error' in killedAtFromRemaining(t0, 1000, 900)).toBe(true);
    expect('error' in killedAtFromRemaining(t0, 10, null)).toBe(true);
  });
});

describe('แจ้งเตือนช้าเพราะแท็บพื้นหลัง', () => {
  it('ยังแจ้งได้ถ้าเลยเวลาเกิดไม่เกิน 2 นาที', () => {
    const cards = buildCards([rep({ killedAt: t0 })], bosses, t0, null);
    const spawn = cards[0].nextSpawn!;
    expect(dueAlerts(cards, spawn + 90_000, 3, new Set())).toHaveLength(1);
    expect(dueAlerts(cards, spawn + 3 * 60_000, 3, new Set())).toHaveLength(0);
  });
});

describe('บอสกลางคืนเกิดตกช่วงกลางวัน', () => {
  it('เตือนตามเลขนับถอยหลังบนการ์ด + เตือนอีกรอบก่อนช่วงที่น่าจะออก', () => {
    const c = buildCards([rep({ boss: 'Queen Bakung', killedAt: t0 })], bosses, t0, { dayStartAnchor: t0 } as any)[0];
    expect(c.windowWarning).toBeTruthy();
    const a1 = dueAlerts([c], c.nextSpawn! - 2 * 60_000, 3, new Set());
    expect(a1.map((x) => x.kind)).toEqual(['spawn']);
    const a2 = dueAlerts([c], c.windowWarning!.nextWindowStart - 60_000, 3, new Set([a1[0].id]));
    expect(a2.map((x) => x.kind)).toEqual(['window']);
    // ช่วงกลางระหว่างสองครั้ง ไม่เด้งอะไร
    expect(dueAlerts([c], c.nextSpawn! + 30 * 60_000, 3, new Set())).toHaveLength(0);
  });
});
