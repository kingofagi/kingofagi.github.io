"""
สร้างไฟล์ภาพแบรนด์ (โลโก้/ปก/ไอคอน/รูปแชร์) จากต้นฉบับใน assets/brand/
  python scripts/brand/make-brand.py
ต้นฉบับ (ไม่ขึ้นเว็บ ไม่ commit — ไฟล์ใหญ่): assets/brand/logo.png (โปร่งใส), assets/brand/cover.png
ผลลัพธ์: public/brand/*.webp (ขึ้นเว็บ) + src/app/icon.png, apple-icon.png, opengraph-image.jpg (Next สร้าง <link>/<meta> ให้เอง)
"""
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'assets' / 'brand'
PUB = ROOT / 'public' / 'brand'
APP = ROOT / 'src' / 'app'
BG = (11, 14, 19)  # สีพื้นเว็บ (#0b0e13)

PUB.mkdir(parents=True, exist_ok=True)
logo = Image.open(SRC / 'logo.png').convert('RGBA')
cover = Image.open(SRC / 'cover.png').convert('RGB')

# ตัดขอบโปร่งใสรอบโลโก้ ให้ย่อแล้วโลโก้เต็มกรอบ
logo = logo.crop(logo.getbbox())
w, h = logo.size
side = max(w, h)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
sq.paste(logo, ((side - w) // 2, (side - h) // 2))
logo = sq

def save_webp(im, name, size, q=80):
    out = im.resize((size, size), Image.LANCZOS)
    out.save(PUB / name, 'WEBP', quality=q, method=6)

# โลโก้: หัวเว็บแสดง ~44px (96 = จอ 2x), หน้าแรก/ที่อื่นใช้ 256/512
for s in (96, 256, 512):
    save_webp(logo, f'logo-{s}.webp', s, 82)
# ปก: หน้าแรกแสดงสูงสุด ~560px → 640 (จอธรรมดา) / 1100 (จอ 2x)
for s in (640, 1100):
    save_webp(cover, f'cover-{s}.webp', s, 74)

# favicon (Next app/icon.png) — 64px พอ เบราว์เซอร์ย่อเอง
logo.resize((64, 64), Image.LANCZOS).save(APP / 'icon.png', optimize=True)
# iOS ไม่รองรับพื้นโปร่งใส → วางบนพื้นสีเว็บ
ap = Image.new('RGBA', (180, 180), BG + (255,))
lg = logo.resize((160, 160), Image.LANCZOS)
ap.alpha_composite(lg, (10, 10))
ap.convert('RGB').save(APP / 'apple-icon.png', optimize=True)

# รูปตอนแชร์ลิงก์ 1200x630: ปกเบลอเป็นพื้น + ปกจริงตรงกลาง
og = cover.resize((1200, 1200), Image.LANCZOS).crop((0, 285, 1200, 915)).filter(ImageFilter.GaussianBlur(24))
og = ImageEnhance.Brightness(og).enhance(0.45)
c = cover.resize((630, 630), Image.LANCZOS)
og.paste(c, ((1200 - 630) // 2, 0))
og.save(APP / 'opengraph-image.jpg', quality=82, optimize=True, progressive=True)

for f in sorted(PUB.glob('*')) + [APP / 'icon.png', APP / 'apple-icon.png', APP / 'opengraph-image.jpg']:
    print(f'{f.relative_to(ROOT)}  {f.stat().st_size // 1024} KB')
