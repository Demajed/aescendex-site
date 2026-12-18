-- Aescendex: activity tracking for the inactive alert (5 days quiet) and the commitments alert (3 days without posting).
-- Tracking starts now for everyone, so nobody is flagged until the full window has passed.
alter table public.discord_users add column if not exists last_active timestamptz not null default now();
alter table public.discord_users add column if not exists last_commitment timestamptz not null default now();

create or replace function public.bot_seen(p_discord text, p_name text, p_commit boolean)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  perform bot_touch(p_discord, p_name);
  update discord_users set last_active = now(),
    last_commitment = case when p_commit then now() else last_commitment end
  where discord_id = p_discord;
end $fn$;

create or replace function public.bot_track_members(p_ids text[], p_names text[])
returns int language plpgsql security definer set search_path = public as $fn$
declare k int;
begin
  for k in 1 .. coalesce(array_length(p_ids, 1), 0) loop
    perform bot_touch(p_ids[k], coalesce(p_names[k], p_ids[k]));
  end loop;
  return coalesce(array_length(p_ids, 1), 0);
end $fn$;

create or replace function public.bot_activity_state()
returns table (discord_id text, last_active timestamptz, last_commitment timestamptz)
language sql stable security definer set search_path = public as $fn$
  select u.discord_id, u.last_active, u.last_commitment from discord_users u;
$fn$;

revoke all on function public.bot_seen(text, text, boolean) from public, anon, authenticated;
revoke all on function public.bot_track_members(text[], text[]) from public, anon, authenticated;
revoke all on function public.bot_activity_state() from public, anon, authenticated;
grant execute on function public.bot_seen(text, text, boolean), public.bot_track_members(text[], text[]), public.bot_activity_state() to service_role;
