/** เซิร์ฟสด: ตรวจข้อมูลจากตัวช่วย, ป้ายห้อง, ลิงก์เข้าเกม, จำ Job ID */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseSnapshot, serverLabel, isLiveLabel, joinUrl, placeForZone, checkHelperUrl, fetchSnapshot, rememberJobs } from '../../src/lib/live-servers.ts';

const J = 'e7039929-3a73-46ea-aced-1467cfb20ab8';
afterEach(() => vi.unstubAllGlobals());

describe('live servers', () => {
  it('placeForZone จาก zone ของบอส', () => {
    expect(placeForZone('Enchanted Forest')).toBe(114807636322076);
    expect(placeForZone('goblin junkyard')).toBe(84769359788714);
    expect(placeForZone(null)).toBeNull();
    expect(placeForZone('ไม่มี')).toBeNull();
  });
  it('ตัวช่วยต้องอยู่ในเครื่องเท่านั้น', () => {
    expect(checkHelperUrl('http://127.0.0.1:8787')).toBeNull();
    expect(checkHelperUrl('http://localhost:9000/')).toBeNull();
    for (const u of ['https://evil.com', 'http://192.168.1.5:8787', 'http://127.0.0.1', 'http://127.0.0.1:8787/api']) expect(checkHelperUrl(u)).not.toBeNull();
  });
  it('parseSnapshot กรองข้อมูลเสีย', () => {
    const s = parseSnapshot({ servers: [{ jobId: J, playing: 14, maxPlayers: 15, ping: 44, fps: 59.8, firstSeen: 1 }, { jobId: 'bad', playing: 1 }, null, { jobId: J.toUpperCase(), playing: 'x' }], fetchedAt: 100, error: null }, 114807636322076);
    expect(s.servers).toHaveLength(2);
    expect(s.servers[0]).toMatchObject({ jobId: J, playing: 14, maxPlayers: 15, ping: 44 });
    expect(s.servers[1].playing).toBe(0);
    expect(s.name).toBe('Enchanted Forest');
    expect(parseSnapshot(null, 1).servers).toEqual([]);
  });
  it('ป้ายห้อง + ลิงก์เข้าเกม', () => {
    expect(serverLabel(J)).toBe('#e7039929');
    expect(isLiveLabel('#e7039929')).toBe(true); expect(isLiveLabel('ห้อง 3')).toBe(false);
    expect(joinUrl(114807636322076, J)).toBe(`roblox://experiences/start?placeId=114807636322076&gameInstanceId=${J}`);
  });
  it('fetchSnapshot: ตัวช่วยไม่ได้เปิด → บอกชัด · URL นอกเครื่อง → ไม่ยิง', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', f);
    await expect(fetchSnapshot('http://127.0.0.1:8787', 1)).rejects.toThrow(/portal_live\.py/);
    await expect(fetchSnapshot('https://evil.com', 1)).rejects.toThrow(/ในเครื่อง/);
    expect(f).toHaveBeenCalledTimes(1);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ servers: [{ jobId: J, playing: 3, maxPlayers: 15 }] }), { status: 200 })));
    expect((await fetchSnapshot('http://127.0.0.1:8787', 84769359788714)).servers[0].playing).toBe(3);
  });
  it('rememberJobs: จำ Job ID เต็ม + ลบของเก่าเกิน 24 ชม.', () => {
    const idx = rememberJobs({ '#old00000': { place: 1, jobId: 'x', seen: 0 } }, parseSnapshot({ servers: [{ jobId: J, playing: 1, maxPlayers: 15 }] }, 5), 30 * 3600_000);
    expect(idx['#e7039929']).toMatchObject({ place: 5, jobId: J });
    expect(idx['#old00000']).toBeUndefined();
  });
});
