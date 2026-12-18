-- Aescendex: owner dashboard numbers (admins only).
create or replace function public.owner_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare r jsonb;
begin
  if not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email') and role = 'admin') then
    raise exception 'admins only';
  end if;
  with xp as (
    select u.discord_id, u.name, u.user_id, u.certified, u.last_active, u.last_commitment, u.last_checkin,
      (coalesce((select sum(points) from discord_xp x where x.discord_id = u.discord_id), 0)
     + coalesce((select sum(points) from xp_events e where u.user_id is not null and e.user_id = u.user_id), 0))::int as total
    from discord_users u
  )
  select jsonb_build_object(
    'portal_members', (select count(*) from members where role <> 'admin'),
    'discord_tracked', (select count(*) from discord_users),
    'linked', (select count(*) from discord_users where user_id is not null),
    'certified', (select count(*) from discord_users where certified),
    'active_7d', (select count(*) from discord_users where last_active > now() - interval '7 days'),
    'inactive_5d', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'days', floor(extract(epoch from now() - last_active) / 86400)) order by last_active), '[]') from discord_users where last_active < now() - interval '5 days'),
    'no_commit_3d', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'days', floor(extract(epoch from now() - last_commitment) / 86400)) order by last_commitment), '[]') from discord_users where last_commitment < now() - interval '3 days'),
    'checkins_24h', (select count(*) from discord_users where last_checkin > now() - interval '24 hours'),
    'checkins_3d', (select count(*) from discord_users where last_checkin > now() - interval '3 days'),
    'wins_total', (select count(*) from wins),
    'wins_7d', (select count(*) from wins where created_at > now() - interval '7 days'),
    'seats_landed', (select count(*) from wins where kind = 'Landed a seat'),
    'deals_closed', (select count(*) from wins where kind = 'Closed a deal'),
    'cash_closed', (select coalesce(sum(amount), 0) from wins where kind = 'Closed a deal'),
    'recent_wins', (select coalesce(jsonb_agg(w order by w.created_at desc), '[]') from (select name, kind, amount, created_at, image_url from wins where not hidden order by created_at desc limit 6) w),
    'top_xp', (select coalesce(jsonb_agg(t order by t.total desc), '[]') from (select name, total from xp order by total desc limit 8) t),
    'xp_total', (select coalesce(sum(total), 0) from xp)
  ) into r;
  return r;
end $fn$;
revoke all on function public.owner_stats() from public, anon;
grant execute on function public.owner_stats() to authenticated;
