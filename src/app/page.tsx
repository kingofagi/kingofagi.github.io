import Link from 'next/link';
import { t } from '@/i18n/th.ts';
import { WikiCredit } from '@/components/WikiCredit.tsx';
import { brand } from '@/lib/brand.ts';
import { NAV } from '@/components/shell/links.ts';
import { Icon } from '@/components/shell/icons.tsx';

/** หน้าแรกแบบแดชบอร์ด: ปกซ้าย + การ์ดเครื่องมือขวา — จอคอมเห็นครบในจอเดียว */
export default function Home() {
  const tools = NAV.filter((l) => l.href !== '/');
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-stretch">
        {/* ปก King of Agi */}
        <section className="clip-oct relative isolate overflow-hidden bg-panel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand('cover-640.webp')} alt="" aria-hidden decoding="async"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-25 blur-2xl" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-obsidian/30 via-obsidian/70 to-obsidian/95" aria-hidden />
          <div className="flex h-full flex-col items-center gap-5 p-5 text-center sm:flex-row sm:text-left xl:flex-col xl:justify-center xl:p-8 xl:text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand('cover-640.webp')} srcSet={`${brand('cover-640.webp')} 640w, ${brand('cover-1100.webp')} 1100w`}
              sizes="(min-width: 1280px) 340px, 220px" width={340} height={340} fetchPriority="high" decoding="async"
              alt="King of Agi · The Portal" className="clip-oct aspect-square w-full max-w-[200px] shadow-[0_10px_40px_rgba(0,0,0,0.6)] motion-safe:transition-transform motion-safe:duration-500 motion-safe:hover:scale-[1.03] sm:max-w-[220px] xl:max-w-[340px]" />
            <div className="min-w-0">
              <p className="font-display text-xs font-bold tracking-orn text-bronze-hi" lang="en">KING OF AGI</p>
              <h1 className="mt-1 font-display text-[28px] leading-tight font-bold text-parchment-hi sm:text-[34px] xl:text-[40px]">{t.site.title}</h1>
              <p className="mt-2 text-sm text-muted sm:text-base">{t.home.intro}</p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap xl:justify-center">
                <Link href="/build/" className="clip-hex inline-flex min-h-12 items-center justify-center gap-2 bg-gem px-8 font-semibold text-[#071311] transition hover:brightness-115"><Icon name="build" size={20} />เริ่มจัดชุดตัวละคร</Link>
                <Link href="/boss/" className="clip-hex inline-flex min-h-12 items-center justify-center gap-2 bg-panel-2 px-8 text-parchment ring-1 ring-bronze-dim transition hover:text-gem"><Icon name="boss" size={20} />จับเวลาบอส</Link>
              </div>
            </div>
          </div>
        </section>

        {/* การ์ดเครื่องมือ */}
        <nav aria-label="เครื่องมือทั้งหมด" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {tools.map((p, i) => (
            <Link key={p.href} href={p.href}
              className="group clip-oct relative flex min-h-[116px] items-start gap-4 overflow-hidden bg-panel p-5 transition duration-300 focus-visible:outline-2 focus-visible:outline-gem motion-safe:hover:-translate-y-1 motion-safe:animate-[page-in_.4s_ease-out_both]"
              style={{ animationDelay: `${i * 50}ms` }}>
              <span aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-gem/0 blur-2xl transition-colors duration-500 group-hover:bg-gem/15" />
              <span className="clip-oct relative flex size-14 shrink-0 items-center justify-center bg-gradient-to-br from-bronze to-gem-deep p-[2px]">
                <span className="clip-oct flex h-full w-full items-center justify-center bg-night text-gem transition-transform duration-300 group-hover:scale-110"><Icon name={p.icon} size={26} /></span>
              </span>
              <span className="relative min-w-0">
                <span className="block font-display text-[19px] font-bold text-parchment-hi transition-colors group-hover:text-gem">{p.label}</span>
                <span className="mt-1 block text-sm text-muted">{p.desc}</span>
              </span>
              <span aria-hidden className="absolute right-4 bottom-3 text-bronze opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100"><Icon name="expand" size={18} /></span>
            </Link>
          ))}
        </nav>
      </div>
      <p className="text-xs text-faint">ภาพไอเท็ม/สกิล/มอนโหลดตรงจาก The Portal Wiki — เป็นลิขสิทธิ์ของผู้พัฒนาเกม เว็บนี้ไม่ได้เก็บไฟล์ภาพไว้เอง</p>
      <WikiCredit sources={[]} />
    </div>
  );
}
