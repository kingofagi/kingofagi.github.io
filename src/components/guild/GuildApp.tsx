'use client';
/**
 * ระบบกิลด์: ล็อกอินด้วย Discord (Supabase Auth) → สร้าง/เข้ากิลด์ด้วยรหัสเชิญ → เมนูจัดการกิลด์ 8 แท็บ
 * สิทธิ์: หัวหน้า > รองหัวหน้า > สมาชิก (ตรวจจริงที่ฐานข้อมูล — supabase/guild.sql)
 */
import { useCallback, useEffect, useState } from 'react';
import { sceneArt } from '@/lib/art.ts';
import { supabaseReady } from '@/lib/supabase.ts';
import { ROLE_TH, isOfficer, myGuilds, rpc, signInDiscord, signOut, useGuildData, useSession, type MyGuild } from '@/lib/guild-api.ts';
import type { BuildPageData, CombatData, PlannerData } from '@/lib/data.ts';
import { setImageMap } from '../ItemIcon.tsx';
import { Tabs, useHashTab } from '../Tabs.tsx';
import { Panel, btnGhost, btnPrimary, btnSecondary, inp, useRun } from './parts.tsx';
import { Overview } from './Overview.tsx';
import { Members } from './Members.tsx';
import { Events } from './Events.tsx';
import { LootTab } from './Loot.tsx';
import { Bank } from './Bank.tsx';
import { Wishes } from './Wishes.tsx';
import { Ranking } from './Ranking.tsx';
import { Settings } from './Settings.tsx';

export interface GuildProps { build: BuildPageData; combat: CombatData; plan: PlannerData; itemNames: string[]; jobs: string[] }
const ACTIVE_KEY = 'portal-guild-active-v1';

const DiscordMark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.5 0L8.7 3a19.6 19.6 0 0 0-4.9 1.5C.7 9.1-.2 13.6.2 18a19.8 19.8 0 0 0 6 3l1.3-2.1a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.7 19.7 0 0 0 6-3c.5-5.1-.8-9.6-3.5-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" /></svg>
);

/** ภาพหัวหน้าแบบโชว์รูม (ใช้ตอนยังไม่ล็อกอิน/ยังไม่มีกิลด์) */
function Hero({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative isolate -mx-3 -mt-4 overflow-hidden sm:-mx-5 lg:-mx-10 lg:-mt-8">
      <div className="relative h-[52vw] max-h-[380px] min-h-[220px] lg:h-[560px] lg:max-h-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sceneArt('camp')} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-[50%_40%] lg:left-auto lg:w-[60%]" />
        <div aria-hidden className="absolute inset-0 hidden lg:block" style={{ background: 'linear-gradient(90deg, #000 40%, rgba(0,0,0,.7) 50%, rgba(0,0,0,0) 72%)' }} />
        <div aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 50%, #000 100%)' }} />
      </div>
      <div className="relative px-4 sm:px-6 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[54%] lg:flex-col lg:justify-center lg:px-10">{children}</div>
    </section>
  );
}

function NotConfigured() {
  return (
    <div className="flex flex-col gap-10">
      <Hero>
        <p className="eyebrow text-faint" lang="en">Guild</p>
        <h1 className="mt-3 font-display text-[40px] leading-[0.95] font-extrabold tracking-tight text-parchment-hi sm:text-[60px]">จัดการกิลด์</h1>
        <p className="mt-4 max-w-[48ch] text-[15px] text-muted">ระบบกิลด์ยังไม่ได้เชื่อมฐานข้อมูล — ผู้ดูแลเว็บต้องตั้งค่า Supabase และการล็อกอินด้วย Discord ก่อน (ดูขั้นตอนใน <code>docs/GUILD-SETUP.md</code>)</p>
      </Hero>
    </div>
  );
}

function SignIn() {
  const { busy, run, Msg } = useRun();
  return (
    <div className="flex flex-col gap-12">
      <Hero>
        <p className="eyebrow text-faint" lang="en">Guild · Sign in with Discord</p>
        <h1 className="mt-3 font-display text-[40px] leading-[0.95] font-extrabold tracking-tight text-parchment-hi sm:text-[60px]">จัดการกิลด์</h1>
        <p className="mt-4 max-w-[48ch] text-[15px] text-muted sm:text-[16px]">สมาชิก ยศ บิลด์ นัดตีบอส จัดปาร์ตี้ เช็คชื่อ แบ่งของด้วยแต้ม คลังกิลด์ และรายการของที่ต้องการ — ข้อมูลชุดเดียวกันทั้งกิลด์</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy} onClick={() => run(signInDiscord)} className={`${btnPrimary} !min-h-12 !px-7`}><DiscordMark />เข้าสู่ระบบด้วย Discord</button>
        </div>
        <div className="mt-3"><Msg /></div>
        <p className="mt-4 max-w-[52ch] text-[12px] text-faint">เว็บขอแค่ชื่อ รูปโปรไฟล์ และอีเมลของบัญชี Discord (ระบบล็อกอินต้องใช้ ไม่แสดงให้ใครเห็น) — ไม่เห็นข้อความหรือเซิร์ฟเวอร์ของคุณ</p>
      </Hero>
      <ul className="grid grid-cols-1 gap-px bg-bronze-dim sm:grid-cols-2 xl:grid-cols-4">
        {[['01', 'จัดการสมาชิก', 'ยศ อาชีพ เลเวล บิลด์ของแต่ละคน'], ['02', 'นัดกิจกรรม', 'ตอบรับ จัดปาร์ตี้ เช็คชื่อ แจ้ง Discord'], ['03', 'แบ่งของ', 'แต้ม DKP ทอยเต๋า หรือตามคิว'], ['04', 'จัดการคลัง', 'ฝาก/เบิกของ พร้อมประวัติ']].map(([n, t, d]) => (
          <li key={n} className="bg-obsidian p-5"><p className="text-[13px] font-semibold text-faint tabular-nums" lang="en">{n}</p><p className="mt-2 text-[17px] font-bold text-parchment-hi">{t}</p><p className="mt-1 text-[13px] text-muted">{d}</p></li>
        ))}
      </ul>
    </div>
  );
}

function CreateOrJoin({ onDone, hasOther, onCancel }: { onDone: (gid: string) => void; hasOther: boolean; onCancel: () => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [server, setServer] = useState('');
  const j = useRun(); const c = useRun();
  useEffect(() => { const m = /join=([a-f0-9]{6,20})/i.exec(location.hash); if (m) setCode(m[1].toLowerCase()); }, []);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-bronze-dim pb-5">
        <div>
          <p className="eyebrow text-faint" lang="en">Guild</p>
          <h1 className="mt-1 font-display text-[30px] font-bold tracking-tight text-parchment-hi sm:text-[38px]">เข้าร่วมหรือสร้างกิลด์</h1>
        </div>
        <div className="flex gap-2">
          {hasOther && <button type="button" className={btnSecondary} onClick={onCancel}>กลับไปกิลด์ของฉัน</button>}
          <button type="button" className={btnGhost} onClick={() => signOut()}>ออกจากระบบ</button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <p className="text-[13px] font-semibold text-faint tabular-nums" lang="en">01</p>
          <h2 className="mt-1 text-[20px] font-bold text-parchment-hi">เข้ากิลด์ด้วยรหัสเชิญ</h2>
          <p className="mt-1 text-[13px] text-muted">ขอรหัสเชิญหรือลิงก์เชิญจากหัวหน้า/รองหัวหน้ากิลด์</p>
          <form className="mt-4 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); j.run(async () => onDone(await rpc<string>('join_guild', { p_code: code.trim() }))); }}>
            <label className="text-[13px] text-muted">รหัสเชิญ<input className={`${inp} mt-1 font-mono tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="เช่น 3fa9c0b21e" required minLength={6} maxLength={20} /></label>
            <button type="submit" disabled={j.busy || code.trim().length < 6} className={btnPrimary}>เข้าร่วมกิลด์</button>
            <j.Msg />
          </form>
        </Panel>
        <Panel>
          <p className="text-[13px] font-semibold text-faint tabular-nums" lang="en">02</p>
          <h2 className="mt-1 text-[20px] font-bold text-parchment-hi">สร้างกิลด์ใหม่</h2>
          <p className="mt-1 text-[13px] text-muted">คุณจะเป็นหัวหน้ากิลด์ แล้วแชร์รหัสเชิญให้สมาชิก</p>
          <form className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]" onSubmit={(e) => { e.preventDefault(); c.run(async () => onDone(await rpc<string>('create_guild', { p_name: name.trim(), p_tag: tag.trim(), p_server: server.trim() }))); }}>
            <label className="text-[13px] text-muted">ชื่อกิลด์<input className={`${inp} mt-1`} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} /></label>
            <label className="text-[13px] text-muted">ตัวย่อ<input className={`${inp} mt-1 uppercase`} value={tag} onChange={(e) => setTag(e.target.value)} maxLength={6} placeholder="ไม่บังคับ" /></label>
            <label className="text-[13px] text-muted sm:col-span-2">เซิร์ฟเวอร์ที่เล่น<input className={`${inp} mt-1`} value={server} onChange={(e) => setServer(e.target.value)} maxLength={40} placeholder="ไม่บังคับ" /></label>
            <button type="submit" disabled={c.busy || name.trim().length < 2} className={`${btnPrimary} sm:col-span-2`}>สร้างกิลด์</button>
            <div className="sm:col-span-2"><c.Msg /></div>
          </form>
        </Panel>
      </div>
    </div>
  );
}

const TAB_IDS = ['overview', 'members', 'events', 'loot', 'bank', 'wishes', 'ranking', 'settings'] as const;
type TabId = (typeof TAB_IDS)[number];

function GuildView({ uid, gid, mine, onSwitch, onNew, onLeft, props }: { uid: string; gid: string; mine: MyGuild[]; onSwitch: (g: string) => void; onNew: () => void; onLeft: () => void; props: GuildProps }) {
  const { data: d, err, loading, reload } = useGuildData(gid, uid);
  const [tab, setTab] = useHashTab<TabId>(TAB_IDS, 'overview');
  if (err && !d) return <Panel><p className="text-danger">{err}</p><div className="mt-3 flex gap-2"><button className={btnSecondary} onClick={reload}>ลองใหม่</button><button className={btnGhost} onClick={onLeft}>เลือกกิลด์อื่น</button></div></Panel>;
  if (!d) return <p className="py-16 text-center text-faint">กำลังโหลดข้อมูลกิลด์…</p>;
  const off = isOfficer(d.me);
  const upcoming = d.events.filter((e) => !e.closed && Date.parse(e.starts_at) > Date.now() - 3 * 3600_000).length;
  const tabs = [
    { id: 'overview' as const, label: 'ดูภาพรวม' },
    { id: 'members' as const, label: 'จัดการสมาชิก', badge: d.members.length },
    { id: 'events' as const, label: 'นัดกิจกรรม', badge: upcoming || '' },
    { id: 'loot' as const, label: 'แบ่งของ' },
    { id: 'bank' as const, label: 'จัดการคลัง' },
    { id: 'wishes' as const, label: 'ลงของที่ต้องการ', badge: d.wishes.filter((w) => !w.done).length || '' },
    { id: 'ranking' as const, label: 'ดูอันดับ' },
    ...(off ? [{ id: 'settings' as const, label: 'ตั้งค่ากิลด์' }] : []),
  ];
  const cur = tab === 'settings' && !off ? 'overview' : tab;
  const common = { d, reload, props };
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-4 border-b border-bronze-dim pb-5">
        <div className="flex min-w-0 flex-1 basis-full items-center gap-4 sm:basis-auto">
          <span className="flex size-14 shrink-0 items-center justify-center bg-parchment-hi font-display text-[17px] font-extrabold tracking-tight text-black sm:size-16" lang="en">{(d.guild.tag || d.guild.name).slice(0, 4).toUpperCase()}</span>
          <div className="min-w-0">
            <p className="eyebrow flex items-center gap-2 text-faint" lang="en"><span aria-hidden className="h-3 w-[3px] bg-signal" />Guild{d.guild.server ? ` · ${d.guild.server}` : ''}</p>
            <h1 className="truncate font-display text-[28px] leading-tight font-bold tracking-tight text-parchment-hi sm:text-[36px]">{d.guild.name}</h1>
            <p className="text-[13px] text-muted">คุณเป็น<b className="font-semibold text-parchment-hi"> {ROLE_TH[d.me.role]}</b> · สมาชิก {d.members.length} คน{loading ? ' · กำลังอัปเดต…' : ''}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mine.length > 1 && (
            <label className="flex items-center gap-2 text-[13px] text-muted"><span className="sr-only">สลับกิลด์</span>
              <select className={`${inp} !min-h-10 !w-auto`} value={gid} onChange={(e) => onSwitch(e.target.value)}>
                {mine.map((m) => <option key={m.guild_id} value={m.guild_id}>{m.name}</option>)}
              </select>
            </label>
          )}
          <button type="button" className={btnGhost} onClick={onNew}>เข้า/สร้างกิลด์อื่น</button>
          <button type="button" className={btnGhost} onClick={() => signOut()}>ออกจากระบบ</button>
        </div>
      </header>
      <Tabs tabs={tabs} value={cur} onChange={setTab} label="เมนูกิลด์" />
      <div className="motion-safe:animate-[page-in_.25s_ease-out]" key={cur}>
        {cur === 'overview' && <Overview {...common} go={setTab} />}
        {cur === 'members' && <Members {...common} onLeft={onLeft} />}
        {cur === 'events' && <Events {...common} />}
        {cur === 'loot' && <LootTab {...common} />}
        {cur === 'bank' && <Bank {...common} />}
        {cur === 'wishes' && <Wishes {...common} />}
        {cur === 'ranking' && <Ranking {...common} />}
        {cur === 'settings' && off && <Settings {...common} onLeft={onLeft} />}
      </div>
    </div>
  );
}

function Signed({ uid, props }: { uid: string; props: GuildProps }) {
  const [mine, setMine] = useState<MyGuild[] | null>(null);
  const [gid, setGid] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(async (prefer?: string) => {
    try {
      const list = await myGuilds(uid); setMine(list); setErr('');
      let saved: string | null = null; try { saved = localStorage.getItem(ACTIVE_KEY); } catch { /* ignore */ }
      const pick = [prefer, saved].find((x) => x && list.some((m) => m.guild_id === x)) ?? list[0]?.guild_id ?? null;
      setGid(pick); if (pick) try { localStorage.setItem(ACTIVE_KEY, pick); } catch { /* ignore */ }
    } catch (e) { setErr((e as Error).message); }
  }, [uid]);
  useEffect(() => { load(); }, [load]);
  if (err) return <Panel><p className="text-danger">{err}</p><button className={`${btnSecondary} mt-3`} onClick={() => load()}>ลองใหม่</button></Panel>;
  if (!mine) return <p className="py-16 text-center text-faint">กำลังโหลด…</p>;
  if (!gid || adding) return <CreateOrJoin hasOther={!!gid} onCancel={() => setAdding(false)} onDone={(g) => { setAdding(false); history.replaceState(null, '', location.pathname); load(g); }} />;
  return <GuildView key={gid} uid={uid} gid={gid} mine={mine} props={props}
    onSwitch={(g) => { setGid(g); try { localStorage.setItem(ACTIVE_KEY, g); } catch { /* ignore */ } }}
    onNew={() => setAdding(true)} onLeft={() => { try { localStorage.removeItem(ACTIVE_KEY); } catch { /* ignore */ } load(); }} />;
}

export function GuildApp(props: GuildProps) {
  setImageMap(props.build.images);
  const { session, ready } = useSession();
  if (!supabaseReady()) return <NotConfigured />;
  if (!ready) return <p className="py-16 text-center text-faint">กำลังตรวจสอบการเข้าสู่ระบบ…</p>;
  if (!session) return <SignIn />;
  return <Signed uid={session.user.id} props={props} />;
}

