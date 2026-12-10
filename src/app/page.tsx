import { WikiCredit } from '@/components/WikiCredit.tsx';
import { HomeHero } from '@/components/home/HomeHero.tsx';

/** หน้าแรก: ภาพหลัก + ชื่อเว็บ + กริดเครื่องมือ + ทางลัด + ตัวละคร (ปุ่มเป็น HTML จริงทั้งหมด) */
export default function Home() {
  return (
    <div className="flex flex-col gap-10">
      <HomeHero />
      <div className="flex flex-col gap-3 border-t border-bronze-dim pt-6">
        <p className="text-xs text-faint">ภาพไอเท็ม/สกิล/มอนโหลดตรงจาก The Portal Wiki — เป็นลิขสิทธิ์ของผู้พัฒนาเกม เว็บนี้ไม่ได้เก็บไฟล์ภาพไว้เอง · ภาพตัวละคร/ฉาก/ไอคอนประจำเว็บเป็นภาพคอนเซ็ปต์ของโปรเจกต์ (แฟนเมด)</p>
        <WikiCredit sources={[]} />
      </div>
    </div>
  );
}
