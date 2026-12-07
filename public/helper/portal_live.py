#!/usr/bin/env python3
"""
The Portal — ตัวช่วยดึงรายชื่อเซิร์ฟสด ให้หน้า "จับเวลาบอส" ของ Portal Toolkit
-------------------------------------------------------------------------------
ใช้แค่ Python มาตรฐาน (ไม่ต้อง pip install)

ทำไมต้องมี: เว็บ (GitHub Pages) เรียก API รายชื่อเซิร์ฟของ Roblox ตรงๆ ไม่ได้ (Roblox ไม่เปิด CORS)
สคริปต์นี้เลยดึงให้ในเครื่องคุณ แล้วส่งต่อให้หน้าเว็บที่ http://127.0.0.1:8787

ใช้ API สาธารณะ games.roblox.com เท่านั้น — ไม่อ่านหน่วยความจำเกม ไม่ดักแพ็กเก็ต ไม่ยุ่งกับตัวเกม

วิธีใช้:
    python portal_live.py                 # เปิดตัวช่วยที่ http://127.0.0.1:8787 (+ หน้า dashboard เดิม)
    python portal_live.py --port 9000
    python portal_live.py --interval 20   # วินาทีระหว่างการเรียก API ของ Roblox (ต่ำสุด 8)
    python portal_live.py --no-browser
"""
import argparse
import json
import re
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

VERSION = 2
UNIVERSE_ID = 9356969539
MAPS = {
    114807636322076: "Enchanted Forest",
    82899170129886: "Dewdrop Village",
    84769359788714: "Goblin Junkyard",
    135231791768974: "Goblin Cogtown",
    139470331718301: "Farm",
    122003435349029: "The Portal (Lobby)",
    82438172176353: "The Gate War",
    106514670529841: "Guildstead",
    109270372057568: "Timeless Abyss",
    109485229822107: "The Chasm",
    115287463994568: "Tribridge Arena",
    110699574659053: "Asset Audit",
}
DEFAULT_PLACE = 114807636322076
API = "https://games.roblox.com/v1/games/{place}/servers/Public?limit=100&sortOrder=Desc{cursor}"
UA = {"User-Agent": "PortalLiveDashboard/1.0", "Accept": "application/json"}

# หน้าเว็บที่อนุญาตให้เรียกตัวช่วยนี้ (กันเว็บอื่นมาใช้เครื่องคุณยิง API)
ALLOWED_ORIGINS = {"https://rattanan123.github.io"}
LOCAL_ORIGIN = re.compile(r"^http://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$")

INTERVAL = 15
_cache = {}        # place_id -> snapshot dict
_first_seen = {}   # job_id -> unix time first seen by this tool
_locks = {}
_global_lock = threading.Lock()


def _get_json(url, retries=4):
    delay = 4
    for attempt in range(retries):
        req = urllib.request.Request(url, headers=UA)
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            raise
    raise RuntimeError("rate limited")


def fetch_servers(place):
    servers, cursor = [], ""
    for _ in range(10):  # สูงสุด 1000 ห้อง
        data = _get_json(API.format(place=place, cursor=f"&cursor={cursor}" if cursor else ""))
        now = time.time()
        for s in data.get("data", []):
            jid = s["id"]
            _first_seen.setdefault(jid, now)
            servers.append({
                "jobId": jid,
                "playing": s.get("playing", 0),
                "maxPlayers": s.get("maxPlayers", 0),
                "ping": s.get("ping"),
                "fps": round(s.get("fps") or 0, 1),
                "firstSeen": _first_seen[jid],
            })
        cursor = data.get("nextPageCursor")
        if not cursor:
            break
        time.sleep(1.5)
    # กันหน่วยความจำโตเรื่อยๆ ถ้าเปิดทิ้งไว้หลายวัน
    if len(_first_seen) > 20000:
        cutoff = time.time() - 24 * 3600
        for k in [k for k, t in _first_seen.items() if t < cutoff]:
            _first_seen.pop(k, None)
    return servers


def get_snapshot(place):
    with _global_lock:
        lock = _locks.setdefault(place, threading.Lock())
    with lock:
        snap = _cache.get(place)
        if snap and time.time() - snap["fetchedAt"] < INTERVAL:
            return snap
        try:
            servers = fetch_servers(place)
            snap = {"place": place, "name": MAPS.get(place, str(place)), "servers": servers,
                    "fetchedAt": time.time(), "error": None}
        except Exception as e:  # เก็บข้อมูลรอบก่อนไว้ แล้วบอก error
            old = snap or {"place": place, "name": MAPS.get(place, str(place)), "servers": []}
            snap = {**old, "fetchedAt": time.time(), "error": f"{type(e).__name__}: {e}"}
        _cache[place] = snap
        return snap


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _cors(self):
        origin = self.headers.get("Origin") or ""
        if origin in ALLOWED_ORIGINS or LOCAL_ORIGIN.match(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            # Chrome: หน้า https เรียกเครื่องตัวเอง (Private Network Access)
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "600")

    def _send(self, code, body, ctype):
        b = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/":
            self._send(200, PAGE, "text/html; charset=utf-8")
        elif u.path == "/api/health":
            self._send(200, json.dumps({"ok": True, "version": VERSION, "interval": INTERVAL}), "application/json")
        elif u.path == "/api/maps":
            self._send(200, json.dumps([{"id": k, "name": v} for k, v in MAPS.items()]), "application/json")
        elif u.path == "/api/servers":
            q = parse_qs(u.query)
            try:
                place = int(q.get("place", [DEFAULT_PLACE])[0])
            except ValueError:
                place = DEFAULT_PLACE
            if place not in MAPS:  # ยอมเฉพาะแมพของ The Portal
                self._send(400, json.dumps({"error": "unknown place"}), "application/json")
                return
            snap = get_snapshot(place)
            self._send(200, json.dumps({**snap, "interval": INTERVAL, "now": time.time()}), "application/json")
        else:
            self._send(404, "not found", "text/plain")


PAGE = r"""<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Portal — Live Servers</title>
<style>
:root{--bg:#0f1115;--card:#171a21;--line:#262b36;--txt:#e6e8ee;--mut:#8b93a7;--acc:#7cc4ff;--ok:#5ad19a;--warn:#ffcc66;--bad:#ff6b6b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--txt);font:14px/1.45 system-ui,"Segoe UI","Noto Sans Thai",sans-serif}
main{padding:24px 18px;max-width:720px}a{color:var(--acc)}code{color:var(--mut)}
</style></head><body><main>
<h1>🌲 The Portal — ตัวช่วยเซิร์ฟสด กำลังทำงาน ✅</h1>
<p>เปิดหน้า <a href="https://rattanan123.github.io/theportal-toolkit/boss/">จับเวลาบอส</a> แล้วกดเชื่อมต่อในการ์ด "เซิร์ฟเวอร์สด" ได้เลย</p>
<p class="mut">ปิดหน้าต่างนี้ได้ แต่ห้ามปิดหน้าต่าง Python (Ctrl+C = หยุด) · ข้อมูล: <a href="/api/maps">/api/maps</a> · <code>/api/servers?place=ID</code></p>
</main></body></html>"""


def main():
    global INTERVAL
    # console Windows บางเครื่องพิมพ์ภาษาไทย/ลูกศรไม่ได้ → ไม่ให้สคริปต์พังเพราะเรื่องนี้
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="The Portal live server helper")
    ap.add_argument("--port", type=int, default=8787)
    ap.add_argument("--interval", type=int, default=15, help="seconds between Roblox API calls (min 8)")
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    INTERVAL = max(8, a.interval)
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    except OSError:
        print(f"พอร์ต {a.port} ถูกใช้อยู่ — ตัวช่วยอาจเปิดอยู่แล้ว หรือใช้ --port 8788 (ต้องแก้ในเว็บด้วย)")
        input("กด Enter เพื่อปิด...")
        return
    url = f"http://127.0.0.1:{a.port}"
    print(f"The Portal Live → {url}   (Ctrl+C เพื่อหยุด)")
    if not a.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open("https://rattanan123.github.io/theportal-toolkit/boss/")).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
