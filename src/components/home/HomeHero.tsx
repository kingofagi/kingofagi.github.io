/**
 * หน้าแรก (ดีไซน์มินิมอลแบบโชว์รูม): ภาพหลักเต็มกว้าง + ชื่อเว็บตัวใหญ่ + ปุ่มหลัก
 * → กริดเครื่องมือ 6 ใบ (ภาพตัวละคร/ฉาก) → ทางลัด (ไอคอนภาพวาด) → เครื่องมือด่วน → แถวตัวละคร
 * ข้อความ/ปุ่มทั้งหมดเป็น HTML จริง (ไม่มีข้อความฝังในภาพ)
 */
import Link from 'next/link';
import { t as T } from '@/i18n/th.ts';
import { CHARACTERS, TOOL_ART, artIcon, charArt, sceneArt, type ArtIcon } from '@/lib/art.ts';
import { NAV } from '../shell/links.ts';
import { Icon, type IconName } from '../shell/icons.tsx';

const QUICK: { href: string; label: string; desc: string; icon: ArtIcon }[] = [
  { href: '/build/#open=library', label: 'เปิดคลังบิลด์', desc: 'บิลด์ที่บันทึกไว้ในเครื่อง', icon: 'bag' },
  { href: '/build/#open=market', label: 'สร้างรูปโพสต์ตลาด', desc: 'ซื้อ / ขาย / แลก — สีตามระดับค่าสุ่ม', icon: 'market' },
  { href: '/build/#open=card', label: 'สร้างการ์ดตัวละคร', desc: 'โปรไฟล์ 1920×1080 จากบิลด์จริง', icon: 'profile' },
];
const TOOLS: { tab: string; label: string; icon: IconName }[] = [
  { tab: 'drop', label: 'ดรอป/กาชา', icon: 'dice' }, { tab: 'speed', label: 'ความเร็วเดิน', icon: 'boot' }, { tab: 'crop', label: 'ฟาร์มพืช', icon: 'leaf' },
  { tab: 'smelt', label: 'หลอมแร่', icon: 'ingot' }, { tab: 'power', label: 'ไฟฟ้า', icon: 'bolt' }, { tab: 'mining', label: 'ขุดแร่', icon: 'pick' },
];

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden className="shrink-0 transition-transform group-hover:translate-x-1"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
);

function SectionHead({ eyebrow, title, right }: { eyebrow: string; title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 lg:mb-7">
      <div>
        <p className="eyebrow flex items-center gap-2 text-faint" lang="en"><span aria-hidden className="h-3 w-[3px] bg-signal" />{eyebrow}</p>
        <h2 className="mt-2 font-display text-[24px] leading-tight font-bold tracking-tight text-parchment-hi sm:text-[30px]">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function HomeHero() {
  // การ์ดแรก (จัดชุดตัวละคร) สูง 2 แถวบนจอกว้าง → 7 เครื่องมือพอดีกริด 4×2
  const tools = NAV.filter((l) => l.href !== '/').sort((a, b) => Number(a.href === '/guild/') - Number(b.href === '/guild/'));
  return (
    <div className="flex flex-col gap-12 lg:gap-14">
      {/* ---------- ภาพหลัก ---------- */}
      <section className="relative isolate -mx-3 -mt-4 overflow-hidden bg-obsidian sm:-mx-5 lg:-mx-10 lg:-mt-8">
        <div className="relative h-[56vw] max-h-[460px] min-h-[260px] lg:h-[min(62vh,600px)] lg:max-h-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={charArt('healer', 'full')} alt="นักเยียวยาแห่งป่า — ภาพตัวละครของเว็บ" fetchPriority="high" decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-[60%_22%] lg:left-auto lg:w-[64%] lg:object-[50%_20%]" />
          <div aria-hidden className="absolute inset-0 hidden lg:block" style={{ background: 'linear-gradient(90deg, #000 38%, rgba(0,0,0,.75) 48%, rgba(0,0,0,0) 68%)' }} />
          <div aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 55%, #000 100%)' }} />
        </div>
        <div className="relative px-4 pb-2 sm:px-6 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[52%] lg:flex-col lg:justify-center lg:px-10 lg:pb-0">
          <p className="eyebrow text-faint" lang="en">Game utility · The Portal on Roblox</p>
          <h1 className="mt-3 font-display text-[44px] leading-[0.92] font-extrabold tracking-[-0.03em] text-parchment-hi sm:text-[64px] xl:text-[92px]" lang="en">
            THE PORTAL<br />TOOLKIT
          </h1>
          <p className="mt-3 text-[13px] font-semibold tracking-[0.32em] text-faint" lang="en">BY KINGOFAGI</p>
          <p className="mt-5 max-w-[46ch] text-[15px] text-muted sm:text-[17px]">{T.home.intro}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/build/" className="group inline-flex min-h-12 items-center gap-3 bg-parchment-hi px-7 text-[15px] font-semibold text-black transition hover:bg-[#d6d6d6] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gem">
              จัดชุดตัวละคร <Arrow />
            </Link>
            <Link href="/boss/" className="group inline-flex min-h-12 items-center gap-3 border border-parchment-hi/80 px-7 text-[15px] font-medium text-parchment-hi transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gem">
              จับเวลาบอส <Arrow />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- เครื่องมือ ---------- */}
      <section aria-labelledby="tools-h">
        <SectionHead eyebrow="Tools" title="เครื่องมือทั้งหมด" right={<span className="text-[13px] text-faint tabular-nums" lang="en">0{tools.length} TOOLS</span>} />
        <nav aria-label="เครื่องมือทั้งหมด" id="tools-h" className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
          {tools.map((p, i) => {
            const a = TOOL_ART[p.href];
            const src = a?.char ? charArt(a.char) : a?.scene ? sceneArt(a.scene) : null;
            return (
              <Link key={p.href} href={p.href} className={`group flex flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gem ${i === 0 ? 'xl:row-span-2' : ''}`}>
                <span className={`relative block aspect-[16/9] overflow-hidden bg-panel ${i === 0 ? 'xl:aspect-auto xl:flex-1' : ''}`}>
                  {src && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" aria-hidden loading="lazy" decoding="async" className="h-full w-full object-cover object-[50%_45%] transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
                  )}
                </span>
                <span className="mt-4 flex items-baseline gap-3 border-t border-bronze-dim pt-4">
                  <span className="text-[13px] font-semibold text-faint tabular-nums" lang="en">0{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3 font-display text-[19px] leading-tight font-bold text-parchment-hi sm:text-[21px]">
                      <span className="decoration-signal decoration-2 underline-offset-[6px] group-hover:underline">{p.label}</span><Arrow />
                    </span>
                    <span className="mt-1 block text-[14px] leading-snug text-muted">{p.desc}</span>
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>
      </section>

      <div className="grid grid-cols-1 gap-14 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:gap-10">
      {/* ---------- ทางลัด ---------- */}
      <section>
        <SectionHead eyebrow="Shortcuts" title="ทางลัด" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:grid-cols-1">
          {QUICK.map((q) => (
            <Link key={q.href} href={q.href} className="group flex min-h-20 items-center gap-4 border border-bronze-dim bg-obsidian p-3 transition hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gem sm:p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={artIcon(q.icon)} alt="" aria-hidden width={64} height={64} loading="lazy" decoding="async" className="size-16 shrink-0 object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-parchment-hi">{q.label}</span>
                <span className="block text-[13px] text-faint">{q.desc}</span>
              </span>
              <Arrow />
            </Link>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-2 text-[13px] text-faint">เครื่องมือด่วน</span>
          {TOOLS.map((x) => (
            <Link key={x.tab} href={`/tools/#tab=${x.tab}`} className="inline-flex min-h-11 items-center gap-2 border border-rune px-3.5 text-[13px] text-muted transition hover:border-parchment-hi hover:text-parchment-hi">
              <Icon name={x.icon} size={18} />{x.label}
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- ตัวละคร ---------- */}
      <section>
        <SectionHead eyebrow="Characters" title="ตัวละครประจำเว็บ" />
        <ul className="grid grid-cols-3 gap-3">
          {CHARACTERS.map((c) => (
            <li key={c.id} className="group">
              <div className="aspect-square overflow-hidden bg-panel">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={charArt(c.id, 400)} alt={c.th} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              </div>
              <p className="mt-1.5 truncate text-[13px] font-semibold text-parchment-hi">{c.th}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] text-faint">เลือกใช้เป็นภาพบนการ์ดตัวละคร รูปโพสต์ตลาด และฉากหน้าจัดชุด</p>
      </section>
      </div>
    </div>
  );
}
