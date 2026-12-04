import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Cinzel, Inter, Noto_Sans_Thai, Noto_Serif_Thai } from 'next/font/google';
import './globals.css';
import { t } from '@/i18n/th.ts';
import { Nav } from '@/components/Nav.tsx';
import { LogoGem } from '@/components/fantasy.tsx';
import { getDataDate } from '@/lib/data.ts';

const cinzel = Cinzel({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-cinzel', display: 'swap' });
const serifThai = Noto_Serif_Thai({ subsets: ['thai', 'latin'], weight: ['500', '700'], variable: '--font-noto-serif-thai', display: 'swap' });
const sansThai = Noto_Sans_Thai({ subsets: ['thai', 'latin'], weight: ['400', '500'], variable: '--font-noto-sans-thai', display: 'swap' });
const inter = Inter({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: t.site.title, template: `%s · ${t.site.title}` },
  description: t.site.tagline,
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0e13', colorScheme: 'dark' };

const FOOT_TOOLS = [
  { href: '/build/', label: 'จัดชุดตัวละคร' }, { href: '/compare/', label: 'เทียบ build' }, { href: '/gear/', label: 'ตีบวก & หิน' },
  { href: '/boss/', label: 'จับเวลาบอส' }, { href: '/tools/', label: 'เครื่องมืออื่นๆ' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fetched = getDataDate();
  return (
    <html lang="th" className={`dark ${cinzel.variable} ${serifThai.variable} ${sansThai.variable} ${inter.variable}`}>
      <body className="min-h-dvh bg-obsidian text-[16px] leading-[1.55] text-parchment antialiased">
        <header className="sticky top-0 z-20 border-b border-bronze-dim bg-night/95 backdrop-blur">
          <div className="mx-auto flex min-h-[72px] max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-1 px-4 md:px-[72px]">
            <Link href="/" className="flex min-h-11 items-center gap-3 text-parchment focus-visible:outline-2 focus-visible:outline-gem">
              <LogoGem />
              <span className="font-display text-[18px] font-bold tracking-[0.12em] whitespace-nowrap sm:text-[20px]">PORTAL TOOLKIT</span>
            </Link>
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
      </body>
    </html>
  );
}
