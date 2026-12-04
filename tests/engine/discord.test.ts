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

describe('bossAlertPayload (รูปแบบ BOSS ALERT)', () => {
  it('ตรงตามแบบที่ user กำหนด', () => {
    const p: any = bossAlertPayload('Queen Bakung', 'Templar', '2:59', '16:21:59');
    expect(p.username).toBe('BossTimmer');
    const e = p.embeds[0];
    expect(e.color).toBe(0xd4af37);
    expect(e.title).toBe('⚔ ━━━ BOSS ALERT ━━━ ⚔');
    expect(e.description).toBe('## Queen Bakung\n🌐 **SERVER : TEMPLAR**\n\n━━━━━━━━━━━━━━━━━━━━');
    expect(e.fields[0]).toEqual({ name: '⏳ เกิดในอีก', value: '**`2:59`**', inline: true });
    expect(e.fields[1]).toEqual({ name: '🕒 เวลาเกิดบอส', value: '**`16:21:59`**', inline: true });
    expect(e.fields[2].name).toBe('​');
    expect(e.footer.text).toBe('♛ THE PORTAL • KING OF AGI');
  });
  it('ชื่อเซิร์ฟแปลกๆ ไม่ทำ markdown พัง · ห้อง ไทย ได้', () => {
    const e: any = (bossAlertPayload('X', '**a_b`c**', '1:00', '1') as any).embeds[0];
    expect(e.description).toContain(String.raw`SERVER : \*\*A\_B` + '\\`' + String.raw`C\*\***`);
    expect((bossAlertPayload('X', 'ห้อง 3', '1', '1') as any).embeds[0].description).toContain('SERVER : ห้อง 3**');
    expect((bossAlertPayload('X', '', '1', '1') as any).embeds[0].description).toContain('SERVER : -**');
  });
  it('sendDiscord ส่ง embed + ห้าม mention', async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', f);
    await sendDiscord(ok, bossAlertPayload('A', 'b', '1:00', '2'));
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body.embeds).toHaveLength(1); expect(body.username).toBe('BossTimmer'); expect(body.allowed_mentions).toEqual({ parse: [] }); expect(body.content).toBeUndefined();
  });
});
