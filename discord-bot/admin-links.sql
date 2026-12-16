-- Admins only: which members have linked Discord, their Discord name, when, and total XP.
create or replace function public.admin_discord_links()
returns table (email text, discord_name text, linked_at timestamptz, xp int)
language plpgsql stable security definer set search_path = public, auth as $fn$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return query
  select lower(u.email)::text, d.name, d.linked_at,
    (coalesce((select sum(points) from public.xp_events e where e.user_id = u.id), 0)
   + coalesce((select sum(points) from public.discord_xp x where x.discord_id = d.discord_id), 0))::int
  from auth.users u left join public.discord_users d on d.user_id = u.id;
end $fn$;
revoke all on function public.admin_discord_links() from public, anon;
grant execute on function public.admin_discord_links() to authenticated;
