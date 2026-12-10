'use client';
/** M4: Boss Timer — เวลามาจากผู้เล่นรายงาน (เอาเซิร์ฟเวอร์สดออกแล้ว 2026-12-08 ตาม user) */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BossPageData } from '@/lib/data.ts';
import { buildCards, dueAlerts, formatLeft, validateReport, normServer, parseDuration, killedAtFromRemaining, type KillReport, type TimerCard } from '@/engine/timers.ts';
import { ItemIcon, setImageMap } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { LocalBackend, SupabaseBackend, checkSupabaseConfig, checkDiscordWebhook, sendDiscord, bossAlertPayload, newId, type TimerBackend } from '@/lib/timer-sync.ts';
import { Card, Segmented, Unconfirmed } from '../ui.tsx';
import { WikiCredit } from '../WikiCredit.tsx';
import { BossMini, pipSupported, useMiniWindow } from './BossMini.tsx';

interface Settings {
  mode: 'local' | 'supabase';
  sbUrl: string; sbKey: string; guild: string; reporter: string;
  notify: boolean; minutesBefore: number; discord: string;
  /** การ์ดตั้งค่ากางอยู่ไหม (ซ่อนได้ — user 2026-12-08) */
  showSettings: boolean;
}
const SKEY = 'portal-boss-settings-v1';
/** id การแจ้งเตือนที่ส่งไปแล้ว (เก็บในเครื่อง กันส่งซ้ำตอนรีโหลด/เปิดหลายแท็บ) */
const NKEY = 'portal-boss-notified-v1';
function claimAlert(id: string, now: number): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem(NKEY) || '{}');
    const m: Record<string, number> = raw && typeof raw === 'object' ? raw : {};
    if (m[id]) return false;
    for (const k of Object.keys(m)) if (!(now - m[k] < 6 * 3600_000)) delete m[k];
    m[id] = now;
    localStorage.setItem(NKEY, JSON.stringify(m));
  } catch { /* storage ใช้ไม่ได้ → ใช้แค่ set ในหน่วยความจำ */ }
  return true;
}
const DEF: Settings = { mode: 'local', sbUrl: '', sbKey: '', guild: '', reporter: '', notify: false, minutesBefore: 3, discord: '', showSettings: true };
function loadSettings(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(SKEY) || '{}');
    const o: Record<string, unknown> = v && typeof v === 'object' ? v : {};
    return Object.fromEntries(Object.keys(DEF).map((k) => [k, k in o ? o[k] : DEF[k as keyof Settings]])) as unknown as Settings;
  } catch { return DEF; }
}
const inp = 'min-h-11 w-full min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm ';
const btn = 'min-h-11 rounded-lg px-3 text-sm';
/** สีประจำเซิร์ฟ/ห้อง (ชื่อเดียวกัน = สีเดียวกันทุกครั้ง) */
const SERVER_COLORS = ['#3fd0bd', '#e9b77f', '#b49cff', '#6fb7ff', '#ff9ec7', '#9be36b', '#ffd45e', '#ff8a6b'];
function serverColor(name: string) { let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0; return SERVER_COLORS[h % SERVER_COLORS.length]; }
const toLocalInput = (t: number) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60_000); return d.toISOString().slice(0, 16); };
const timeStr = (t: number | null) => (t == null ? '—' : new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

export function BossTimer({ data }: { data: BossPageData }) {
  setImageMap(data.images);
  const [s, setS] = useState<Settings>(DEF);
  const [ready, setReady] = useState(false);
  const [reports, setReports] = useState<KillReport[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** จำนวนที่ล่าไปแล้วของการ์ดที่ถูกลบ (เก็บในเครื่องนี้) — ลบการ์ดหมดทั้งหน้า = ล้าง */
  const [archived, setArchived] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [err, setErr] = useState('');
  const [syncInfo, setSyncInfo] = useState('');
  const notified = useRef(new Set<string>());

  useEffect(() => { setS(loadSettings()); setReady(true); }, []);
  const save = (p: Partial<Settings>) => { setS((o) => { const n = { ...o, ...p }; try { localStorage.setItem(SKEY, JSON.stringify(n)); } catch { /* ignore */ } return n; }); };

  const sbErr = s.mode === 'supabase' ? checkSupabaseConfig({ url: s.sbUrl, anonKey: s.sbKey, guild: s.guild }) : null;
  const backend: TimerBackend | null = useMemo(() => {
    if (!ready) return null;
    if (s.mode === 'supabase') return sbErr ? null : new SupabaseBackend({ url: s.sbUrl, anonKey: s.sbKey, guild: s.guild });
    return new LocalBackend();
  }, [ready, s.mode, s.sbUrl, s.sbKey, s.guild, sbErr]);

  const refresh = useCallback(async () => {
    if (!backend) return;
    try { setReports(await backend.load()); setLoaded(true); setSyncInfo(`ซิงค์ล่าสุด ${new Date().toLocaleTimeString('th-TH')}`); setErr(''); }
    catch (e) { setErr(`โหลดรายงานไม่ได้: ${(e as Error).message} (เน็ตหลุด? จะลองใหม่อัตโนมัติ)`); }
  }, [backend]);
  useEffect(() => { setLoaded(false); refresh(); if (!backend) return; return backend.subscribe(refresh); }, [backend, refresh]);

  // นาฬิกา: ทุก 1 วิเฉพาะตอนแท็บมองเห็น
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => { if (!id) { setNow(Date.now()); id = setInterval(() => setNow(Date.now()), 1000); } };
    const stop = () => { if (id) { clearInterval(id); id = null; } };
    const vis = () => (document.visibilityState === 'visible' ? start() : stop());
    vis(); document.addEventListener('visibilitychange', vis);
    return () => { stop(); document.removeEventListener('visibilitychange', vis); };
  }, []);

  // ไม่ใช้เวลากลางวัน/กลางคืนในเกมแล้ว (user เอาการ์ดเวลาในเกมออก 2026-12-04) → นับตามรอบเกิดอย่างเดียว
  const cards = useMemo(() => buildCards(reports, data.bosses, now, null), [reports, data.bosses, now]);
  const covered = new Set(cards.map((c) => c.boss.name));
  // ชื่อเซิร์ฟที่เคยกรอก (ล่าสุดก่อน) — ให้เลือกซ้ำได้ไม่ต้องพิมพ์ใหม่
  const knownServers = useMemo(() => [...new Set(cards.map((c) => c.server).filter((x) => x !== 'ไม่ระบุ'))].slice(0, 30), [cards]);
  const liveKills = cards.reduce((n, c) => n + c.total, 0);
  const tallyKey = `portal-boss-tally-v1:${s.mode === 'supabase' ? `sb:${s.guild}` : 'local'}`;
  useEffect(() => { try { setArchived(Number(localStorage.getItem(tallyKey)) || 0); } catch { setArchived(0); } }, [tallyKey]);
  const saveArchived = useCallback((v: number) => { setArchived(v); try { if (v > 0) localStorage.setItem(tallyKey, String(v)); else localStorage.removeItem(tallyKey); } catch { /* ignore */ } }, [tallyKey]);
  // ไม่เหลือการ์ดเลย (โหลดเสร็จแล้ว) = ล้างผลรวมที่เก็บไว้
  useEffect(() => { if (loaded && cards.length === 0 && archived > 0) saveArchived(0); }, [loaded, cards.length, archived, saveArchived]);
  const totalKills = liveKills + archived;

  // แจ้งเตือน — เช็กทุก 5 วิ แม้แท็บอยู่เบื้องหลัง (นาฬิกาบนจอหยุดตอนซ่อนเพื่อประหยัด CPU แต่ตัวเช็กนี้ไม่หยุด)
  // ใช้ ref เก็บค่าล่าสุด จะได้ไม่ต้องสร้าง interval ใหม่ทุกวินาที
  const [discordInfo, setDiscordInfo] = useState('');
  const alertState = useRef({ reports, s, bosses: data.bosses });
  alertState.current = { reports, s, bosses: data.bosses };
  const checkAlerts = useCallback(() => {
    const { reports: rs, s: st, bosses } = alertState.current;
    const useDiscord = !!st.discord && !checkDiscordWebhook(st.discord);
    if (!st.notify && !useDiscord) return;
    const t = Date.now();
    const cs = buildCards(rs, bosses, t, null);
    for (const a of dueAlerts(cs, t, st.minutesBefore, notified.current)) {
      notified.current.add(a.id);
      if (!claimAlert(a.id, t)) continue; // แท็บอื่น/ก่อนรีโหลดส่งไปแล้ว
      const left = a.at - t;
      const countdown = left > 0 ? formatLeft(left) : 'เกิดแล้ว';
      const msg = `${a.card.boss.name} (${a.card.server}) ${left > 0 ? `จะเกิดในอีก ${countdown}` : 'ถึงเวลาเกิดแล้ว'} · ${timeStr(a.at)}`;
      if (st.notify && typeof Notification !== 'undefined' && Notification.permission === 'granted') { try { new Notification('Boss Timer', { body: msg, tag: a.id }); } catch { /* มือถือบางรุ่นต้องใช้ service worker */ } }
      if (useDiscord) sendDiscord(st.discord, bossAlertPayload(a.card.boss.name, a.card.server, left))
        .then(() => setDiscordInfo(`ส่ง Discord ล่าสุด ${new Date().toLocaleTimeString('th-TH')}: ${a.card.boss.name}`))
        .catch((e) => setErr(`ส่ง Discord ไม่ได้: ${e.message}`));
    }
  }, []);
  useEffect(() => {
    if (!ready) return;
    checkAlerts();
    const id = setInterval(checkAlerts, 5000);
    return () => clearInterval(id);
  }, [ready, checkAlerts]);
  useEffect(() => { if (ready) checkAlerts(); }, [ready, reports, s.minutesBefore, s.discord, s.notify, checkAlerts]);

  const [testing, setTesting] = useState(false);
  const testDiscord = async () => {
    if (testing) return;
    setTesting(true); setDiscordInfo('');
    try {
      // ทดสอบด้วยรูปแบบเดียวกับแจ้งเตือนจริง (บอสตัวแรก เหลือเวลา X นาที)
      await sendDiscord(s.discord, bossAlertPayload(`🧪 ทดสอบ · ${data.bosses[0]?.name ?? 'Boss'}`, s.reporter || 'test', s.minutesBefore * 60_000)); setDiscordInfo(`ส่งทดสอบสำเร็จ ${new Date().toLocaleTimeString('th-TH')} — ไปดูในห้อง Discord`); }
    catch (e) { setDiscordInfo(''); setErr(`ทดสอบ Discord ไม่ผ่าน: ${(e as Error).message}`); }
    finally { setTesting(false); }
  };
  const discordErr = checkDiscordWebhook(s.discord);

  // ฟอร์มรายงาน
  const [boss, setBoss] = useState('');
  const [server, setServer] = useState('');
  const [killedAt, setKilledAt] = useState('');
  const [remain, setRemain] = useState('');
  // แก้เวลาบนการ์ด = กรอก "เวลาที่เหลือตอนนี้" (user ขอ 2026-12-03)
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const submit = async () => {
    if (!backend || lock.current) return;
    const bossName = boss || data.bosses[0]?.name;
    let t = killedAt ? new Date(killedAt).getTime() : Date.now();
    if (remain.trim()) {
      const sec = parseDuration(remain);
      if (sec == null) { setErr('รูปแบบเวลาที่เหลือไม่ถูกต้อง เช่น 12:30 หรือ 1:05:00'); return; }
      const r = killedAtFromRemaining(Date.now(), sec, data.bosses.find((b) => b.name === bossName)?.respawnSec ?? null);
      if ('error' in r) { setErr(r.error); return; }
      t = r.killedAt;
    }
    const v = validateReport({ boss: boss || data.bosses[0]?.name, server, killedAt: t }, data.bosses, Date.now());
    if (v) { setErr(v); return; }
    lock.current = true; setBusy(true);
    try {
      await backend.add({ id: newId(), boss: boss || data.bosses[0].name, server: normServer(server), killedAt: t, reporter: s.reporter.slice(0, 40), createdAt: Date.now() });
      setKilledAt(''); setRemain(''); await refresh();
    } catch (e) { setErr(`บันทึกไม่ได้: ${(e as Error).message}`); }
    finally { lock.current = false; setBusy(false); }
  };
  const quickKill = async (c: TimerCard) => {
    if (!backend || lock.current) return;
    lock.current = true; setBusy(true);
    try { await backend.add({ id: newId(), boss: c.boss.name, server: c.server, killedAt: Date.now(), reporter: s.reporter, createdAt: Date.now() }); await refresh(); }
    catch (e) { setErr((e as Error).message); } finally { lock.current = false; setBusy(false); }
  };
  // ลบทั้งการ์ด (ทุกครั้งที่ล่าในบอส+เซิร์ฟนี้) ในครั้งเดียว — เดิมลบทีละรายการ ต้องกดหลายรอบ (user 2026-12-08)
  const mini = useMiniWindow(setErr);
  const [canPip, setCanPip] = useState(false);
  useEffect(() => setCanPip(pipSupported()), []);
  const removeCard = async (c: TimerCard) => {
    if (!backend || lock.current) return;
    if (!confirm(`ลบการ์ด ${c.boss.name} (${c.server}) ทั้งหมด ${c.total} รายการ?`)) return;
    lock.current = true; setBusy(true);
    try { await backend.removeMany(c.ids); saveArchived(archived + c.total); if (editKey === c.key) setEditKey(null); await refresh(); }
    catch (e) { setErr(`ลบไม่ได้: ${(e as Error).message}`); } finally { lock.current = false; setBusy(false); }
  };
  // ลบทีละครั้ง (กดฆ่าแล้วพลาด) — อยู่ในประวัติ
  const removeOne = async (r: KillReport) => {
    if (!backend || lock.current || !confirm(`ลบรายการ ${r.boss} (${r.server}) เวลา ${timeStr(r.killedAt)}?`)) return;
    lock.current = true; setBusy(true);
    try { await backend.update(r.id, { deleted: true }); await refresh(); } catch (e) { setErr((e as Error).message); } finally { lock.current = false; setBusy(false); }
  };
  const startEdit = (c: TimerCard) => { setEditKey(c.key); setEditVal(c.msLeft != null && c.msLeft > 0 ? formatLeft(c.msLeft) : '0:00'); };
  const saveEdit = async (c: TimerCard) => {
    if (!backend) return;
    const sec = parseDuration(editVal);
    if (sec == null) { setErr('รูปแบบเวลาที่เหลือไม่ถูกต้อง เช่น 12:30 หรือ 1:05:00'); return; }
    const r = killedAtFromRemaining(Date.now(), sec, c.boss.respawnSec);
    if ('error' in r) { setErr(r.error); return; }
    try { await backend.update(c.last.id, { killedAt: r.killedAt }); setEditKey(null); await refresh(); } catch (e) { setErr((e as Error).message); }
  };

  const askNotify = async () => {
    if (typeof Notification === 'undefined') { setErr('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน'); return; }
    const p = await Notification.requestPermission();
    save({ notify: p === 'granted' });
    if (p !== 'granted') setErr('ไม่ได้รับอนุญาตให้แจ้งเตือน — เปิดได้ในการตั้งค่าเบราว์เซอร์');
  };

  // แยกฝั่ง: รอเกิด (ซ้าย) / เกิดแล้ว (ขวา) — user ขอ 2026-12-08 ให้กดง่ายไม่ต้องเลื่อนลง
  const waiting = cards.filter((c) => c.status === 'waiting');
  const spawned = cards.filter((c) => c.status !== 'waiting');
  const [side, setSide] = useState<'waiting' | 'spawned'>('waiting');
  // แท็บสลับฝั่ง (มือถือ) ติดอยู่ใต้หัวเว็บ — หัวเว็บสูงไม่เท่ากันตามความกว้างจอ (93–135px) จึงวัดจริง
  const [hdrH, setHdrH] = useState(0);
  useEffect(() => {
    const h = document.querySelector('header');
    if (!h || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setHdrH(h.offsetHeight));
    ro.observe(h);
    return () => ro.disconnect();
  }, []);
  const renderCard = (c: TimerCard) => {
    const col = serverColor(c.server);
    const ready = c.status !== 'waiting';
    return (
      <article key={c.key} className="clip-oct min-w-0 p-[2px]" style={{ background: `linear-gradient(160deg, ${col}, var(--color-leather) 55%, ${ready ? 'var(--color-ember)' : 'var(--color-gem-deep)'})` }}>
        <div className="clip-oct flex h-full flex-col gap-3 bg-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="clip-oct-sm inline-flex min-w-0 items-center gap-2 px-3 py-1.5 font-display text-[18px] font-bold break-all sm:text-[20px]" style={{ background: `color-mix(in srgb, ${col} 22%, transparent)`, color: col }} title="เซิร์ฟ/ห้อง">
              <span className="size-2.5 shrink-0 rotate-45" style={{ background: col }} aria-hidden />{c.server}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-2">
              <span className={`clip-oct-sm px-2.5 py-1 text-xs font-semibold ${ready ? 'bg-ok text-black' : 'border border-rune text-muted'}`}>{ready ? 'น่าจะเกิดแล้ว' : 'รอเกิด'}</span>
              <button type="button" className="min-h-11 rounded-lg border border-danger/70 px-3 text-sm font-semibold text-danger hover:bg-danger-bg disabled:opacity-50" onClick={() => removeCard(c)} disabled={busy}
                aria-label={`ลบการ์ด ${c.boss.name} ${c.server}`}>ลบการ์ด</button>
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex size-[92px] flex-none items-center justify-center rounded-full p-[4px]" title={ready ? 'ถึงเวลาเกิดแล้ว' : 'ความคืบหน้ารอบเกิด'}
              style={{ background: `conic-gradient(${ready ? 'var(--color-ember)' : col} ${progress(c)}%, rgba(255,255,255,.07) 0)` }}>
              <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-card"><ItemIcon name={c.boss.name} size={64} fallback="☠" /></span>
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-[20px] leading-tight font-bold break-words text-parchment-hi">{c.boss.name}</h3>
              <p className="text-xs break-words text-muted">{c.boss.zone ?? ''}{c.boss.respawnSec != null ? ` · รอบเกิด ${Math.round(c.boss.respawnSec / 60)} นาที` : ''}</p>
              <p className="mt-1 text-sm text-parchment">ล่าแล้ว <b className="font-display text-[20px] text-gem tabular-nums">{c.total}</b> ตัว</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted">{ready ? 'เกิดมาแล้ว' : 'จะเกิดในอีก'}</p>
            <p className={`font-display text-[44px] leading-none font-bold tabular-nums sm:text-[52px] ${ready ? 'animate-pulse text-ember' : (c.msLeft ?? 0) < 3 * 60_000 ? 'text-gem-hi' : 'text-gem'}`} aria-live="off">
              {ready ? `+${formatLeft(-(c.msLeft ?? 0))}` : formatLeft(c.msLeft)}
            </p>
            <p className="mt-1 text-xs text-faint">เกิด {timeStr(c.nextSpawn)} · ฆ่าเมื่อ {timeStr(c.last.killedAt)}{c.last.reporter ? ` โดย ${c.last.reporter}` : ''}</p>
            {c.windowWarning && <p className="mt-1 text-xs text-ember">ตกช่วง{c.boss.active === 'Day' ? 'กลางคืน' : 'กลางวัน'} — น่าจะออก {timeStr(c.windowWarning.nextWindowStart)} <Unconfirmed /></p>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`${btn} col-span-2 bg-gem font-semibold text-[#071311] disabled:opacity-50`} onClick={() => quickKill(c)} disabled={busy}>ฆ่าแล้ว (เริ่มนับใหม่)</button>
            <button type="button" className={`${btn} col-span-2 border border-bronze-dim text-parchment`} onClick={() => startEdit(c)}>แก้เวลาที่เหลือ</button>
          </div>
          {editKey === c.key && (
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); saveEdit(c); }}>
              <label className="text-sm"><span className="block text-xs text-faint">เหลือเวลาเกิดตอนนี้ (นาที:วินาที)</span>
                <input autoFocus inputMode="numeric" className={`${inp} w-32`} value={editVal} onChange={(e) => setEditVal(e.target.value)} placeholder="12:30" /></label>
              <button type="submit" className={`${btn} bg-gem text-[#071311]`}>บันทึก</button>
              <button type="button" className={`${btn} text-faint`} onClick={() => setEditKey(null)}>ยกเลิก</button>
            </form>
          )}
          {c.total > 1 && (
            <details className="text-xs text-faint"><summary className="min-h-11 cursor-pointer py-2">ประวัติ ({c.total}{c.total > c.history.length ? ` · แสดง ${c.history.length} ล่าสุด` : ''})</summary>
              <ul className="divide-y divide-rune">{c.history.map((h, i) => (
                <li key={h.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 break-words">#{c.total - i} · {new Date(h.killedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })} {h.reporter && `· ${h.reporter}`}</span>
                  <button type="button" className="min-h-11 shrink-0 px-2 text-danger disabled:opacity-50" disabled={busy} onClick={() => removeOne(h)} aria-label={`ลบรายการ ${new Date(h.killedAt).toLocaleTimeString('th-TH')}`}>ลบ</button>
                </li>))}</ul>
            </details>
          )}
        </div>
      </article>
    );
  };
  const settingsSummary = [s.mode === 'local' ? 'เฉพาะเครื่องนี้' : 'กิลด์', s.notify ? 'แจ้งเตือนเปิด' : 'แจ้งเตือนปิด', s.discord && !discordErr ? 'Discord: ส่งอยู่' : 'Discord: ไม่ส่ง'];

  return (
    <div className={ready ? '' : 'opacity-60'}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[92px] lg:max-h-[calc(100dvh/var(--z,1)-116px)] lg:overflow-y-auto lg:pr-1">
      <button type="button" onClick={mini.win ? mini.close : mini.open} disabled={!mini.win && cards.length === 0}
        title={canPip ? 'หน้าต่างเล็กลอยอยู่บนสุด วางไว้มุมจอระหว่างเล่นเกมได้' : 'เบราว์เซอร์นี้เปิดเป็นป๊อปอัปเล็ก (ไม่ลอยบนสุด) — ใช้ Chrome/Edge เพื่อให้ลอยบนสุด'}
        className={`clip-hex flex min-h-12 items-center justify-center gap-2 px-6 font-semibold transition hover:brightness-115 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gem disabled:cursor-not-allowed disabled:opacity-40 ${mini.win ? 'bg-panel-2 text-gem ring-1 ring-gem' : 'bg-gem text-[#071311]'}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="15" /><rect x="12" y="11" width="7" height="6" fill="currentColor" stroke="none" /></svg>
        {mini.win ? 'ปิดจอเล็ก' : 'เปิดจอเล็ก (ลอยบนสุด)'}
      </button>
      {cards.length === 0 && !mini.win && <p className="-mt-2 text-center text-xs text-faint">รายงานการฆ่าบอสก่อน แล้วค่อยเปิดจอเล็ก</p>}
      {mini.win && <BossMini win={mini.win} reports={reports} bosses={data.bosses} minutesBefore={s.minutesBefore} busy={busy} onKill={quickKill} serverColor={serverColor} />}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="รอเกิด" v={waiting.length} tone="text-gem" />
        <Stat label="เกิดแล้ว" v={spawned.length} tone="text-ember" />
        <Stat label="ล่าแล้วรวม" v={totalKills} tone="text-parchment-hi" hint={archived > 0 ? `รวมการ์ดที่ลบ ${archived}` : undefined} />
      </div>
      <Card title="รายงานการฆ่าบอส" right={<span className="text-xs text-faint">{s.mode === 'local' ? 'เก็บในเครื่องนี้' : `กิลด์ ${s.guild}`} · {syncInfo}</span>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
          <label className="col-span-2 text-sm"><span className="text-xs text-faint">บอส</span>
            <IconSelect aria-label="บอส" value={boss || data.bosses[0]?.name || ''} onChange={setBoss}
              options={data.bosses.map((b) => ({ value: b.name, label: b.name, sub: `· ${b.category} · ${b.active === 'Always' ? 'ตลอด' : b.active === 'Day' ? 'กลางวัน' : 'กลางคืน'} · ${b.respawnSec != null ? `${b.respawnSec / 60} นาที` : 'ไม่ทราบรอบเกิด'}` }))} /></label>
          <label className="text-sm"><span className="text-xs text-faint">เซิร์ฟ/ห้อง (ชื่อผู้เล่นคนแรก)</span>
            <input className={inp} maxLength={40} value={server} onChange={(e) => setServer(e.target.value)} placeholder="ชื่อผู้เล่น" list="boss-servers" autoComplete="off" />
            <datalist id="boss-servers">{knownServers.map((x) => <option key={x} value={x} />)}</datalist></label>
          <label className="text-sm"><span className="text-xs text-faint">เหลือเวลาเกิด (นาที:วินาที)</span>
            <input className={inp} inputMode="numeric" value={remain} onChange={(e) => setRemain(e.target.value)} placeholder="เช่น 12:30" /></label>
          <label className="col-span-2 text-sm sm:col-span-4 lg:col-span-2"><span className="text-xs text-faint">เวลาฆ่า (ว่าง = ตอนนี้ · ไม่ใช้ถ้ากรอกเวลาที่เหลือ)</span>
            <input type="datetime-local" className={inp} value={killedAt} disabled={!!remain.trim()} max={toLocalInput(now + 5 * 60_000)} onChange={(e) => setKilledAt(e.target.value)} /></label>
        </div>
        <button type="button" disabled={busy || !backend} onClick={submit} className={`${btn} mt-3 w-full bg-gem font-semibold text-[#071311] disabled:opacity-50 sm:w-auto`}>{busy ? 'กำลังบันทึก…' : 'รายงานว่าฆ่าแล้ว'}</button>
        {err && <p className="mt-2 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger " role="alert">{err} <button type="button" className="underline" onClick={() => setErr('')}>ปิด</button></p>}
      </Card>
        <section className="clip-oct min-w-0 bg-panel p-5 text-parchment sm:p-6">
          <button type="button" aria-expanded={s.showSettings} aria-controls="boss-settings" onClick={() => save({ showSettings: !s.showSettings })}
            className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 text-left">
            <span className="font-display text-[20px] leading-tight font-bold text-parchment-hi sm:text-[22px]">ตั้งค่า</span>
            <span className="ml-auto inline-flex items-center gap-2 text-sm text-gem">{s.showSettings ? 'ซ่อน' : 'กางออก'}<span aria-hidden className={`inline-block transition-transform ${s.showSettings ? 'rotate-180' : ''}`}>▾</span></span>
          </button>
          {!s.showSettings && (
            <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-faint">
              {settingsSummary.map((x) => <span key={x} className="clip-oct-sm bg-panel-2 px-2 py-0.5">{x}</span>)}
              {sbErr && <span className="text-danger">ตั้งค่ากิลด์ยังไม่ครบ</span>}
            </p>
          )}
          {s.showSettings && (
          <div id="boss-settings" className="mt-3">
          <Segmented value={s.mode} onChange={(v) => save({ mode: v })} options={[{ value: 'local', label: 'เฉพาะเครื่องนี้' }, { value: 'supabase', label: 'กิลด์ (Supabase)' }]} />
          {s.mode === 'supabase' && (
            <div className="mt-3 grid gap-2">
              <input className={inp} placeholder="Supabase URL (https://xxxx.supabase.co)" value={s.sbUrl} onChange={(e) => save({ sbUrl: e.target.value.trim() })} />
              <input className={inp} placeholder="anon public key" value={s.sbKey} onChange={(e) => save({ sbKey: e.target.value.trim() })} />
              <input className={inp} placeholder="รหัสกิลด์ (แชร์เฉพาะในกิลด์)" value={s.guild} onChange={(e) => save({ guild: e.target.value.trim() })} />
              {sbErr ? <p className="text-xs text-danger">{sbErr}</p> : <p className="text-xs text-gem">ตั้งค่าครบ — ซิงค์ทุก 15 วิ ขณะเปิดหน้านี้</p>}
              <p className="text-xs text-faint">สร้างตารางด้วยไฟล์ <code>supabase/schema.sql</code> · ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น</p>
            </div>
          )}
          <label className="mt-3 block text-sm"><span className="text-xs text-faint">ชื่อผู้รายงาน</span><input className={inp} maxLength={40} value={s.reporter} onChange={(e) => save({ reporter: e.target.value })} /></label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-sm"><span className="text-xs text-faint">เตือนก่อนเกิด (นาที)</span><input type="number" min={0} max={120} className={inp} value={s.minutesBefore} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) save({ minutesBefore: Math.min(120, Math.max(0, v)) }); }} /></label>
            <div className="flex items-end"><button type="button" className={`${btn} w-full border border-bronze-dim `} onClick={s.notify ? () => save({ notify: false }) : askNotify}>{s.notify ? 'ปิดแจ้งเตือน' : 'เปิดแจ้งเตือน'}</button></div>
          </div>
          <label className="mt-2 block text-sm"><span className="text-xs text-faint">Discord webhook (ไม่บังคับ)</span>
            <span className="mt-1 flex gap-2">
              <input className={inp} type="password" autoComplete="off" spellCheck={false} placeholder="https://discord.com/api/webhooks/…" value={s.discord} onChange={(e) => save({ discord: e.target.value.trim() })} />
              <button type="button" className={`${btn} shrink-0 border border-bronze-dim disabled:opacity-50`} disabled={!s.discord || !!discordErr || testing} onClick={testDiscord}>{testing ? 'กำลังส่ง…' : 'ทดสอบส่ง'}</button>
            </span>
          </label>
          {discordErr && <p className="mt-1 text-xs break-words text-danger">{discordErr}</p>}
          {!discordErr && s.discord && <p className="mt-1 text-xs text-ok">✓ เปิดใช้แล้ว — จะส่งเข้า Discord ก่อนบอสเกิด {s.minutesBefore} นาที{discordInfo ? ` · ${discordInfo}` : ''}</p>}
          <p className="mt-1 text-xs text-faint">แจ้งเตือนทำงานตอนหน้านี้เปิดอยู่ (สลับไปแท็บ/เกมอื่นได้ แต่ห้ามปิดแท็บ) · ถ้าใช้โหมดกิลด์ ให้ใส่ webhook แค่เครื่องเดียว ไม่งั้นจะเด้งซ้ำ · ห้ามแชร์ URL webhook ให้คนนอก</p>
          </div>
          )}
        </section>
      <Card title="ยังไม่มีข้อมูล">
        {data.bosses.some((b) => !covered.has(b.name))
          ? <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">{data.bosses.filter((b) => !covered.has(b.name)).map((b) => <li key={b.name} className="flex items-center gap-2"><ItemIcon name={b.name} size={28} />{b.name}</li>)}</ul>
          : <p className="text-sm text-muted">มีข้อมูลครบทุกบอส</p>}
      </Card>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
      {cards.length === 0 ? <p className="clip-oct-sm bg-panel-2 px-4 py-3 text-sm text-muted">ยังไม่มีบอสที่จับเวลา — รายงานการฆ่าด้านบน แล้วเวลานับถอยหลังจะขึ้นตรงนี้</p> : (
        <>
          {/* มือถือ: สลับฝั่งด้วยแท็บ (จอแคบวางสองคอลัมน์ไม่พอ) · แท็บเล็ตขึ้นไป: ซ้าย/ขวาพร้อมกัน */}
          <div className="clip-oct-sm sticky z-10 flex gap-1 bg-panel-2 p-1 shadow-lg md:hidden" style={{ top: hdrH + 6 }} role="tablist" aria-label="สถานะบอส">
            <SideTab active={side === 'waiting'} onClick={() => setSide('waiting')} label="รอเกิด" n={waiting.length} tone="gem" />
            <SideTab active={side === 'spawned'} onClick={() => setSide('spawned')} label="เกิดแล้ว" n={spawned.length} tone="ember" />
          </div>
          <div className="grid items-start gap-4 min-[1360px]:grid-cols-2">
            <SideColumn hidden={side !== 'waiting'} title="รอเกิด" n={waiting.length} tone="gem" empty="ไม่มีบอสที่กำลังรอเกิด">{waiting.map(renderCard)}</SideColumn>
            <SideColumn hidden={side !== 'spawned'} title="เกิดแล้ว" n={spawned.length} tone="ember" empty="ยังไม่มีบอสที่เกิดแล้ว">{spawned.map(renderCard)}</SideColumn>
          </div>
        </>
      )}
      <WikiCredit sources={data.bosses.map((b) => b.source)} />
      </div>
      </div>
    </div>
  );
}

type Tone = 'gem' | 'ember';
const TONE = {
  gem: { on: 'bg-gem text-[#071311]', bar: 'bg-gem', text: 'text-gem' },
  ember: { on: 'bg-ember text-[#1a1208]', bar: 'bg-ember', text: 'text-ember' },
} as const;
function Stat({ label, v, tone, hint }: { label: string; v: number; tone: string; hint?: string }) {
  return (
    <div className="clip-oct-sm flex flex-col items-center bg-panel px-2 py-2.5">
      <span className={`font-display text-[26px] leading-none font-bold tabular-nums ${tone}`}>{v}</span>
      <span className="mt-1 text-[12px] text-muted">{label}</span>
      {hint && <span className="mt-0.5 text-[11px] text-faint">{hint}</span>}
    </div>
  );
}
/** % ที่ผ่านไปของรอบเกิด (ไว้วาดวงแหวนรอบรูปบอส) */
function progress(c: TimerCard): number {
  const total = (c.boss.respawnSec ?? 0) * 1000;
  if (!total || c.msLeft == null) return 0;
  return Math.max(0, Math.min(100, (1 - c.msLeft / total) * 100));
}
function SideTab({ active, onClick, label, n, tone }: { active: boolean; onClick: () => void; label: string; n: number; tone: Tone }) {
  return (
    <button type="button" role="tab" aria-selected={active} onClick={onClick}
      className={`clip-oct-sm inline-flex min-h-11 flex-1 items-center justify-center gap-2 px-3 text-sm font-semibold ${active ? TONE[tone].on : 'text-muted hover:text-gem'}`}>
      {label}<span className={`min-w-6 rounded-full px-1.5 text-xs tabular-nums ${active ? 'bg-black/20' : 'bg-panel'}`}>{n}</span>
    </button>
  );
}
function SideColumn({ hidden, title, n, tone, empty, children }: { hidden: boolean; title: string; n: number; tone: Tone; empty: string; children: React.ReactNode }) {
  return (
    <section className={`@container min-w-0 ${hidden ? 'hidden md:block' : ''}`} aria-label={title}>
      <h2 className="mb-3 hidden items-center gap-2 font-display text-[20px] font-bold text-parchment-hi md:flex">
        <span className={`h-5 w-1.5 ${TONE[tone].bar}`} aria-hidden />{title}<span className={`text-base tabular-nums ${TONE[tone].text}`}>({n})</span>
      </h2>
      {n === 0 ? <p className="clip-oct-sm bg-panel-2 px-4 py-3 text-sm text-muted">{empty}</p>
        : <div className="grid gap-3 @2xl:grid-cols-2">{children}</div>}
    </section>
  );
}