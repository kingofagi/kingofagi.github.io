'use client';
/**
 * โครงแอป: จอคอม = แถบเมนูซ้าย (พับเหลือไอคอนได้ จำค่าไว้ในเครื่อง) · มือถือ/แท็บเล็ต = แถบบนบาง + แถบเมนูล่าง
 * เนื้อหากว้างเต็มจอ (สูงสุด 1920px) · เปลี่ยนหน้าแล้วเนื้อหาค่อยๆ ขึ้นมา (ปิดได้ด้วย reduced motion)
 */
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LangToggle } from '../LangRuntime.tsx';
import { ThemeBackdrop, ThemePicker } from './ThemePicker.tsx';
import { brand } from '@/lib/brand.ts';
import { Icon } from './icons.tsx';
import { NAV, isActive } from './links.ts';

const KEY = 'portal-sidebar-v1';

export function AppShell({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { try { setCollapsed(localStorage.getItem(KEY) === '1'); } catch { /* ไม่มี storage ก็ใช้ค่าเริ่มต้น */ } }, []);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem(KEY, c ? '0' : '1'); } catch { /* ignore */ } return !c; });

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-gem focus:px-4 focus:py-2 focus:text-[#071311]">ข้ามไปเนื้อหา</a>

      {/* ---------- แถบซ้าย (จอคอม) ---------- */}
      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-bronze-dim bg-night transition-[width] duration-200 lg:flex ${collapsed ? 'w-[76px]' : 'w-60'}`}
        style={{ backgroundImage: 'radial-gradient(120% 40% at 0% 0%, color-mix(in srgb, var(--color-gem) 8%, transparent), transparent 60%)' }}>
        <Link href="/" className="flex min-h-[76px] items-center gap-3 border-b border-bronze-dim px-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem" title="หน้าแรก">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand('logo-96.webp')} alt="" width={44} height={44} decoding="async" className="size-11 shrink-0 drop-shadow-[0_0_8px_rgba(233,90,160,0.35)]" />
          {!collapsed && <span className="font-display text-[15px] leading-tight font-bold tracking-[0.08em] text-parchment-hi" lang="en">THE PORTAL<br /><span className="text-[12px] tracking-[0.22em] text-bronze">TOOLKIT</span><br /><span className="text-[10px] tracking-[0.2em] text-faint">BY KINGOFAGI</span></span>}
        </Link>
        <nav aria-label="เมนูหลัก" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
          {NAV.map((l) => {
            const on = isActive(path, l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined} title={collapsed ? l.label : undefined}
                className={`group relative flex min-h-12 items-center gap-3 px-3 text-[15px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem ${collapsed ? 'justify-center' : ''} ${on ? 'text-gem' : 'text-muted hover:text-parchment-hi'}`}>
                <span aria-hidden className={`absolute inset-0 clip-oct-sm transition-opacity ${on ? 'bg-gem/12 opacity-100' : 'bg-panel-2 opacity-0 group-hover:opacity-100'}`} />
                {on && <span aria-hidden className="absolute top-2 bottom-2 left-0 w-[3px] bg-gem shadow-[0_0_10px_color-mix(in_srgb,var(--color-gem)_80%,transparent)]" />}
                <Icon name={l.icon} className={`relative transition-transform duration-200 group-hover:scale-110 ${on ? 'drop-shadow-[0_0_6px_color-mix(in_srgb,var(--color-gem)_70%,transparent)]' : ''}`} />
                {!collapsed && <span className="relative truncate">{l.label}</span>}
              </Link>
            );
          })}
        </nav>
        <div className={`flex flex-col gap-3 border-t border-bronze-dim p-3 ${collapsed ? 'items-center' : ''}`}>
          <ThemePicker compact={collapsed} up />
          {!collapsed && <div className="flex"><LangToggle /></div>}
          <button type="button" onClick={toggle} aria-label={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'} aria-expanded={!collapsed}
            className="flex min-h-11 items-center gap-2 px-2 text-sm text-faint hover:text-gem focus-visible:outline-2 focus-visible:outline-gem">
            <Icon name={collapsed ? 'expand' : 'collapse'} size={20} />{!collapsed && 'ย่อเมนู'}
          </button>
        </div>
      </aside>

      {/* ---------- แถบบน (มือถือ/แท็บเล็ต) ---------- */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-bronze-dim bg-night/95 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex min-h-11 items-center gap-2" aria-label="หน้าแรก">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand('logo-96.webp')} alt="" width={34} height={34} decoding="async" className="size-[34px] shrink-0" />
        </Link>
        <span className="min-w-0 flex-1 truncate font-display text-[16px] font-bold tracking-[0.1em] text-parchment-hi" lang="en">THE PORTAL TOOLKIT <span className="text-[11px] tracking-[0.12em] text-bronze">BY KINGOFAGI</span></span>
        <ThemePicker compact />
        <LangToggle />
      </header>

      <ThemeBackdrop />
      <div className={`relative z-[1] transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-60'}`}>
        <main id="main" key={path} className="mx-auto min-h-[calc(100dvh/var(--z,1)-56px)] w-full max-w-[1920px] px-3 pt-4 pb-6 motion-safe:animate-[page-in_.35s_ease-out] sm:px-5 lg:min-h-[calc(100dvh/var(--z,1))] lg:px-7 lg:pt-6">
          {children}
        </main>
        <div className="pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0">{footer}</div>
      </div>

      {/* ---------- แถบล่าง (มือถือ/แท็บเล็ต) ---------- */}
      <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-bronze-dim bg-night/97 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.filter((l) => l.href !== '/').map((l) => {
          const on = isActive(path, l.href);
          return (
            <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined}
              className={`relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-[12px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem ${on ? 'text-gem' : 'text-muted'}`}>
              {on && <span aria-hidden className="absolute top-0 h-[3px] w-8 bg-gem shadow-[0_0_10px_color-mix(in_srgb,var(--color-gem)_80%,transparent)]" />}
              <Icon name={l.icon} size={22} className={on ? 'drop-shadow-[0_0_6px_color-mix(in_srgb,var(--color-gem)_70%,transparent)]' : ''} />
              <span className="leading-none">{l.short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
