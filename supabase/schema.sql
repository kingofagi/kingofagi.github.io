-- Boss Timer แบบกิลด์ (สเปก 4.2) — รันใน Supabase → SQL Editor
-- กันสแปม: ทุกคำขอต้องส่ง header x-guild-code ตรงกับคอลัมน์ guild (รหัสกิลด์ = กุญแจร่วม แชร์เฉพาะในกิลด์)
-- ลบ = soft delete (เก็บประวัติผู้รายงานไว้)

create table if not exists public.kill_reports (
  id uuid primary key,
  guild text not null check (char_length(guild) between 6 and 64),
  boss text not null check (char_length(boss) between 1 and 80),
  server text not null default 'ไม่ระบุ' check (char_length(server) <= 40),
  killed_at timestamptz not null,
  reporter text not null default '' check (char_length(reporter) <= 40),
  created_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index if not exists kill_reports_guild_time on public.kill_reports (guild, killed_at desc);

alter table public.kill_reports enable row level security;

create or replace function public.request_guild() returns text language sql stable as $$
  select coalesce(current_setting('request.headers', true)::json ->> 'x-guild-code', '')
$$;

drop policy if exists "guild read" on public.kill_reports;
drop policy if exists "guild insert" on public.kill_reports;
drop policy if exists "guild update" on public.kill_reports;
create policy "guild read" on public.kill_reports for select to anon using (guild = public.request_guild());
create policy "guild insert" on public.kill_reports for insert to anon
  with check (guild = public.request_guild() and killed_at <= now() + interval '5 minutes' and killed_at >= now() - interval '7 days');
-- แก้ไขได้เฉพาะแถวของกิลด์ตัวเอง · ย้ายแถวไปกิลด์อื่นไม่ได้ · เวลาฆ่าต้องอยู่ในช่วงเดียวกับตอนรายงาน (QA BOSS-01)
create policy "guild update" on public.kill_reports for update to anon using (guild = public.request_guild())
  with check (guild = public.request_guild() and (deleted or (killed_at <= now() + interval '5 minutes' and killed_at >= now() - interval '7 days')));
-- ไม่เปิด delete ให้ anon (ใช้ deleted = true แทน)
