"""E2E smoke test (QA-01 / ROUTE-01 / UI-02) — รันกับ static export ที่ build ด้วย base path จริง

    NEXT_PUBLIC_BASE_PATH=/theportal-toolkit npm run build
    mkdir -p /tmp/site && rm -rf /tmp/site/theportal-toolkit && cp -r out /tmp/site/theportal-toolkit
    (cd /tmp/site && python3 -m http.server 8765 &)
    pip install playwright && playwright install chromium
    python3 scripts/qa/smoke.py [base_url]

ตรวจ: เปิดทุกหน้าแบบ direct entry + refresh, ไม่มี JS error, ไม่มีคำ NaN/Infinity/undefined บนหน้า,
ไม่มีสกรอลล์แนวนอนทั้งหน้า (ยกเว้นตารางที่เลื่อนในกรอบตัวเอง), เมนู/แท็บ/ภาษา/ธีม/ปุ่มหลักกดได้
ไม่กดปุ่มที่มีผลภายนอก (ส่ง webhook, รายงานบอสโหมดกิลด์)
"""
import sys, re, json
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/theportal-toolkit').rstrip('/')
ROUTES = ['/', '/build/', '/compare/', '/gear/', '/farm/', '/boss/', '/tools/', '/damage/', '/planner/', '/b/']
VIEWPORTS = [(360, 780), (390, 844), (768, 1024), (1024, 768), (1440, 900)]
BAD = re.compile(r'\b(NaN|Infinity|undefined)\b')
results, fails = [], 0

def check(page, label):
    global fails
    txt = page.evaluate('document.body.innerText')
    bad = sorted(set(BAD.findall(txt)))
    over = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    ok = not bad and over <= 1
    if not ok: fails += 1
    results.append({'test': label, 'ok': ok, 'bad_text': bad, 'h_overflow_px': over})

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in VIEWPORTS:
        ctx = b.new_context(viewport={'width': w, 'height': h}, timezone_id='Asia/Bangkok')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: d.dismiss())
        for r in ROUTES:
            resp = pg.goto(BASE + r); pg.wait_for_timeout(700)
            check(pg, f'{w}px {r} (status {resp.status if resp else "?"})')
            if resp and resp.status >= 400: fails += 1; results[-1]['ok'] = False
            pg.reload(); pg.wait_for_timeout(400)
        # แท็บทุกตัวในหน้า build / gear / tools
        for r in ['/build/', '/gear/', '/tools/']:
            pg.goto(BASE + r); pg.wait_for_timeout(600)
            tabs = pg.locator('[role="tab"]:visible')
            for i in range(tabs.count()):
                try: tabs.nth(i).click(timeout=2000); pg.wait_for_timeout(250); check(pg, f'{w}px {r} tab#{i}')
                except Exception as e: results.append({'test': f'{w}px {r} tab#{i}', 'ok': False, 'error': str(e)[:120]}); fails += 1
        if errs: fails += len(errs); results.append({'test': f'{w}px page errors', 'ok': False, 'errors': errs[:5]})
        ctx.close()
    # ภาษา + ธีม (จอคอม)
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '/'); pg.wait_for_timeout(600)
    for theme in ['gothic', 'mythic', 'isekai', 'cozy', 'cyber', 'portal']:
        pg.evaluate(f"localStorage.setItem('portal-theme-v1','{theme}')"); pg.reload(); pg.wait_for_timeout(400)
        got = pg.evaluate('document.documentElement.dataset.theme')
        results.append({'test': f'theme {theme}', 'ok': got == theme}); fails += got != theme
    pg.locator('button[lang="en"]:visible').first.click(); pg.wait_for_timeout(600)
    for r in ROUTES[:7]:
        pg.goto(BASE + r); pg.wait_for_timeout(700); check(pg, f'EN {r}')
    pg.locator('button[lang="th"]:visible').first.click()
    if errs: fails += len(errs); results.append({'test': 'theme/lang page errors', 'ok': False, 'errors': errs[:5]})
    b.close()

for r in results:
    if not r['ok']: print('FAIL', json.dumps(r, ensure_ascii=False))
print(f'{len(results)} checks · {sum(r["ok"] for r in results)} pass · {fails} fail')
sys.exit(1 if fails else 0)
