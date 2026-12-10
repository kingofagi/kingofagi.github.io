/** หัวหน้าแบบโชว์รูม: ไอคอนภาพวาดของหน้า + ป้ายเล็ก + ชื่อหน้าตัวหนาใหญ่ + คำอธิบาย · ปุ่มด้านขวา (ขึ้นบรรทัดใหม่บนจอแคบ) */
import type { ReactNode } from 'react';
import type { IconName } from './shell/icons.tsx';
import { TOOL_ART, artIcon } from '@/lib/art.ts';

const EN: Partial<Record<IconName, string>> = { build: 'Build planner', compare: 'Compare builds', gear: 'Gear upgrade', farm: 'Farm finder', boss: 'Boss timer', tools: 'Tools' };
const ICON_PAGE: Partial<Record<IconName, string>> = { build: '/build/', compare: '/compare/', gear: '/gear/', farm: '/farm/', boss: '/boss/', tools: '/tools/' };

export function PageHeader({ title, desc, icon, actions, eyebrow }: { title: ReactNode; desc?: ReactNode; icon?: IconName; actions?: ReactNode; eyebrow?: string }) {
  const art = icon && ICON_PAGE[icon] ? TOOL_ART[ICON_PAGE[icon]!] : null;
  return (
    <header className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-bronze-dim pb-5 lg:mb-7">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {art && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artIcon(art.icon)} alt="" aria-hidden width={56} height={56} decoding="async" className="hidden size-14 shrink-0 object-cover sm:block" />
        )}
        <div className="min-w-0">
          {(eyebrow || (icon && EN[icon])) && <p className="eyebrow flex items-center gap-2 text-faint" lang="en"><span aria-hidden className="h-3 w-[3px] bg-signal" />{eyebrow || EN[icon!]}</p>}
          <h1 className="font-display text-[26px] leading-[1.1] font-bold tracking-tight text-parchment-hi sm:text-[34px]">{title}</h1>
          {desc && <p className="mt-1.5 max-w-[80ch] text-[14px] text-muted sm:text-[15px]">{desc}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
