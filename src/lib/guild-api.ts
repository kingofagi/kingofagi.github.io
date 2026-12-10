'use client';
/** ข้อมูลกิลด์จาก Supabase (ตาราง/ฟังก์ชันใน supabase/guild.sql) */
import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb, errText } from './supabase.ts';

export type Role = 'leader' | 'officer' | 'member';
export interface DiscordRole { id: string; name: string }
export interface Guild { id: string; emblem: string; discord_roles: DiscordRole[]; name: string; tag: string; description: string; discord_invite: string; server: string; join_code: string; join_open: boolean; dkp_attend: number; created_at: string }
export interface Member { guild_id: string; user_id: string; role: Role; name: string; discord: string; discord_name: string; discord_id: string; game_uid: string; avatar: string; job: string; race: string; level: number; build_name: string; build_code: string; note: string; joined_at: string; last_active: string }
export interface Post { id: string; guild_id: string; author: string | null; kind: 'news' | 'rule'; title: string; body: string; pinned: boolean; created_at: string }
export type EventKind = 'boss' | 'abyss' | 'dungeon' | 'raid' | 'other';
export interface GEvent { id: string; guild_id: string; kind: EventKind; title: string; boss: string; server: string; starts_at: string; note: string; points: number | null; mentions: string[]; image: string; announce: boolean; closed: boolean; created_by: string | null; created_at: string }
export type PartyRole = 'tank' | 'dps' | 'heal' | 'support';
export interface Rsvp { event_id: string; user_id: string; status: 'yes' | 'maybe' | 'no'; role: PartyRole; party: number | null; attended: boolean }
export type LootMethod = 'dkp' | 'roll' | 'queue' | 'assign';
export interface Loot { id: string; item: string; to_user: string; event_id: string | null; method: LootMethod; cost: number; note: string; created_by: string | null; created_at: string }
export interface PointLog { id: string; user_id: string; delta: number; reason: string; event_id: string | null; loot_id: string | null; created_at: string }
export interface BankItem { item: string; qty: number; updated_at: string }
export interface BankLog { id: string; item: string; delta: number; user_id: string | null; note: string; created_at: string }
export type WishKind = 'buy' | 'sell' | 'trade';
export interface Wish { id: string; user_id: string; kind: WishKind; item: string; qty: number; note: string; done: boolean; created_at: string }

export interface GuildData {
  guild: Guild; me: Member; members: Member[]; posts: Post[]; events: GEvent[]; rsvps: Rsvp[];
  loot: Loot[]; points: PointLog[]; bank: BankItem[]; bankLogs: BankLog[]; wishes: Wish[]; webhooks: Partial<Record<RoomId, string>> | null;
}

export const ROLE_TH: Record<Role, string> = { leader: 'หัวหน้า', officer: 'รองหัวหน้า', member: 'สมาชิก' };
export const PROLE_TH: Record<PartyRole, string> = { tank: 'แทงก์', dps: 'ดาเมจ', heal: 'ฮีล', support: 'ซัพพอร์ต' };
export const EKIND_TH: Record<EventKind, string> = { boss: 'ตีบอส', abyss: 'ลงอะบิส', dungeon: 'ลงดันเจี้ยน', raid: 'เรด', other: 'อื่นๆ' };
/** ห้อง Discord (webhook) แต่ละห้อง — ส่งจากฐานข้อมูล (supabase/guild.sql: events_notify / wishes_notify) */
export const ROOMS = [
  { id: 'events', label: 'ประกาศ / นัดทั่วไป', desc: 'นัดเรด ดันเจี้ยน และกิจกรรมอื่น · ห้องสำรองของห้องนัดที่ยังไม่ได้ตั้ง' },
  { id: 'boss', label: 'หาตี้ตีบอส', desc: 'นัด/โพสต์หาตี้ประเภทตีบอส' },
  { id: 'abyss', label: 'หาตี้ลงอะบิส', desc: 'นัด/โพสต์หาตี้ประเภทลงอะบิส' },
  { id: 'buy', label: 'หาของ (ต้องการซื้อ)', desc: 'สมาชิกลงของที่ตามหา' },
  { id: 'sell', label: 'ขายไอเท็ม', desc: 'สมาชิกลงของที่อยากขาย' },
  { id: 'trade', label: 'แลกของ', desc: 'ว่าง = ใช้ห้องหาของ' },
] as const;
export type RoomId = (typeof ROOMS)[number]['id'];
export const roomOfEvent = (k: EventKind): RoomId => (k === 'boss' ? 'boss' : k === 'abyss' ? 'abyss' : 'events');
export const LOOT_TH: Record<LootMethod, string> = { dkp: 'ใช้แต้ม', roll: 'ทอยเต๋า', queue: 'ตามคิว', assign: 'หัวหน้ามอบ' };
export const WISH_TH: Record<WishKind, string> = { buy: 'ต้องการซื้อ', sell: 'ต้องการขาย', trade: 'ต้องการแลก' };
export const isOfficer = (m: Member | null | undefined) => m?.role === 'leader' || m?.role === 'officer';

/* ---------------- ล็อกอิน ---------------- */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const c = sb();
    if (!c) { setReady(true); return; }
    c.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = c.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, ready };
}
export async function signInDiscord() {
  const c = sb(); if (!c) return;
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  await c.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: `${location.origin}${base}/guild/`, scopes: 'identify' } });
}
export async function signOut() { await sb()?.auth.signOut(); }

/* ---------------- กิลด์ที่ฉันอยู่ ---------------- */
export interface MyGuild { guild_id: string; role: Role; name: string; tag: string }
export async function myGuilds(uid: string): Promise<MyGuild[]> {
  const c = sb()!;
  const { data: ms, error } = await c.from('guild_members').select('guild_id, role').eq('user_id', uid);
  if (error) throw new Error(errText(error));
  if (!ms?.length) return [];
  const { data: gs, error: e2 } = await c.from('guilds').select('id, name, tag').in('id', ms.map((m) => m.guild_id));
  if (e2) throw new Error(errText(e2));
  return ms.map((m) => { const g = gs?.find((x) => x.id === m.guild_id); return { guild_id: m.guild_id, role: m.role as Role, name: g?.name ?? '?', tag: g?.tag ?? '' }; });
}

/** เรียก RPC แล้วโยนข้อความภาษาไทยเมื่อผิดพลาด */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb()!.rpc(fn, args);
  if (error) throw new Error(errText(error));
  return data as T;
}
/** เขียนตารางตรง (สิทธิ์ตาม RLS) */
export async function tbl<T = unknown>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(errText(error));
  return data;
}

async function loadAll(gid: string, uid: string): Promise<GuildData> {
  const c = sb()!;
  const q = <T,>(p: PromiseLike<{ data: T | null; error: unknown }>) => p.then(({ data, error }) => { if (error) throw new Error(errText(error)); return (data ?? []) as T; });
  const since = new Date(Date.now() - 120 * 86400_000).toISOString();
  const [guilds, members, posts, events, loot, points, bank, bankLogs, wishes] = await Promise.all([
    q<Guild[]>(c.from('guilds').select('*').eq('id', gid).limit(1)),
    q<Member[]>(c.from('guild_members').select('*').eq('guild_id', gid)),
    q<Post[]>(c.from('guild_posts').select('*').eq('guild_id', gid).order('created_at', { ascending: false }).limit(100)),
    q<GEvent[]>(c.from('guild_events').select('*').eq('guild_id', gid).gte('starts_at', since).order('starts_at', { ascending: false }).limit(200)),
    q<Loot[]>(c.from('loot_logs').select('*').eq('guild_id', gid).order('created_at', { ascending: false }).limit(500)),
    q<PointLog[]>(c.from('point_logs').select('id, user_id, delta, reason, event_id, loot_id, created_at').eq('guild_id', gid).order('created_at', { ascending: false }).limit(5000)),
    q<BankItem[]>(c.from('bank_items').select('item, qty, updated_at').eq('guild_id', gid).order('item')),
    q<BankLog[]>(c.from('bank_logs').select('*').eq('guild_id', gid).order('created_at', { ascending: false }).limit(200)),
    q<Wish[]>(c.from('guild_wishes').select('*').eq('guild_id', gid).order('created_at', { ascending: false }).limit(500)),
  ]);
  const guild = guilds[0];
  const me = members.find((m) => m.user_id === uid);
  if (!guild || !me) throw new Error('ไม่ได้เป็นสมาชิกกิลด์นี้แล้ว');
  const rsvps = events.length ? await q<Rsvp[]>(c.from('event_rsvps').select('event_id, user_id, status, role, party, attended').in('event_id', events.map((e) => e.id))) : [];
  let webhooks: GuildData['webhooks'] = null;
  if (isOfficer(me)) {
    const s = await q<{ webhook: string; webhooks: Record<string, string> | null }[]>(c.from('guild_secrets').select('webhook, webhooks').eq('guild_id', gid));
    webhooks = { ...(s[0]?.webhook ? { events: s[0].webhook } : {}), ...(s[0]?.webhooks ?? {}) };
  }
  return { guild, me, members, posts, events, rsvps, loot, points, bank, bankLogs, wishes, webhooks };
}

/** โหลดข้อมูลกิลด์ทั้งหมด + โหลดใหม่ทุก 30 วิ/ตอนกลับมาที่แท็บ */
export function useGuildData(gid: string | null, uid: string | null) {
  const [data, setData] = useState<GuildData | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!gid || !uid) return;
    setLoading(true);
    try { setData(await loadAll(gid, uid)); setErr(''); } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  }, [gid, uid]);
  useEffect(() => {
    setData(null);
    if (!gid || !uid) return;
    reload();
    rpc('touch_guild', { g: gid }).catch(() => {});
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 30_000);
    const onVis = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [gid, uid, reload]);
  return { data, err, loading, reload };
}

/** แต้มคงเหลือของแต่ละคน */
export function pointsByUser(points: PointLog[]) {
  const m = new Map<string, number>();
  for (const p of points) m.set(p.user_id, (m.get(p.user_id) ?? 0) + p.delta);
  return m;
}
/** จำนวนครั้งที่เข้าร่วม (เช็คชื่อแล้ว) */
export function attendByUser(rsvps: Rsvp[]) {
  const m = new Map<string, number>();
  for (const r of rsvps) if (r.attended) m.set(r.user_id, (m.get(r.user_id) ?? 0) + 1);
  return m;
}
export const fmtDate = (iso: string, withTime = true) =>
  new Date(iso).toLocaleString('th-TH', withTime ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: '2-digit' });
/** 'yyyy-MM-ddTHH:mm' ตามเวลาเครื่อง สำหรับ input datetime-local */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function daysAgo(iso: string) { return Math.floor((Date.now() - Date.parse(iso)) / 86400_000); }

/** URL ห้องที่จะใช้จริง (ห้องว่าง → ห้องประกาศ ยกเว้นห้องของที่ต้องการ: แลกของ → หาของ) — ใช้แสดงผลฝั่งหัวหน้า/รอง */
export function hookOf(w: GuildData['webhooks'], room: RoomId): string {
  if (!w) return '';
  if (w[room]) return w[room]!;
  if (room === 'trade') return w.buy ?? '';
  if (room === 'buy' || room === 'sell') return '';
  return w.events ?? '';
}
