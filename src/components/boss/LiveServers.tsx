'use client';
/**
 * การ์ด "เซิร์ฟเวอร์สด" — รายชื่อห้องจาก Roblox ผ่านตัวช่วยในเครื่อง (portal_live.py)
 * กด "บอสตาย" ที่ห้องไหน = รายงานการฆ่าบอสห้องนั้น (#8 ตัวแรกของ Job ID) · "เข้า" = เปิดเกมเข้าห้องนั้น
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TimerCard } from '@/engine/timers.ts';
import { formatLeft } from '@/engine/timers.ts';
import { PORTAL_MAPS, DEFAULT_HELPER, checkHelperUrl, fetchSnapshot, joinUrl, placeForZone, serverLabel, isLiveLabel, type LiveSnapshot } from '@/lib/live-servers.ts';
import { Card } from '../ui.tsx';
import { IconSelect } from '../IconSelect.tsx';
import { ItemIcon } from '../ItemIcon.tsx';

interface LiveSettings { on: boolean; url: string; place: number | null; boss: string }
const LKEY = 'portal-live-settings-v1';
const DEF: LiveSettings = { on: false, url: DEFAULT_HELPER, place: null, boss: '' };
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
const inp = 'min-h-11 w-full min-w-0 rounded-lg border border-bronze-dim bg-panel px-2.5 text-sm';
const btn = 'min-h-11 rounded-lg px-3 text-sm';
const PAGE = 20;

type BossLite = { name: string; zone: string | null; respawnSec: number | null };

export function LiveServers({ bosses, cards, busy, onKill, onSnapshot, colorOf }: {
  bosses: BossLite[]; cards: TimerCard[]; busy: boolean;
  onKill: (boss: string, label: string) => void; onSnapshot: (s: LiveSnapshot) => void; colorOf: (label: string) => string;
}) {
  const [st, setSt] = useState<LiveSettings>(DEF);
  const [snap, setSnap] = useState<LiveSnapshot | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(LKEY) || '{}'); setSt({ ...DEF, ...(v && typeof v === 'object' ? v : {}), on: !!v?.on }); } catch { /* ใช้ค่าเริ่มต้น */ }
  }, []);
  const save = (p: Partial<LiveSettings>) => setSt((o) => { const n = { ...o, ...p }; try { localStorage.setItem(LKEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });

  const bossName = st.boss && bosses.some((b) => b.name === st.boss) ? st.boss : bosses[0]?.name ?? '';
  const boss = bosses.find((b) => b.name === bossName);
  const place = st.place ?? placeForZone(boss?.zone) ?? PORTAL_MAPS[0].id;
  const urlErr = checkHelperUrl(st.url);
  const snapRef = useRef(onSnapshot); snapRef.current = onSnapshot;

  // ดึงข้อมูล: ทุก 15 วิ เฉพาะตอนเปิดใช้ + แท็บมองเห็น (ประหยัดเน็ต/CPU) · เปลี่ยนแมพ = ยกเลิกคำขอเก่า
  useEffect(() => {
    if (!st.on || urlErr) return;
    let alive = true, timer: ReturnType<typeof setTimeout> | null = null, ctl: AbortController | null = null;
    const run = async () => {
      if (!alive) return;
      if (document.visibilityState !== 'visible') { timer = setTimeout(run, 3000); return; }
      ctl = new AbortController(); setLoading(true);
      const to = setTimeout(() => ctl?.abort(), 30_000);
      try {
        const s = await fetchSnapshot(st.url, place, ctl.signal);
        if (!alive) return;
        setSnap(s); snapRef.current(s); setErr(s.error ? `Roblox ตอบผิดพลาด (ใช้ข้อมูลรอบก่อน): ${s.error}` : '');
      } catch (e) {
        if (alive) setErr((e as Error).name === 'AbortError' ? 'ตัวช่วยตอบช้าเกิน 30 วิ — จะลองใหม่' : (e as Error).message);
      } finally {
        clearTimeout(to); if (alive) { setLoading(false); timer = setTimeout(run, 15_000); }
      }
    };
    run();
    return () => { alive = false; ctl?.abort(); if (timer) clearTimeout(timer); };
  }, [st.on, st.url, place, urlErr]);

  // อัปเดตตัวเลข "x วิที่แล้ว" + เวลานับถอยหลังในรายการ ทุก 1 วิ (เฉพาะตอนเปิดใช้)
  useEffect(() => {
    if (!st.on) return;
    const id = setInterval(() => { if (document.visibilityState === 'visible') tick((n) => n + 1); }, 1000);
    return () => clearInterval(id);
  }, [st.on]);

  const snapForPlace = snap && snap.place === place ? snap : null;
  const rows = useMemo(() => (snapForPlace ? [...snapForPlace.servers].sort((a, b) => b.playing - a.playing) : []), [snapForPlace]);
  const timerOf = (label: string) => cards.find((c) => c.boss.name === bossName && c.server.toLowerCase() === label);
  const liveLabels = new Set(rows.map((r) => serverLabel(r.jobId)));
  // ห้องที่ยังมีตัวนับ แต่ไม่อยู่ในรายการแล้ว (ปิด/ว่าง)
  const gone = snapForPlace ? cards.filter((c) => c.boss.name === bossName && isLiveLabel(c.server) && !liveLabels.has(c.server.toLowerCase())) : [];
  const shown = showAll ? rows : rows.slice(0, PAGE);
  const players = rows.reduce((a, r) => a + r.playing, 0), free = rows.reduce((a, r) => a + Math.max(0, r.maxPlayers - r.playing), 0);
  const ago = snapForPlace ? Math.max(0, Math.round(Date.now() / 1000 - snapForPlace.fetchedAt)) : null;

  return (
    <Card title="เซิร์ฟเวอร์สด" right={st.on ? <span className="flex items-center gap-1.5 text-xs text-faint"><span className={`size-2 rounded-full ${err ? 'bg-danger' : 'bg-gem'} ${loading ? 'animate-pulse' : ''}`} />{ago != null ? `อัปเดต ${ago} วิที่แล้ว` : 'กำลังโหลด…'}</span> : null}>
      {!st.on ? (
        <div className="space-y-2 text-sm">
          <p className="text-muted">ดูรายชื่อห้องของแต่ละแมพแบบสด กด <b className="text-parchment-hi">บอสตาย</b> ที่ห้องไหนก็เริ่มนับเวลาของห้องนั้น และกด <b className="text-parchment-hi">เข้า</b> เพื่อเปิดเกมเข้าห้องนั้นตรงๆ</p>
          <ol className="list-decimal space-y-1 pl-5 text-xs text-faint">
            <li>โหลด <a className="text-gem underline" href={`${BASE}/helper/portal_live.py`} download>portal_live.py</a> (ต้องมี Python ในคอม)</li>
            <li>ดับเบิลคลิกไฟล์ หรือรัน <code>python portal_live.py</code> แล้วเปิดหน้าต่างนั้นค้างไว้</li>
            <li>กดปุ่มด้านล่าง (ถ้าเบราว์เซอร์ถามสิทธิ์ "เข้าถึงอุปกรณ์ในเครือข่าย" ให้กดอนุญาต)</li>
          </ol>
          <button type="button" className={`${btn} w-full bg-gem font-semibold text-[#071311] sm:w-auto`} onClick={() => { setErr(''); save({ on: true }); }}>เชื่อมต่อตัวช่วย</button>
          <p className="text-[11px] text-faint">ใช้ได้บนคอมที่รันตัวช่วยเท่านั้น · ใช้ API สาธารณะของ Roblox ไม่ยุ่งกับตัวเกม · เว็บเรียก Roblox ตรงไม่ได้เพราะ Roblox ไม่เปิดให้ (CORS)</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <label className="text-sm"><span className="text-xs text-faint">แมพ</span>
              <select className={inp} value={place} onChange={(e) => { save({ place: Number(e.target.value) }); setShowAll(false); }}>
                {PORTAL_MAPS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select></label>
            <label className="text-sm"><span className="text-xs text-faint">บอสที่จับเวลา</span>
              <IconSelect aria-label="บอสที่จับเวลา" value={bossName} onChange={(v) => { const b = bosses.find((x) => x.name === v); save({ boss: v, place: placeForZone(b?.zone) ?? st.place }); }}
                options={bosses.map((b) => ({ value: b.name, label: b.name, sub: b.zone ? `· ${b.zone}` : undefined }))} /></label>
            <div className="col-span-2 flex items-end sm:col-span-1"><button type="button" className={`${btn} w-full border border-bronze-dim text-parchment`} onClick={() => { save({ on: false }); setSnap(null); }}>หยุด</button></div>
          </div>
          {boss?.zone && placeForZone(boss.zone) !== place && <p className="text-xs text-ember">{bossName} อยู่แมพ {boss.zone} — แมพที่เลือกไม่ตรง</p>}
          {err && <p className="rounded-lg bg-danger-bg px-3 py-2 text-xs break-words text-danger" role="alert">{err}</p>}

          {snapForPlace && (
            <dl className="grid grid-cols-3 gap-2 text-center">
              <Stat k="ห้อง" v={rows.length} /><Stat k="ผู้เล่นรวม" v={players} /><Stat k="ที่ว่าง" v={free} />
            </dl>
          )}

          <ul className="space-y-2">
            {shown.map((r, i) => {
              const label = serverLabel(r.jobId), t = timerOf(label), col = colorOf(label);
              const full = r.playing >= r.maxPlayers && r.maxPlayers > 0, pct = r.maxPlayers ? Math.round((r.playing / r.maxPlayers) * 100) : 0;
              return (
                <li key={r.jobId} className="clip-oct-sm flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 bg-panel-2 px-3 py-2">
                  <span className="w-6 shrink-0 text-xs text-faint tabular-nums">{i + 1}</span>
                  <span className="min-w-0 font-display text-[16px] font-bold" style={{ color: col }} title={r.jobId}>{label}</span>
                  <span className="flex min-w-0 items-center gap-1.5 text-sm tabular-nums">
                    {r.playing}/{r.maxPlayers}
                    <span className="h-1.5 w-14 overflow-hidden rounded bg-panel"><span className={`block h-full ${full ? 'bg-danger' : 'bg-[#6fb7ff]'}`} style={{ width: `${pct}%` }} /></span>
                  </span>
                  <span className="text-xs text-faint tabular-nums">ping {r.ping ?? '–'}</span>
                  <span className="min-w-0 flex-1 text-right text-sm tabular-nums">{t ? <TimerText c={t} /> : <span className="text-faint">–</span>}</span>
                  <span className="flex w-full gap-2 sm:w-auto">
                    <button type="button" disabled={busy} className={`${btn} flex-1 bg-gem font-semibold text-[#071311] disabled:opacity-50 sm:flex-none`} onClick={() => onKill(bossName, label)}>{t ? 'ตายอีกรอบ' : 'บอสตาย'}</button>
                    {full ? <span className={`${btn} flex flex-1 items-center justify-center text-faint sm:min-w-16 sm:flex-none`}>เต็ม</span>
                      : <a className={`${btn} flex flex-1 items-center justify-center border border-gem text-gem sm:min-w-16 sm:flex-none`} href={joinUrl(place, r.jobId)}>เข้า</a>}
                  </span>
                </li>
              );
            })}
            {gone.map((c) => (
              <li key={c.key} className="clip-oct-sm flex flex-wrap items-center gap-3 bg-panel-2 px-3 py-2 opacity-60">
                <span className="font-display text-[16px] font-bold" style={{ color: colorOf(c.server) }}>{c.server}</span>
                <span className="text-xs text-faint">ห้องปิด/ไม่อยู่ในรายการแล้ว</span>
                <span className="flex-1 text-right text-sm tabular-nums"><TimerText c={c} /></span>
              </li>
            ))}
            {snapForPlace && rows.length === 0 && <li className="text-sm text-faint">ตอนนี้ไม่มีห้องสาธารณะในแมพนี้</li>}
            {!snapForPlace && !err && <li className="text-sm text-faint">กำลังโหลดรายชื่อห้อง…</li>}
          </ul>
          {rows.length > PAGE && <button type="button" className={`${btn} w-full border border-bronze-dim text-parchment`} onClick={() => setShowAll((v) => !v)}>{showAll ? 'แสดงแค่ 20 ห้อง' : `แสดงทั้งหมด ${rows.length} ห้อง`}</button>}
          <p className="text-[11px] text-faint">ไม่รวมเซิร์ฟส่วนตัว · ping = เฉลี่ยของผู้เล่นในห้อง ไม่ใช่ของคุณ · ชื่อห้องบนการ์ด = #8 ตัวแรกของ Job ID</p>
        </div>
      )}
    </Card>
  );
}

function TimerText({ c }: { c: TimerCard }) {
  const left = c.nextSpawn != null ? c.nextSpawn - Date.now() : null;
  if (left == null) return <span className="text-faint">ไม่ทราบรอบเกิด</span>;
  return left > 0
    ? <span className={left < 3 * 60_000 ? 'font-semibold text-gem-hi' : 'text-gem'}>{formatLeft(left)}</span>
    : <span className="font-semibold text-ember">เกิดแล้ว +{formatLeft(-left)}</span>;
}
function Stat({ k, v }: { k: string; v: number }) {
  return <div className="clip-oct-sm bg-panel-2 px-2 py-1.5"><dt className="text-[11px] text-muted">{k}</dt><dd className="font-display text-lg font-bold tabular-nums text-parchment-hi">{v.toLocaleString('th-TH')}</dd></div>;
}
