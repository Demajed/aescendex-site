-- Aescendex: the bot DMs each student a personal check-in every 3 days. Students can turn it off with /checkins.
alter table public.discord_users add column if not exists last_checkin timestamptz;
alter table public.discord_users add column if not exists checkins_off boolean not null default false;

create or replace function public.bot_checkin_state()
returns table (discord_id text, last_checkin timestamptz, checkins_off boolean)
language sql stable security definer set search_path = public as $fn$
  select u.discord_id, u.last_checkin, u.checkins_off from discord_users u;
$fn$;

create or replace function public.bot_mark_checkin(p_discord text, p_name text)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  perform bot_touch(p_discord, p_name);
  update discord_users set last_checkin = now() where discord_id = p_discord;
end $fn$;

create or replace function public.bot_set_checkins(p_discord text, p_name text, p_off boolean)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  perform bot_touch(p_discord, p_name);
  update discord_users set checkins_off = coalesce(p_off, false) where discord_id = p_discord;
end $fn$;

revoke all on function public.bot_checkin_state() from public, anon, authenticated;
revoke all on function public.bot_mark_checkin(text, text) from public, anon, authenticated;
revoke all on function public.bot_set_checkins(text, text, boolean) from public, anon, authenticated;
grant execute on function public.bot_checkin_state(), public.bot_mark_checkin(text, text), public.bot_set_checkins(text, text, boolean) to service_role;
