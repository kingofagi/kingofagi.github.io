import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
// ฟอนต์ฝังในเว็บเอง (@fontsource) — ไม่ต้องโหลดจาก Google ตอน build (GitHub Actions เคย build ล้มเพราะ next/font/google)
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/noto-serif-thai/500.css';
import '@fontsource/noto-serif-thai/700.css';
import '@fontsource/noto-sans-thai/400.css';
import '@fontsource/noto-sans-thai/500.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import './globals.css';
import { t } from '@/i18n/th.ts';
import { Nav } from '@/components/Nav.tsx';
import { LangRuntime, LangToggle } from '@/components/LangRuntime.tsx';
import { brand } from '@/lib/brand.ts';
import { getDataDate } from '@/lib/data.ts';

export const metadata: Metadata = {
  title: { default: t.site.title, template: `%s · ${t.site.title}` },
  description: t.site.tagline,
  // รูปแชร์ลิงก์ (app/opengraph-image.jpg) ต้องเป็น URL เต็ม — Next ต่อ basePath ให้เอง
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_ORIGIN || 'https://rattanan123.github.io'),
  openGraph: { title: t.site.title, description: t.site.tagline, siteName: t.site.title, type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0e13', colorScheme: 'dark' };

const FOOT_TOOLS = [
  { href: '/build/', label: 'จัดชุดตัวละคร' }, { href: '/compare/', label: 'เทียบบิลด์' }, { href: '/gear/', label: 'ตีบวก & หิน' },
  { href: '/boss/', label: 'จับเวลาบอส' }, { href: '/tools/', label: 'เครื่องมืออื่นๆ' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fetched = getDataDate();
  return (
    <html lang="th" className="dark">
      <body className="min-h-dvh bg-obsidian text-[16px] leading-[1.55] text-parchment antialiased">
        <header className="sticky top-0 z-20 border-b border-bronze-dim bg-night/95 backdrop-blur">
          <div className="mx-auto flex min-h-[72px] max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-1 md:gap-x-8 px-4 md:px-[72px]">
            <Link href="/" className="flex min-h-11 items-center gap-3 text-parchment focus-visible:outline-2 focus-visible:outline-gem">
              {/* eslint-disable-next-line @next/next/no-img-element -- static export ไม่มี image optimizer */}
              <img src={brand('logo-96.webp')} alt="" width={44} height={44} decoding="async" className="size-11 shrink-0 drop-shadow-[0_0_6px_rgba(233,90,160,0.35)]" />
              <span className="font-display text-[18px] font-bold tracking-[0.12em] whitespace-nowrap sm:text-[20px]">PORTAL TOOLKIT</span>
            </Link>
            <LangToggle />
            <Nav />
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-[72px]">{children}</main>
        <footer className="border-t border-bronze-dim bg-obsidian text-sm">
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 md:px-[72px] lg:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <span className="font-display font-bold tracking-[0.12em] text-bronze">เครื่องมือ</span>
              {FOOT_TOOLS.map((l) => <Link key={l.href} href={l.href} className="flex min-h-8 items-center text-[#e9d6b4] hover:text-gem">{l.label}</Link>)}
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-display font-bold tracking-[0.12em] text-bronze">ข้อมูลเกม</span>
              <a className="flex min-h-8 items-center text-[#e9d6b4] hover:text-gem" href="https://roblox-the-portal.fandom.com" target="_blank" rel="noopener noreferrer">The Portal Wiki</a>
              <a className="flex min-h-8 items-center text-[#e9d6b4] hover:text-gem" href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer license">สัญญาอนุญาต CC BY-SA 3.0</a>
              {fetched && <span className="text-muted">ดึงข้อมูลล่าสุด {new Date(fetched).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</span>}
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="font-display font-bold tracking-[0.12em] text-bronze">เกี่ยวกับ</span>
              <p className="max-w-[520px] text-muted">{t.credit.general} · ไม่อ่านหรือแก้ไคลเอนต์เกม ข้อมูลไอเท็มและสกิลมาจากผู้ร่วมเขียนวิกิ · ภาพไอเท็มโหลดตรงจากวิกิ เป็นลิขสิทธิ์ของผู้พัฒนาเกม</p>
            </div>
          </div>
        </footer>
        <LangRuntime />
      </body>
    </html>
  );
}
