/** ตรรกะคำสั่ง Discord bot (ไม่ต่อ Discord จริง) */
import { describe, it, expect } from 'vitest';
import { parseKillTime, timersReply, nextReply, killedReply, buildReport } from '../../bot/src/core.ts';
import type { BossInfo, KillReport } from '../../src/engine/timers.ts';

const bosses: BossInfo[] = [{ name: 'Junk King', respawnSec: 900, active: 'Always', zone: 'Goblin Junkyard', category: 'MiniBoss' }, { name: 'Queen Bakung', respawnSec: 900, active: 'Night', zone: 'Enchanted Forest', category: 'MiniBoss' }];
const now = Date.UTC(2026, 11, 3, 6, 0, 0); // 13:00 เวลาไทย
const rep = (o: Partial<KillReport>): KillReport => ({ id: 'x', boss: 'Junk King', server: 'A', killedAt: now - 60_000, reporter: 'u', createdAt: now, ...o });

describe('parseKillTime', () => {
  it('ว่าง = ตอนนี้ / HH:MM เวลาไทย / อนาคต = เมื่อวาน / เหลือ', () => {
    expect(parseKillTime('', now, 900)).toEqual({ killedAt: now });
    expect(parseKillTime('12:30', now, 900)).toEqual({ killedAt: now - 30 * 60_000 });
    expect(parseKillTime('23:00', now, 900)).toEqual({ killedAt: now + 10 * 3600_000 - 24 * 3600_000 });
    expect(parseKillTime('เหลือ 10:00', now, 900)).toEqual({ killedAt: now - 5 * 60_000 });
    expect(parseKillTime('left 99:00', now, 900)).toHaveProperty('error');
    expect(parseKillTime('25:00', now, 900)).toHaveProperty('error');
    expect(parseKillTime('abc', now, 900)).toHaveProperty('error');
  });
});

describe('replies', () => {
  it('/timers ว่าง / มีข้อมูล / ยาวเกินถูกตัด', () => {
    expect(timersReply([], bosses, now)).toMatch(/ยังไม่มีรายงาน/);
    const r = timersReply([rep({})], bosses, now);
    expect(r).toMatch(/Junk King/); expect(r).toMatch(/<t:\d+:R>/);
    const many = Array.from({ length: 200 }, (_, k) => rep({ id: String(k), server: `ห้อง ${k}` }));
    expect(timersReply(many, bosses, now).length).toBeLessThanOrEqual(2000);
  });
  it('/next และ /killed', () => {
    expect(nextReply('junk king', [rep({})], bosses, now)).toMatch(/เกิดถัดไป/);
    expect(nextReply('Nope', [], bosses, now)).toMatch(/ไม่รู้จัก/);
    expect(nextReply('Queen Bakung', [], bosses, now)).toMatch(/ยังไม่มีรายงาน/);
    expect(killedReply(bosses[0], ' A ', now)).toMatch(/Junk King\*\* \(A\)/);
  });
  it('buildReport ตรวจเวลา', () => {
    expect(buildReport('1', bosses[0], 'A', now + 3600_000, 'u', now, bosses)).toHaveProperty('error');
    expect(buildReport('1', bosses[0], 'A', now, 'u'.repeat(100), now, bosses)).toMatchObject({ reporter: 'u'.repeat(40) });
  });
});
