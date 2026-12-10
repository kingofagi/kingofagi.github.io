-- ระบบกิลด์ (ธ.ค. 2026) — รันทั้งไฟล์ใน Supabase → SQL Editor (รันซ้ำได้)
-- ล็อกอินด้วย Discord (Supabase Auth) · ทุกตารางเปิด RLS: อ่านได้เฉพาะสมาชิกกิลด์นั้น
-- การเขียนที่มีสิทธิ์ต่างกันตามยศ (ยศ/เตะ/เช็คชื่อ/แบ่งของ/แต้ม/คลัง/ปาร์ตี้) ทำผ่านฟังก์ชัน RPC ที่ตรวจสิทธิ์ในตัว

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- ตาราง
create table if not exists public.guilds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  tag text not null default '' check (char_length(tag) <= 6),
  description text not null default '' check (char_length(description) <= 1000),
  discord_invite text not null default '' check (char_length(discord_invite) <= 200),
  server text not null default '' check (char_length(server) <= 40),
  join_code text not null unique default encode(gen_random_bytes(5), 'hex'),
  join_open boolean not null default true,
  dkp_attend int not null default 10 check (dkp_attend between 0 and 1000),
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.guild_members (
  guild_id uuid not null references public.guilds on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('leader', 'officer', 'member')),
  name text not null default '' check (char_length(name) <= 40),
  discord text not null default '' check (char_length(discord) <= 80),
  avatar text not null default '' check (char_length(avatar) <= 400),
  job text not null default '' check (char_length(job) <= 40),
  race text not null default '' check (char_length(race) <= 40),
  level int not null default 1 check (level between 1 and 999),
  build_name text not null default '' check (char_length(build_name) <= 60),
  build_code text not null default '' check (char_length(build_code) <= 6000),
  note text not null default '' check (char_length(note) <= 200),
  joined_at timestamptz not null default now(),
  last_active timestamptz not null default now(),
  primary key (guild_id, user_id)
);
create index if not exists guild_members_user on public.guild_members (user_id);

create table if not exists public.guild_secrets (
  guild_id uuid primary key references public.guilds on delete cascade,
  webhook text not null default '' check (webhook = '' or webhook ~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$')
);

create table if not exists public.guild_posts (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds on delete cascade,
  author uuid default auth.uid(),
  kind text not null default 'news' check (kind in ('news', 'rule')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 4000),
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists guild_posts_g on public.guild_posts (guild_id, created_at desc);

create table if not exists public.guild_events (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds on delete cascade,
  kind text not null default 'boss' check (kind in ('boss', 'abyss', 'dungeon', 'raid', 'other')),
  title text not null check (char_length(title) between 1 and 120),
  boss text not null default '' check (char_length(boss) <= 80),
  server text not null default '' check (char_length(server) <= 40),
  starts_at timestamptz not null,
  note text not null default '' check (char_length(note) <= 1000),
  points int check (points between 0 and 1000),
  closed boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists guild_events_g on public.guild_events (guild_id, starts_at desc);

create table if not exists public.event_rsvps (
  event_id uuid not null references public.guild_events on delete cascade,
  guild_id uuid not null references public.guilds on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  status text not null default 'yes' check (status in ('yes', 'maybe', 'no')),
  role text not null default 'dps' check (role in ('tank', 'dps', 'heal', 'support')),
  party smallint check (party between 1 and 20),
  attended boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.loot_logs (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds on delete cascade,
  item text not null check (char_length(item) between 1 and 80),
  to_user uuid not null references auth.users on delete cascade,
  event_id uuid references public.guild_events on delete set null,
  method text not null default 'assign' check (method in ('dkp', 'roll', 'queue', 'assign')),
  cost int not null default 0 check (cost between 0 and 100000),
  note text not null default '' check (char_length(note) <= 200),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists loot_logs_g on public.loot_logs (guild_id, created_at desc);

create table if not exists public.point_logs (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  delta int not null check (delta between -100000 and 100000),
  reason text not null default '' check (char_length(reason) <= 120),
  event_id uuid references public.guild_events on delete cascade,
  loot_id uuid references public.loot_logs on delete cascade,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists point_logs_g on public.point_logs (guild_id, user_id);

create table if not exists public.bank_items (
  guild_id uuid not null references public.guilds on delete cascade,
  item text not null check (char_length(item) between 1 and 80),
  qty int not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  primary key (guild_id, item)
);
create table if not exists public.bank_logs (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds on delete cascade,
  item text not null,
  delta int not null,
  user_id uuid default auth.uid(),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists bank_logs_g on public.bank_logs (guild_id, created_at desc);

create table if not exists public.guild_wishes (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null default 'buy' check (kind in ('buy', 'sell', 'trade')),
  item text not null check (char_length(item) between 1 and 80),
  qty int not null default 1 check (qty between 1 and 9999),
  note text not null default '' check (char_length(note) <= 200),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists guild_wishes_g on public.guild_wishes (guild_id, created_at desc);

-- ---------------------------------------------------------------- ส่วนเพิ่ม v2 (รูปกิลด์ · ชื่อ/ID Discord + ID ในเกม · แท็ก role Discord)
alter table public.guilds add column if not exists emblem text not null default '';
alter table public.guilds add column if not exists discord_roles jsonb not null default '[]';
alter table public.guild_members add column if not exists discord_name text not null default '';
alter table public.guild_members add column if not exists discord_id text not null default '';
alter table public.guild_members add column if not exists game_uid text not null default '';
alter table public.guild_events add column if not exists mentions jsonb not null default '[]';
do $$ begin
  alter table public.guilds add constraint guilds_emblem_chk check (emblem = '' or (emblem ~ '^https://' and char_length(emblem) <= 500));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.guilds add constraint guilds_roles_chk check (jsonb_typeof(discord_roles) = 'array' and jsonb_array_length(discord_roles) <= 25 and char_length(discord_roles::text) <= 4000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.guild_members add constraint members_v2_chk check (char_length(discord_name) <= 80 and char_length(discord_id) <= 30 and char_length(game_uid) <= 40);
exception when duplicate_object then null; end $$;
-- v3: ห้อง Discord หลายห้อง (webhooks) · นัดประเภท 'abyss' · สมาชิกตั้งโพสต์หาตี้ได้ · รูปบอส/ไอเท็มสำหรับการ์ด Discord
alter table public.guild_secrets add column if not exists webhooks jsonb not null default '{}';
alter table public.guild_events add column if not exists image text not null default '';
alter table public.guild_events add column if not exists announce boolean not null default true;
alter table public.guild_wishes add column if not exists image text not null default '';
alter table public.guild_events drop constraint if exists guild_events_kind_check;
alter table public.guild_events add constraint guild_events_kind_check check (kind in ('boss', 'abyss', 'dungeon', 'raid', 'other'));
do $$ begin
  alter table public.guild_secrets add constraint secrets_webhooks_chk check (jsonb_typeof(webhooks) = 'object' and char_length(webhooks::text) <= 3000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.guild_events add constraint events_image_chk check (image = '' or (image ~ '^https://' and char_length(image) <= 500));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.guild_wishes add constraint wishes_image_chk check (image = '' or (image ~ '^https://' and char_length(image) <= 500));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.guild_events add constraint events_mentions_chk check (jsonb_typeof(mentions) = 'array' and jsonb_array_length(mentions) <= 10);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- ตัวช่วยตรวจสิทธิ์
create or replace function public.guild_role(g uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.guild_members where guild_id = g and user_id = auth.uid()
$$;
create or replace function public.is_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$ select public.guild_role(g) is not null $$;
create or replace function public.is_officer(g uuid) returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.guild_role(g) in ('leader', 'officer'), false) $$;

-- ชื่อ/รูปจาก Discord (Supabase เก็บใน raw_user_meta_data)
create or replace function public.my_discord() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'name', left(coalesce(m->'custom_claims'->>'global_name', m->>'full_name', m->>'name', m->>'user_name', 'ผู้เล่น'), 40),
    'discord_name', left(coalesce(m->'custom_claims'->>'global_name', m->>'full_name', m->>'name', ''), 80),
    'discord', left(regexp_replace(coalesce(m->>'name', m->>'user_name', m->>'full_name', ''), '#0$', ''), 80),
    'discord_id', left(coalesce(m->>'provider_id', m->>'sub', ''), 30),
    'avatar', left(coalesce(m->>'avatar_url', m->>'picture', ''), 400))
  from (select raw_user_meta_data as m from auth.users where id = auth.uid()) u
$$;

-- ---------------------------------------------------------------- RLS
alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;
alter table public.guild_secrets enable row level security;
alter table public.guild_posts enable row level security;
alter table public.guild_events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.loot_logs enable row level security;
alter table public.point_logs enable row level security;
alter table public.bank_items enable row level security;
alter table public.bank_logs enable row level security;
alter table public.guild_wishes enable row level security;

do $$ declare t text; p record; begin
  foreach t in array array['guilds','guild_members','guild_secrets','guild_posts','guild_events','event_rsvps','loot_logs','point_logs','bank_items','bank_logs','guild_wishes'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

-- อ่าน: สมาชิกเท่านั้น
create policy "member read" on public.guilds for select to authenticated using (public.is_member(id));
create policy "member read" on public.guild_members for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.guild_posts for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.guild_events for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.event_rsvps for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.loot_logs for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.point_logs for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.bank_items for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.bank_logs for select to authenticated using (public.is_member(guild_id));
create policy "member read" on public.guild_wishes for select to authenticated using (public.is_member(guild_id));
-- webhook Discord: เฉพาะหัวหน้า/รอง
create policy "officer read" on public.guild_secrets for select to authenticated using (public.is_officer(guild_id));
create policy "officer write" on public.guild_secrets for update to authenticated using (public.is_officer(guild_id)) with check (public.is_officer(guild_id));

-- ข้อมูลกิลด์: หัวหน้า/รองแก้ได้ (ยกเว้น join_code/created_by — ดูสิทธิ์คอลัมน์ด้านล่าง)
create policy "officer update" on public.guilds for update to authenticated using (public.is_officer(id)) with check (public.is_officer(id));
-- โปรไฟล์สมาชิก: แก้ได้เฉพาะของตัวเอง (ยศแก้ผ่าน RPC เท่านั้น)
create policy "self update" on public.guild_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- ประกาศ/กิจกรรม: หัวหน้า/รอง
create policy "officer insert" on public.guild_posts for insert to authenticated with check (public.is_officer(guild_id));
create policy "officer update" on public.guild_posts for update to authenticated using (public.is_officer(guild_id)) with check (public.is_officer(guild_id));
create policy "officer delete" on public.guild_posts for delete to authenticated using (public.is_officer(guild_id));
-- นัด: หัวหน้า/รองสร้างได้ทุกประเภท · สมาชิกตั้ง "หาตี้" ได้ (ตีบอส/ลงอะบิส) และแก้/ลบโพสต์ของตัวเอง
create policy "officer or lfg insert" on public.guild_events for insert to authenticated
  with check (public.is_officer(guild_id) or (public.is_member(guild_id) and created_by = auth.uid() and kind in ('boss', 'abyss')));
create policy "officer or owner update" on public.guild_events for update to authenticated
  using (public.is_officer(guild_id) or (created_by = auth.uid() and public.is_member(guild_id)))
  with check (public.is_officer(guild_id) or (created_by = auth.uid() and kind in ('boss', 'abyss')));
create policy "officer or owner delete" on public.guild_events for delete to authenticated using (public.is_officer(guild_id) or (created_by = auth.uid() and public.is_member(guild_id)));
-- รายการของที่ต้องการ: สมาชิกลงของตัวเอง · แก้/ลบของตัวเอง หรือหัวหน้า/รองแก้ได้ทุกอัน
create policy "self insert" on public.guild_wishes for insert to authenticated with check (user_id = auth.uid() and public.is_member(guild_id));
create policy "self or officer update" on public.guild_wishes for update to authenticated
  using (user_id = auth.uid() or public.is_officer(guild_id)) with check (public.is_member(guild_id));
create policy "self or officer delete" on public.guild_wishes for delete to authenticated using (user_id = auth.uid() or public.is_officer(guild_id));

-- สิทธิ์ระดับคอลัมน์ (กันแก้ยศ/รหัสเชิญ/ผู้สร้างตรงๆ)
revoke all on public.guilds, public.guild_members, public.guild_secrets, public.guild_posts, public.guild_events, public.event_rsvps,
  public.loot_logs, public.point_logs, public.bank_items, public.bank_logs, public.guild_wishes from anon, authenticated;
grant select on public.guilds, public.guild_members, public.guild_posts, public.guild_events, public.event_rsvps,
  public.loot_logs, public.point_logs, public.bank_items, public.bank_logs, public.guild_wishes, public.guild_secrets to authenticated;
grant update (name, tag, description, discord_invite, server, join_open, dkp_attend, emblem, discord_roles) on public.guilds to authenticated;
grant update (name, job, race, level, build_name, build_code, note, game_uid) on public.guild_members to authenticated;
grant update (webhook, webhooks) on public.guild_secrets to authenticated;
grant insert (guild_id, kind, title, body, pinned) on public.guild_posts to authenticated;
grant update (kind, title, body, pinned) on public.guild_posts to authenticated;
grant delete on public.guild_posts to authenticated;
grant insert (guild_id, kind, title, boss, server, starts_at, note, points, mentions, image, announce) on public.guild_events to authenticated;
grant update (kind, title, boss, server, starts_at, note, points, mentions, image) on public.guild_events to authenticated;
grant delete on public.guild_events to authenticated;
grant insert (guild_id, kind, item, qty, note, image) on public.guild_wishes to authenticated;
grant update (kind, item, qty, note, done) on public.guild_wishes to authenticated;
grant delete on public.guild_wishes to authenticated;

-- ---------------------------------------------------------------- RPC
create or replace function public.create_guild(p_name text, p_tag text default '', p_server text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; d jsonb;
begin
  if auth.uid() is null then raise exception 'ต้องเข้าสู่ระบบก่อน'; end if;
  if (select count(*) from guild_members where user_id = auth.uid() and role = 'leader') >= 3 then raise exception 'เป็นหัวหน้าได้สูงสุด 3 กิลด์'; end if;
  d := my_discord();
  insert into guilds (name, tag, server, created_by) values (trim(p_name), trim(coalesce(p_tag, '')), trim(coalesce(p_server, '')), auth.uid()) returning id into g;
  insert into guild_members (guild_id, user_id, role, name, discord, avatar, discord_name, discord_id) values (g, auth.uid(), 'leader', d->>'name', d->>'discord', d->>'avatar', d->>'discord_name', d->>'discord_id');
  insert into guild_secrets (guild_id) values (g);
  return g;
end $$;

create or replace function public.join_guild(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; d jsonb;
begin
  if auth.uid() is null then raise exception 'ต้องเข้าสู่ระบบก่อน'; end if;
  select id into g from guilds where join_code = lower(trim(p_code)) and join_open;
  if g is null then raise exception 'ไม่พบกิลด์ หรือกิลด์ปิดรับสมาชิกอยู่'; end if;
  if (select count(*) from guild_members where guild_id = g) >= 200 then raise exception 'กิลด์เต็มแล้ว (200 คน)'; end if;
  d := my_discord();
  insert into guild_members (guild_id, user_id, role, name, discord, avatar, discord_name, discord_id) values (g, auth.uid(), 'member', d->>'name', d->>'discord', d->>'avatar', d->>'discord_name', d->>'discord_id')
  on conflict (guild_id, user_id) do nothing;
  return g;
end $$;

-- อัปเดตเวลาใช้งานล่าสุด + รูป/ชื่อ Discord (เรียกตอนเปิดหน้า)
create or replace function public.touch_guild(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb := my_discord();
begin
  update guild_members set last_active = now(), discord = d->>'discord', avatar = d->>'avatar', discord_name = d->>'discord_name', discord_id = d->>'discord_id' where guild_id = g and user_id = auth.uid();
end $$;

create or replace function public.leave_guild(g uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if guild_role(g) = 'leader' then
    if (select count(*) from guild_members where guild_id = g) > 1 then raise exception 'หัวหน้าต้องโอนตำแหน่งให้คนอื่นก่อนออก'; end if;
    delete from guilds where id = g; return;
  end if;
  delete from guild_members where guild_id = g and user_id = auth.uid();
end $$;

create or replace function public.delete_guild(g uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if guild_role(g) is distinct from 'leader' then raise exception 'เฉพาะหัวหน้ากิลด์'; end if;
  delete from guilds where id = g;
end $$;

-- ตั้งยศ: หัวหน้าเท่านั้น · ตั้ง 'leader' = โอนหัวหน้า (คนเดิมเป็นรอง)
create or replace function public.set_member_role(g uuid, u uuid, r text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if guild_role(g) is distinct from 'leader' then raise exception 'เฉพาะหัวหน้ากิลด์'; end if;
  if r not in ('leader', 'officer', 'member') then raise exception 'ยศไม่ถูกต้อง'; end if;
  if u = auth.uid() then raise exception 'เปลี่ยนยศตัวเองไม่ได้ (ใช้โอนหัวหน้าแทน)'; end if;
  if not exists (select 1 from guild_members where guild_id = g and user_id = u) then raise exception 'ไม่พบสมาชิก'; end if;
  if r = 'leader' then update guild_members set role = 'officer' where guild_id = g and user_id = auth.uid(); end if;
  update guild_members set role = r where guild_id = g and user_id = u;
end $$;

-- เตะ: รองเตะสมาชิกได้ · หัวหน้าเตะได้ทุกคนยกเว้นตัวเอง
create or replace function public.kick_member(g uuid, u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me text := guild_role(g); them text;
begin
  select role into them from guild_members where guild_id = g and user_id = u;
  if them is null then raise exception 'ไม่พบสมาชิก'; end if;
  if u = auth.uid() then raise exception 'ใช้ปุ่มออกจากกิลด์แทน'; end if;
  if not (me = 'leader' or (me = 'officer' and them = 'member')) then raise exception 'ไม่มีสิทธิ์เชิญสมาชิกคนนี้ออก'; end if;
  delete from guild_members where guild_id = g and user_id = u;
end $$;

create or replace function public.regen_join_code(g uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text := encode(gen_random_bytes(5), 'hex');
begin
  if not is_officer(g) then raise exception 'เฉพาะหัวหน้า/รอง'; end if;
  update guilds set join_code = c where id = g; return c;
end $$;

-- ตอบรับกิจกรรม (ของตัวเอง)
create or replace function public.rsvp(e uuid, p_status text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select guild_id into g from guild_events where id = e;
  if g is null or not is_member(g) then raise exception 'ไม่พบกิจกรรม'; end if;
  insert into event_rsvps (event_id, guild_id, user_id, status, role) values (e, g, auth.uid(), p_status, p_role)
  on conflict (event_id, user_id) do update set status = excluded.status, role = excluded.role, updated_at = now();
end $$;

-- จัดปาร์ตี้ (หัวหน้า/รอง) · party null = ไม่อยู่ปาร์ตี้ไหน
create or replace function public.set_party(e uuid, u uuid, p smallint) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select guild_id into g from guild_events where id = e;
  if g is null or not is_officer(g) then raise exception 'เฉพาะหัวหน้า/รอง'; end if;
  if not exists (select 1 from guild_members where guild_id = g and user_id = u) then raise exception 'ไม่พบสมาชิก'; end if;
  insert into event_rsvps (event_id, guild_id, user_id, status, party) values (e, g, u, 'yes', p)
  on conflict (event_id, user_id) do update set party = excluded.party, updated_at = now();
end $$;

-- เช็คชื่อ (หัวหน้า/รอง): รายชื่อคนที่มา → ตั้ง attended + ให้แต้ม (ทำซ้ำได้ แต้มของกิจกรรมนี้คำนวณใหม่ทั้งหมด)
create or replace function public.set_attendance(e uuid, users uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid; pts int; t text;
begin
  select ev.guild_id, coalesce(ev.points, gd.dkp_attend), ev.title into g, pts, t from guild_events ev join guilds gd on gd.id = ev.guild_id where ev.id = e;
  if g is null or not is_officer(g) then raise exception 'เฉพาะหัวหน้า/รอง'; end if;
  users := array(select m.user_id from guild_members m where m.guild_id = g and m.user_id = any(coalesce(users, '{}')));
  insert into event_rsvps (event_id, guild_id, user_id, status) select e, g, x, 'yes' from unnest(users) x on conflict do nothing;
  update event_rsvps set attended = (user_id = any(users)), updated_at = now() where event_id = e;
  delete from point_logs where event_id = e and loot_id is null;
  if pts > 0 then
    insert into point_logs (guild_id, user_id, delta, reason, event_id) select g, x, pts, left('เข้าร่วม: ' || t, 120), e from unnest(users) x;
  end if;
  update guild_events set closed = true where id = e;
end $$;

-- แบ่งของ (หัวหน้า/รอง) · cost > 0 = หักแต้ม
create or replace function public.award_loot(g uuid, p_item text, u uuid, p_method text, p_cost int default 0, e uuid default null, p_note text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare l uuid;
begin
  if not is_officer(g) then raise exception 'เฉพาะหัวหน้า/รอง'; end if;
  if not exists (select 1 from guild_members where guild_id = g and user_id = u) then raise exception 'ไม่พบสมาชิก'; end if;
  if e is not null and not exists (select 1 from guild_events where id = e and guild_id = g) then e := null; end if;
  insert into loot_logs (guild_id, item, to_user, event_id, method, cost, note) values (g, trim(p_item), u, e, p_method, greatest(coalesce(p_cost, 0), 0), coalesce(p_note, '')) returning id into l;
  if coalesce(p_cost, 0) > 0 then
    insert into point_logs (guild_id, user_id, delta, reason, loot_id) values (g, u, -p_cost, left('ได้ของ: ' || trim(p_item), 120), l);
  end if;
  return l;
end $$;

create or replace function public.undo_loot(l uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select guild_id into g from loot_logs where id = l;
  if g is null or not is_officer(g) then raise exception 'เฉพาะหัวหน้า/รอง'; end if;
  delete from loot_logs where id = l;
end $$;

create or replace function public.adjust_points(g uuid, u uuid, d int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_officer(g) then raise exception 'เฉพาะหัวหน้า/รอง'; end if;
  if not exists (select 1 from guild_members where guild_id = g and user_id = u) then raise exception 'ไม่พบสมาชิก'; end if;
  if d = 0 then return; end if;
  insert into point_logs (guild_id, user_id, delta, reason) values (g, u, d, left(coalesce(nullif(trim(p_reason), ''), 'ปรับแต้ม'), 120));
end $$;

-- คลังกิลด์: สมาชิกฝากได้ (delta > 0) · เบิกได้เฉพาะหัวหน้า/รอง (delta < 0)
create or replace function public.bank_move(g uuid, p_item text, d int, p_note text default '') returns int
language plpgsql security definer set search_path = public as $$
declare q int; it text := trim(p_item);
begin
  if not is_member(g) then raise exception 'ไม่ใช่สมาชิกกิลด์'; end if;
  if d = 0 or it = '' then raise exception 'ระบุของและจำนวน'; end if;
  if d < 0 and not is_officer(g) then raise exception 'เบิกของได้เฉพาะหัวหน้า/รอง'; end if;
  insert into bank_items (guild_id, item, qty) values (g, it, 0) on conflict do nothing;
  select qty into q from bank_items where guild_id = g and item = it for update;
  if q + d < 0 then raise exception 'ของในคลังไม่พอ (มี %)', q; end if;
  update bank_items set qty = q + d, updated_at = now() where guild_id = g and item = it;
  insert into bank_logs (guild_id, item, delta, note) values (g, it, d, coalesce(p_note, ''));
  delete from bank_items where guild_id = g and item = it and qty = 0;
  return q + d;
end $$;

revoke execute on function public.create_guild(text, text, text), public.join_guild(text), public.touch_guild(uuid), public.leave_guild(uuid), public.delete_guild(uuid),
  public.set_member_role(uuid, uuid, text), public.kick_member(uuid, uuid), public.regen_join_code(uuid), public.rsvp(uuid, text, text),
  public.set_party(uuid, uuid, smallint), public.set_attendance(uuid, uuid[]), public.award_loot(uuid, text, uuid, text, int, uuid, text),
  public.undo_loot(uuid), public.adjust_points(uuid, uuid, int, text), public.bank_move(uuid, text, int, text) from public, anon;
grant execute on function public.create_guild(text, text, text), public.join_guild(text), public.touch_guild(uuid), public.leave_guild(uuid), public.delete_guild(uuid),
  public.set_member_role(uuid, uuid, text), public.kick_member(uuid, uuid), public.regen_join_code(uuid), public.rsvp(uuid, text, text),
  public.set_party(uuid, uuid, smallint), public.set_attendance(uuid, uuid[]), public.award_loot(uuid, text, uuid, text, int, uuid, text),
  public.undo_loot(uuid), public.adjust_points(uuid, uuid, int, text), public.bank_move(uuid, text, int, text) to authenticated;

-- ---------------------------------------------------------------- รูปโปรไฟล์กิลด์ (Supabase Storage, bucket สาธารณะ 'guild-emblems')
-- ไฟล์อยู่ที่ <guild_id>/<ชื่อไฟล์> · อัปโหลด/ลบได้เฉพาะหัวหน้า/รองของกิลด์นั้น · ใครก็เปิดดูรูปได้ (เป็นรูปโปรไฟล์)
create or replace function public.is_officer_path(p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return public.is_officer(split_part(p, '/', 1)::uuid);
exception when others then return false;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guild-emblems', 'guild-emblems', true, 524288, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/webp', 'image/png', 'image/jpeg'];

drop policy if exists "guild emblem insert" on storage.objects;
drop policy if exists "guild emblem update" on storage.objects;
drop policy if exists "guild emblem delete" on storage.objects;
drop policy if exists "guild emblem select" on storage.objects;
create policy "guild emblem select" on storage.objects for select to authenticated using (bucket_id = 'guild-emblems' and public.is_officer_path(name));
create policy "guild emblem insert" on storage.objects for insert to authenticated with check (bucket_id = 'guild-emblems' and public.is_officer_path(name));
create policy "guild emblem update" on storage.objects for update to authenticated using (bucket_id = 'guild-emblems' and public.is_officer_path(name)) with check (bucket_id = 'guild-emblems' and public.is_officer_path(name));
create policy "guild emblem delete" on storage.objects for delete to authenticated using (bucket_id = 'guild-emblems' and public.is_officer_path(name));

-- ---------------------------------------------------------------- แจ้งเข้า Discord จากฐานข้อมูล (pg_net) — URL webhook ไม่ออกไปถึงเครื่องสมาชิก
-- ห้อง (guild_secrets.webhooks): events = ประกาศ/นัดทั่วไป · boss = หาตี้ตีบอส · abyss = หาตี้ลงอะบิส · buy = หาของ · sell = ขายไอเท็ม · trade = แลกของ
-- ห้องไหนว่าง → ใช้ห้อง events → ใช้ webhook เดิม (v1)
create extension if not exists pg_net;

create or replace function public.guild_hook(g uuid, room text) returns text
language sql stable security definer set search_path = public as $$
  select nullif(coalesce(nullif(s.webhooks->>room, ''), nullif(s.webhooks->>'events', ''), nullif(s.webhook, '')), '')
  from public.guild_secrets s where s.guild_id = g
$$;
revoke execute on function public.guild_hook(uuid, text) from public, anon, authenticated;

create or replace function public.discord_post(url text, payload jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if url is null or url !~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then return; end if;
  perform net.http_post(url := url, body := payload, headers := '{"Content-Type": "application/json"}'::jsonb);
exception when others then null; -- การแจ้งเตือนล้มต้องไม่ทำให้การบันทึกล้ม
end $$;
revoke execute on function public.discord_post(text, jsonb) from public, anon, authenticated;

-- สมาชิกที่ไม่ใช่หัวหน้า/รอง: ล้างค่าที่เป็นสิทธิ์หัวหน้า (แต้มเข้าร่วม · แท็ก role)
create or replace function public.events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_officer(new.guild_id) then new.points := null; new.mentions := '[]'; end if;
  return new;
end $$;
drop trigger if exists events_guard on public.guild_events;
create trigger events_guard before insert or update on public.guild_events for each row execute function public.events_guard();

create or replace function public.event_payload(e public.guild_events) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.guilds; m public.guild_members; unix bigint := extract(epoch from e.starts_at)::bigint;
  kind_th text := case e.kind when 'boss' then 'ตีบอส' when 'abyss' then 'ลงอะบิส' when 'dungeon' then 'ลงดันเจี้ยน' when 'raid' then 'เรด' else 'กิจกรรม' end;
  lfg boolean; roles jsonb; tag text; fields jsonb;
begin
  select * into g from public.guilds where id = e.guild_id;
  select * into m from public.guild_members where guild_id = e.guild_id and user_id = e.created_by;
  lfg := e.kind in ('boss', 'abyss') and coalesce(m.role, 'member') = 'member';
  roles := coalesce((select jsonb_agg(x) from jsonb_array_elements_text(e.mentions) x where x ~ '^[0-9]{15,22}$'), '[]');
  tag := concat_ws(' ', case when e.mentions ? 'everyone' then '@everyone' when e.mentions ? 'here' then '@here' end,
    (select string_agg('<@&' || x || '>', ' ') from jsonb_array_elements_text(roles) x));
  fields := jsonb_build_array(jsonb_build_object('name', '🕒 เวลา', 'value', format('<t:%s:F>' || chr(10) || '(<t:%s:R>)', unix, unix), 'inline', true));
  if e.boss <> '' then fields := fields || jsonb_build_object('name', case when e.kind = 'abyss' then '🌀 อะบิส / ชั้น' else '👹 บอส / ดันเจี้ยน' end, 'value', left(e.boss, 100), 'inline', true); end if;
  if e.server <> '' then fields := fields || jsonb_build_object('name', '🌐 เซิร์ฟ', 'value', left(e.server, 100), 'inline', true); end if;
  if m.name is not null then fields := fields || jsonb_build_object('name', '👤 ' || case when lfg then 'คนหาตี้' else 'ผู้นัด' end, 'value', left(m.name || coalesce(nullif(' (' || m.discord_name || ')', ' ()'), ''), 100), 'inline', true); end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'username', left(g.name, 32), 'avatar_url', nullif(g.emblem, ''),
    'content', nullif(tag, ''),
    'allowed_mentions', jsonb_build_object('parse', case when e.mentions ? 'everyone' or e.mentions ? 'here' then '["everyone"]'::jsonb else '[]'::jsonb end, 'roles', roles),
    'embeds', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'color', case e.kind when 'boss' then 16723285 when 'abyss' then 9055202 else 16777215 end,
      'author', jsonb_strip_nulls(jsonb_build_object('name', left(g.name || case when g.tag <> '' then ' [' || g.tag || ']' else '' end, 250), 'icon_url', nullif(g.emblem, ''))),
      'title', left(case when lfg then '🔎 หาตี้' || kind_th else '📅 นัด' || kind_th end || ' · ' || e.title, 250),
      'description', nullif(left(case when e.note <> '' then '📢 ' || e.note else '' end, 3900), ''),
      'fields', fields,
      'thumbnail', case when e.image <> '' then jsonb_build_object('url', e.image) end,
      'footer', jsonb_build_object('text', 'ตอบรับ ไป / อาจไป / ไม่ว่าง ที่หน้า "จัดการกิลด์" · THE PORTAL TOOLKIT')
    )))
  ));
end $$;
revoke execute on function public.event_payload(public.guild_events) from public, anon, authenticated;

create or replace function public.events_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.announce then
    perform public.discord_post(public.guild_hook(new.guild_id, case new.kind when 'boss' then 'boss' when 'abyss' then 'abyss' else 'events' end), public.event_payload(new));
  end if;
  return null;
end $$;
drop trigger if exists events_notify on public.guild_events;
create trigger events_notify after insert on public.guild_events for each row execute function public.events_notify();

-- ส่งประกาศนัดซ้ำ (หัวหน้า/รอง หรือเจ้าของโพสต์หาตี้)
create or replace function public.announce_event(e uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.guild_events;
begin
  select * into r from public.guild_events where id = e;
  if r.id is null or not (public.is_officer(r.guild_id) or (r.created_by = auth.uid() and public.is_member(r.guild_id))) then raise exception 'ไม่มีสิทธิ์ส่งประกาศนัดนี้'; end if;
  if public.guild_hook(r.guild_id, case r.kind when 'boss' then 'boss' when 'abyss' then 'abyss' else 'events' end) is null then raise exception 'กิลด์ยังไม่ได้ตั้งห้อง Discord'; end if;
  perform public.discord_post(public.guild_hook(r.guild_id, case r.kind when 'boss' then 'boss' when 'abyss' then 'abyss' else 'events' end), public.event_payload(r));
end $$;

-- ของที่ต้องการ: ลงรายการแล้วแจ้งห้อง หาของ / ขายไอเท็ม / แลกของ อัตโนมัติ
create or replace function public.wishes_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare g public.guilds; m public.guild_members;
  room text := case new.kind when 'sell' then 'sell' when 'trade' then 'trade' else 'buy' end;
  head text := case new.kind when 'sell' then '💰 ขายไอเท็ม' when 'trade' then '🔁 แลกของ' else '🔎 หาของ' end;
  url text;
begin
  select * into g from public.guilds where id = new.guild_id;
  select * into m from public.guild_members where guild_id = new.guild_id and user_id = new.user_id;
  url := coalesce((select nullif(webhooks->>room, '') from public.guild_secrets where guild_id = new.guild_id), case when room = 'trade' then public.guild_hook(new.guild_id, 'buy') end);
  if url is null then return null; end if; -- ห้องของที่ต้องการไม่ใช้ห้องประกาศแทน (กันห้องประกาศรก)
  perform public.discord_post(url, jsonb_strip_nulls(jsonb_build_object(
    'username', left(g.name, 32), 'avatar_url', nullif(g.emblem, ''), 'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb),
    'embeds', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'color', case new.kind when 'sell' then 16766720 when 'trade' then 5814783 else 16723285 end,
      'author', jsonb_strip_nulls(jsonb_build_object('name', left(g.name, 250), 'icon_url', nullif(g.emblem, ''))),
      'title', left(head || ' · ' || new.item || ' ×' || new.qty, 250),
      'description', nullif(left(new.note, 1000), ''),
      'fields', jsonb_build_array(jsonb_build_object('name', '👤 ติดต่อ', 'value', left(coalesce(m.name, '?') || coalesce(nullif(' · Discord ' || m.discord_name, ' · Discord '), '') || coalesce(nullif(' (@' || m.discord || ')', ' (@)'), ''), 200), 'inline', false)),
      'thumbnail', case when new.image <> '' then jsonb_build_object('url', new.image) end,
      'footer', jsonb_build_object('text', 'ลงรายการที่หน้า "จัดการกิลด์" · THE PORTAL TOOLKIT')
    )))
  )));
  return null;
end $$;
drop trigger if exists wishes_notify on public.guild_wishes;
create trigger wishes_notify after insert on public.guild_wishes for each row execute function public.wishes_notify();

revoke execute on function public.announce_event(uuid) from public, anon;
grant execute on function public.announce_event(uuid) to authenticated;
