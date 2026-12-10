import { WikiCredit } from '@/components/WikiCredit.tsx';
import { HomeHero } from '@/components/home/HomeHero.tsx';

/** หน้าแรก: ฉาก/ตัวละครของธีม + ชื่อเว็บ + การ์ดเครื่องมือ (ปุ่มเป็น HTML จริงทั้งหมด) */
export default function Home() {
  return (
    <div className="flex flex-col gap-5">
      <HomeHero />
      <p className="text-xs text-faint">ภาพไอเท็ม/สกิล/มอนโหลดตรงจาก The Portal Wiki — เป็นลิขสิทธิ์ของผู้พัฒนาเกม เว็บนี้ไม่ได้เก็บไฟล์ภาพไว้เอง · ภาพตัวละคร/ฉากของธีมเป็นภาพคอนเซ็ปต์ของโปรเจกต์</p>
      <WikiCredit sources={[]} />
    </div>
  );
}
