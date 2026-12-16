-- Aescendex: Discord XP that shares one level with the website.
-- Safe to run more than once.

-- Discord members the bot has seen, and which portal account they linked.
create table if not exists public.discord_users (
  discord_id text primary key,
  name text,
  user_id uuid unique references auth.users(id) on delete set null,
  linked_at timestamptz,
  created_at timestamptz not null default now()
);

-- XP earned in Discord.
create table if not exists public.discord_xp (
  id bigint generated always as identity primary key,
  discord_id text not null references public.discord_users(discord_id) on delete cascade,
  kind text not null,            -- chat | voice | daily | win | award
  points int not null,
  day date not null default ((now() at time zone 'America/Los_Angeles')::date),
  created_at timestamptz not null default now()
);
create index if not exists discord_xp_who on public.discord_xp (discord_id, day);
create unique index if not exists discord_xp_daily_once on public.discord_xp (discord_id, kind, day) where kind in ('daily', 'win');

-- One-time codes for linking a Discord account from the dashboard.
create table if not exists public.discord_link_codes (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);

alter table public.discord_users enable row level security;
alter table public.discord_xp enable row level security;
alter table public.discord_link_codes enable row level security;
-- No policies: only the bot (service role) and the functions below can touch these tables.

-- Total XP and streak for a portal account and/or a Discord account.
create or replace function public.ax_totals(p_user uuid, p_discord text)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare
  today date := (now() at time zone 'America/Los_Angeles')::date;
  total int := 0; streak int := 0; d date;
  done text[] := '{}';
begin
  if p_user is not null then
    select coalesce(sum(points), 0) into total from xp_events where user_id = p_user;
    select coalesce(array_agg(kind), '{}') into done from xp_events where user_id = p_user and day = today;
  end if;
  if p_discord is not null then
    total := total + coalesce((select sum(points) from discord_xp where discord_id = p_discord), 0);
  end if;
  -- Streak: a day counts if they checked in on the site or used /daily in Discord.
  d := today;
  if not (exists (select 1 from xp_events where p_user is not null and user_id = p_user and kind = 'checkin' and day = d)
       or exists (select 1 from discord_xp where p_discord is not null and discord_id = p_discord and kind = 'daily' and day = d)) then
    d := d - 1;
  end if;
  while exists (select 1 from xp_events where p_user is not null and user_id = p_user and kind = 'checkin' and day = d)
     or exists (select 1 from discord_xp where p_discord is not null and discord_id = p_discord and kind = 'daily' and day = d) loop
    streak := streak + 1; d := d - 1;
  end loop;
  return jsonb_build_object('xp', total, 'streak', streak, 'today', to_jsonb(done));
end $fn$;
revoke all on function public.ax_totals(uuid, text) from public, anon, authenticated;

-- Website progress now includes Discord XP once linked.
create or replace function public.my_progress()
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare dsc text;
begin
  if auth.uid() is null then return jsonb_build_object('xp', 0, 'streak', 0, 'today', '[]'::jsonb, 'discord', null); end if;
  select discord_id into dsc from discord_users where user_id = auth.uid();
  return ax_totals(auth.uid(), dsc) || jsonb_build_object('discord', dsc);
end $fn$;

-- Dashboard: get a 6-character code to type into /link in Discord.
create or replace function public.create_discord_link_code()
returns text language plpgsql volatile security definer set search_path = public as $fn$
declare c text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email')) then raise exception 'not a member'; end if;
  delete from discord_link_codes where user_id = auth.uid() or expires_at < now();
  c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  insert into discord_link_codes (code, user_id, expires_at) values (c, auth.uid(), now() + interval '15 minutes');
  return c;
end $fn$;
grant execute on function public.create_discord_link_code() to authenticated;

-- ===== Bot-only functions (service role) =====

create or replace function public.bot_touch(p_discord text, p_name text)
returns void language sql security definer set search_path = public as $fn$
  insert into discord_users (discord_id, name) values (p_discord, p_name)
  on conflict (discord_id) do update set name = excluded.name;
$fn$;

-- Award Discord XP with daily caps. Returns XP before and after.
create or replace function public.bot_add_xp(p_discord text, p_name text, p_kind text, p_points int)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  today date := (now() at time zone 'America/Los_Angeles')::date;
  cap int; used int; give int; uid uuid; before jsonb; after jsonb;
begin
  perform bot_touch(p_discord, p_name);
  select user_id into uid from discord_users where discord_id = p_discord;
  before := ax_totals(uid, p_discord);
  cap := case p_kind when 'chat' then 50 when 'voice' then 60 else null end;
  give := p_points;
  if cap is not null then
    select coalesce(sum(points), 0) into used from discord_xp where discord_id = p_discord and kind = p_kind and day = today;
    give := least(p_points, greatest(cap - used, 0));
  end if;
  if give > 0 then
    begin
      insert into discord_xp (discord_id, kind, points) values (p_discord, p_kind, give);
    exception when unique_violation then give := 0;
    end;
  end if;
  after := ax_totals(uid, p_discord);
  return jsonb_build_object('given', give, 'before', before->'xp', 'after', after->'xp', 'streak', after->'streak');
end $fn$;

-- /daily: 10 XP plus a streak bonus (2 per streak day, up to +20). Once per day.
create or replace function public.bot_daily(p_discord text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  today date := (now() at time zone 'America/Los_Angeles')::date;
  uid uuid; t jsonb; bonus int; before jsonb;
begin
  perform bot_touch(p_discord, p_name);
  select user_id into uid from discord_users where discord_id = p_discord;
  if exists (select 1 from discord_xp where discord_id = p_discord and kind = 'daily' and day = today) then
    t := ax_totals(uid, p_discord);
    return jsonb_build_object('already', true, 'xp', t->'xp', 'streak', t->'streak');
  end if;
  before := ax_totals(uid, p_discord);
  bonus := least(coalesce((before->>'streak')::int, 0) * 2, 20);
  insert into discord_xp (discord_id, kind, points) values (p_discord, 'daily', 10 + bonus);
  t := ax_totals(uid, p_discord);
  return jsonb_build_object('already', false, 'given', 10 + bonus, 'before', before->'xp', 'after', t->'xp', 'streak', t->'streak');
end $fn$;

create or replace function public.bot_profile(p_discord text)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare uid uuid; t jsonb; rnk int;
begin
  select user_id into uid from discord_users where discord_id = p_discord;
  t := ax_totals(uid, p_discord);
  select count(*) + 1 into rnk from discord_users u
    where (coalesce((select sum(points) from discord_xp x where x.discord_id = u.discord_id), 0)
         + coalesce((select sum(points) from xp_events e where u.user_id is not null and e.user_id = u.user_id), 0)) > (t->>'xp')::int;
  return t || jsonb_build_object('linked', uid is not null, 'rank', rnk);
end $fn$;

create or replace function public.bot_leaderboard(p_limit int default 10)
returns table (discord_id text, name text, xp int) language sql stable security definer set search_path = public as $fn$
  select u.discord_id, u.name,
    (coalesce((select sum(points) from discord_xp x where x.discord_id = u.discord_id), 0)
   + coalesce((select sum(points) from xp_events e where u.user_id is not null and e.user_id = u.user_id), 0))::int as xp
  from discord_users u order by xp desc, u.created_at limit greatest(1, least(p_limit, 25));
$fn$;

-- /link CODE: connects a Discord account to the portal account that made the code.
create or replace function public.bot_link(p_discord text, p_name text, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare uid uuid; t jsonb; before jsonb;
begin
  perform bot_touch(p_discord, p_name);
  select user_id into uid from discord_link_codes where code = upper(trim(p_code)) and expires_at > now();
  if uid is null then return jsonb_build_object('ok', false, 'error', 'That code is wrong or expired. Get a new one from your dashboard.'); end if;
  before := ax_totals((select user_id from discord_users where discord_id = p_discord), p_discord);
  update discord_users set user_id = null, linked_at = null where user_id = uid and discord_id <> p_discord;
  update discord_users set user_id = uid, linked_at = now() where discord_id = p_discord;
  delete from discord_link_codes where user_id = uid;
  t := ax_totals(uid, p_discord);
  return jsonb_build_object('ok', true, 'before', before->'xp', 'after', t->'xp', 'streak', t->'streak');
end $fn$;

revoke all on function public.bot_touch(text, text) from public, anon, authenticated;
revoke all on function public.bot_add_xp(text, text, text, int) from public, anon, authenticated;
revoke all on function public.bot_daily(text, text) from public, anon, authenticated;
revoke all on function public.bot_profile(text) from public, anon, authenticated;
revoke all on function public.bot_leaderboard(int) from public, anon, authenticated;
revoke all on function public.bot_link(text, text, text) from public, anon, authenticated;
grant execute on function public.bot_touch(text, text), public.bot_add_xp(text, text, text, int), public.bot_daily(text, text),
  public.bot_profile(text), public.bot_leaderboard(int), public.bot_link(text, text, text), public.ax_totals(uuid, text) to service_role;
