/** ตาราง kill_reports บน Supabase (schema เดียวกับหน้าเว็บ: supabase/schema.sql) — ส่ง header x-guild-code ทุกครั้ง */
import type { KillReport } from '../../src/engine/timers.ts';

export interface StoreConfig { url: string; anonKey: string; guild: string }
type Row = { id: string; boss: string; server: string; killed_at: string; reporter: string; created_at: string; deleted: boolean };

export function makeStore(c: StoreConfig) {
  const base = `${c.url.replace(/\/+$/, '')}/rest/v1/kill_reports`;
  const headers = (extra: Record<string, string> = {}) => ({ apikey: c.anonKey, Authorization: `Bearer ${c.anonKey}`, 'Content-Type': 'application/json', 'x-guild-code': c.guild, ...extra });
  const req = async (url: string, init: RequestInit = {}) => {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 120)}`);
      return res;
    } finally { clearTimeout(t); }
  };
  return {
    async load(): Promise<KillReport[]> {
      const since = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
      const rows: Row[] = await (await req(`${base}?select=*&guild=eq.${encodeURIComponent(c.guild)}&deleted=eq.false&killed_at=gte.${since}&order=killed_at.desc&limit=500`, { headers: headers() })).json();
      return rows.map((r) => ({ id: r.id, boss: r.boss, server: r.server, killedAt: Date.parse(r.killed_at), reporter: r.reporter, createdAt: Date.parse(r.created_at), deleted: r.deleted }));
    },
    async add(r: KillReport) {
      await req(base, { method: 'POST', headers: headers({ Prefer: 'return=minimal' }), body: JSON.stringify({ id: r.id, guild: c.guild, boss: r.boss, server: r.server, killed_at: new Date(r.killedAt).toISOString(), reporter: r.reporter }) });
    },
  };
}
