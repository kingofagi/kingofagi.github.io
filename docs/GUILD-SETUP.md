# ตั้งค่าระบบกิลด์ (Supabase + ล็อกอินด้วย Discord)

หน้า `/guild/` ใช้ฐานข้อมูล Supabase ตัวเดียวสำหรับทุกกิลด์ ต้องตั้งค่า 4 ขั้นตอน (ทำครั้งเดียว ประมาณ 15 นาที)

## 1. สร้างโปรเจกต์ Supabase
1. ไปที่ https://supabase.com → New project (แผนฟรีพอ) · ตั้งรหัสผ่านฐานข้อมูลแล้วเก็บไว้
2. เปิด **SQL Editor** → วางเนื้อหาไฟล์ `supabase/guild.sql` ทั้งไฟล์ → Run (รันซ้ำได้ ไม่ลบข้อมูล)
3. **Project Settings → API**: จด `Project URL` (https://xxxx.supabase.co) และ `anon public` key

## 2. สร้างแอป Discord สำหรับล็อกอิน
1. https://discord.com/developers/applications → New Application (ตั้งชื่อเช่น "The Portal Toolkit")
2. เมนู **OAuth2** → คัดลอก `Client ID` และกด Reset Secret เพื่อได้ `Client Secret`
3. ใน **Redirects** ใส่: `https://xxxx.supabase.co/auth/v1/callback` (ใช้ URL โปรเจกต์ของข้อ 1) → Save

## 3. เปิดล็อกอิน Discord ใน Supabase
1. **Authentication → Sign In / Providers → Discord** → เปิด Enable · ใส่ Client ID / Client Secret จากข้อ 2 → Save
2. **Authentication → URL Configuration**
   - Site URL: `https://kingofagi.github.io`
   - Redirect URLs: เพิ่ม `https://kingofagi.github.io/guild/` (ถ้าทดสอบในเครื่องเพิ่ม `http://localhost:3000/guild/`)

## 4. ใส่ค่าให้เว็บ (GitHub)
repo `kingofagi/kingofagi.github.io` → **Settings → Secrets and variables → Actions → แท็บ Variables → New repository variable**
- `SUPABASE_URL` = Project URL
- `SUPABASE_ANON_KEY` = anon public key (เป็นค่าสาธารณะ ความปลอดภัยอยู่ที่ RLS ในฐานข้อมูล — **ห้ามใช้ service_role key**)

จากนั้นไปแท็บ **Actions → deploy-pages → Run workflow** (หรือ push อะไรก็ได้) · log ของขั้น build จะขึ้น `guild db: https://xxxx.supabase.co`

ทดสอบในเครื่อง: สร้างไฟล์ `.env.local` ใส่ `NEXT_PUBLIC_SUPABASE_URL=...` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY=...` แล้ว `npm run dev`

## อัปเดตฐานข้อมูล (ทุกครั้งที่ guild.sql เปลี่ยน)
เปิด SQL Editor → วาง `supabase/guild.sql` ทั้งไฟล์ → Run ซ้ำได้ ข้อมูลเดิมอยู่ครบ (v2: รูปกิลด์ + ที่เก็บรูป `guild-emblems`, ชื่อ/ID Discord, UserID ในเกม, role ที่แท็กได้ · v3: ห้อง Discord หลายห้อง ส่งจากฐานข้อมูลด้วย pg_net, นัดประเภทลงอะบิส, สมาชิกโพสต์หาตี้ได้)

## สิทธิ์ในกิลด์
| ทำอะไร | สมาชิก | รองหัวหน้า | หัวหน้า |
|---|:-:|:-:|:-:|
| ดูข้อมูลกิลด์ / ตอบรับนัด / แก้โปรไฟล์ตัวเอง / ลงของที่ต้องการ / ฝากของเข้าคลัง | ✓ | ✓ | ✓ |
| โพสต์หาตี้ (ตีบอส / ลงอะบิส) แก้-ลบ-ส่งซ้ำโพสต์ของตัวเอง | ✓ | ✓ | ✓ |
| เขียนประกาศ · สร้าง/แก้นัดทุกประเภท · แท็ก role · จัดปาร์ตี้ · เช็คชื่อ · แบ่งของ · ปรับแต้ม · เบิกคลัง · ตั้งค่ากิลด์ · ห้อง Discord (webhook) | | ✓ | ✓ |
| เชิญสมาชิกออก | | เฉพาะยศสมาชิก | ✓ |
| ตั้งยศ · โอนหัวหน้า · ลบกิลด์ | | | ✓ |

ทุกสิทธิ์ตรวจที่ฐานข้อมูล (RLS + ฟังก์ชัน RPC ใน `supabase/guild.sql`) ไม่ใช่แค่ซ่อนปุ่ม · คนที่ไม่ใช่สมาชิกอ่านข้อมูลกิลด์ไม่ได้เลย · webhook Discord เห็นเฉพาะหัวหน้า/รอง

## ทดสอบ
- `supabase/guild.sql` ทดสอบกับ PostgreSQL 16 จริง (สร้าง/เข้า/ออก/โอนหัวหน้า/สิทธิ์ทุกตาราง/แต้ม/คลัง)
- หน้าเว็บ: `python3 scripts/qa/guild-mock.py http://localhost:8767` (build ด้วย `NEXT_PUBLIC_SUPABASE_URL=https://fake.supabase.co` — สคริปต์จำลอง Supabase ด้วยการดักคำขอ)
