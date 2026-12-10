import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader.tsx';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';
import { COMPARE_MAX_BUILDS, COMPARE_MIN_BUILDS } from '@/lib/limits.ts';
import { CompareBuilds } from '@/components/build/CompareBuilds.tsx';

export const metadata: Metadata = { title: 'เทียบบิลด์' };

export default function ComparePage() {
  return (
    <div>
      <PageHeader icon="compare" title="เทียบบิลด์" desc={`เลือก ${COMPARE_MIN_BUILDS}–${COMPARE_MAX_BUILDS} บิลด์จากคลัง วางข้างกัน เทสดาเมจกับมอนที่เลือก ดูมอนแนะนำให้ฟาร์ม เทียบ DPS ต่อบอส และสเตตัส`} />
      <CompareBuilds build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} />
    </div>
  );
}
