import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader.tsx';
import { getBuildData, getCombatData, getGearData, getPlannerData } from '@/lib/data.ts';
import { GearPlanner } from '@/components/gear/GearPlanner.tsx';

export const metadata: Metadata = { title: 'ตีบวก & หิน' };

export default function GearPage() {
  return (
    <div>
      <PageHeader icon="gear" title="ตีบวก & หิน" desc="จำลองตีบวก, Transmute, Identify และเลือกหิน — คิด DPS จากบิลด์ในหน้าจัดชุดตัวละคร" />
      <GearPlanner build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} gear={getGearData()} />
    </div>
  );
}
