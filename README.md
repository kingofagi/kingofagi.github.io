# The Portal Toolkit (เครื่องมือแฟนเกม The Portal บน Roblox)

เว็บเครื่องมือสำหรับเกม The Portal: ตัวจับเวลาบอส, เครื่องคำนวณดาเมจ, วางแผนสเตต/สกิล/ของใส่ และ Build Planner แบบ Path of Building
> โปรเจกต์แฟน ไม่เกี่ยวข้องกับผู้พัฒนาเกมหรือ Roblox · ไม่อ่าน/แก้ไคลเอนต์เกม ไม่ดักแพ็กเก็ต — ข้อมูลสดมาจากผู้เล่นรายงานเท่านั้น

## เครดิตข้อมูล (CC BY-SA 3.0)
ข้อมูลเกมทั้งหมดใน `/data` ดึงจาก **[The Portal Wiki](https://roblox-the-portal.fandom.com)** ผ่าน MediaWiki API โดยผู้ร่วมเขียนวิกิ
เผยแพร่ภายใต้ [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) — ทุกรายการมี `source: { title, url, fetchedAt }` ชี้กลับหน้าต้นทาง
และทุกหน้าเว็บที่แสดงข้อมูลวิกิต้องแสดงเครดิต + ลิงก์ต้นทาง + วันที่ดึง (ดู [ATTRIBUTION.md](ATTRIBUTION.md))

## พฤติกรรมปัจจุบัน (แหล่งจริง — ข้อความใน milestone/อัปเดตเก่าด้านล่างที่ขัดกับส่วนนี้ถือว่าถูกแทนที่แล้ว)
- **เทียบบิลด์ (`/compare/`)**: เลือกได้ 1–10 บิลด์ (`COMPARE_MAX_BUILDS` ใน `src/lib/limits.ts`) · สเตตัส/DPS **รวม** บัฟอาหาร/สกิลบัฟที่เปิดในบิลด์ และสกิลแฝง (Mastery) ที่ทำงาน — ทดสอบใน `tests/engine/qa-audit.test.ts` · DPS รวม = ทุกสกิลโจมตีที่ลงไว้รวมกัน (ไม่คิดคูลดาวน์ทับกัน) · TTK / ตีกี่ทีตาย = ใช้สกิลหลัก (DPS สูงสุด) อย่างเดียว · Codex ไม่อยู่ในโค้ดแชร์ (ผูกกับเครื่อง)
- **Mastery**: คอลัมน์ "Damage" ในวิกิคิดเป็น **Dmg Up %** (ยังไม่ยืนยัน — วิกิไม่ระบุหน่วย) · คิดเข้าทุกหน้า (build/compare/planner/gear/damage) ผ่าน `computeBuild` ตัวเดียวกัน
- **Defender**: Body Slam ฐานดาเมจ = DEF · Whirlwind = 70% DEF + P.ATK (ตามช่อง "Damage based on" ของวิกิ) · Timber Charge = % Max HP
- **หามอนฟาร์ม**: คะแนน = EXP ÷ HP ที่ต้องตีจริง (HP ÷ ตัวคูณดาเมจหลังธาตุ/ขนาด/ป้องกัน) — **ไม่ใช่ EXP ต่อชั่วโมง** (ไม่รวมเวลาเดิน/รอเกิด) · DEF/MDEF มอนจาก VIT×2 / WIS เป็นสมมติฐาน
- **รูปโพสตลาด / การ์ดตัวละคร**: วาดด้วย canvas จากข้อมูลบิลด์จริง (ไม่ใช้ AI เจนข้อความ) · สีชื่อสเตตัส = ระดับค่าสุ่ม (roll %) ของสเตตัสนั้นตาม `RARITY_BANDS` ไม่ใช่ rarity ของไอเท็ม · รูปไอเท็มจากวิกิโหลดแบบ CORS — โหลดไม่ได้จะใช้ตัวอักษรแทนและยัง export ได้
- **ดีไซน์เดียว (ธ.ค. 2026)** — ลบระบบธีมทั้งหมดแล้ว · แนวมินิมอลแบบโชว์รูม (ดำ/ขาว ขอบคม ตัวหนังสือใหญ่ แถบแดง `--color-signal` ใช้น้อย) ตัวแปรสีอยู่ใน `globals.css` · ภาพใน `public/art/brand/` (ตัวละคร 6 ตัว ฉาก 6 ภาพ ตราวงกลม ไอคอน 32 อัน) ตัดจากภาพที่ผู้ใช้สร้างด้วย `scripts/assets/brand-art.py` · `src/lib/art.ts` = รายชื่อ/ทางไปภาพ · ตัวละครที่เลือกบนเวทีหน้าจัดชุดจำไว้ใน `portal-char-v1` และเป็นค่าเริ่มต้นของการ์ด/รูปโพสต์
- **ระบบกิลด์** (`/guild/`): Supabase + ล็อกอิน Discord · ตาราง/สิทธิ์/RPC ใน `supabase/guild.sql` · ตั้งค่าตาม `docs/GUILD-SETUP.md` (ตัวแปร GitHub `SUPABASE_URL`, `SUPABASE_ANON_KEY`) · ยังไม่ตั้ง = หน้าแจ้งว่ายังไม่เชื่อมฐานข้อมูล
- **วันที่ข้อมูล**: footer = วันที่ชุดข้อมูลมอน (`monsters.json` meta) · การ์ดเครดิตแต่ละหน้า = วันที่ดึงของหน้าวิกิที่หน้านั้นใช้ จึงต่างกันได้

## สถานะ Milestone
| | งาน | สถานะ |
|---|---|---|
| M1 | Data pipeline (scrape + zod + /data + GitHub Action รายวัน) | ✅ เสร็จ (17 ชุดข้อมูล) |
| M2 | Engine + test หัวข้อ 12 | ✅ เสร็จ (test ผ่านทั้งหมด — ดูหมายเหตุข้อ 1 และ 5 ด้านล่าง) |
| M3 | Damage Calculator + ตารางมอนฟาร์ม (Next.js static export) | ✅ เสร็จ (`/damage/`, `/farm/`) |
| M4 | Boss Timer (`/boss/`) — เอาเวลาในเกม/อากาศ/Abyss ออกแล้ว (2026-12-04) | ✅ เสร็จ — โหมดในเครื่อง ทดสอบแล้ว · โหมดกิลด์ Supabase ยังไม่ได้ทดสอบจริง |
| (M6/M7 บางส่วน) | หน้าช่องใส่ของ + Stat sheet + ดาเมจทุกสกิล + เทียบดาเมจในเกม (`/build/`) | ✅ เวอร์ชันแรก |
| M5 | Stat/Skill Planner + optimizer (`/planner/`) | ✅ เสร็จ |
| M6 | Gear Planner: ชุดของ, จำลองตีบวก, Transmute, Identify/Spirit Stone Advisor (`/gear/`) | ✅ เสร็จ |
| M7 | Build Planner แบบ PoB: share code/ลิงก์ (`/b/#code`), คลัง build, เทียบ 1–10 build (`/compare/`), ตรวจอัตโนมัติ, แสดงส่วนต่าง | ✅ เสร็จ |
| M8 | เครื่องคำนวณเสริม (`/tools/`) + Discord bot (`bot/`) | ✅ เสร็จ — bot ยังไม่ได้ทดสอบกับ Discord จริง |

## คำสั่ง
```bash
npm install
npm run scrape                 # ดึงทุกชุด (ใช้แคช .cache/wiki 20 ชม.) ~5 นาทีครั้งแรก
npm run scrape -- --only monsters,skills
npm run scrape -- --fresh      # ไม่ใช้แคช (CI ใช้แบบนี้)
npm run check:rules            # เทียบ src/engine/constants.ts กับหน้าวิกิ
npm test                       # Vitest: engine + scraper + ตรวจไฟล์ /data
npm run typecheck
npm run dev                    # เปิดเว็บโหมดพัฒนา http://localhost:3000
npm run build                  # สร้างเว็บ static ไว้ที่ out/ (deploy Vercel/GitHub Pages ได้)
npm run start                  # เปิด out/ ที่ http://localhost:3000 (ต้องมี Python)
```
> เว็บจริง: https://kingofagi.github.io/ (repo `kingofagi/kingofagi.github.io` → อยู่ที่ root ไม่มี base path) · ถ้า deploy ใน repo ชื่ออื่น workflow จะตั้ง `NEXT_PUBLIC_BASE_PATH=/ชื่อ-repo` ให้เอง

## โครงสร้าง
```
data/                     ข้อมูลจากวิกิ (JSON) — ห้ามแก้มือ ให้รัน scrape
scripts/scrape/
  lib/api.ts              MediaWiki client: UA ทั่วไป (ไม่มีอีเมล), หน่วง ≥500ms, retry backoff, แคช
  lib/page.ts             แปลง HTML → infobox + ตาราง (key = หัวคอลัมน์ ไม่อิงลำดับ)
  datasets.ts             นิยาม 17 ชุดข้อมูล
  run.ts                  รัน + validate zod (ไม่ผ่าน = ไม่เขียนไฟล์, exit 1)
  check-rules.ts          ตรวจ constants.ts กับวิกิ (ไม่ตรง = exit 2)
  diff-summary.ts         สรุป diff สำหรับ PR รายวัน
src/data/schemas.ts       zod schema ของทุกไฟล์ใน /data
src/engine/               pure functions (ไม่มี UI)
  constants.ts            กฎ/สูตรของเกม — ที่เดียวที่ใส่ค่าเกมในโค้ดได้ + ตัวเลือก "ยังไม่ยืนยัน"
  stats.ts damage.ts defence.ts gear.ts skills.ts boss.ts prob.ts build-codec.ts types.ts
tests/                    engine/spec12.test.ts = test หัวข้อ 12
.github/workflows/update-data.yml   cron วันละครั้ง → PR ถ้าข้อมูลเปลี่ยน
```

## ข้อมูล /data
monsters (31) · skills (34) · jobs (4) · equipment (268) · spirit-stones (27) · pets (20) · mounts (15) · recipes (233) ·
crops (9) · buff-foods (23) · titles (148) · races (12) · skill-books (104) · weather · identify · upgrade · transmute · abyss

ค่าที่วิกิไม่มีเก็บเป็น `null` (ไม่เดา) เช่น `crops.sellPrice` (วิกิไม่มีราคาในตารางรวม), `mounts.canFly` (วิกิไม่ระบุตรงๆ)

## M3 — ข้อสันนิษฐานในหน้าเว็บ (มีป้าย "ยังไม่ยืนยัน")
- DEF/MDEF ของมอน = VIT×2 / WIS×1 (สูตรเดียวกับผู้เล่น; MDEF ตรงกับสเปกข้อ 12.2) — วิกิไม่มี DEF ของมอนโดยตรง
- เวลาชาร์จ cast bar: ยังไม่รู้สูตรจาก Cast Spd → ให้ผู้ใช้กรอกเอง · รอบโจมตีปกติ = 1 ÷ Atk Spd
- MP ระหว่างสู้ = (MP/s + 0.2% Max MP) × 0.5 ต่อ tick
- Timber Charge คิดจาก % Max HP แทน ATK · ~~ค่า Damage ของสกิล Mastery ยังไม่นำมาคิด~~ → คิดแล้วเป็น Dmg Up %

## M8 — เครื่องคำนวณเสริม + Discord bot
- `/tools/`: ดรอป/กาชา (โอกาสต่อการฆ่าจากช่องดรอปจริง + negative binomial + แปลงเงินตามเรทที่กรอก), ความเร็วเดิน (อาหาร/อากาศ/พาหนะ, cap 32),
  ฟาร์มพืช (ราคา × น้ำหนัก × กลายพันธุ์ จากหน้า Crops), หลอมแร่ (แตกวัตถุดิบ, 8 crucible, Blower 2 ช่อง/ตัว, เชื้อเพลิง), ไฟฟ้า (Solar/Generator/Battery/Blower), ขุดแร่ (ผู้ใช้กรอกค่าฐาน)
- ข้อมูลใหม่: `electricals`, `smelting-rules`, `crop-rules`, `images` (ลิงก์ภาพจากวิกิ) · `crops.sellPrice` จากหน้าพืชแต่ละชนิด
- **Discord bot** (`bot/`): `/killed <boss> [server] [time]`, `/timers`, `/next <boss>` ใช้ตาราง Supabase เดียวกับหน้าเว็บ (รหัสกิลด์เดียวกัน)
  ```powershell
  cd bot; npm install
  $env:DISCORD_TOKEN='...'; $env:DISCORD_APP_ID='...'; $env:DISCORD_GUILD_ID='...'
  $env:SUPABASE_URL='https://xxxx.supabase.co'; $env:SUPABASE_ANON_KEY='...'; $env:GUILD_CODE='...'
  npm start
  ```
  สร้าง bot ที่ discord.com/developers → Bot → Reset Token (ห้ามแชร์/commit โทเคน) → OAuth2 URL scope `bot applications.commands` → เชิญเข้าเซิร์ฟ
  เวลาใน `/killed time:` ใช้ HH:MM เวลาไทย หรือ "เหลือ 12:30" · กันสแปม 1 รายงาน/10 วิ/คน

## ธีมแฟนตาซีมืด (TASK-fantasy-ui, 2026-12-03)
- ต้นแบบ: `design/build-page.reference.html` · ภาพ: `public/art/` · tokens/ฟอนต์/utility (`clip-oct`, `clip-oct-sm`, `clip-hex`) ใน `src/app/globals.css`
- คอมโพเนนต์: `src/components/fantasy.tsx` (Diamond, LogoGem, OrnamentHeading, Chip, FrameCard, GemButton, WarnRow) + `ui.tsx` (Card/inputs ธีมใหม่)
- เว็บมืดอย่างเดียว (`<html class="dark">`, `color-scheme: dark`) · ฟอนต์โหลดจาก Google Fonts ตอน build ผ่าน `next/font` (ต้องต่อเน็ตตอน build)

## แก้ตามที่ผู้ใช้ขอ (2026-12-03)
1. **สกิล passive** — การ์ด "สกิล passive" ในหน้า Build (Mastery 5 ตัว) นับเข้าสเตต: Crit DMG/Rate, Ign DEF, MP Regen, และ Damage (~~คิดเป็น P.ATK/M.ATK ค่าคงที่~~ → ตอนนี้คิดเป็น Dmg Up % — ดู "พฤติกรรมปัจจุบัน") · Mastery ทำงานเมื่อถืออาวุธที่ตรง (นับทั้ง 2 มือ)
2. **มือรองใส่อาวุธมือเดียวได้ (dual wield)** — ตามหน้า Weapon Rules: Blunt/Dagger/Staff/Sword มือเดียว, ค่าอาวุธ 2 ชิ้นเฉลี่ย, ดาเมจ ×0.8 ทุก hit, โจมตีปกติ 2 ครั้ง, ขนาดเฉลี่ย, ธาตุต่างกันถือคู่ไม่ได้ (สเปกเดิมระบุแค่ Dagger/Sword — ใช้ตามวิกิ)
3. **Boss Timer แก้เวลา = เวลาที่เหลือตอนนี้** (นาที:วินาที) และฟอร์มรายงานกรอก "เหลือเวลาเกิดอีก" ได้
4. **Boss Timer จับเฉพาะมินิบอส** (Junk King, Queen Bakung, Sir Brankal, Tin Tortoise)
5. **ภาพจากวิกิ** — ไอเทม/หิน/สัตว์/พาหนะ/สกิล/มอน/พืช 540 หน้า โหลดตรงจาก static.wikia.nocookie.net (ไม่ส่ง referrer → ได้ภาพย่อ) ไม่เก็บไฟล์ภาพในโปรเจกต์ · ภาพเป็นลิขสิทธิ์ของผู้พัฒนาเกม

## M7 — Build Planner แบบ PoB
- Share code = Build (สเปก 5) → JSON → lz-string · ลิงก์เป็น `/b/#<code>` (เว็บ static ใช้ hash แทน `/b/<code>`) · ตรวจโค้ดด้วย zod ทุกครั้ง
- เพิ่มช่อง Head/Bag/Wing, `mount` และ `slots` (ช่องหินตอนได้มา) ใน schema เพราะเป็นช่องจริงในวิกิ
- คลัง build ในเครื่อง (สูงสุด 50) · ยังไม่มีบัญชี/เซิร์ฟเวอร์ และคลังสาธารณะ (ทางเลือกในสเปก)
- ตรวจอัตโนมัติ: เกิน cap, สเตตถาวรไม่พอทั้งสกิลและอาวุธ, Mastery ไม่ตรงอาวุธ, Dmg Up ชน 150% · แถบส่วนต่างทุกครั้งที่แก้ (DPS ±%, สเตต ±)

## M6 — Gear Planner
- ตีบวก: Markov chain (ปลอดภัย / ลด 1 ขั้นที่ +7–+8 / แตกที่ +9–+10 ตามโอกาสของหินจากวิกิ, ลดไม่ต่ำกว่า +5) → โอกาสสำเร็จ/แตก, หินและจำนวนครั้งคาดหมาย + เปอร์เซ็นไทล์ 50/90% (Monte Carlo 10,000 รอบ)
- ค่า Tria = ค่าฐานตาม Tier × จำนวนครั้ง (×2 ที่ Erenna) — **ยังไม่ยืนยัน** วิกิให้แค่ค่าฐาน
- Transmute: เทียบ DPS 4 ร่าง (คง roll% เดิม) + แตกวัตถุดิบ Heart → Gem/Crystal → Chip/Core → Stone พร้อมชั่วโมงหลอม
- Identify: จัดอันดับค่าที่เพิ่ม DPS มากสุด, เก็บไว้/ส่องใหม่ (เทียบค่าเฉลี่ยการส่อง 1 ครั้ง), จำนวนแว่นที่ต้องใช้ (เฉลี่ย/50%/90%)
- Spirit Stone: แนะนำหินต่อชิ้นตามเป้า หรือเฉลี่ยมอนในช่วงด่าน Abyss · ชุดของ: บันทึก/ใส่/ลบ/เทียบตาราง (สูงสุด 20 ชุด)

## M5 — วางแผนสเตตและสกิล
- ใช้ build จากหน้าช่องใส่ของ (เผ่า/ของ/หิน/สัตว์) เป็นจุดตั้งต้น · เป้าหมาย: DPS (≈ TTK) หรือดาเมจต่อการร่าย ของสกิลที่ติ๊ก (ใส่น้ำหนักได้)
- Marginal value: +แต้มถัดไปในแต่ละสเตตได้ดาเมจเพิ่มกี่ % (เฉลี่ยจาก +3 แต้ม ลดผลปัดเศษ)
- Optimizer greedy เคารพ cap 99 และสเตตขั้นต่ำจากสกิลเป้าหมาย (เลเวล × 3) · ไม่รับประกันค่าดีที่สุดแบบ global
- แผนรายเลเวล: เติมสเตตที่ล็อกก่อน แล้ว greedy · หนังสือแต่ละ Tier + แหล่งดรอป/ร้านจาก skill-books.json · ลำดับอ่านหนังสือที่คุ้มสุด
- ~~ยังไม่รวมผลของสกิล passive (Mastery), บัฟ และอาหาร~~ → ตอนนี้รวมแล้ว (ใช้ `computeBuild` ร่วมกับหน้า build — ดู "พฤติกรรมปัจจุบัน")

## M4 — Boss Timer แบบกิลด์ (Supabase)
1. สร้างโปรเจกต์ที่ supabase.com (ฟรี) → SQL Editor → รัน `supabase/schema.sql`
2. Project Settings → API → คัดลอก URL และ anon public key
3. หน้า Boss Timer → ตั้งค่า → โหมด "กิลด์" → ใส่ URL, anon key และรหัสกิลด์ (แชร์เฉพาะคนในกิลด์)
- ทุกคำขอส่ง header `x-guild-code` และ RLS อนุญาตเฉพาะแถวที่รหัสกิลด์ตรงกัน · ลบ = soft delete เก็บประวัติผู้รายงาน
- ซิงค์ทุก 15 วิ ขณะเปิดหน้า (ยังไม่ใช้ Supabase Realtime เพื่อไม่เพิ่ม dependency)
- Discord webhook: ใส่ URL ในหน้าตั้งค่า (เก็บในเบราว์เซอร์นี้เท่านั้น) · Discord bot (/killed /timers /next) อยู่ใน M8

## สิ่งที่ต่างจากสเปก (ตรวจกับวิกิ ธ.ค. 2026)
1. **Defence curve ข้อ 12.1** — ตารางวิกิแสดง def 60 → 667 (ปัดเศษปกติ) แต่ pipeline ปัดลงทุกขั้นจะได้ 666 · test ตรวจทั้ง 2 แบบ
2. **Transmute ข้อ 12.5** — วิกิไม่มี Physical Damage ในเรนจ์ของ Electrum Orrery / Behemoth Staff จึงคำนวณ P.ATK 76 → 91 จากข้อมูลไม่ได้
   (M.ATK/Dmg Up/Max MP/MP/s ตรงตามสเปก) · test จะตรวจ P.ATK อัตโนมัติถ้าวิกิเพิ่มเรนจ์
3. วิกิเรียก Dmg Up ว่า "Damage Bonus" บนหน้าไอเทม → เพิ่มใน `STAT_ALIASES`
4. **P.Block** ไม่ถูกคูณด้วยการตีบวก (หน้า Upgrade) — สเปกไม่ได้ระบุ เพิ่มแล้ว
5. อาวุธ **2H Shooter** (Small 100 / Medium 100 / Large 75) มีในหน้า Weapon Rules แต่ไม่อยู่ในสเปก — เพิ่มแล้ว
6. หน้าสโตน `Spirit Stone: X` เป็น redirect ไป `SS: X` → ใช้ Category:Spirit Stones แทน allpages prefix

## ตั้งค่า Deploy (ทำเองบน GitHub)
- สร้าง repo แล้ว push โฟลเดอร์นี้ · Settings → Actions → General → Workflow permissions: **Read and write** + อนุญาตให้สร้าง PR
- Supabase/Discord (M4) ต้องสร้างบัญชีและคีย์เอง แล้วใส่เป็น GitHub/Vercel secrets — ห้าม commit คีย์

## อัปเดต 2026-12-03 — บัฟ + ดาเมจต่อลูก
- หน้า `/build/` มีการ์ด **บัฟ · อาหาร + สกิล**: อาหารหมวดละ 1 จาน (ATK/DEF/Speed) จาก `data/buff-foods.json`, สกิลบัฟ Battle Cry / Enchant Weapon / Iron Wall / Bless (ค่าตามเลเวลจากวิกิ แก้เองได้ — ยังไม่ยืนยันหน่วย)
- บัฟคิดเข้าสเตต + damage pipeline (บัฟดาเมจ % ขั้น 5 รวม cap 150% กับ Dmg Up, Size DMG จากอาหาร) ใช้ร่วมกับหน้า planner/gear/compare/แชร์
- การ์ดสกิล: ดาเมจ **ต่อ 1 ลูก** (ช่วง min–max), คริต่อลูก, ตัวเลือก "โดนกี่ลูก" → ดาเมจรวม, DPS · ลบช่องกรอกดาเมจในเกมออก
- share code เก็บบัฟใน `buffs: string[]` (`food:<ชื่อ>`, `skill:<ชื่อ>:<เลเวล>[:ค่า]`)
- ปุ่ม "ส่งไปหน้าคำนวณดาเมจ" อยู่บนสุดของ /build/ — ส่งสเตต + บัฟ + ถือคู่ + **หินทุกก้อนจากอาวุธและของสวมใส่** แล้วพาไป /damage/ (ช่องหินในหน้าคำนวณยืดตามจำนวน)
- หินที่ใส่เกินช่องตามกฎตีบวก **ยังนับทุกก้อน** (แค่เตือนสีส้มให้ตรวจ) · ตัวแก้ไขชิ้นของกด "+ เพิ่มช่องหิน" ได้ถึง 4
- Mastery: คอลัมน์ "Damage" ในวิกิ = **Dmg Up %** (เดิมคิดเป็น P.ATK/M.ATK) — ยังไม่ยืนยัน
- การ์ดบัฟมีรูปอาหาร/สกิลจากวิกิ
- **Codex** แยกตามเผ่า/ขนาด/all แบบหน้า Combat Stats ในเกม (`src/engine/codex.ts`) — ใช้ค่าที่ตรงกับเป้า รวมเป็นตัวคูณเดียว (ยังไม่ยืนยัน) · กรอกได้ทั้งหน้าจัดชุดและหน้าคำนวณดาเมจ · ผูกกับบัญชี ไม่ใส่ใน share code
- การ์ดสเตตัสเรียงตามหน้า Combat Stats ในเกม + เผ่า/ธาตุ/ขนาด/Codex/ขุดแร่ · ค่าที่บัฟเพิ่มมีป้าย "บัฟ +x"
- ชื่อเมนูใหม่: จัดชุดตัวละคร · คำนวณดาเมจ · จับเวลาบอส · แจกแต้ม & สกิล · ตีบวก & หิน · หามอนฟาร์ม · เครื่องมืออื่นๆ
- จับเวลาบอส: การ์ดอยู่บนสุด รูปบอสใหญ่ เวลานับถอยหลังตัวใหญ่ ชื่อห้อง/เซิร์ฟมีสีประจำตัว (ชื่อเดียวกัน = สีเดียวกัน)
- หน้าคำนวณดาเมจมีการ์ด **จากหน้าจัดชุดตัวละคร**: ซิงค์สเตตอัตโนมัติ (ปิดได้) + แสดงบัฟอาหาร/สกิลบัฟ/หิน/Codex พร้อมรูป + เปิด/ปิดบัฟได้จากหน้านี้ (`BuildLinkCard.tsx`, `use-build-stats.ts`, `build-to-calc.ts`)
