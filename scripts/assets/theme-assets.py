"""สร้าง asset ธีมจากชุด PORTAL-TOOLKIT-UI-HANDOFF-CLEAN.zip (ภาพที่เจ้าของโปรเจกต์ให้มา)

    python3 scripts/assets/theme-assets.py <โฟลเดอร์ที่แตก zip> public/art/themes

- portrait-<theme>.webp : ภาพตัวละครเต็มตัวพร้อมฉาก (character-concepts/) — ใช้เป็นเวที Build / การ์ดตัวละคร / หน้าแรก
  * isekai ยังไม่มี character concept → ชั่วคราว: ตัดตัวละครซ้ายจาก website-concepts/03 (ส่วนที่ไม่มีตัวหนังสือ)
- cards/<theme>-<tool>.webp : เฉพาะส่วนภาพประกอบของการ์ดเครื่องมือใน website-concepts/ (ตัดเหนือแถบตัวหนังสือ — ไม่มีข้อความในไฟล์)
ไม่ upscale ภาพ (คงความละเอียดต้นฉบับหรือย่อลงเท่านั้น)
"""
import sys, os
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(f'{out}/cards', exist_ok=True)
S = 1672 / 1254  # พิกัดด้านล่างวัดจากภาพย่อกว้าง 1254 px

def save(im, path, max_h=None):
    if max_h and im.height > max_h: im = im.resize((round(im.width * max_h / im.height), max_h), Image.LANCZOS)
    im.convert('RGB').save(path, 'WEBP', quality=82, method=6)

portraits = {
    'gothic': ('character-concepts/01-dark-fantasy-gothic.png', None),
    'mythic': ('character-concepts/02-high-fantasy-mythology.png', None),
    'cyber': ('character-concepts/05-cyberpunk.png', None),
    'cozy': ('character-concepts/04-cozy-fantasy.png', (500, 0, 1127, 940)),
    'isekai': ('website-concepts/03-isekai-reincarnation.png', (0, 80, 470, 941)),
}
for t, (f, box) in portraits.items():
    im = Image.open(f'{src}/{f}')
    if box: im = im.crop(box)
    save(im, f'{out}/portrait-{t}.webp', max_h=1200)

TOOLS = ['build', 'compare', 'gear', 'farm', 'boss', 'tools']
cards = {
    'gothic': ('01-dark-fantasy-gothic', [(205,505,312,645),(452,505,559,645),(573,505,682,645),(697,505,807,645),(820,505,930,645),(945,505,1054,645)]),
    'isekai': ('03-isekai-reincarnation', [(358,272,478,368),(498,272,620,368),(638,272,760,368),(778,272,900,368),(918,272,1040,368),(1060,272,1192,368)]),
    'mythic': ('02-high-fantasy-mythology', [(445,276,545,372),(568,276,666,372),(686,276,792,372),(812,276,912,372),(930,276,1038,372),(1052,276,1158,372)]),
    'cozy': ('04-cozy-fantasy', [(432,228,616,300),(632,228,812,300),(832,228,1020,300),(432,370,616,440),(632,370,812,440),(832,370,1020,440)]),
    'cyber': ('05-cyberpunk', [(565,246,772,312),(787,246,968,312),(982,246,1182,312),(565,368,772,430),(787,368,968,430),(1002,368,1218,430)]),
}
for t, (f, boxes) in cards.items():
    im = Image.open(f'{src}/website-concepts/{f}.png')
    for tool, b in zip(TOOLS, boxes):
        save(im.crop(tuple(round(v * S) for v in b)), f'{out}/cards/{t}-{tool}.webp')
print('ok')
