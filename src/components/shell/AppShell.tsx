'use client';
/**
 * โครงแอป (ดีไซน์มินิมอลแบบโชว์รูม): แถบบนสีดำบาง — ตรา + ชื่อเว็บซ้าย · เมนูตัวหนังสือกลาง (หน้าปัจจุบัน = ขีดแดงใต้) · ภาษาขวา
 * มือถือ/แท็บเล็ต = แถบบน + แถบเมนูล่าง · เนื้อหากว้างเต็มจอ (สูงสุด 1920px)
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LangToggle } from '../LangRuntime.tsx';
import { emblem } from '@/lib/art.ts';
import { Icon } from './icons.tsx';
import { NAV, isActive } from './links.ts';

function Mark({ size = 40 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={emblem(96)} alt="" width={size} height={size} decoding="async" className="shrink-0" style={{ width: size, height: size }} />;
}

export function AppShell({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const path = usePathname();
  const tools = NAV.filter((l) => l.href !== '/');

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-gem focus:px-4 focus:py-2 focus:text-black">ข้ามไปเนื้อหา</a>

      <header className="sticky top-0 z-30 border-b border-bronze-dim bg-obsidian/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1920px] items-center gap-3 px-4 sm:px-5 lg:h-[68px] lg:gap-6 lg:px-10">
          <Link href="/" aria-label="หน้าแรก" title="หน้าแรก" className="flex min-h-11 shrink-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-gem">
            <Mark size={36} />
            <span className="font-display leading-[1.05] font-extrabold tracking-[0.14em] text-parchment-hi" lang="en">
              <span className="block text-[14px] lg:text-[15px]">THE PORTAL TOOLKIT</span>
              <span className="block text-[10px] font-medium tracking-[0.3em] text-faint">BY KINGOFAGI</span>
            </span>
          </Link>
          <nav aria-label="เมนูหลัก" className="ml-auto hidden h-full items-stretch lg:flex">
            {tools.map((l) => {
              const on = isActive(path, l.href);
              return (
                <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined} title={l.label}
                  className={`relative flex items-center px-3 text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem xl:px-4 ${on ? 'text-parchment-hi' : 'text-faint hover:text-parchment-hi'}`}>
                  <span className="2xl:hidden">{l.short}</span><span className="hidden 2xl:inline">{l.label}</span>
                  <span aria-hidden className={`absolute inset-x-3 bottom-0 h-[2px] transition-colors xl:inset-x-4 ${on ? 'bg-signal' : 'bg-transparent'}`} />
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex lg:ml-2"><LangToggle /></div>
        </div>
      </header>

      <div className="relative">
        <main id="main" key={path} className="mx-auto min-h-[calc(100dvh/var(--z,1)-56px)] w-full max-w-[1920px] px-3 pt-4 pb-8 motion-safe:animate-[page-in_.35s_ease-out] sm:px-5 lg:min-h-[calc(100dvh/var(--z,1)-68px)] lg:px-10 lg:pt-8">
          {children}
        </main>
        <div className="pb-[calc(68px+env(safe-area-inset-bottom))] lg:pb-0">{footer}</div>
      </div>

      {/* ---------- แถบล่าง (มือถือ/แท็บเล็ต) ---------- */}
      <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-7 border-t border-bronze-dim bg-obsidian/97 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {tools.map((l) => {
          const on = isActive(path, l.href);
          return (
            <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined}
              className={`relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-[12px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem ${on ? 'text-parchment-hi' : 'text-faint'}`}>
              {on && <span aria-hidden className="absolute top-0 h-[2px] w-8 bg-signal" />}
              <Icon name={l.icon} size={22} />
              <span className="leading-none">{l.short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
