import type { Metadata } from 'next';
import { getBossData } from '@/lib/data.ts';
import { BossTimer } from '@/components/boss/BossTimer.tsx';

export const metadata: Metadata = { title: 'จับเวลาบอส' };

export default function BossPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">จับเวลาบอส</h1>
      <p className="text-sm text-muted ">บอสเกิดแยกตามเซิร์ฟ และเกมไม่มี API — เวลาทั้งหมดมาจากผู้เล่นรายงานเอง</p>
      <BossTimer data={getBossData()} />
    </div>
  );
}
