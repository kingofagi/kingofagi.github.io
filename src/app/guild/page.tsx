import type { Metadata } from 'next';
import { GuildApp } from '@/components/guild/GuildApp.tsx';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';

export const metadata: Metadata = { title: 'จัดการกิลด์', description: 'ระบบกิลด์ The Portal: สมาชิก ยศ บิลด์ นัดตีบอส จัดปาร์ตี้ เช็คชื่อ แบ่งของด้วยแต้ม คลังกิลด์ — ล็อกอินด้วย Discord' };

/** ระบบกิลด์ (Supabase + ล็อกอิน Discord) — ทำงานฝั่งเบราว์เซอร์ทั้งหมด หน้า static ส่งแค่ข้อมูลเกมสำหรับประเมินบิลด์ */
export default function GuildPage() {
  const build = getBuildData();
  const plan = getPlannerData();
  const itemNames = [...new Set(build.items.map((i) => i.name))].sort();
  const jobs = [...new Set((plan.skills as { job?: string | null }[]).map((s) => s.job).filter((j): j is string => !!j))].sort();
  return <GuildApp build={build} combat={getCombatData()} plan={plan} itemNames={itemNames} jobs={jobs} />;
}
