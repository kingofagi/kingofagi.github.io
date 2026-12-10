"""ทดสอบหน้า /guild/ กับ Supabase ปลอม (ดักคำขอด้วย Playwright) — ใช้ตรวจการแสดงผลทุกแท็บและการกดปุ่มหลัก"""
import json, sys, time, base64, re
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8767'
OUT = '/tmp/guild-shot'
A, B, C = 'aaaaaaaa-0000-0000-0000-00000000000a', 'bbbbbbbb-0000-0000-0000-00000000000b', 'cccccccc-0000-0000-0000-00000000000c'
G = 'gggggggg-0000-0000-0000-000000000001'
now = time.time()
iso = lambda dt: time.strftime('%Y-%m-%dT%H:%M:%S+00:00', time.gmtime(now + dt))
def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
jwt = f"{b64({'alg':'HS256','typ':'JWT'})}.{b64({'sub':A,'exp':int(now)+36000,'role':'authenticated','aud':'authenticated'})}.sig"
user = {'id': A, 'aud': 'authenticated', 'role': 'authenticated', 'email': '', 'app_metadata': {'provider': 'discord'}, 'user_metadata': {'full_name': 'Alice'}, 'created_at': iso(-9e5)}
session = {'access_token': jwt, 'refresh_token': 'r', 'expires_in': 36000, 'expires_at': int(now) + 36000, 'token_type': 'bearer', 'user': user}

code = sys.argv[2] if len(sys.argv) > 2 else ''
DB = {
  'guilds': [{'id': G, 'name': 'Oces Prime', 'tag': 'OCES', 'description': 'กิลด์สายตีบอส เน้นสนุก\nออนไลน์ 2 ทุ่ม', 'discord_invite': 'https://discord.gg/abc', 'server': 'Asia 3', 'join_code': '3fa9c0b21e', 'emblem': '', 'discord_roles': [{'id': '123456789012345678', 'name': 'Raider'}, {'id': '223456789012345678', 'name': 'Officer'}], 'join_open': True, 'dkp_attend': 10, 'created_at': iso(-9e5)}],
  'guild_members': [
    {'guild_id': G, 'user_id': A, 'role': 'leader', 'name': 'Alice', 'discord': 'alice', 'discord_name': 'Alice G', 'discord_id': '111222333444555666', 'game_uid': '9876543210', 'avatar': '', 'job': 'Enchanter', 'race': 'Elf', 'level': 52, 'build_name': 'Mage AoE', 'build_code': code, 'note': 'ออน 2 ทุ่ม', 'joined_at': iso(-9e5), 'last_active': iso(-60)},
    {'guild_id': G, 'user_id': B, 'role': 'officer', 'name': 'Bobby', 'discord': 'bob', 'discord_name': 'Bob', 'discord_id': '211222333444555666', 'game_uid': '', 'avatar': '', 'job': 'Defender', 'race': 'Human', 'level': 48, 'build_name': '', 'build_code': '', 'note': '', 'joined_at': iso(-8e5), 'last_active': iso(-86400 * 2)},
    {'guild_id': G, 'user_id': C, 'role': 'member', 'name': 'Carl', 'discord': 'carl', 'discord_name': 'Carl', 'discord_id': '', 'game_uid': '', 'avatar': '', 'job': '', 'race': '', 'level': 30, 'build_name': '', 'build_code': '', 'note': '', 'joined_at': iso(-7e5), 'last_active': iso(-86400 * 20)},
  ],
  'guild_posts': [{'id': 'p1', 'guild_id': G, 'author': A, 'kind': 'rule', 'title': 'กฎกิลด์', 'body': 'ห้ามขายของกิลด์\nเข้าตีบอสให้ตรงเวลา', 'pinned': True, 'created_at': iso(-5e5)},
                  {'id': 'p2', 'guild_id': G, 'author': B, 'kind': 'news', 'title': 'สัปดาห์นี้ตีบอสวันเสาร์', 'body': '', 'pinned': False, 'created_at': iso(-1e5)}],
  'guild_events': [{'id': 'e1', 'guild_id': G, 'kind': 'boss', 'title': 'ตีบอสเสาร์', 'boss': '', 'server': 'Asia 3', 'starts_at': iso(7200), 'note': 'รวมที่ประตูพอร์ทัล 5 นาทีก่อนเวลา\nเตรียมยา 20 ขวด', 'mentions': ['123456789012345678', 'here'], 'image': '', 'announce': True, 'points': None, 'closed': False, 'created_by': A, 'created_at': iso(-1000)},
                   {'id': 'e2', 'guild_id': G, 'kind': 'dungeon', 'title': 'ลงดัน', 'boss': '', 'server': '', 'starts_at': iso(-86400 * 3), 'note': '', 'mentions': [], 'image': '', 'announce': True, 'points': 15, 'closed': True, 'created_by': A, 'created_at': iso(-86400 * 4)}],
  'event_rsvps': [{'event_id': 'e1', 'user_id': A, 'status': 'yes', 'role': 'dps', 'party': 1, 'attended': False},
                  {'event_id': 'e1', 'user_id': B, 'status': 'yes', 'role': 'tank', 'party': None, 'attended': False},
                  {'event_id': 'e1', 'user_id': C, 'status': 'maybe', 'role': 'heal', 'party': None, 'attended': False},
                  {'event_id': 'e2', 'user_id': A, 'status': 'yes', 'role': 'dps', 'party': None, 'attended': True},
                  {'event_id': 'e2', 'user_id': B, 'status': 'yes', 'role': 'tank', 'party': None, 'attended': True}],
  'loot_logs': [{'id': 'l1', 'item': 'Golem Core', 'to_user': B, 'event_id': 'e2', 'method': 'dkp', 'cost': 5, 'note': '', 'created_by': A, 'created_at': iso(-86400 * 3)}],
  'point_logs': [{'id': 'pt1', 'user_id': A, 'delta': 15, 'reason': 'เข้าร่วม: ลงดัน', 'event_id': 'e2', 'loot_id': None, 'created_at': iso(-86400 * 3)},
                 {'id': 'pt2', 'user_id': B, 'delta': 15, 'reason': 'เข้าร่วม: ลงดัน', 'event_id': 'e2', 'loot_id': None, 'created_at': iso(-86400 * 3)},
                 {'id': 'pt3', 'user_id': B, 'delta': -5, 'reason': 'ได้ของ: Golem Core', 'event_id': None, 'loot_id': 'l1', 'created_at': iso(-86400 * 3)}],
  'bank_items': [{'item': 'Iron Ore', 'qty': 120, 'updated_at': iso(-3600)}, {'item': 'Health Potion', 'qty': 40, 'updated_at': iso(-7200)}],
  'bank_logs': [{'id': 'b1', 'item': 'Iron Ore', 'delta': 120, 'user_id': C, 'note': 'ฝากจากฟาร์ม', 'created_at': iso(-3600)}],
  'guild_wishes': [{'id': 'w1', 'user_id': C, 'kind': 'buy', 'item': 'Wooden Sword', 'qty': 1, 'note': 'T3 ขึ้นไป', 'done': False, 'created_at': iso(-5000)},
                   {'id': 'w2', 'user_id': A, 'kind': 'buy', 'item': 'Leather Cap', 'qty': 2, 'note': '', 'done': False, 'created_at': iso(-4000)}],
  'guild_secrets': [{'webhook': '', 'webhooks': {'events': 'https://discord.com/api/webhooks/1/abc', 'boss': 'https://discord.com/api/webhooks/2/def'}}],
}
calls = []

def handle(route):
    req = route.request; u = urlparse(req.url); path = u.path
    calls.append(f'{req.method} {path}?{u.query}')
    if path.startswith('/auth/v1/user'): return route.fulfill(status=200, json=user)
    if path.startswith('/auth/v1/'): return route.fulfill(status=200, json={})
    m = re.match(r'/rest/v1/rpc/(\w+)', path)
    if m:
        fn = m.group(1); body = json.loads(req.post_data or '{}')
        if fn == 'bank_move':
            it = next((b for b in DB['bank_items'] if b['item'] == body['p_item']), None)
            if not it: it = {'item': body['p_item'], 'qty': 0, 'updated_at': iso(0)}; DB['bank_items'].append(it)
            it['qty'] += body['d']; DB['bank_logs'].insert(0, {'id': f'b{len(calls)}', 'item': body['p_item'], 'delta': body['d'], 'user_id': A, 'note': body.get('p_note', ''), 'created_at': iso(0)})
            return route.fulfill(status=200, json=it['qty'])
        if fn == 'rsvp':
            r = next((r for r in DB['event_rsvps'] if r['event_id'] == body['e'] and r['user_id'] == A), None)
            if r: r.update(status=body['p_status'], role=body['p_role'])
        if fn == 'set_party':
            r = next((r for r in DB['event_rsvps'] if r['event_id'] == body['e'] and r['user_id'] == body['u']), None)
            if r: r['party'] = body['p']
        return route.fulfill(status=200, json=None)
    m = re.match(r'/rest/v1/(\w+)', path)
    if m:
        t = m.group(1)
        if req.method == 'GET':
            rows = DB.get(t, [])
            q = parse_qs(u.query)
            if t == 'guild_members' and q.get('user_id'): rows = [{'guild_id': x['guild_id'], 'role': x['role']} for x in rows if 'eq.' + x['user_id'] == q['user_id'][0]]
            return route.fulfill(status=200, json=rows, headers={'content-range': f'0-{len(rows)}/*'})
        if req.method == 'POST' and t in DB:
            row = json.loads(req.post_data or '{}'); row.setdefault('id', f'n{len(calls)}'); row.setdefault('created_at', iso(0)); row.setdefault('user_id', A); row.setdefault('done', False); row.setdefault('closed', False); row.setdefault('author', A); row.setdefault('pinned', False)
            DB[t].insert(0, row)
        return route.fulfill(status=201 if req.method == 'POST' else 204, body='')
    return route.fulfill(status=404, body='')

with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []
    def run(w, h, tag, tabs):
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('pageerror', lambda e: errs.append(f'{tag}: {e}'))
        pg.on('console', lambda m: m.type == 'error' and 'wikia' not in m.text and 'Failed to load resource' not in m.text and errs.append(f'{tag} console: {m.text[:200]}'))
        pg.route('https://fake.supabase.co/**', handle)
        pg.goto(BASE + '/guild/'); pg.evaluate("s => localStorage.setItem('portal-guild-auth', s)", json.dumps(session)); pg.reload(); pg.wait_for_timeout(1500)
        for t in tabs:
            pg.goto(f'{BASE}/guild/#tab={t}'); pg.reload(); pg.wait_for_timeout(1300)
            if t == 'members':
                pg.get_by_role('button', name=re.compile('ดูของ')).first.click(); pg.wait_for_timeout(400)
            if t == 'events':
                pg.get_by_role('button', name='สร้างนัด').click(); pg.wait_for_timeout(300)
                pg.get_by_role('button', name=re.compile('ตีบอสเสาร์')).click(); pg.wait_for_timeout(300)
                pg.get_by_role('button', name='จัดปาร์ตี้').click(); pg.wait_for_timeout(300)
            if t == 'loot':
                pg.get_by_role('combobox', name='ของที่จะแจก').click(); pg.keyboard.type('Az'); pg.wait_for_timeout(400)
                pg.screenshot(path=f'{OUT}-{tag}-picker.png')
                pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
                print('picked:', pg.get_by_role('combobox', name='ของที่จะแจก').input_value())
            if t == 'wishes':
                pg.get_by_role('button', name='สร้างรูปโพสต์ของกิลด์').click(); pg.wait_for_timeout(800)
            pg.screenshot(path=f'{OUT}-{tag}-{t}.png', full_page=True)
        return pg
    pg = run(1440, 900, 'd', ['overview', 'members', 'events', 'loot', 'bank', 'wishes', 'ranking', 'settings'])
    # ฝากของ
    pg.goto(BASE + '/guild/#tab=bank'); pg.reload(); pg.wait_for_timeout(1200)
    pg.get_by_role('combobox', name='ชื่อของ').fill('Iron Ore'); pg.keyboard.press('Escape'); pg.get_by_role('button', name='ฝากเข้าคลัง').click(); pg.wait_for_timeout(800)
    print('bank msg:', pg.get_by_role('status').all_inner_texts())
    run(390, 844, 'm', ['overview', 'events', 'members'])
    # ยังไม่ล็อกอิน
    pg2 = b.new_page(viewport={'width': 1440, 'height': 900}); pg2.route('https://fake.supabase.co/**', handle); pg2.goto(BASE + '/guild/'); pg2.wait_for_timeout(1200); pg2.screenshot(path=f'{OUT}-signin.png')
    print('errors', errs)
    print('\n'.join(sorted(set(c.split('?')[0] for c in calls))))
    b.close()
