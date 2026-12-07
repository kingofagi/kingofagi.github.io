/**
 * รายชื่อเซิร์ฟสดของ The Portal — ดึงผ่านตัวช่วยในเครื่อง (public/helper/portal_live.py)
 * เพราะ games.roblox.com ไม่เปิด CORS ให้หน้าเว็บเรียกตรง
 * ใช้ API สาธารณะเท่านั้น ไม่ยุ่งกับตัวเกม
 */

/** placeId ของแต่ละแมพ (ตรงกับ MAPS ในสคริปต์) */
export const PORTAL_MAPS: { id: number; name: string }[] = [
  { id: 114807636322076, name: 'Enchanted Forest' },
  { id: 82899170129886, name: 'Dewdrop Village' },
  { id: 84769359788714, name: 'Goblin Junkyard' },
  { id: 135231791768974, name: 'Goblin Cogtown' },
  { id: 139470331718301, name: 'Farm' },
  { id: 122003435349029, name: 'The Portal (Lobby)' },
  { id: 82438172176353, name: 'The Gate War' },
  { id: 106514670529841, name: 'Guildstead' },
  { id: 109270372057568, name: 'Timeless Abyss' },
  { id: 109485229822107, name: 'The Chasm' },
  { id: 115287463994568, name: 'Tribridge Arena' },
  { id: 110699574659053, name: 'Asset Audit' },
];
export const DEFAULT_HELPER = 'http://127.0.0.1:8787';

/** แมพของบอส (จาก zone ในวิกิ) */
export function placeForZone(zone: string | null | undefined): number | null {
  if (!zone) return null;
  const z = zone.trim().toLowerCase();
  return PORTAL_MAPS.find((m) => m.name.toLowerCase() === z)?.id ?? null;
}

/** อนุญาตเฉพาะตัวช่วยในเครื่องตัวเอง — กันตั้งค่าให้ยิงไปที่อื่น */
export function checkHelperUrl(url: string): string | null {
  return /^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{2,5}\/?$/.test(url.trim()) ? null : 'ต้องเป็นที่อยู่ในเครื่อง เช่น http://127.0.0.1:8787';
}

export interface LiveServer { jobId: string; playing: number; maxPlayers: number; ping: number | null; fps: number; firstSeen: number }
export interface LiveSnapshot { place: number; name: string; servers: LiveServer[]; fetchedAt: number; error: string | null }

const JOB_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** ตรวจ/ทำความสะอาดข้อมูลจากตัวช่วย (ไม่เชื่อข้อมูลภายนอก) */
export function parseSnapshot(raw: unknown, place: number): LiveSnapshot {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(o.servers) ? o.servers : [];
  const servers: LiveServer[] = [];
  for (const s of list.slice(0, 1000)) {
    const r = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    if (typeof r.jobId !== 'string' || !JOB_RE.test(r.jobId)) continue;
    servers.push({
      jobId: r.jobId.toLowerCase(), playing: Math.max(0, num(r.playing)), maxPlayers: Math.max(0, num(r.maxPlayers)),
      ping: typeof r.ping === 'number' && Number.isFinite(r.ping) ? r.ping : null, fps: num(r.fps), firstSeen: num(r.firstSeen),
    });
  }
  return {
    place, name: PORTAL_MAPS.find((m) => m.id === place)?.name ?? String(place), servers,
    fetchedAt: num(o.fetchedAt, Date.now() / 1000), error: typeof o.error === 'string' ? o.error.slice(0, 200) : null,
  };
}

/** ป้ายชื่อห้องที่ใช้ในการ์ดจับเวลา: #8 ตัวแรกของ Job ID */
export const serverLabel = (jobId: string) => `#${jobId.slice(0, 8).toLowerCase()}`;
/** ป้ายนี้มาจากห้องสด (#xxxxxxxx) ไหม */
export const isLiveLabel = (label: string) => /^#[0-9a-f]{8}$/i.test(label.trim());
/** ลิงก์เปิดเกมเข้าห้องนั้นตรงๆ (deep link ทางการของ Roblox) */
export const joinUrl = (place: number, jobId: string) => `roblox://experiences/start?placeId=${place}&gameInstanceId=${encodeURIComponent(jobId)}`;

export async function fetchSnapshot(base: string, place: number, signal?: AbortSignal): Promise<LiveSnapshot> {
  const bad = checkHelperUrl(base);
  if (bad) throw new Error(bad);
  let res: Response;
  try {
    res = await fetch(`${base.trim().replace(/\/$/, '')}/api/servers?place=${place}`, { signal, cache: 'no-store' });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new Error('ต่อตัวช่วยไม่ได้ — ยังเปิด portal_live.py อยู่ไหม? ถ้าเปิดอยู่: Chrome ต้องอนุญาต "เครือข่ายในเครื่อง" (กดไอคอนหน้าที่อยู่เว็บ → การตั้งค่าเว็บไซต์ → อนุญาต) และปิดตัวบล็อกโฆษณาสำหรับเว็บนี้');
  }
  if (!res.ok) throw new Error(`ตัวช่วยตอบ ${res.status}`);
  return parseSnapshot(await res.json(), place);
}

/** จำ Job ID เต็มของป้าย #xxxxxxxx ไว้ (ใช้ทำปุ่ม "เข้า" บนการ์ดจับเวลา) */
const JKEY = 'portal-live-jobs-v1';
export type JobIndex = Record<string, { place: number; jobId: string; seen: number }>;
export function loadJobIndex(): JobIndex {
  try { const v = JSON.parse(localStorage.getItem(JKEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
export function rememberJobs(idx: JobIndex, snap: LiveSnapshot, now = Date.now()): JobIndex {
  const out: JobIndex = {};
  for (const [k, v] of Object.entries(idx)) if (now - v.seen < 24 * 3600_000) out[k] = v; // เก็บแค่ 24 ชม.
  for (const s of snap.servers) out[serverLabel(s.jobId)] = { place: snap.place, jobId: s.jobId, seen: now };
  const keys = Object.keys(out);
  if (keys.length > 3000) for (const k of keys.sort((a, b) => out[a].seen - out[b].seen).slice(0, keys.length - 3000)) delete out[k];
  try { localStorage.setItem(JKEY, JSON.stringify(out)); } catch { /* เต็ม/โหมดส่วนตัว */ }
  return out;
}
