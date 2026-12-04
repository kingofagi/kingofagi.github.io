# งาน: เปลี่ยนหน้าตาเว็บเป็นธีมแฟนตาซีมืด + ออกแบบหน้า `/build/` ใหม่

> ไฟล์นี้คือคำสั่งให้ Claude Code ทำงานใน repo `theportal-toolkit`
> **เปลี่ยนเฉพาะหน้าตา (UI/CSS/JSX)** — ห้ามแตะ `src/engine/`, `data/`, `scripts/`, schema, store หรือสูตรคำนวณใดๆ

## 0. อ่านก่อนเริ่ม
1. `design/build-page.reference.html` — ต้นแบบดีไซน์ที่อนุมัติแล้ว (เป็นไฟล์ `.dc.html` จาก Claude Design: มาร์กอัปใน `<x-dc>`, สไตล์อยู่ใน `<helmet><style>` และ inline style, ข้อมูลตัวอย่างอยู่ใน `<script>` ท้ายไฟล์) **ใช้เป็นแบบเรื่องสี ระยะ ฟอนต์ รูปทรง และการจัดวางเท่านั้น** ห้ามก็อปข้อมูลตัวอย่าง (ไอเท็ม, ค่าสเตตรวม, +7) ไปใส่ในโค้ด — ข้อมูลจริงมาจาก store/engine ที่มีอยู่แล้ว
2. `src/components/build/BuildPlanner.tsx`, `GearBoard.tsx`, `PieceEditor.tsx`, `ShareCard.tsx`
3. `src/components/ui.tsx`, `src/components/Nav.tsx`, `src/app/layout.tsx`, `src/app/globals.css`

## 1. ภาพที่เตรียมไว้แล้ว (`public/art/`)
| ไฟล์ | ใช้ที่ |
|---|---|
| `hero-adventurer.webp` | ตัวละครกลางกระดานช่องใส่ของ (พื้นหลังโปร่งใส 633×900) |
| `slot-hat.jpg` | Upper Headgear (หมวก) |
| `slot-gloves.jpg` | Hands |
| `slot-chest.jpg` | Chest |
| `slot-pants.jpg` | Legs |
| `slot-boots.jpg` | Feet |
| `slot-amulet.jpg` | Necklace |
| `slot-bangle.jpg` | Bracelet |
| `slot-weapon.jpg` | Main Hand |
| `slot-shield.jpg` | Off Hand |
| `slot-bag.jpg` | Bag |
| `slot-pet.jpg` | Pet |
| `slot-mount.jpg` | Mount |

ช่องที่ไม่มีภาพ (Wing, Head, Middle Headgear, Lower Headgear) ให้แสดงไอคอน SVG รูปเพชร + เครื่องหมายบวก (ดูในไฟล์ต้นแบบ) ภาพช่องเป็นพื้นครีม `#efe6d6` ตั้งใจให้ดูเหมือนการ์ดไอเท็ม
ใช้ `<img>` ธรรมดา + prefix `process.env.NEXT_PUBLIC_BASE_PATH ?? ''` (เว็บเป็น static export และอาจ deploy ใต้ชื่อ repo)

## 2. Design tokens (ใส่ใน `globals.css` ด้วย Tailwind v4 `@theme`)
```css
@theme {
  --color-obsidian: #0b0e13;   /* พื้นหน้าเว็บ */
  --color-night: #0e1218;      /* แถบ nav, section สลับ */
  --color-panel: #121820;      /* การ์ด/แผง */
  --color-panel-2: #1b232c;    /* ชิป, ช่องสเตต */
  --color-rune: #222b35;       /* เส้นแบ่งแถวในแผง */
  --color-parchment: #ece4d4;  /* ตัวอักษรหลัก */
  --color-parchment-hi: #f3ead8; /* หัวข้อ */
  --color-muted: #d9ccb6;      /* ตัวอักษรรอง (ผ่าน 4.5:1 บน panel) */
  --color-faint: #b9ad98;      /* คำอธิบายเล็ก */
  --color-bronze: #c08a52;     /* เส้นกรอบ, label หมวด */
  --color-bronze-hi: #e0aa6c;
  --color-bronze-dim: #4a3826; /* เส้นขอบ section */
  --color-leather: #5a4330;
  --color-gem: #3fd0bd;        /* accent หลัก: ปุ่มหลัก, ค่าตัวเลข, ช่องที่เลือก */
  --color-gem-hi: #7ff5e4;
  --color-gem-deep: #1f7f75;
  --color-ember: #e9b77f;      /* ค่าสเตตหมวด DEFENSE */
  --color-card: #efe6d6;       /* พื้นภาพไอเท็ม */
  --font-display: var(--font-cinzel), var(--font-noto-serif-thai), serif;
  --font-sans: var(--font-inter), var(--font-noto-sans-thai), system-ui, sans-serif;
}
```
- ฟอนต์: โหลดด้วย `next/font/google` ใน `layout.tsx` — `Cinzel` (500, 700), `Noto_Serif_Thai` (500, 700), `Noto_Sans_Thai` (400, 500), `Inter` (400, 500) แล้วผูก CSS variable ตามชื่อข้างบน (ไม่ต้องเพิ่ม dependency)
- หัวข้อทุกระดับใช้ `font-display`; หัวข้อภาษาอังกฤษตัวเล็กแบบ “BUILD PLANNER / SKILL TOME / ATTACK” ใช้ Cinzel ตัวพิมพ์ใหญ่ `tracking-[0.25em]` สี bronze
- **ธีมมืดอย่างเดียว**: ตั้ง `color-scheme: dark`, `themeColor` เป็น `#0b0e13`, ลบคลาส `dark:` ที่ไม่จำเป็นในไฟล์ที่แก้ (ไม่ต้องตามลบทั้งเว็บ แต่ห้ามให้หน้าใดเป็นพื้นขาว)

### utility รูปทรงและแอนิเมชัน (ใส่ใน `globals.css`)
```css
@utility clip-oct    { clip-path: polygon(14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px),0 14px); }
@utility clip-oct-sm { clip-path: polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px); }
@utility clip-hex    { clip-path: polygon(16px 0,calc(100% - 16px) 0,100% 50%,calc(100% - 16px) 100%,16px 100%,0 50%); }
@keyframes spin-rev { to { transform: rotate(-360deg); } }
@keyframes portal-pulse { 0%,100% { opacity: .55 } 50% { opacity: .9 } }
```
- กรอบแบบมีขอบ = 2 ชั้น: ชั้นนอก `clip-oct` พื้นสี/ไล่สีกรอบ + `p-[2px]`, ชั้นในใช้ `clip-oct` พื้น panel (clip-path ตัด border/box-shadow ทิ้ง จึงต้องทำแบบนี้ และใช้ `filter: drop-shadow()` ที่ตัวแม่แทนเงา)
- แอนิเมชันทุกตัวใส่ `motion-safe:` เท่านั้น

## 3. คอมโพเนนต์กลาง (`src/components/ui.tsx` + ไฟล์ใหม่ `src/components/fantasy.tsx`)
- `Card` → แผง `clip-oct bg-panel p-6` หัวข้อ `font-display text-[22px] text-parchment-hi` (คง API เดิม `title/right/children/className` เพื่อให้ทุกหน้าใช้ต่อได้ทันที)
- เพิ่ม `FrameCard` (กรอบ 2 ชั้น เส้นไล่สี `linear-gradient(160deg, bronze, leather 45%, gem-deep)`) สำหรับแผงไอเท็มที่เลือก
- `GemButton` variant `primary` = `clip-hex bg-gem text-[#071311] min-h-12 px-9`; `secondary` = กรอบ bronze 1px รอบ `clip-hex bg-panel text-[#e9d6b4]`; hover `brightness-115`, focus-visible outline gem 2px
- `Chip` = `clip-oct-sm bg-panel-2 text-[13px] px-3.5 py-1.5` มีเพชรเล็ก 8px สี gem นำหน้า
- `OrnamentHeading` = เส้น bronze — ข้อความ Cinzel — เส้น bronze (ใช้ทั้งแบบกึ่งกลางและแบบเส้นยาวเต็มแถว)
- `Diamond` = SVG `<path d="M4 0 8 4 4 8 0 4Z"/>` ขนาดและสีตาม prop, `aria-hidden`
- input/select (`inp` ใน BuildPlanner และใน ui.tsx): `bg-panel-2 border border-bronze-dim text-parchment` focus เป็น `border-gem` (เอามุมโค้ง rounded ออก ใช้ `clip-oct-sm` ไม่ได้กับ input ที่มี focus ring → ใช้ `rounded-none`)

## 4. Layout + Nav (`layout.tsx`, `Nav.tsx`)
- ลบอีโมจิ 🌀 ออก ใช้โลโก้เพชรซ้อน 2 ชั้น (ดูในต้นแบบ) + คำว่า `PORTAL TOOLKIT` ด้วย Cinzel 700 tracking 0.12em
- header: `bg-night border-b border-bronze-dim min-h-[72px]` (ยัง sticky ได้)
- ลิงก์ nav: สี `muted`, hover สี gem; หน้าปัจจุบัน = สี gem + เส้นใต้ 2px gem + เพชรเล็กนำหน้า (คง `aria-current`)
- เพิ่มปุ่ม “ไทย / EN” แบบ `clip-oct-sm` เฉพาะถ้าระบบ i18n รองรับอยู่แล้ว ถ้าไม่รองรับให้ข้าม
- `main` ของ layout: ขยายเป็น `max-w-[1440px] px-4 md:px-[72px]` ; footer ทำเป็น 3 คอลัมน์ (เครื่องมือ / ข้อมูลเกม / เกี่ยวกับ) ตามต้นแบบ **ต้องคงข้อความเครดิตวิกิ + ลิงก์ CC BY-SA 3.0 + วันที่ดึงข้อมูล** (ดู ATTRIBUTION.md)

## 5. หน้า `/build/`
### 5.1 หัวหน้า (ย้ายจาก `page.tsx` เข้า BuildPlanner เพื่อใช้ข้อมูล store)
- `OrnamentHeading` “BUILD PLANNER”
- ป้ายชื่อแบบปลายแหลม (`clip-hex` 2 ชั้น ขอบ bronze 2px) ข้างในเป็น h1 Cinzel 40px: `{job} · {คำอธิบายอาวุธ}` เช่น “Warrior · สายดาบโล่” (สร้างจาก job + weaponType + handType + มี Off Hand หรือไม่; ถ้ายังไม่ใส่อาวุธ แสดงแค่ชื่อ job)
- คำโปรย 1 บรรทัด + แถว `Chip`: `{job} · {role}`, `สเตตหลัก {primaryStat}`, `เผ่า {race}`, `Lv.{level}`
- ปุ่ม: “คัดลอกลิงก์แชร์” (primary — เรียกฟังก์ชันเดียวกับใน ShareCard), “เทียบ build” (secondary → `/compare/`), “บันทึกลงคลัง” (secondary — ฟังก์ชันเดิมใน ShareCard) แล้วให้ ShareCard เหลือเฉพาะส่วนที่ปุ่มบนไม่ได้ครอบคลุม (ผลตรวจอัตโนมัติ, คลัง build)
- พื้นหลังส่วนหัว: `radial-gradient(ellipse 60% 100% at 50% 0%, rgba(63,208,189,.10), transparent 70%)`

### 5.2 กระดานช่องใส่ของ (`GearBoard.tsx`)
- โครงเดิม: ซ้าย 5 / กลางตัวละคร / ขวา 5 / ล่าง 6 — คอลัมน์ `grid-cols-[minmax(0,108px)_minmax(0,1fr)_minmax(0,108px)] gap-4` (มือถือลดเป็น 72px)
- **ช่อง (tile)**: `<button>` เหมือนเดิม → กรอบ `clip-oct` 2 ชั้น (นอก padding 3px) ภาพเต็มช่อง `object-cover` บนพื้น `card`; ใต้ช่องมี 2 บรรทัด: ชื่อช่อง (Cinzel/Serif Thai 12px สี bronze) และชื่อไอเท็ม (12px parchment) ตัดด้วย ellipsis
  - กรอบตามสถานะ: ว่าง = `#2a333d` และภาพจาง `opacity-25 grayscale` · ใส่แล้ว = ไล่สีตาม rarity เดิม (Common→bronze `#e0aa6c→#c08a52→#5a4330`, Uncommon→เขียว, Rare→ฟ้า, Epic→ม่วง, Legendary→ทอง) · **ช่องที่เลือก** = ไล่สี gem `#7ff5e4→#3fd0bd→#1f7f75` + `drop-shadow(0 0 12px rgba(63,208,189,.55))` · `warn` = outline แดง 2px
  - `+{upgrade}` มุมบนซ้าย Cinzel 700 สีเข้ม, ป้าย tier (`T4`) มุมล่างขวา `clip-oct-sm bg-obsidian text-gem 11px`, Legendary ใช้เพชรทองแทนอีโมจิ ⭐
  - hover: ยกขึ้น 3px + เรืองแสง gem จางๆ; `aria-pressed` = ช่องที่เลือก; `aria-label` = “{ชื่อช่อง}: {ชื่อไอเท็ม|ว่าง}”
- **ตัวละครกลาง** (แทน SVG ใน `Character()` ทั้งหมด): `figure` สูงขั้นต่ำ 600px (มือถือ 360px), เส้นบน-ล่าง bronze-dim, พื้น `radial-gradient(circle at 50% 44%, #11302d 0%, #0d1a1d 32%, #0b0e13 64%)`
  - ชั้นแสง: วงกลมเรือง gem (`portal-pulse` 5s), วงแหวนเส้นประ bronze หมุน 60s, วงแหวนจุด gem หมุนกลับ 90s, วงแหวนทึบบาง, เพชรประดับซ้าย/ขวา/บน, แสงวงรีใต้เท้า
  - ภาพ `hero-adventurer.webp` `object-contain` สูง ~88% + `drop-shadow(0 0 24px rgba(63,208,189,.25))`
  - คงการลากหมุนเดิม แต่จำกัด `rotateY` ±25° (ภาพเป็น 2D หมุนมากจะแบน) และคง `touch-pan-y`
  - ป้ายมุมบน: “ลากเพื่อหมุนตัวละคร” และ “ใส่แล้ว {n} / 16 ช่อง” (`clip-oct-sm` พื้นดำโปร่ง 85%)
- แถวล่างมีหัวคั่น `OrnamentHeading` “COMPANIONS · COSMETICS”

### 5.3 คอลัมน์ขวา
1. **แผงไอเท็มที่เลือก** (`FrameCard`, `aria-live="polite"`) — ใหม่: เก็บ state `selected` (ช่องล่าสุดที่แตะ, ค่าเริ่มต้น `Main Hand`)
   - หัว: “ช่องที่เลือก · {ชื่อช่อง}” + ป้าย `+{upgrade}` พื้น gem
   - ภาพไอเท็ม 76px กรอบ bronze + ชื่อ Cinzel 24px + บรรทัด meta (tier · ชนิดอาวุธ · มือเดียว/สองมือ · ต้องการ {stat} {value})
   - รายการสเตตของชิ้นนั้น: เพชร bronze นำ, ชื่อสเตต, ค่าสีแกม (ค่าที่สุ่มได้จริงจาก build + ช่วง min–max จากวิกิแบบตัวเล็ก) ใช้ข้อมูลจาก `stats.pieces`
   - ปุ่ม “เปลี่ยนของ” = เปิด `PieceEditor` เดิม (เดิมเปิดตอนแตะช่อง — เปลี่ยนเป็นแตะช่อง = เลือก, กดปุ่มนี้ = แก้ไข) · “ถอดออก” = ล้างช่องนั้นใน store
   - ช่องว่าง: หัวข้อ “ช่องว่าง” + คำอธิบาย + ปุ่ม “เลือกของ”
2. **การ์ด “ตัวละคร”** (เผ่า/สาย/เลเวล/ฉายา/แจกแต้ม) — ย้ายมาไว้ใต้กระดานฝั่งซ้ายเหมือนเดิมได้ แค่เปลี่ยนสไตล์: ปุ่ม −/+ เป็น `clip-oct-sm bg-panel-2`, ป้าย “เหลือ n แต้ม” พื้น gem (ติดลบ = แดง)
3. **การ์ด “สเตตัส”** — แบ่ง `DERIVED_KEYS` เป็น 3 กลุ่มด้วย `OrnamentHeading` แบบเส้นยาว:
   - ATTACK (ค่าสี gem): P.ATK, M.ATK, Crit Rate, Crit Dmg, Dmg Up, Ign DEF, Pierce, Atk Spd, Cast Spd, PvE Dmg, PvP Dmg (ใช้ชื่อคีย์จริงที่มีใน `DERIVED_KEYS` — ตรวจชื่อจากโค้ด อย่าเดา)
   - DEFENSE (ค่าสี ember): DEF, MDEF, Max HP, Max MP, HP/s, MP/s, Block, P.Block, PvE Resist, PvP Resist
   - UTILITY (ค่าสี parchment): ที่เหลือ เช่น Move Spd
   - แต่ละค่าเป็น tile `clip-oct-sm bg-panel-2` grid 2 คอลัมน์: ชื่อ 12px muted, ตัวเลข Cinzel 700 20px · คงข้อมูล bonus (+เขียว/−แดง เปลี่ยนเป็น gem/แดง) และข้อความ “เกิน cap” เดิมทั้งหมด
   - คำเตือน `stats.warnings` เปลี่ยนจากกล่องเหลืองเป็นแถบ `clip-oct-sm` ขอบซ้ายไม่ต้องมี ใช้ไอคอนเพชรแดง + ข้อความ (ห้ามใช้อีโมจิ ⚠)
   - ปุ่ม “ส่งไปหน้าคำนวณดาเมจ” = GemButton secondary (และเปลี่ยน `alert()` เป็นข้อความแจ้งในหน้าแบบ toast ชั่วคราว)

### 5.4 ส่วนสกิล “SKILL TOME” (เต็มความกว้าง พื้น `night` เส้นบน bronze-dim)
- หัวกึ่งกลาง: OrnamentHeading “SKILL TOME” + h2 “สกิลของ {job}” + คำโปรย
- grid `repeat(auto-fill,minmax(240px,1fr)) gap-5` การ์ดกรอบ bronze-dim 1px 2 ชั้น
- ในการ์ด: ไอคอนสกิลจากวิกิ (`ItemIcon` เดิม) วางในวงรูนวงกลม 44px (วงนอก bronze, วงในเส้นประ gem) ถ้าไม่มีภาพใช้ SVG ดาบไขว้ในต้นแบบ · ชื่อ Cinzel 18px · `{element} · {scalingStat}` สี gem · select เลเวล · ตัวเลข ต่อลูก/คริ/ต่อการร่าย/DPS (Cinzel, สี gem) · ช่องกรอก “ในเกม” + ผลเทียบเดิม
- การ์ด “สกิล passive” ใช้รูปแบบการ์ดเดียวกันใน grid แยกหัวข้อ “PASSIVE”

## 6. กติกาที่ต้องรักษา
- ห้ามใช้อีโมจิเป็นไอคอน (แทนทั้งหมดใน GearBoard/ShareCard/คำเตือน ด้วย SVG เส้นหรือภาพใน `public/art/`)
- คอนทราสต์ตัวอักษร ≥ 4.5:1 (สีในตารางข้างบนผ่านแล้วบน panel/obsidian ห้ามใช้ `bronze-dim`/`leather` เป็นสีตัวอักษร)
- ปุ่ม/ช่องแตะ ≥ 44px, ทุกปุ่มเป็น `<button>`/`<a>` จริง, focus-visible มองเห็นชัด
- มือถือ 390px: nav เลื่อนแนวนอนได้, กระดานไม่ล้นจอ, คอลัมน์ขวาลงไปอยู่ใต้กระดาน, ไม่มี scroll แนวนอนทั้งหน้า
- `prefers-reduced-motion`: ปิดการหมุนวงแหวนและ pulse
- หน้าอื่น (`/planner/`, `/gear/`, `/damage/`, `/farm/`, `/boss/`, `/compare/`, `/b/`) ต้องได้ธีมใหม่ผ่าน `Card`/input/ปุ่มที่ใช้ร่วมกัน โดยไม่ต้องจัดเลย์เอาต์ใหม่ — แค่ตรวจว่าไม่มีพื้นขาวหรือสีตัวอักษรที่อ่านไม่ออก (ไล่แทน `bg-white`, `bg-zinc-50`, `text-zinc-500` ที่เหลือ)

## 7. ลำดับทำงาน
1. tokens + ฟอนต์ + utility ใน `globals.css`/`layout.tsx`
2. `ui.tsx` + `fantasy.tsx` (Card, FrameCard, GemButton, Chip, OrnamentHeading, Diamond)
3. Nav + header + footer
4. `GearBoard.tsx` (ช่อง + ตัวละคร) → `BuildPlanner.tsx` (หัวหน้า, แผงไอเท็มที่เลือก, สเตตัส 3 กลุ่ม, SKILL TOME) → `ShareCard.tsx`
5. ไล่หน้าอื่นให้เข้าธีม (ข้อ 6)

## 8. เสร็จเมื่อ
- `npm run typecheck`, `npm test`, `npm run build` ผ่านทั้งหมด (test เดิมห้ามแก้ให้ผ่าน)
- เปิด `npm run dev` แล้วตรวจ `/build/` ที่ความกว้าง 390 และ 1440: เลือกช่อง → แผงขวาเปลี่ยน, เปลี่ยนของผ่าน PieceEditor ได้, ถอดออกแล้วสเตตอัปเดต, ลิงก์แชร์ `/b/#code` ยังเปิด build เดิมได้ตรงกัน
- สรุปไฟล์ที่แก้ และจุดที่ตัดสินใจเองเพราะต้นแบบไม่ได้ระบุ
