-- Aescendex: rank-up shoutouts. The bot reads everyone's total XP (Discord + linked website) to spot rank-ups earned on the site.
create or replace function public.bot_all_xp()
returns table (discord_id text, name text, xp int) language sql stable security definer set search_path = public as $fn$
  select u.discord_id, u.name,
    (coalesce((select sum(points) from discord_xp x where x.discord_id = u.discord_id), 0)
   + coalesce((select sum(points) from xp_events e where u.user_id is not null and e.user_id = u.user_id), 0))::int
  from discord_users u;
$fn$;
revoke all on function public.bot_all_xp() from public, anon, authenticated;
grant execute on function public.bot_all_xp() to service_role;
