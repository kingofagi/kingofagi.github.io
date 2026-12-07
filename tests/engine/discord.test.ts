/** ตรวจ URL Discord webhook + ข้อความ error */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkDiscordWebhook, sendDiscord, bossAlertPayload } from '../../src/lib/timer-sync.ts';

const ok = 'https://discord.com/api/webhooks/123456/abc_DEF-xyz';
afterEach(() => vi.unstubAllGlobals());

describe('checkDiscordWebhook', () => {
  it('รับ URL ปกติ / ptb / canary / discordapp / ?thread_id', () => {
    for (const u of [ok, 'https://ptb.discord.com/api/webhooks/1/a', 'https://canary.discord.com/api/v10/webhooks/1/a', 'https://discordapp.com/api/webhooks/1/a', `${ok}?thread_id=99`, ` ${ok} `]) expect(checkDiscordWebhook(u)).toBeNull();
    expect(checkDiscordWebhook('')).toBeNull();
  });
  it('ไม่รับ URL อื่น', () => {
    for (const u of ['http://discord.com/api/webhooks/1/a', 'https://evil.com/api/webhooks/1/a', 'https://discord.com/channels/1/2', 'https://discord.com/api/webhooks/1']) expect(checkDiscordWebhook(u)).not.toBeNull();
  });
});

describe('sendDiscord', () => {
  it('ส่ง JSON ห้าม mention · 404 บอกว่า webhook ถูกลบ · เน็ตหลุดบอกชัด', async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', f);
    await sendDiscord(ok, 'hi @everyone');
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(sendDiscord(ok, 'x')).rejects.toThrow(/ไม่พบ webhook/);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(sendDiscord(ok, 'x')).rejects.toThrow(/เน็ตหลุด/);
    await expect(sendDiscord('https://x.com', 'x')).rejects.toThrow(/ไม่ถูกต้อง/);
  });
});

describe('bossAlertPayload (ข้อความ 3 บรรทัด)', () => {
  it('ตรงตามแบบที่ user กำหนด', () => {
    const p = bossAlertPayload('Queen Bakung', '#7de26fa0', 3 * 60_000);
    expect(p.content).toBe('🚨 บอสใกล้เกิดแล้ว!' + String.fromCharCode(10) + '⚔️ Queen Bakung | เซิร์ฟ \#7de26fa0' + String.fromCharCode(10) + '⏳ เหลือเวลา 3 นาที');
    expect(p.embeds).toBeUndefined();
  });
  it('ปัดนาทีขึ้น · เกิดแล้ว · เซิร์ฟว่าง/ภาษาไทย', () => {
    expect(bossAlertPayload('A', 'ห้อง 3', 130_000).content).toContain('เหลือเวลา 3 นาที');
    expect(bossAlertPayload('A', 'ห้อง 3', 30_000).content).toContain('เหลือเวลา 1 นาที');
    expect(bossAlertPayload('A', 'ห้อง 3', 0).content).toContain('ถึงเวลาเกิดแล้ว');
    expect(bossAlertPayload('A', 'ห้อง 3', 1).content).toContain('| เซิร์ฟ ห้อง 3');
    expect(bossAlertPayload('A', '', 1).content).toContain('| เซิร์ฟ -');
    expect(bossAlertPayload('A', '**x**', 1).content).toContain(String.raw`เซิร์ฟ \*\*x\*\*`);
  });
  it('sendDiscord ส่ง content + ห้าม mention', async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', f);
    await sendDiscord(ok, bossAlertPayload('A', '@everyone', 60_000));
    const body = JSON.parse((f.mock.calls[0] as any)[1].body);
    expect(body.content).toContain('🚨'); expect(body.allowed_mentions).toEqual({ parse: [] });
  });
});
