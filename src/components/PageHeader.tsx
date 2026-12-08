/** หัวหน้าแบบกะทัดรัด 1 แถว: ไอคอน + ชื่อหน้า + คำอธิบายสั้น · ปุ่มด้านขวา (ขึ้นบรรทัดใหม่บนจอแคบ) */
import type { ReactNode } from 'react';
import { Icon, type IconName } from './shell/icons.tsx';

export function PageHeader({ title, desc, icon, actions, eyebrow }: { title: ReactNode; desc?: ReactNode; icon?: IconName; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mb-5">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        {icon && (
          <span className="clip-oct relative hidden size-12 shrink-0 items-center justify-center bg-gradient-to-br from-bronze to-gem-deep p-[2px] sm:flex">
            <span className="clip-oct flex h-full w-full items-center justify-center bg-panel text-gem"><Icon name={icon} size={24} /></span>
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="font-display text-[11px] tracking-orn text-bronze" lang="en">{eyebrow}</p>}
          <h1 className="font-display text-[22px] leading-tight font-bold text-parchment-hi sm:text-[26px]">{title}</h1>
          {desc && <p className="mt-0.5 text-[13px] text-muted sm:text-sm">{desc}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
