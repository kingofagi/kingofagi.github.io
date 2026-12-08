import Link from 'next/link';
import { t } from '@/i18n/th.ts';
import { Card } from '@/components/ui.tsx';
import { WikiCredit } from '@/components/WikiCredit.tsx';
import { brand } from '@/lib/brand.ts';

const PAGES = [
  { href: '/build/', title: 'จัดชุดตัวละคร', desc: 'ใส่ของ แจกแต้มสเตตัส/สกิล ดาเมจทุกสกิล + เครื่องคำนวณดาเมจละเอียด แชร์ลิงก์พร้อมคำแนะนำฟาร์ม' },
  { href: '/gear/', title: 'ตีบวก & หิน', desc: 'จำลองตีบวก, Transmute, Identify, เลือกหิน, ชุดของหลายชุด' },
  { href: '/farm/', title: 'หามอนฟาร์ม', desc: 'มอนไหนคุ้ม EXP ที่สุดเมื่อคิดธาตุและพลังป้องกันจริง' },
  { href: '/boss/', title: 'จับเวลาบอส', desc: 'จับเวลามินิบอสตามเซิร์ฟ แจ้งเตือนในเครื่อง/Discord' },
  { href: '/compare/', title: 'เทียบบิลด์', desc: 'วาง 2–3 บิลด์ข้างกัน เทียบ DPS ต่อบอส TTK และสเตตัส' },
  { href: '/tools/', title: 'เครื่องมืออื่นๆ', desc: 'ดรอป/กาชา, ความเร็วเดิน, ฟาร์มพืช, หลอมแร่, ไฟฟ้า, ขุดแร่' },
];

export default function Home() {
  return (
    <div className="space-y-4">
      {/* ปก King of Agi — ปกจริงเป็นกรอบสี่เหลี่ยม + ปกเดียวกันเบลอจางๆ เป็นพื้น (ไม่แย่งสายตาจากเนื้อหา) */}
      <section className="clip-oct relative isolate overflow-hidden bg-panel">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand('cover-640.webp')} alt="" aria-hidden decoding="async"
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-25 blur-2xl" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-obsidian/40 via-obsidian/70 to-obsidian/90" aria-hidden />
        <div className="grid items-center gap-5 p-5 sm:p-8 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand('cover-640.webp')} srcSet={`${brand('cover-640.webp')} 640w, ${brand('cover-1100.webp')} 1100w`}
            sizes="(min-width: 1024px) 380px, (min-width: 768px) 300px, 240px" width={380} height={380} fetchPriority="high" decoding="async"
            alt="King of Agi · The Portal" className="clip-oct mx-auto aspect-square w-full max-w-[240px] shadow-[0_10px_40px_rgba(0,0,0,0.6)] md:max-w-none" />
          <div className="min-w-0 text-center md:text-left">
            <p className="font-display text-xs font-bold tracking-[0.25em] text-bronze-hi">KING OF AGI</p>
            <h1 className="mt-1 font-display text-[28px] leading-tight font-bold text-parchment-hi sm:text-[36px] lg:text-[44px]">{t.site.title}</h1>
            <p className="mt-2 text-sm text-muted sm:text-base">{t.home.intro}</p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap md:justify-start sm:justify-center">
              <Link href="/build/" className="clip-oct-sm inline-flex min-h-11 items-center justify-center bg-gem px-5 font-semibold text-[#071311] hover:bg-gem-hi">เริ่มจัดชุดตัวละคร</Link>
              <Link href="/boss/" className="clip-oct-sm inline-flex min-h-11 items-center justify-center border border-bronze-dim bg-panel-2/70 px-5 text-parchment hover:text-gem">จับเวลาบอส</Link>
            </div>
          </div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className="block"><Card title={p.title}><p className="text-sm text-muted ">{p.desc}</p></Card></Link>
        ))}
      </div>
      <p className="text-xs text-faint">ภาพไอเท็ม/สกิล/มอนโหลดตรงจาก The Portal Wiki — เป็นลิขสิทธิ์ของผู้พัฒนาเกม เว็บนี้ไม่ได้เก็บไฟล์ภาพไว้เอง</p>
      <WikiCredit sources={[]} />
    </div>
  );
}
