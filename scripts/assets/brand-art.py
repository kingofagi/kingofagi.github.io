"""ภาพแบรนด์ชุดใหม่ (ธ.ค. 2026) — ตัดจากภาพที่ผู้ใช้สร้างใน ChatGPT (3 ลิงก์แชร์)
ใช้: python3 scripts/assets/brand-art.py <โฟลเดอร์ภาพต้นฉบับ>
ต้นฉบับ: healer.png (1254²), mage/archer/deer/tinker/knight.png (800²), promo.png (1254², ฉาก 6 ภาพ + ตราวงกลม), icons.png (1536×1024, ไอคอน 40 อัน)
ผลลัพธ์: public/art/brand/*.webp"""
import sys, os
from PIL import Image, ImageDraw
src = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'art', 'brand')
os.makedirs(out, exist_ok=True)
def save(im, name, q=84):
    im.save(os.path.join(out, name), 'WEBP', quality=q, method=6)

# ตัวละคร 6 ตัว
for n in ['healer', 'mage', 'archer', 'deer', 'tinker', 'knight']:
    im = Image.open(os.path.join(src, f'{n}.png')).convert('RGB')
    save(im.resize((800, 800), Image.LANCZOS), f'char-{n}.webp')
    save(im.resize((400, 400), Image.LANCZOS), f'char-{n}-400.webp')
hero = Image.open(os.path.join(src, 'healer.png')).convert('RGB')
save(hero, 'char-healer-1254.webp', 86)

# ฉาก 6 ภาพจาก promo (ตัดขอบมนออก)
promo = Image.open(os.path.join(src, 'promo.png')).convert('RGB')
cells = {'portal': (6, 4), 'camp': (422, 4), 'harbor': (840, 4), 'castle': (6, 436), 'treasure': (422, 436), 'grove': (840, 436)}
for n, (x, y) in cells.items():
    c = promo.crop((x + 16, y + 16, x + 392, y + 392))
    save(c.resize((600, 600), Image.LANCZOS), f'scene-{n}.webp')

# ตราวงกลม THE PORTAL (พื้นโปร่งใส)
cx, cy, r = 627, 1044, 207
em = promo.crop((cx - r, cy - r, cx + r, cy + r)).convert('RGBA')
mask = Image.new('L', (r * 8, r * 8), 0); ImageDraw.Draw(mask).ellipse((0, 0, r * 8 - 1, r * 8 - 1), fill=255)
em.putalpha(mask.resize((2 * r, 2 * r), Image.LANCZOS))
for s in (96, 256, 400):
    em.resize((s, s), Image.LANCZOS).save(os.path.join(out, f'emblem-{s}.webp'), 'WEBP', quality=88, method=6)

# ไอคอน (เฉพาะภาพ ไม่เอาป้ายชื่อในภาพ)
ic = Image.open(os.path.join(src, 'icons.png')).convert('RGB')
cols0 = [127, 325, 513, 700, 884, 1060, 1244, 1424]; cols = [120, 315, 508, 693, 882, 1065, 1247, 1430]
rows = [(111, cols0), (319, cols), (504, cols), (697, cols)]
names = [
    ['home', 'news', 'guide', 'download', 'signup', 'login', 'profile', 'settings'],
    ['character', 'class', 'bag', 'gear', 'skill', 'quest', 'map', 'guild'],
    ['party', 'friend', 'mail', 'trophy', 'ranking', 'monster', 'dungeon', 'pvp'],
    ['craft', 'market', 'shop', 'gems', 'cart', 'gift', 'vip', 'schedule'],
]
S = 100
for (cy, cs), row in zip(rows, names):
    for cx, n in zip(cs, row):
        save(ic.crop((cx - S // 2, cy - S // 2, cx + S // 2, cy + S // 2)).resize((160, 160), Image.LANCZOS), f'icon-{n}.webp', 86)
print('ok', len(os.listdir(out)))
