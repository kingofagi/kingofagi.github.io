import type { Metadata } from 'next';
import { getBuildData, getCombatData, getGearData, getPlannerData } from '@/lib/data.ts';
import { GearPlanner } from '@/components/gear/GearPlanner.tsx';

export const metadata: Metadata = { title: 'ตีบวก & หิน' };

export default function GearPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">ตีบวก & หิน</h1>
      <GearPlanner build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} gear={getGearData()} />
    </div>
  );
}
