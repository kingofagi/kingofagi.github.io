'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { t } from '@/i18n/th.ts';
import { Diamond } from './fantasy.tsx';

const LINKS = [{ href: '/build/', label: 'จัดชุดตัวละคร' }, { href: '/damage/', label: t.site.damage }, { href: '/boss/', label: 'จับเวลาบอส' }, { href: '/planner/', label: 'แจกแต้ม & สกิล' }, { href: '/gear/', label: 'ตีบวก & หิน' }, { href: '/farm/', label: t.site.farm }, { href: '/tools/', label: 'เครื่องมืออื่นๆ' }];

/** เมนูหลัก: เลื่อนแนวนอนได้บนจอแคบ · หน้าปัจจุบัน = สีเพชร + เส้นใต้ + เพชรนำหน้า */
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="เมนูหลัก" className="-mx-1 flex w-full max-w-full min-w-0 gap-1 overflow-x-auto px-1 [scrollbar-width:none] md:w-auto md:flex-1">
      {LINKS.map((l) => {
        const on = path?.replace(/\/?$/, '/') === l.href;
        return (
          <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3.5 text-[15px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-gem ${on ? 'border-gem font-medium text-gem' : 'border-transparent text-muted hover:text-gem'}`}>
            {on && <Diamond size={8} />}{l.label}
          </Link>
        );
      })}
    </nav>
  );
}
