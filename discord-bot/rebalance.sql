-- XP rebalance: an active student reaches Setter (500 XP) in about 3-4 weeks.
-- Website check-in 3 · daily tasks 2-6 each · Discord /daily 2 + streak bonus up to 3
-- Chat: 5 XP for every 200 messages · Voice: 1 XP per 10 minutes, up to 6 a day · Win post: 10

-- Website check-in drops to 3 XP.
create or replace function public.claim_xp(p_kind text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare pts int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  pts := case p_kind when 'checkin' then 3 else null end;
  if pts is null then raise exception 'unknown action'; end if;
  insert into xp_events (user_id, kind, points) values (auth.uid(), p_kind, pts) on conflict do nothing;
  return public.my_progress();
end $fn$;

-- Daily tasks: 2 to 6 XP (were 10 to 30).
update public.quests set pts = greatest(2, round(pts / 5.0)::int) where pts >= 10;

-- Message counter for "5 XP every 200 messages".
alter table public.discord_users add column if not exists msg_count int not null default 0;

create or replace function public.bot_count_message(p_discord text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare n int; uid uuid; before jsonb; after jsonb;
begin
  perform bot_touch(p_discord, p_name);
  update discord_users set msg_count = msg_count + 1 where discord_id = p_discord returning msg_count, user_id into n, uid;
  if n % 200 <> 0 then return jsonb_build_object('given', 0, 'count', n); end if;
  before := ax_totals(uid, p_discord);
  insert into discord_xp (discord_id, kind, points) values (p_discord, 'chat', 5);
  after := ax_totals(uid, p_discord);
  return jsonb_build_object('given', 5, 'count', n, 'before', before->'xp', 'after', after->'xp', 'streak', after->'streak');
end $fn$;
revoke all on function public.bot_count_message(text, text) from public, anon, authenticated;
grant execute on function public.bot_count_message(text, text) to service_role;

-- Caps: voice 6 a day; win 10 once a day (set by the bot); chat no longer has a daily cap.
create or replace function public.bot_add_xp(p_discord text, p_name text, p_kind text, p_points int)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  today date := (now() at time zone 'America/Los_Angeles')::date;
  cap int; used int; give int; uid uuid; before jsonb; after jsonb;
begin
  perform bot_touch(p_discord, p_name);
  select user_id into uid from discord_users where discord_id = p_discord;
  before := ax_totals(uid, p_discord);
  cap := case p_kind when 'voice' then 6 else null end;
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

-- Discord /daily: 2 XP plus 1 per streak day, up to +3.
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
  bonus := least(coalesce((before->>'streak')::int, 0), 3);
  insert into discord_xp (discord_id, kind, points) values (p_discord, 'daily', 2 + bonus);
  t := ax_totals(uid, p_discord);
  return jsonb_build_object('already', false, 'given', 2 + bonus, 'before', before->'xp', 'after', t->'xp', 'streak', t->'streak');
end $fn$;
