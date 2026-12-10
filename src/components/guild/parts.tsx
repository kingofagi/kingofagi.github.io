'use client';
/** ชิ้นส่วนเล็กที่ใช้ร่วมกันในหน้ากิลด์ (ดีไซน์มินิมอล ดำ/ขาว ขอบคม) */
import { useState, type ReactNode } from 'react';
import type { GuildData, Member } from '@/lib/guild-api.ts';
import type { GuildProps } from './GuildApp.tsx';

export interface TabProps { d: GuildData; reload: () => Promise<void>; props: GuildProps }

export const inp = 'min-h-11 w-full border border-rune bg-obsidian px-3 text-[14px] text-parchment-hi placeholder:text-faint focus:border-parchment-hi focus:outline-none';
export const sel = `${inp} pr-8`;
export const btnPrimary = 'inline-flex min-h-11 items-center justify-center gap-2 bg-parchment-hi px-5 text-[14px] font-semibold text-black transition hover:bg-[#d6d6d6] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gem';
export const btnSecondary = 'inline-flex min-h-11 items-center justify-center gap-2 border border-parchment-hi/70 px-4 text-[14px] font-medium text-parchment-hi transition hover:bg-white/10 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-gem';
export const btnGhost = 'inline-flex min-h-10 items-center justify-center gap-1.5 px-2.5 text-[13px] text-muted transition hover:text-parchment-hi disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-gem';
export const btnDanger = 'inline-flex min-h-10 items-center justify-center gap-1.5 border border-danger/70 px-3 text-[13px] text-danger transition hover:bg-danger-bg disabled:opacity-40';

export function Section({ eyebrow, title, right, children, className = '' }: { eyebrow?: string; title: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 ${className}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-bronze-dim pb-3">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow flex items-center gap-2 text-faint" lang="en"><span aria-hidden className="h-3 w-[3px] bg-signal" />{eyebrow}</p>}
          <h2 className="mt-1 font-display text-[20px] leading-tight font-bold tracking-tight text-parchment-hi sm:text-[22px]">{title}</h2>
        </div>
        {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`border border-bronze-dim bg-panel p-4 sm:p-5 ${className}`}>{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-rune px-4 py-6 text-center text-[14px] text-faint">{children}</p>;
}

export function Avatar({ m, size = 32 }: { m: Pick<Member, 'avatar' | 'name'> | undefined; size?: number }) {
  const [bad, setBad] = useState(false);
  if (!m?.avatar || bad) return <span aria-hidden className="inline-flex shrink-0 items-center justify-center bg-panel-2 text-[12px] font-bold text-muted" style={{ width: size, height: size }}>{(m?.name || '?').slice(0, 1).toUpperCase()}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={m.avatar} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBad(true)} className="shrink-0 object-cover" style={{ width: size, height: size }} />;
}

export function Who({ d, id, size = 24, sub }: { d: GuildData; id: string | null; size?: number; sub?: ReactNode }) {
  const m = d.members.find((x) => x.user_id === id);
  return (
    <span className="inline-flex min-w-0 items-center gap-2 text-[14px]">
      <Avatar m={m} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-parchment-hi">{m?.name || 'อดีตสมาชิก'}</span>
        {sub && <span className="block truncate text-[12px] text-faint">{sub}</span>}
      </span>
    </span>
  );
}

export function RoleBadge({ role }: { role: Member['role'] }) {
  const cls = role === 'leader' ? 'bg-parchment-hi text-black' : role === 'officer' ? 'border border-parchment-hi/70 text-parchment-hi' : 'border border-rune text-faint';
  return <span className={`inline-flex h-6 items-center px-2 text-[12px] font-semibold ${cls}`}>{role === 'leader' ? 'หัวหน้า' : role === 'officer' ? 'รองหัวหน้า' : 'สมาชิก'}</span>;
}

/** รันงาน async พร้อมสถานะกำลังทำ/ข้อความผิดพลาด/สำเร็จ */
export function useRun(after?: () => void | Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (fn: () => Promise<unknown>, okText = '') => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); await after?.(); return true; }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); return false; }
    finally { setBusy(false); }
  };
  const Msg = () => (msg ? <p role={msg.ok ? 'status' : 'alert'} className={`text-[13px] ${msg.ok ? 'text-muted' : 'text-danger'}`}>{msg.ok ? '✓ ' : ''}{msg.text}</p> : null);
  return { busy, run, Msg, setMsg };
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0 border-l-2 border-bronze-dim pl-3">
      <p className="text-[12px] text-faint">{label}</p>
      <p className="font-display text-[26px] leading-tight font-bold text-parchment-hi tabular-nums">{value}</p>
      {sub && <p className="text-[12px] text-faint">{sub}</p>}
    </div>
  );
}

/** datalist ชื่อไอเท็มจากวิกิ (พิมพ์ชื่ออื่นเองได้) */
export function ItemList({ id, names }: { id: string; names: string[] }) {
  return <datalist id={id}>{names.map((n) => <option key={n} value={n} />)}</datalist>;
}

/** รูปโปรไฟล์กิลด์ (ไม่มีรูป = ตัวย่อบนพื้นขาว) */
export function GuildMark({ g, size = 64 }: { g: Pick<GuildData['guild'], 'emblem' | 'tag' | 'name'>; size?: number }) {
  const [bad, setBad] = useState(false);
  if (g.emblem && !bad)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={g.emblem} alt="" width={size} height={size} onError={() => setBad(true)} className="shrink-0 bg-panel object-cover" style={{ width: size, height: size }} />;
  return <span className="flex shrink-0 items-center justify-center bg-parchment-hi font-display font-extrabold tracking-tight text-black" style={{ width: size, height: size, fontSize: size * 0.27 }} lang="en">{(g.tag || g.name).slice(0, 4).toUpperCase()}</span>;
}

/** ปุ่มคัดลอกค่าเล็กๆ (เช่น Discord ID / UserID) */
export function CopyBtn({ value, label }: { value: string; label: string }) {
  const [ok, setOk] = useState(false);
  if (!value) return null;
  return (
    <button type="button" title={`คัดลอก ${label}`} aria-label={`คัดลอก ${label}`} className="inline-flex items-center gap-1 font-mono text-[12px] text-faint hover:text-parchment-hi"
      onClick={async () => { try { await navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1200); } catch { /* ignore */ } }}>
      {value}<span aria-hidden>{ok ? '✓' : '⧉'}</span>
    </button>
  );
}
