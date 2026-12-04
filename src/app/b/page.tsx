import type { Metadata } from 'next';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';
import { SharedBuild } from '@/components/build/SharedBuild.tsx';

export const metadata: Metadata = { title: 'Build ที่แชร์' };

export default function SharedPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Build ที่แชร์มา</h1>
      <SharedBuild build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} />
    </div>
  );
}
