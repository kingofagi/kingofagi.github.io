/**
 * Discord bot ของ Boss Timer — /killed /timers /next
 * ตั้งค่าผ่านตัวแปรแวดล้อม (ห้ามใส่โทเคนในโค้ด):
 *   DISCORD_TOKEN, DISCORD_APP_ID, DISCORD_GUILD_ID (เซิร์ฟเวอร์ Discord ที่จะลงคำสั่ง),
 *   SUPABASE_URL, SUPABASE_ANON_KEY, GUILD_CODE (รหัสกิลด์เดียวกับหน้าเว็บ)
 * รัน: cd bot && npm start   (ลงคำสั่งอย่างเดียว: npm run register)
 */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Client, Events, GatewayIntentBits, REST, Routes, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import type { BossInfo } from '../../src/engine/timers.ts';
import { buildReport, killedReply, nextReply, parseKillTime, timersReply } from './core.ts';
import { makeStore } from './store.ts';

const env = (k: string) => { const v = process.env[k]; if (!v) { console.error(`ขาดตัวแปร ${k} — ดู bot/README.md`); process.exit(1); } return v; };
const TOKEN = env('DISCORD_TOKEN'), APP_ID = env('DISCORD_APP_ID'), GUILD_ID = env('DISCORD_GUILD_ID');
const store = makeStore({ url: env('SUPABASE_URL'), anonKey: env('SUPABASE_ANON_KEY'), guild: env('GUILD_CODE') });

// มินิบอสจาก /data (ชุดเดียวกับหน้าเว็บ)
const monsters = JSON.parse(readFileSync(new URL('../../data/monsters.json', import.meta.url), 'utf8')).items as any[];
const bosses: BossInfo[] = monsters.filter((m) => m.category === 'MiniBoss').map((m) => ({ name: m.name, respawnSec: m.respawnSec, active: m.active, zone: m.zone, category: m.category }));
const bossChoices = bosses.slice(0, 25).map((b) => ({ name: b.name, value: b.name }));

const commands = [
  new SlashCommandBuilder().setName('killed').setDescription('บันทึกว่าฆ่ามินิบอสแล้ว')
    .addStringOption((o) => o.setName('boss').setDescription('บอส').setRequired(true).addChoices(...bossChoices))
    .addStringOption((o) => o.setName('server').setDescription('เซิร์ฟ/ห้อง').setMaxLength(40))
    .addStringOption((o) => o.setName('time').setDescription('ว่าง=ตอนนี้ · HH:MM · "เหลือ 12:30"').setMaxLength(20)),
  new SlashCommandBuilder().setName('timers').setDescription('ดูตัวจับเวลามินิบอสทั้งหมด'),
  new SlashCommandBuilder().setName('next').setDescription('มินิบอสตัวนี้เกิดเมื่อไหร่')
    .addStringOption((o) => o.setName('boss').setDescription('บอส').setRequired(true).addChoices(...bossChoices)),
].map((c) => c.toJSON());

await new REST({ version: '10' }).setToken(TOKEN).put(Routes.applicationGuildCommands(APP_ID, GUILD_ID), { body: commands });
console.log(`ลงคำสั่ง ${commands.length} คำสั่งแล้ว`);
if (process.argv.includes('--register-only')) process.exit(0);

// กันสแปม: คนเดียวรายงานได้ 1 ครั้ง / 10 วินาที
const lastReport = new Map<string, number>();

async function handle(i: ChatInputCommandInteraction) {
  const now = Date.now();
  if (i.commandName === 'killed') {
    const last = lastReport.get(i.user.id) ?? 0;
    if (now - last < 10_000) return i.reply({ content: 'รายงานถี่เกินไป รอสักครู่', ephemeral: true });
    const boss = bosses.find((b) => b.name === i.options.getString('boss', true));
    if (!boss) return i.reply({ content: 'ไม่รู้จักบอสนี้', ephemeral: true });
    const t = parseKillTime(i.options.getString('time'), now, boss.respawnSec);
    if ('error' in t) return i.reply({ content: t.error, ephemeral: true });
    const server = i.options.getString('server') ?? 'ไม่ระบุ';
    const r = buildReport(randomUUID(), boss, server, t.killedAt, i.user.username, now, bosses);
    if ('error' in r) return i.reply({ content: r.error, ephemeral: true });
    await i.deferReply();
    await store.add(r);
    lastReport.set(i.user.id, now);
    return i.editReply(killedReply(boss, server, t.killedAt));
  }
  if (i.commandName === 'timers') { await i.deferReply(); return i.editReply(timersReply(await store.load(), bosses, now)); }
  if (i.commandName === 'next') { await i.deferReply(); return i.editReply(nextReply(i.options.getString('boss', true), await store.load(), bosses, now)); }
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.on(Events.InteractionCreate, async (i) => {
  if (!i.isChatInputCommand()) return;
  try { await handle(i); } catch (e) {
    console.error(e);
    const msg = `เกิดข้อผิดพลาด: ${(e as Error).message}`.slice(0, 1900);
    if (i.deferred || i.replied) await i.editReply(msg).catch(() => {}); else await i.reply({ content: msg, ephemeral: true }).catch(() => {});
  }
});
client.once(Events.ClientReady, (c) => console.log(`bot พร้อม: ${c.user.tag}`));
await client.login(TOKEN);
