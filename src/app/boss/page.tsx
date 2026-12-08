import type { Metadata } from 'next';
import { getBossData } from '@/lib/data.ts';
import { PageHeader } from '@/components/PageHeader.tsx';
import { BossTimer } from '@/components/boss/BossTimer.tsx';

export const metadata: Metadata = { title: 'จับเวลาบอส' };

export default function BossPage() {
  return (
    <div>
      <PageHeader icon="boss" title="จับเวลาบอส" desc="บอสเกิดแยกตามเซิร์ฟ — เวลาบอสมาจากผู้เล่นรายงานเอง (เกมไม่บอกเวลาบอส)" />
      <BossTimer data={getBossData()} />
    </div>
  );
}
