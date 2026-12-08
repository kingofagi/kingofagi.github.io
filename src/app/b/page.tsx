import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader.tsx';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';
import { SharedBuild } from '@/components/build/SharedBuild.tsx';

export const metadata: Metadata = { title: 'บิลด์ที่แชร์' };

export default function SharedPage() {
  return (
    <div>
      <PageHeader icon="build" title="บิลด์ที่แชร์มา" desc="เปิดดูบิลด์จากลิงก์ — นำเข้าเป็นบิลด์ของคุณได้" />
      <SharedBuild build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} />
    </div>
  );
}
