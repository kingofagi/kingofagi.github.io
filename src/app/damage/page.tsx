import type { Metadata } from 'next';
import { getBuildData, getCombatData, RULE_PAGES } from '@/lib/data.ts';
import { DamageCalc } from '@/components/DamageCalc.tsx';
import { t } from '@/i18n/th.ts';

export const metadata: Metadata = { title: t.site.damage };

export default function DamagePage() {
  const data = getCombatData();
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">{t.site.damage}</h1>
      <DamageCalc data={data} build={getBuildData()} rules={RULE_PAGES} />
    </div>
  );
}
