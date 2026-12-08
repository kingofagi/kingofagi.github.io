import type { Metadata } from 'next';
import { getBuildData, getCombatData, getPlannerData, RULE_PAGES } from '@/lib/data.ts';
import { BuildPlanner } from '@/components/build/BuildPlanner.tsx';

export const metadata: Metadata = { title: 'จัดชุดตัวละคร' };

export default function BuildPage() {
  return (
    <div>
      <BuildPlanner data={getBuildData()} combat={getCombatData()} allSkills={getPlannerData().skills.map((s) => ({ name: s.name, group: s.group, scalingStat: s.scalingStat }))} rules={RULE_PAGES} />
    </div>
  );
}
