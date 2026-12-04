import type { Metadata } from 'next';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';
import { Planner } from '@/components/planner/Planner.tsx';

export const metadata: Metadata = { title: 'แจกแต้ม & สกิล' };

export default function PlannerPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">แจกแต้ม & สกิล</h1>
      <Planner build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} />
    </div>
  );
}
