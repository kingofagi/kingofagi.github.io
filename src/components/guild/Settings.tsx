'use client';
/** ตั้งค่ากิลด์ (หัวหน้า/รอง): ข้อมูลกิลด์ · รหัส/ลิงก์เชิญ · webhook Discord · ลบกิลด์ (หัวหน้า) */
import { useState } from 'react';
import { copyText } from '@/lib/build-io.ts';
import { checkDiscordWebhook, sendDiscord } from '@/lib/timer-sync.ts';
import { CHARACTERS, artIcon, charArt, emblem as siteEmblem, sceneArt, type ArtIcon, type SceneId } from '@/lib/art.ts';
import { ROOMS, rpc, sb, tbl, type DiscordRole, type RoomId } from './data.ts';
import { GuildMark, Panel, Section, btnDanger, btnGhost, btnPrimary, btnSecondary, inp, useRun, type TabProps } from './parts.tsx';

const BUCKET = 'guild-emblems';
const SCENES: SceneId[] = ['portal', 'camp', 'harbor', 'castle', 'treasure', 'grove'];
const ICONS: ArtIcon[] = ['guild', 'character', 'pvp', 'dungeon', 'monster', 'trophy', 'vip', 'gems', 'class', 'skill', 'craft', 'party'];
const abs = (u: string) => (u.startsWith('http') ? u : `${location.origin}${u}`);

/** ย่อ/ครอปรูปเป็นสี่เหลี่ยมจัตุรัส 256px (webp) ก่อนอัปโหลด */
async function squareWebp(file: File): Promise<Blob> {
  if (!/^image\//.test(file.type)) throw new Error('เลือกไฟล์รูปภาพ (PNG / JPG / WEBP)');
  if (file.size > 8 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 8 MB');
  const bmp = await createImageBitmap(file);
  const S = 256, k = Math.min(bmp.width, bmp.height);
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  cv.getContext('2d')!.drawImage(bmp, (bmp.width - k) / 2, (bmp.height - k) / 2, k, k, 0, 0, S, S);
  const b = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/webp', 0.88));
  if (!b) throw new Error('แปลงรูปไม่สำเร็จ');
  return b;
}

function EmblemEditor({ d, reload }: Pick<TabProps, 'd' | 'reload'>) {
  const g = d.guild;
  const { busy, run, Msg } = useRun(reload);
  const ownPath = (u: string) => { const m = new RegExp(`/storage/v1/object/public/${BUCKET}/(.+)$`).exec(u); return m ? decodeURIComponent(m[1]) : null; };
  const setEmblem = (url: string) => run(async () => {
    const old = ownPath(g.emblem);
    await tbl(sb()!.from('guilds').update({ emblem: url }).eq('id', g.id));
    if (old && old !== ownPath(url)) await sb()!.storage.from(BUCKET).remove([old]); // ลบรูปเก่าที่อัปโหลดไว้ (ถ้าไม่สำเร็จก็ไม่เป็นไร)
  }, url ? 'เปลี่ยนรูปกิลด์แล้ว' : 'เอารูปออกแล้ว');
  const upload = (file: File) => run(async () => {
    const blob = await squareWebp(file);
    const path = `${g.id}/emblem-${Date.now()}.webp`;
    const { error } = await sb()!.storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
    if (error) throw new Error(/bucket|not found/i.test(error.message) ? 'ยังไม่ได้สร้างที่เก็บรูป — รันไฟล์ guild.sql เวอร์ชันล่าสุดใน Supabase อีกครั้ง' : error.message);
    const url = sb()!.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const old = ownPath(g.emblem);
    await tbl(sb()!.from('guilds').update({ emblem: url }).eq('id', g.id));
    if (old) await sb()!.storage.from(BUCKET).remove([old]);
  }, 'อัปโหลดรูปกิลด์แล้ว');
  const presets = [abs(siteEmblem(256)), ...CHARACTERS.map((c) => abs(charArt(c.id, 400))), ...SCENES.map((x) => abs(sceneArt(x))), ...ICONS.map((x) => abs(artIcon(x)))];
  return (
    <Section eyebrow="Emblem" title="รูปโปรไฟล์กิลด์">
      <Panel>
        <div className="flex flex-wrap items-center gap-5">
          <GuildMark g={g} size={96} />
          <div className="flex flex-col gap-2">
            <label className={`${btnPrimary} cursor-pointer ${busy ? 'pointer-events-none opacity-40' : ''}`}>
              อัปโหลดรูปจากเครื่อง
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
            </label>
            {g.emblem && <button type="button" className={btnGhost} disabled={busy} onClick={() => setEmblem('')}>เอารูปออก (ใช้ตัวย่อแทน)</button>}
            <p className="text-[12px] text-faint">รูปจะถูกครอปเป็นสี่เหลี่ยมจัตุรัส 256×256 อัตโนมัติ</p>
          </div>
        </div>
        <p className="mt-5 mb-2 text-[13px] text-muted">หรือเลือกจากภาพของเว็บ</p>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-10" role="group" aria-label="ภาพสำเร็จรูป">
          {presets.map((u) => (
            <button key={u} type="button" disabled={busy} aria-pressed={g.emblem === u} onClick={() => setEmblem(u)}
              className={`aspect-square overflow-hidden border-2 ${g.emblem === u ? 'border-parchment-hi' : 'border-transparent opacity-80 hover:opacity-100'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" loading="lazy" className="h-full w-full bg-panel object-cover" />
            </button>
          ))}
        </div>
        <div className="mt-3"><Msg /></div>
      </Panel>
    </Section>
  );
}

/** ห้อง Discord หลายห้อง: แต่ละห้องใส่ webhook ของตัวเอง · ระบบส่งจากฐานข้อมูลอัตโนมัติ (ตอนสร้างนัด/โพสต์หาตี้/ลงของที่ต้องการ) */
function WebhooksEditor({ d, reload }: Pick<TabProps, 'd' | 'reload'>) {
  const g = d.guild;
  const [w, setW] = useState<Record<RoomId, string>>(() => Object.fromEntries(ROOMS.map((r) => [r.id, d.webhooks?.[r.id] ?? ''])) as Record<RoomId, string>);
  const save = useRun(reload); const test = useRun();
  const doSave = () => save.run(async () => {
    for (const r of ROOMS) { const bad = w[r.id] ? checkDiscordWebhook(w[r.id]) : null; if (bad) throw new Error(`ห้อง ${r.label}: ${bad}`); }
    const clean = Object.fromEntries(ROOMS.filter((r) => w[r.id]).map((r) => [r.id, w[r.id].trim()]));
    await tbl(sb()!.from('guild_secrets').update({ webhooks: clean, webhook: clean.events ?? '' }).eq('guild_id', g.id));
  }, 'บันทึกห้อง Discord แล้ว');
  return (
    <Section eyebrow="Discord" title="ห้องแจ้งเตือนใน Discord">
      <Panel>
        <p className="text-[13px] text-muted">แต่ละห้องใส่ Webhook URL ของห้องนั้น (Discord → ตั้งค่าห้อง → การเชื่อมต่อ → Webhooks → New Webhook → Copy Webhook URL) · ระบบส่งให้อัตโนมัติเมื่อมีนัด/โพสต์หาตี้/ลงของ · เห็นได้เฉพาะหัวหน้า/รอง</p>
        <ul className="mt-4 flex flex-col gap-4">
          {ROOMS.map((r) => (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-2"><span className="text-[14px] font-semibold text-parchment-hi">{r.label}</span><span className="text-[12px] text-faint">{r.desc}</span></div>
              <div className="mt-1 grid grid-cols-[1fr_auto] gap-2">
                <input className={`${inp} font-mono !text-[12px]`} placeholder="https://discord.com/api/webhooks/…" value={w[r.id]} onChange={(e) => setW({ ...w, [r.id]: e.target.value.trim() })} aria-label={`Webhook ห้อง ${r.label}`} />
                <button type="button" className={btnSecondary} disabled={test.busy || !w[r.id]} onClick={() => test.run(() => sendDiscord(w[r.id], { username: g.name.slice(0, 32), avatar_url: g.emblem || undefined, embeds: [{ color: 0xff2d55, title: `✅ ทดสอบห้อง: ${r.label}`, description: `${r.desc}\nข้อความจากกิลด์ ${g.name} — THE PORTAL TOOLKIT` }] }), `ส่งทดสอบห้อง ${r.label} แล้ว`)}>ทดสอบ</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className={btnPrimary} disabled={save.busy} onClick={doSave}>บันทึกห้อง Discord</button>
          <save.Msg /><test.Msg />
        </div>
        <p className="mt-3 text-[12px] text-faint">ห้องนัดที่ว่าง (หาตี้ตีบอส/อะบิส) จะส่งเข้าห้องประกาศแทน · ห้องแลกของว่าง = ใช้ห้องหาของ · ห้องหาของ/ขายว่าง = ไม่แจ้ง</p>
      </Panel>
    </Section>
  );
}

function RolesEditor({ d, reload }: Pick<TabProps, 'd' | 'reload'>) {
  const [rows, setRows] = useState<DiscordRole[]>(() => (d.guild.discord_roles?.length ? d.guild.discord_roles : [{ id: '', name: '' }]));
  const { busy, run, Msg } = useRun(reload);
  const save = () => run(async () => {
    const clean = rows.map((r) => ({ id: r.id.trim().replace(/[<@&>]/g, ''), name: r.name.trim().replace(/^@/, '') })).filter((r) => r.id || r.name);
    const bad = clean.find((r) => !/^\d{17,20}$/.test(r.id) || !r.name);
    if (bad) throw new Error(`role "${bad.name || bad.id}" ต้องมีชื่อ และ Role ID เป็นตัวเลข 17–20 หลัก`);
    await tbl(sb()!.from('guilds').update({ discord_roles: clean.slice(0, 25) }).eq('id', d.guild.id));
    setRows(clean.length ? clean : [{ id: '', name: '' }]);
  }, 'บันทึก role แล้ว');
  return (
    <Section eyebrow="Discord roles" title="role ที่แท็กได้ตอนสร้างนัด">
      <Panel>
        <p className="text-[13px] text-muted">หา Role ID: Discord → ตั้งค่าผู้ใช้ → ขั้นสูง → เปิด <b className="text-parchment-hi">โหมดนักพัฒนา</b> → ตั้งค่าเซิร์ฟเวอร์ → บทบาท → คลิกขวาที่ role → <b className="text-parchment-hi">คัดลอก ID บทบาท</b></p>
        <ul className="mt-4 flex flex-col gap-2">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_1.3fr_auto] gap-2">
              <input className={inp} placeholder="ชื่อ เช่น Raider" maxLength={40} value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} aria-label="ชื่อ role" />
              <input className={`${inp} font-mono`} placeholder="Role ID" maxLength={30} inputMode="numeric" value={r.id} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, id: e.target.value } : x)))} aria-label="Role ID" />
              <button type="button" className={btnGhost} onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [{ id: '', name: '' }])} aria-label="ลบแถว">✕</button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={btnSecondary} disabled={rows.length >= 25} onClick={() => setRows([...rows, { id: '', name: '' }])}>เพิ่ม role</button>
          <button type="button" className={btnPrimary} disabled={busy} onClick={save}>บันทึก role</button>
          <Msg />
        </div>
        <p className="mt-3 text-[12px] text-faint">ถ้าแท็กแล้วไม่เด้งแจ้งเตือน: ตั้งค่า role นั้นใน Discord ให้เปิด &quot;อนุญาตให้ทุกคน @mention บทบาทนี้&quot;</p>
      </Panel>
    </Section>
  );
}

export function Settings({ d, reload, onLeft }: TabProps & { onLeft: () => void }) {
  const g = d.guild;
  const [f, setF] = useState({ name: g.name, tag: g.tag, description: g.description, discord_invite: g.discord_invite, server: g.server, dkp_attend: String(g.dkp_attend), join_open: g.join_open });
  const info = useRun(reload); const inv = useRun(reload); const del = useRun();
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  const link = typeof location !== 'undefined' ? `${location.origin}${base}/guild/#join=${g.join_code}` : '';
  const saveInfo = () => info.run(async () => {
    if (f.discord_invite && !/^https:\/\/(discord\.gg|discord\.com\/invite)\//.test(f.discord_invite.trim())) throw new Error('ลิงก์ Discord ต้องขึ้นต้นด้วย https://discord.gg/ หรือ https://discord.com/invite/');
    await tbl(sb()!.from('guilds').update({ name: f.name.trim(), tag: f.tag.trim(), description: f.description.trim(), discord_invite: f.discord_invite.trim(), server: f.server.trim(), dkp_attend: Math.max(0, Math.min(1000, Math.round(Number(f.dkp_attend)) || 0)), join_open: f.join_open }).eq('id', g.id));
  }, 'บันทึกข้อมูลกิลด์แล้ว');
  return (
    <div className="grid grid-cols-1 gap-10 xl:grid-cols-2">
      <div className="flex flex-col gap-10">
      <EmblemEditor d={d} reload={reload} />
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
      </div>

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

        <WebhooksEditor d={d} reload={reload} />

        <RolesEditor d={d} reload={reload} />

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
