import type { Metadata } from 'next';
import { getToolsData } from '@/lib/data.ts';
import { Tools } from '@/components/tools/Tools.tsx';

export const metadata: Metadata = { title: 'เครื่องมืออื่นๆ' };

export default function ToolsPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">เครื่องมืออื่นๆ</h1>
      <Tools data={getToolsData()} />
    </div>
  );
}
