import type { Metadata } from 'next';
import { getCombatData, RULE_PAGES } from '@/lib/data.ts';
import { FarmTable } from '@/components/FarmTable.tsx';
import { t } from '@/i18n/th.ts';

export const metadata: Metadata = { title: t.farm.title };

export default function FarmPage() {
  return <FarmTable data={getCombatData()} rules={RULE_PAGES} />;
}
