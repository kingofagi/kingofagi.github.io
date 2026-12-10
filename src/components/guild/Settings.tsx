'use client';
/** ตั้งค่ากิลด์ (หัวหน้า/รอง): ข้อมูลกิลด์ · รหัส/ลิงก์เชิญ · webhook Discord · ลบกิลด์ (หัวหน้า) */
import { useState } from 'react';
import { copyText } from '@/lib/build-io.ts';
import { checkDiscordWebhook, sendDiscord } from '@/lib/timer-sync.ts';
import { rpc, sb, tbl } from './data.ts';
import { Panel, Section, btnDanger, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

export function Settings({ d, reload, onLeft }: TabProps & { onLeft: () => void }) {
  const g = d.guild;
  const [f, setF] = useState({ name: g.name, tag: g.tag, description: g.description, discord_invite: g.discord_invite, server: g.server, dkp_attend: String(g.dkp_attend), join_open: g.join_open });
  const [hook, setHook] = useState(d.webhook ?? '');
  const info = useRun(reload); const inv = useRun(reload); const wh = useRun(reload); const del = useRun();
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  const link = typeof location !== 'undefined' ? `${location.origin}${base}/guild/#join=${g.join_code}` : '';
  const saveInfo = () => info.run(async () => {
    if (f.discord_invite && !/^https:\/\/(discord\.gg|discord\.com\/invite)\//.test(f.discord_invite.trim())) throw new Error('ลิงก์ Discord ต้องขึ้นต้นด้วย https://discord.gg/ หรือ https://discord.com/invite/');
    await tbl(sb()!.from('guilds').update({ name: f.name.trim(), tag: f.tag.trim(), description: f.description.trim(), discord_invite: f.discord_invite.trim(), server: f.server.trim(), dkp_attend: Math.max(0, Math.min(1000, Math.round(Number(f.dkp_attend)) || 0)), join_open: f.join_open }).eq('id', g.id));
  }, 'บันทึกข้อมูลกิลด์แล้ว');
  return (
    <div className="grid grid-cols-1 gap-10 xl:grid-cols-2">
      <Section eyebrow="Profile" title="ข้อมูลกิลด์">
        <Panel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
            <label className="text-[13px] text-muted">ชื่อกิลด์<input className={`${inp} mt-1`} maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label className="text-[13px] text-muted">ตัวย่อ<input className={`${inp} mt-1 uppercase`} maxLength={6} value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })} /></label>
            <label className="text-[13px] text-muted sm:col-span-2">คำอธิบาย / เงื่อนไขรับสมาชิก<textarea className={`${inp} mt-1 min-h-28 py-2`} maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
            <label className="text-[13px] text-muted">ลิงก์เชิญเข้า Discord ของกิลด์<input className={`${inp} mt-1`} maxLength={200} placeholder="https://discord.gg/…" value={f.discord_invite} onChange={(e) => setF({ ...f, discord_invite: e.target.value })} /></label>
            <label className="text-[13px] text-muted">เซิร์ฟ<input className={`${inp} mt-1`} maxLength={40} value={f.server} onChange={(e) => setF({ ...f, server: e.target.value })} /></label>
            <label className="text-[13px] text-muted">แต้มเข้าร่วมกิจกรรม (ค่าเริ่มต้น)<input type="number" min={0} max={1000} className={`${inp} mt-1 tabular-nums`} value={f.dkp_attend} onChange={(e) => setF({ ...f, dkp_attend: e.target.value })} /></label>
            <label className="flex items-center gap-2 self-end pb-3 text-[14px] text-muted"><input type="checkbox" className="size-4 accent-white" checked={f.join_open} onChange={(e) => setF({ ...f, join_open: e.target.checked })} />เปิดรับสมาชิกด้วยรหัสเชิญ</label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><button type="button" className={btnPrimary} disabled={info.busy || f.name.trim().length < 2} onClick={saveInfo}>บันทึกข้อมูลกิลด์</button><info.Msg /></div>
        </Panel>
      </Section>

      <div className="flex flex-col gap-10">
        <Section eyebrow="Invite" title="เชิญสมาชิก">
          <Panel>
            <p className="text-[13px] text-muted">รหัสเชิญ</p>
            <p className="mt-1 font-mono text-[30px] font-bold tracking-[0.2em] text-parchment-hi">{g.join_code}</p>
            <p className="mt-2 truncate text-[13px] text-faint">{link}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className={btnPrimary} onClick={() => inv.run(async () => { if (!(await copyText(link))) throw new Error('คัดลอกไม่ได้ — กดค้างที่ลิงก์เพื่อคัดลอกเอง'); }, 'คัดลอกลิงก์เชิญแล้ว')}>คัดลอกลิงก์เชิญ</button>
              <button type="button" className={btnSecondary} disabled={inv.busy} onClick={() => confirm('สร้างรหัสใหม่? รหัส/ลิงก์เดิมจะใช้ไม่ได้ทันที') && inv.run(() => rpc('regen_join_code', { g: g.id }), 'สร้างรหัสใหม่แล้ว')}>สร้างรหัสใหม่</button>
              <inv.Msg />
            </div>
            {!g.join_open && <p className="mt-2 text-[12px] text-danger">ตอนนี้ปิดรับสมาชิกอยู่ — รหัสใช้เข้าไม่ได้</p>}
          </Panel>
        </Section>

        <Section eyebrow="Discord" title="แจ้งเตือนเข้า Discord">
          <Panel>
            <p className="text-[13px] text-muted">วาง Webhook URL ของห้องประกาศ (Discord → ตั้งค่าห้อง → Integrations → Webhooks) — ใช้ตอนสร้างนัดกิจกรรม · เห็นได้เฉพาะหัวหน้า/รอง</p>
            <input className={`${inp} mt-3 font-mono !text-[12px]`} placeholder="https://discord.com/api/webhooks/…" value={hook} onChange={(e) => setHook(e.target.value.trim())} aria-label="Discord webhook URL" />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className={btnPrimary} disabled={wh.busy} onClick={() => wh.run(async () => { const bad = checkDiscordWebhook(hook); if (bad) throw new Error(bad); await tbl(sb()!.from('guild_secrets').update({ webhook: hook }).eq('guild_id', g.id)); }, 'บันทึก webhook แล้ว')}>บันทึก webhook</button>
              <button type="button" className={btnSecondary} disabled={wh.busy || !hook} onClick={() => wh.run(() => sendDiscord(hook, { username: g.name.slice(0, 32), content: `✅ ทดสอบแจ้งเตือนจากกิลด์ ${g.name} — THE PORTAL TOOLKIT` }), 'ส่งข้อความทดสอบแล้ว')}>ส่งข้อความทดสอบ</button>
              {d.webhook && <button type="button" className={btnGhost} disabled={wh.busy} onClick={() => wh.run(async () => { await tbl(sb()!.from('guild_secrets').update({ webhook: '' }).eq('guild_id', g.id)); setHook(''); }, 'ลบ webhook แล้ว')}>ลบ webhook</button>}
              <wh.Msg />
            </div>
          </Panel>
        </Section>

        {d.me.role === 'leader' && (
          <Section eyebrow="Danger zone" title="ลบกิลด์">
            <Panel className="!border-danger/50">
              <p className="text-[13px] text-muted">ลบกิลด์ถาวร — สมาชิก ประกาศ นัด แต้ม คลัง และรายการทั้งหมดจะหายและกู้คืนไม่ได้</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={btnDanger} disabled={del.busy} onClick={() => prompt(`พิมพ์ชื่อกิลด์ "${g.name}" เพื่อยืนยันการลบถาวร`) === g.name && del.run(async () => { await rpc('delete_guild', { g: g.id }); onLeft(); })}>ลบกิลด์ถาวร</button>
                <del.Msg />
              </div>
            </Panel>
          </Section>
        )}
      </div>
    </div>
  );
}
