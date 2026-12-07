import type { Metadata } from 'next';
import { getBossData } from '@/lib/data.ts';
import { BossTimer } from '@/components/boss/BossTimer.tsx';

export const metadata: Metadata = { title: 'จับเวลาบอส' };

export default function BossPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">จับเวลาบอส</h1>
      <p className="text-sm text-muted ">บอสเกิดแยกตามเซิร์ฟ — เวลาบอสมาจากผู้เล่นรายงานเอง (เกมไม่บอกเวลาบอส) · รายชื่อห้องสดดึงจาก API สาธารณะของ Roblox</p>
      <BossTimer data={getBossData()} />
    </div>
  );
}
