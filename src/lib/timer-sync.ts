'use client';
/**
 * ที่เก็บรายงานการฆ่าบอส
 * - local: localStorage + BroadcastChannel (ซิงค์ทุกแท็บในเครื่องทันที)
 * - supabase: ตารางกิลด์ผ่าน PostgREST (ซิงค์ทุก 15 วิ ขณะเปิดหน้าอยู่) — ใช้ "รหัสกิลด์" เป็นกุญแจ (ดู supabase/schema.sql)
 */
import type { KillReport } from '@/engine/timers.ts';

export interface TimerBackend {
  readonly kind: 'local' | 'supabase';
  load(): Promise<KillReport[]>;
  add(r: KillReport): Promise<void>;
  update(id: string, patch: Partial<Pick<KillReport, 'killedAt' | 'deleted' | 'server'>>): Promise<void>;
  /** ลบหลายรายการในครั้งเดียว (ลบทั้งการ์ด) */
  removeMany(ids: string[]): Promise<void>;
  subscribe(cb: () => void): () => void;
}

const KEY = 'portal-kills-v1';
const MAX_LOCAL = 500;

export class LocalBackend implements TimerBackend {
  readonly kind = 'local' as const;
  private ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('portal-kills') : null;
  private read(): KillReport[] {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v.filter((r) => r && typeof r.id === 'string' && typeof r.boss === 'string' && Number.isFinite(r.killedAt)) : [];
    } catch { return []; }
  }
  private write(list: KillReport[]) {
    // เก็บเฉพาะ 500 รายการล่าสุด กัน localStorage เต็ม
    const trimmed = [...list].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_LOCAL);
    try { localStorage.setItem(KEY, JSON.stringify(trimmed)); } catch { throw new Error('บันทึกในเครื่องไม่ได้ (พื้นที่เต็มหรือโหมดส่วนตัว)'); }
    this.ch?.postMessage('changed');
  }
  async load() { return this.read(); }
  async add(r: KillReport) { this.write([r, ...this.read().filter((x) => x.id !== r.id)]); }
  async update(id: string, patch: Partial<KillReport>) { this.write(this.read().map((x) => (x.id === id ? { ...x, ...patch } : x))); }
  async removeMany(ids: string[]) { const del = new Set(ids); this.write(this.read().filter((x) => !del.has(x.id))); }
  subscribe(cb: () => void) {
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) cb(); };
    const onMsg = () => cb();
    window.addEventListener('storage', onStorage);
    this.ch?.addEventListener('message', onMsg);
    return () => { window.removeEventListener('storage', onStorage); this.ch?.removeEventListener('message', onMsg); };
  }
}

export interface SupabaseConfig { url: string; anonKey: string; guild: string }
export function checkSupabaseConfig(c: SupabaseConfig): string | null {
  let u: URL;
  try { u = new URL(c.url); } catch { return 'URL ไม่ถูกต้อง'; }
  if (u.protocol !== 'https:') return 'URL ต้องเป็น https';
  if (!/^[A-Za-z0-9._-]{20,}$/.test(c.anonKey)) return 'anon key ไม่ถูกต้อง';
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(c.guild)) return 'รหัสกิลด์ต้องเป็น a-z 0-9 _ - ยาว 6–64 ตัว';
  return null;
}

type Row = { id: string; boss: string; server: string; killed_at: string; reporter: string; created_at: string; deleted: boolean };
export class SupabaseBackend implements TimerBackend {
  readonly kind = 'supabase' as const;
  constructor(private c: SupabaseConfig) {}
  private headers(extra: Record<string, string> = {}) {
    return { apikey: this.c.anonKey, Authorization: `Bearer ${this.c.anonKey}`, 'Content-Type': 'application/json', 'x-guild-code': this.c.guild, ...extra };
  }
  private base() { return `${this.c.url.replace(/\/+$/, '')}/rest/v1/kill_reports`; }
  private async req(url: string, init: RequestInit) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 120)}`);
      return res;
    } finally { clearTimeout(t); }
  }
  async load() {
    const since = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
    const q = `?select=*&guild=eq.${encodeURIComponent(this.c.guild)}&killed_at=gte.${since}&order=killed_at.desc&limit=500`;
    const rows: Row[] = await (await this.req(this.base() + q, { headers: this.headers() })).json();
    return rows.map((r) => ({ id: r.id, boss: r.boss, server: r.server, killedAt: Date.parse(r.killed_at), reporter: r.reporter, createdAt: Date.parse(r.created_at), deleted: r.deleted }));
  }
  async add(r: KillReport) {
    await this.req(this.base(), {
      method: 'POST', headers: this.headers({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ id: r.id, guild: this.c.guild, boss: r.boss, server: r.server, killed_at: new Date(r.killedAt).toISOString(), reporter: r.reporter }),
    });
  }
  async update(id: string, patch: Partial<KillReport>) {
    const body: Record<string, unknown> = {};
    if (patch.killedAt != null) body.killed_at = new Date(patch.killedAt).toISOString();
    if (patch.deleted != null) body.deleted = patch.deleted;
    if (patch.server != null) body.server = patch.server;
    await this.req(`${this.base()}?id=eq.${encodeURIComponent(id)}&guild=eq.${encodeURIComponent(this.c.guild)}`, { method: 'PATCH', headers: this.headers({ Prefer: 'return=minimal' }), body: JSON.stringify(body) });
  }
  async removeMany(ids: string[]) {
    // ทีละ 50 id ต่อคำขอ (URL ไม่ยาวเกิน) · ใช้ soft delete เหมือน update
    for (let i = 0; i < ids.length; i += 50) {
      const list = ids.slice(i, i + 50).map((x) => `"${x.replace(/"/g, '')}"`).join(',');
      await this.req(`${this.base()}?id=in.(${encodeURIComponent(list)})&guild=eq.${encodeURIComponent(this.c.guild)}`, { method: 'PATCH', headers: this.headers({ Prefer: 'return=minimal' }), body: JSON.stringify({ deleted: true }) });
    }
  }
  subscribe(cb: () => void) {
    // poll เฉพาะตอนแท็บมองเห็นอยู่ — ประหยัดเน็ต/แบต
    const tick = () => { if (document.visibilityState === 'visible') cb(); };
    const id = setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }
}

/** ส่งข้อความเข้า Discord webhook (URL ที่ผู้ใช้กรอกเอง) */
export const DISCORD_WEBHOOK_RE = /^https:\/\/(?:(?:ptb|canary)\.)?(?:discord\.com|discordapp\.com)\/api(?:\/v\d+)?\/webhooks\/\d+\/[\w-]+(?:\?[\w=&-]*)?$/;
/** ตรวจ URL webhook — คืนข้อความ error หรือ null */
export function checkDiscordWebhook(url: string): string | null {
  if (!url) return null;
  return DISCORD_WEBHOOK_RE.test(url.trim()) ? null : 'URL webhook ไม่ถูกต้อง — ต้องขึ้นต้นด้วย https://discord.com/api/webhooks/ ตามด้วยเลข/โทเคน (คัดลอกจาก Discord → ตั้งค่าห้อง → Integrations → Webhooks → Copy Webhook URL)';
}
export interface DiscordPayload { content?: string; username?: string; embeds?: unknown[]; avatar_url?: string; allowed_mentions?: { parse?: ('everyone' | 'roles' | 'users')[]; roles?: string[] } }
/**
 * ข้อความแจ้งเตือนบอส (รูปแบบที่ user กำหนด 2026-12-07 — ข้อความธรรมดา 3 บรรทัด)
 * msLeft = เวลาที่เหลือก่อนเกิด (ms) · ปัดขึ้นเป็นนาที (เหลือ 2:10 = "3 นาที") · ≤ 0 = เกิดแล้ว
 */
export function bossAlertPayload(bossName: string, server: string, msLeft: number): DiscordPayload {
  const minutes = Math.max(0, Math.ceil(msLeft / 60_000));
  const last = msLeft > 0 ? `⏳ เหลือเวลา ${minutes} นาที` : '⏳ ถึงเวลาเกิดแล้ว';
  // อยู่กลางบรรทัด → กันแค่ตัวทำตัวหนา/เอียง/ขีด/โค้ด/สปอยล์ (ไม่แตะ # ให้ชื่อห้อง #7de26fa0 ขึ้นตรงๆ)
  const safe = (t: string) => t.replace(/[\\`*_~|]/g, (c) => '\\' + c).replace(/\s+/g, ' ').trim();
  const content = `🚨 บอสใกล้เกิดแล้ว!\n⚔️ ${safe(bossName).slice(0, 100)} | เซิร์ฟ ${safe(server).slice(0, 60) || '-'}\n${last}`;
  return { username: 'BossTimmer', content };
}
export async function sendDiscord(webhook: string, msg: string | DiscordPayload) {
  const bad = checkDiscordWebhook(webhook);
  if (bad || !webhook) throw new Error(bad ?? 'ยังไม่ได้ใส่ webhook');
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 10_000);
  let res: Response;
  try {
    res = await fetch(webhook.trim(), { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(typeof msg === 'string' ? { content: msg.slice(0, 1900) } : msg), allowed_mentions: (typeof msg !== 'string' && msg.allowed_mentions) || { parse: [] } }) });
  } catch (e) {
    throw new Error((e as Error).name === 'AbortError' ? 'Discord ไม่ตอบภายใน 10 วิ (เน็ตช้า/หลุด)' : 'ต่อ Discord ไม่ได้ (เน็ตหลุด หรือส่วนขยายบล็อกโฆษณาบล็อกไว้)');
  } finally { clearTimeout(to); }
  if (res.ok) return;
  if (res.status === 404 || res.status === 401) throw new Error('Discord ไม่พบ webhook นี้ (ถูกลบ/URL ผิด) — สร้างใหม่แล้ววางอีกครั้ง');
  if (res.status === 429) throw new Error('Discord จำกัดความถี่ (429) — ส่งถี่เกินไป รอสักครู่');
  throw new Error(`Discord ตอบ ${res.status}`);
}

export const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
