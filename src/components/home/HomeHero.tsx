'use client';
/**
 * หน้าแรกแบบ cinematic ตามธีม (handoff 10 ธ.ค.): ภาพตัวละครของธีม + ชื่อเว็บ + การ์ดเครื่องมือพร้อมภาพประกอบ + ทางลัด
 * ปุ่ม/ข้อความทั้งหมดเป็น HTML จริง (ไม่มีข้อความฝังในภาพ) · ธีม Portal ใช้ปก King of Agi และไอคอนเดิม
 */
import Link from 'next/link';
import { t as T } from '@/i18n/th.ts';
import { brand } from '@/lib/brand.ts';
import { NAV } from '../shell/links.ts';
import { Icon, type IconName } from '../shell/icons.tsx';
import { THEME_PORTRAIT, toolArt, useSiteTheme, type ToolArt } from '../shell/ThemePicker.tsx';

const ART: Record<string, ToolArt> = { '/build/': 'build', '/compare/': 'compare', '/gear/': 'gear', '/farm/': 'farm', '/boss/': 'boss', '/tools/': 'tools' };
const QUICK: { href: string; label: string; icon: IconName }[] = [
  { href: '/build/#open=library', label: 'เปิดคลังบิลด์', icon: 'book' },
  { href: '/build/#open=market', label: 'สร้างรูปโพสต์ตลาด', icon: 'scroll' },
  { href: '/build/#open=card', label: 'สร้างการ์ดตัวละคร', icon: 'portrait' },
];
const TOOLS: { tab: string; label: string; icon: IconName }[] = [
  { tab: 'drop', label: 'ดรอป/กาชา', icon: 'dice' }, { tab: 'speed', label: 'ความเร็วเดิน', icon: 'boot' }, { tab: 'crop', label: 'ฟาร์มพืช', icon: 'leaf' },
  { tab: 'smelt', label: 'หลอมแร่', icon: 'ingot' }, { tab: 'power', label: 'ไฟฟ้า', icon: 'bolt' }, { tab: 'mining', label: 'ขุดแร่', icon: 'pick' },
];

export function HomeHero() {
  const theme = useSiteTheme();
  const portrait = THEME_PORTRAIT[theme];
  const tools = NAV.filter((l) => l.href !== '/');
  const fitArt = theme === 'gothic' ? 'object-contain' : 'object-cover';

  return (
    <section className="clip-oct relative isolate overflow-hidden bg-panel">
      {/* พื้นหลัง: ภาพเดียวกันแบบเบลอ (บรรยากาศ) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={portrait ?? brand('cover-640.webp')} alt="" aria-hidden decoding="async"
        className="pointer-events-none absolute inset-0 -z-20 h-full w-full scale-110 object-cover opacity-45 blur-2xl saturate-150" />
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--color-obsidian) 20%, transparent) 0%, color-mix(in srgb, var(--color-obsidian) 70%, transparent) 42%, color-mix(in srgb, var(--color-obsidian) 86%, transparent) 100%)' }} />

      <div className="grid xl:grid-cols-[minmax(300px,34%)_minmax(0,1fr)]">
        {/* ภาพตัวละครของธีม (ซ้าย) */}
        <div className="relative h-60 overflow-hidden sm:h-80 xl:h-auto xl:min-h-[640px]">
          {portrait ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={portrait} alt="ภาพตัวละครของธีม" fetchPriority="high" decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[50%_18%] motion-safe:animate-[page-in_.6s_ease-out]" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand('cover-640.webp')} srcSet={`${brand('cover-640.webp')} 640w, ${brand('cover-1100.webp')} 1100w`} sizes="(min-width: 1280px) 34vw, 100vw"
              alt="King of Agi · The Portal" fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top" />
          )}
          <div aria-hidden className="absolute inset-0 hidden xl:block" style={{ background: 'linear-gradient(90deg, transparent 55%, color-mix(in srgb, var(--color-obsidian) 80%, transparent) 100%)' }} />
          <div aria-hidden className="absolute inset-0 xl:hidden" style={{ background: 'linear-gradient(180deg, transparent 50%, color-mix(in srgb, var(--color-obsidian) 92%, transparent) 100%)' }} />
        </div>

        {/* ชื่อเว็บ + การ์ดเครื่องมือ (ขวา) */}
        <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6 xl:p-8">
          <div className="text-center xl:text-left">
            <p className="font-display text-[12px] font-bold tracking-orn text-bronze-hi" lang="en">GAME UTILITY FOR THE PORTAL</p>
            <h1 className="mt-1 bg-gradient-to-b from-parchment-hi via-bronze-hi to-bronze bg-clip-text font-display text-[34px] leading-[1.05] font-bold text-transparent drop-shadow-[0_2px_12px_rgba(0,0,0,.6)] sm:text-[46px] xl:text-[56px]" lang="en">
              THE PORTAL <span className="block text-[0.62em] tracking-[0.28em]">TOOLKIT</span>
              <span className="mt-1 block text-[0.3em] tracking-[0.4em] text-bronze-hi">BY KINGOFAGI</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">{T.home.intro}</p>
          </div>

          <nav aria-label="เครื่องมือทั้งหมด" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tools.map((p, i) => {
              const art = ART[p.href] ? toolArt(theme, ART[p.href]) : null;
              return (
                <Link key={p.href} href={p.href}
                  className="group clip-oct relative flex flex-col overflow-hidden bg-bronze-dim p-[1.5px] transition duration-300 focus-visible:outline-2 focus-visible:outline-gem motion-safe:hover:-translate-y-1 motion-safe:animate-[page-in_.4s_ease-out_both] hover:bg-bronze"
                  style={{ animationDelay: `${i * 50}ms` }}>
                  <span className="clip-oct flex h-full flex-col bg-night/95">
                    <span className="relative block aspect-[4/3] overflow-hidden bg-obsidian">
                      {art ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={art} alt="" aria-hidden loading="lazy" decoding="async" className={`h-full w-full ${fitArt} transition-transform duration-500 group-hover:scale-105`} />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-gem" style={{ background: 'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--color-gem) 18%, transparent), transparent 70%)' }}><Icon name={p.icon} size={52} /></span>
                      )}
                    </span>
                    <span className="flex flex-1 flex-col gap-0.5 px-3 pt-2 pb-3">
                      <span className="flex items-center gap-1.5 font-display text-[16px] leading-tight font-bold text-parchment-hi group-hover:text-gem sm:text-[18px]"><Icon name={p.icon} size={18} />{p.label}</span>
                      <span className="text-[12.5px] leading-snug text-muted">{p.desc}</span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <Link key={q.href} href={q.href} className="clip-hex inline-flex min-h-11 items-center gap-2 bg-panel-2/90 px-4 text-sm text-parchment ring-1 ring-bronze-dim transition hover:text-gem hover:ring-gem">
                  <Icon name={q.icon} size={20} />{q.label}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[13px] text-faint">เครื่องมือด่วน</span>
              {TOOLS.map((x) => (
                <Link key={x.tab} href={`/tools/#tab=${x.tab}`} className="inline-flex min-h-11 items-center gap-1.5 border border-rune bg-obsidian/60 px-3 text-[13px] text-muted transition hover:border-gem hover:text-gem">
                  <Icon name={x.icon} size={18} />{x.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
