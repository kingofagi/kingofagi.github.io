import type { Metadata, Viewport } from 'next';
// ฟอนต์ฝังในเว็บเอง (@fontsource) — ไม่ต้องโหลดจาก Google ตอน build (GitHub Actions เคย build ล้มเพราะ next/font/google)
import '@fontsource/noto-sans-thai/400.css';
import '@fontsource/noto-sans-thai/500.css';
import '@fontsource/noto-sans-thai/600.css';
import '@fontsource/noto-sans-thai/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import './globals.css';
import { t } from '@/i18n/th.ts';
import { LangRuntime } from '@/components/LangRuntime.tsx';
import { AppShell } from '@/components/shell/AppShell.tsx';
import { getDataDateRange } from '@/lib/data.ts';

export const metadata: Metadata = {
  title: { default: t.site.title, template: `%s · ${t.site.title}` },
  description: t.site.tagline,
  // รูปแชร์ลิงก์ (app/opengraph-image.jpg) ต้องเป็น URL เต็ม — Next ต่อ basePath ให้เอง
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_ORIGIN || 'https://kingofagi.github.io'),
  openGraph: { title: t.site.title, description: t.site.tagline, siteName: t.site.title, type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#000000', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { newest, oldest } = getDataDateRange();
  const d = (x: string) => new Date(x).toLocaleDateString('th-TH', { dateStyle: 'medium' });
  return (
    <html lang="th" className="dark" suppressHydrationWarning>
      <body className="min-h-[calc(100dvh/var(--z,1))] bg-obsidian text-[17px] leading-[1.55] text-parchment antialiased">
        <AppShell footer={
          <footer className="border-t border-bronze-dim px-4 py-8 text-[13px] text-faint sm:px-5 lg:px-10">
            <p className="mx-auto max-w-[1920px]"><span className="mb-3 block font-display text-[13px] font-bold tracking-[0.18em] text-parchment-hi" lang="en">THE PORTAL TOOLKIT <span className="font-medium text-faint">BY KINGOFAGI</span></span>
              ข้อมูลเกมจาก <a className="text-parchment underline hover:text-gem" href="https://roblox-the-portal.fandom.com" target="_blank" rel="noopener noreferrer">The Portal Wiki</a>
              {' '}— สัญญาอนุญาต <a className="text-parchment underline hover:text-gem" href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer license">CC BY-SA 3.0</a>
              {' '}· เว็บนี้เป็นเครื่องมือแฟน ไม่เกี่ยวข้องกับผู้พัฒนาเกมหรือ Roblox
              {newest && <> · ชุดข้อมูลวิกิ: ล่าสุด {d(newest)}{oldest && d(oldest) !== d(newest) ? <> (บางชุดดึงเมื่อ {d(oldest)} — วันที่ของแต่ละหน้าอยู่ในการ์ดเครดิตของหน้านั้น)</> : null}</>}
              {' '}· ไม่อ่านหรือแก้ไคลเอนต์เกม · ภาพไอเท็มโหลดตรงจากวิกิ เป็นลิขสิทธิ์ของผู้พัฒนาเกม
            </p>
          </footer>
        }>{children}</AppShell>
        <LangRuntime />
      </body>
    </html>
  );
}
