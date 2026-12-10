import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader.tsx';
import { getToolsData } from '@/lib/data.ts';
import { Tools } from '@/components/tools/Tools.tsx';

export const metadata: Metadata = { title: 'เครื่องมืออื่นๆ' };

export default function ToolsPage() {
  return (
    <div>
      <PageHeader icon="tools" title="เครื่องมืออื่นๆ" desc="คราฟของ (ต้องทำกี่ชิ้น), ดรอป/กาชา, ความเร็วเดิน, ฟาร์มพืช, หลอมแร่, ไฟฟ้า, ขุดแร่ — ค่าที่กรอกจำไว้ในเครื่อง" />
      <Tools data={getToolsData()} />
    </div>
  );
}
