import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader.tsx';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';
import { CompareBuilds } from '@/components/build/CompareBuilds.tsx';

export const metadata: Metadata = { title: 'เทียบบิลด์' };

export default function ComparePage() {
  return (
    <div>
      <PageHeader icon="compare" title="เทียบบิลด์" desc="เลือก 2–3 บิลด์จากคลัง วางข้างกัน เทียบ DPS ต่อบอส TTK และสเตตัส" />
      <CompareBuilds build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} />
    </div>
  );
}
