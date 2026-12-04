import type { Metadata } from 'next';
import { getBuildData, getCombatData, getPlannerData } from '@/lib/data.ts';
import { CompareBuilds } from '@/components/build/CompareBuilds.tsx';

export const metadata: Metadata = { title: 'เทียบ build' };

export default function ComparePage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">เทียบ build</h1>
      <CompareBuilds build={getBuildData()} combat={getCombatData()} plan={getPlannerData()} />
    </div>
  );
}
