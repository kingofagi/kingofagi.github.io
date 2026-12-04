import Link from 'next/link';
import { t } from '@/i18n/th.ts';
import { Card } from '@/components/ui.tsx';
import { WikiCredit } from '@/components/WikiCredit.tsx';

const PAGES = [
  { href: '/build/', title: 'จัดชุดตัวละคร', desc: 'ใส่ของรอบตัวละคร ตีบวก หิน สกิล passive สเตตขึ้นทันที ดาเมจทุกสกิล + แชร์ลิงก์' },
  { href: '/planner/', title: 'แจกแต้ม & สกิล', desc: 'แต้มถัดไปลงอะไรดี, จัดแต้มอัตโนมัติ, แผนรายเลเวล, หนังสือสกิล' },
  { href: '/gear/', title: 'ตีบวก & หิน', desc: 'จำลองตีบวก, Transmute, Identify, เลือกหิน, ชุดของหลายชุด' },
  { href: '/damage/', title: 'คำนวณดาเมจ', desc: 'ดาเมจต่อครั้ง/ต่อการร่าย, DPS, TTK, แจกแจง 14 ขั้น, สกิลดีที่สุดต่อเป้า' },
  { href: '/farm/', title: 'หามอนฟาร์ม', desc: 'มอนไหนคุ้ม EXP ที่สุดเมื่อคิดธาตุและพลังป้องกันจริง' },
  { href: '/boss/', title: 'จับเวลาบอส', desc: 'จับเวลามินิบอสตามเซิร์ฟ แจ้งเตือนในเครื่อง/Discord' },
  { href: '/compare/', title: 'เทียบ build', desc: 'วาง 2–3 build ข้างกัน เทียบ DPS ต่อบอส TTK และสเตต' },
  { href: '/tools/', title: 'เครื่องมืออื่นๆ', desc: 'ดรอป/กาชา, ความเร็วเดิน, ฟาร์มพืช, หลอมแร่, ไฟฟ้า, ขุดแร่' },
];

export default function Home() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">{t.site.title}</h1>
        <p className="text-sm text-muted ">{t.home.intro}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className="block"><Card title={p.title}><p className="text-sm text-muted ">{p.desc}</p></Card></Link>
        ))}
      </div>
      <p className="text-xs text-faint">ภาพไอเทม/สกิล/มอนโหลดตรงจาก The Portal Wiki — เป็นลิขสิทธิ์ของผู้พัฒนาเกม เว็บนี้ไม่ได้เก็บไฟล์ภาพไว้เอง</p>
      <WikiCredit sources={[]} />
    </div>
  );
}
