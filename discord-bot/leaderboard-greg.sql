-- Let chosen admins appear on the leaderboard (Greg), and allow the full list for the rank drop-down.
alter table public.members add column if not exists on_leaderboard boolean not null default false;
update public.members set on_leaderboard = true where lower(email) = 'buisgd24@gmail.com';

create or replace function public.leaderboard(p_limit int default 50)
returns table (pos int, name text, xp int, is_me boolean, avatar_url text)
language plpgsql stable security definer set search_path = public, auth as $fn$
begin
  if auth.uid() is null or not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email')) then
    raise exception 'members only';
  end if;
  return query
  with t as (
    select u.id, m.avatar_url as av,
      coalesce(nullif(m.username, ''), split_part(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), ' ', 1), 'Member') as nm,
      (coalesce((select sum(points) from xp_events e where e.user_id = u.id), 0)
     + coalesce((select sum(points) from discord_xp x where x.discord_id = d.discord_id), 0))::int as total
    from members m
    join auth.users u on lower(u.email) = lower(m.email)
    left join discord_users d on d.user_id = u.id
    where m.role <> 'admin' or m.on_leaderboard
  )
  select (row_number() over (order by t.total desc, t.nm))::int, coalesce(nullif(t.nm, ''), 'Member'), t.total, t.id = auth.uid(), t.av
  from t order by t.total desc, t.nm limit greatest(1, least(p_limit, 1000));
end $fn$;
revoke all on function public.leaderboard(int) from public, anon;
grant execute on function public.leaderboard(int) to authenticated;
