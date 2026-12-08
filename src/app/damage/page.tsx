import type { Metadata } from 'next';
import { Redirect } from '@/components/Redirect.tsx';

export const metadata: Metadata = { title: 'คำนวณดาเมจ (ย้ายแล้ว)' };

/** รวมเข้าหน้าจัดชุดตัวละครแล้ว (user ขอ 2026-12-08) */
export default function DamagePage() {
  return <Redirect to="/build/#damage" label="หน้าจัดชุดตัวละคร" />;
}
