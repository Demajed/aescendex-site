-- Public member profiles: click a name on the leaderboard to open /member/?id=<user id>.
-- Members only. Shows name, avatar, XP, rank, streak, board position, join date, Certified and recent wins.
-- No email or other private details.

-- Same as leaderboard(), plus each member's user id so the page can link to their profile.
create or replace function public.leaderboard_ids(p_limit int default 50)
returns table (pos int, name text, xp int, is_me boolean, avatar_url text, uid uuid)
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
  select (row_number() over (order by t.total desc, t.nm))::int, coalesce(nullif(t.nm, ''), 'Member'), t.total, t.id = auth.uid(), t.av, t.id
  from t order by t.total desc, t.nm limit greatest(1, least(p_limit, 1000));
end $fn$;
revoke all on function public.leaderboard_ids(int) from public, anon;
grant execute on function public.leaderboard_ids(int) to authenticated;

-- One member's public profile.
create or replace function public.member_profile(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $fn$
declare
  m members; u auth.users; d discord_users; tot jsonb; place int; board int;
  portal_xp int; discord_xp_total int; w jsonb; wins_n int; wins_amt bigint;
begin
  if auth.uid() is null or not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email')) then
    raise exception 'members only';
  end if;
  select * into u from auth.users where id = p_user;
  if u.id is null then return null; end if;
  select * into m from members where lower(email) = lower(u.email);
  if m.email is null or (m.role = 'admin' and not m.on_leaderboard and p_user <> auth.uid()) then return null; end if;
  select * into d from discord_users where user_id = p_user;

  tot := ax_totals(p_user, d.discord_id);
  portal_xp := coalesce((select sum(points) from xp_events where user_id = p_user), 0);
  discord_xp_total := coalesce((select sum(points) from discord_xp where discord_id = d.discord_id), 0);
  select b.pos, (select count(*) from leaderboard_ids(1000)) into place, board from leaderboard_ids(1000) b where b.uid = p_user;

  select count(*), coalesce(sum(amount), 0) into wins_n, wins_amt from wins where discord_id = d.discord_id and not hidden;
  select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'amount', x.amount, 'content', left(x.content, 280),
           'image_url', x.image_url, 'at', x.created_at) order by x.created_at desc), '[]'::jsonb)
    into w from (select * from wins where discord_id = d.discord_id and not hidden order by created_at desc limit 6) x;

  return jsonb_build_object(
    'name', coalesce(nullif(m.username, ''), split_part(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), ' ', 1), 'Member'),
    'avatar_url', m.avatar_url,
    'xp', coalesce((tot->>'xp')::int, 0),
    'streak', coalesce((tot->>'streak')::int, 0),
    'portal_xp', portal_xp,
    'discord_xp', discord_xp_total,
    'pos', place,
    'board', board,
    'joined', coalesce(m.added_at, u.created_at),
    'certified', coalesce(d.certified, false),
    'discord_name', d.name,
    'is_me', p_user = auth.uid(),
    'wins_count', wins_n,
    'wins_amount', wins_amt,
    'wins', w);
end $fn$;
revoke all on function public.member_profile(uuid) from public, anon;
grant execute on function public.member_profile(uuid) to authenticated;
