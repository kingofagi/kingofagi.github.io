/**
 * MediaWiki API client สำหรับ roblox-the-portal.fandom.com
 * กฎ (สเปก 2.2): User-Agent ทั่วไป ไม่มีข้อมูลส่วนตัว · ดึงทีละคำขอ หน่วง ≥ 500ms · retry แบบ exponential backoff
 * มี disk cache (.cache/wiki) เพื่อไม่ยิงวิกิซ้ำตอนพัฒนา — CI ใช้ --fresh
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const WIKI_BASE = 'https://roblox-the-portal.fandom.com';
export const API = `${WIKI_BASE}/api.php`;
export const USER_AGENT =
  process.env.SCRAPE_USER_AGENT || 'PortalToolkit/1.0 (+https://github.com/; unofficial fan tool)';

export const pageUrl = (title: string) => `${WIKI_BASE}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

export interface ClientOptions {
  delayMs?: number;
  retries?: number;
  cacheDir?: string | null;
  cacheTtlMs?: number;
  fetchImpl?: typeof fetch;
  log?: (msg: string) => void;
}

export interface ParsedPage {
  title: string;
  html: string;
  categories: string[];
  revid?: number;
  fetchedAt: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class WikiClient {
  private last = 0;
  private opts: Required<Omit<ClientOptions, 'cacheDir'>> & { cacheDir: string | null };
  requests = 0;
  cacheHits = 0;

  constructor(o: ClientOptions = {}) {
    this.opts = {
      delayMs: Math.max(500, o.delayMs ?? 600),
      retries: o.retries ?? 4,
      cacheDir: o.cacheDir === undefined ? '.cache/wiki' : o.cacheDir,
      cacheTtlMs: o.cacheTtlMs ?? 20 * 3600_000,
      fetchImpl: o.fetchImpl ?? fetch,
      log: o.log ?? (() => {}),
    };
    if (this.opts.cacheDir) mkdirSync(this.opts.cacheDir, { recursive: true });
  }

  /** เรียก API ดิบ (params เป็น query) คืน JSON — มี rate limit + retry + cache */
  async call(params: Record<string, string>): Promise<any> {
    const qs = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
    const url = `${API}?${qs}`;
    const key = createHash('sha1').update(url).digest('hex');
    const cacheFile = this.opts.cacheDir ? join(this.opts.cacheDir, key + '.json') : null;
    if (cacheFile && existsSync(cacheFile) && Date.now() - statSync(cacheFile).mtimeMs < this.opts.cacheTtlMs) {
      this.cacheHits++;
      return JSON.parse(readFileSync(cacheFile, 'utf8'));
    }
    let lastErr: unknown;
    for (let attempt = 0; attempt <= this.opts.retries; attempt++) {
      const wait = this.last + this.opts.delayMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.last = Date.now();
      try {
        this.requests++;
        const res = await this.opts.fetchImpl(url, { headers: { 'User-Agent': USER_AGENT, 'Accept': 'application/json' } });
        if (res.status === 429 || res.status >= 500) throw new RetryableError(`HTTP ${res.status}`);
        if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
        const json: any = await res.json();
        if (json.error) {
          if (json.error.code === 'ratelimited' || json.error.code === 'maxlag') throw new RetryableError(json.error.code);
          throw new WikiError(json.error.code, json.error.info);
        }
        if (cacheFile) writeFileSync(cacheFile, JSON.stringify(json));
        return json;
      } catch (e) {
        lastErr = e;
        if (e instanceof WikiError) throw e;
        const backoff = Math.min(30_000, 1000 * 2 ** attempt) + Math.floor(Math.random() * 300);
        this.opts.log(`  retry ${attempt + 1}/${this.opts.retries} in ${backoff}ms: ${(e as Error).message}`);
        await sleep(backoff);
      }
    }
    throw new Error(`ดึงข้อมูลไม่สำเร็จหลัง retry: ${(lastErr as Error)?.message} (${url})`);
  }

  /** list=categorymembers ทั้งหมด (ตาม cmcontinue) เฉพาะ namespace 0 */
  async categoryMembers(category: string): Promise<string[]> {
    const out: string[] = [];
    let cont: Record<string, string> = {};
    do {
      const j = await this.call({ action: 'query', list: 'categorymembers', cmtitle: `Category:${category}`, cmlimit: '500', cmnamespace: '0', ...cont });
      out.push(...j.query.categorymembers.map((m: any) => m.title));
      cont = j.continue ? { cmcontinue: j.continue.cmcontinue } : {};
    } while (cont.cmcontinue);
    return out;
  }

  async allPages(prefix: string): Promise<string[]> {
    const out: string[] = [];
    let cont: Record<string, string> = {};
    do {
      const j = await this.call({ action: 'query', list: 'allpages', apprefix: prefix, aplimit: '500', ...cont });
      out.push(...j.query.allpages.map((m: any) => m.title));
      cont = j.continue ? { apcontinue: j.continue.apcontinue } : {};
    } while (cont.apcontinue);
    return out;
  }

  async parse(title: string): Promise<ParsedPage> {
    const j = await this.call({ action: 'parse', page: title, prop: 'text|categories|revid', redirects: '1' });
    return {
      title: j.parse.title,
      html: j.parse.text,
      categories: (j.parse.categories ?? []).map((c: any) => String(c.category).replace(/_/g, ' ')),
      revid: j.parse.revid,
      fetchedAt: new Date().toISOString(),
    };
  }

  async recentChanges(limit = 100): Promise<{ title: string; timestamp: string }[]> {
    const j = await this.call({ action: 'query', list: 'recentchanges', rclimit: String(limit), rcprop: 'title|timestamp', rcnamespace: '0' });
    return j.query.recentchanges.map((r: any) => ({ title: r.title, timestamp: r.timestamp }));
  }
}

export class WikiError extends Error {
  constructor(public code: string, info: string) { super(`${code}: ${info}`); }
}
class RetryableError extends Error {}
