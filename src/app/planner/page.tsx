import type { Metadata } from 'next';
import { Redirect } from '@/components/Redirect.tsx';

export const metadata: Metadata = { title: 'แจกแต้ม & สกิล (ย้ายแล้ว)' };

/** เอาเมนูออก — แจกแต้ม/สกิลอยู่ในหน้าจัดชุดตัวละคร (user ขอ 2026-12-08) */
export default function PlannerPage() {
  return <Redirect to="/build/#skills" label="หน้าจัดชุดตัวละคร" />;
}
