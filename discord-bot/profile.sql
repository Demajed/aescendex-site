-- Profile pictures: a public "avatars" bucket; each person can only write inside their own folder.
alter table public.members add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "avatars: upload own" on storage.objects;
drop policy if exists "avatars: update own" on storage.objects;
drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- The signed-in member's own profile.
create or replace function public.my_profile()
returns jsonb language plpgsql stable security definer set search_path = public, auth as $fn$
declare m members; dsc discord_users;
begin
  if auth.uid() is null then return null; end if;
  select * into m from members where lower(email) = lower(auth.jwt()->>'email');
  if m.email is null then return null; end if;
  select * into dsc from discord_users where user_id = auth.uid();
  return jsonb_build_object('email', m.email, 'username', m.username, 'role', m.role, 'added_at', m.added_at,
    'avatar_url', m.avatar_url, 'discord_name', dsc.name, 'discord_linked_at', dsc.linked_at,
    'joined', (select created_at from auth.users where id = auth.uid()));
end $fn$;
grant execute on function public.my_profile() to authenticated;

-- Save (or clear) your own picture. Only pictures from your own folder are accepted.
create or replace function public.set_my_avatar(p_url text)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_url is not null and p_url not like '%/storage/v1/object/public/avatars/' || auth.uid()::text || '/%' then
    raise exception 'That picture isn''t yours.';
  end if;
  update members set avatar_url = p_url where lower(email) = lower(auth.jwt()->>'email');
end $fn$;
grant execute on function public.set_my_avatar(text) to authenticated;

-- Leaderboard now includes pictures.
drop function if exists public.leaderboard(int);
create function public.leaderboard(p_limit int default 50)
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
    where m.role <> 'admin'
  )
  select (row_number() over (order by t.total desc, t.nm))::int, coalesce(nullif(t.nm, ''), 'Member'), t.total, t.id = auth.uid(), t.av
  from t order by t.total desc, t.nm limit greatest(1, least(p_limit, 100));
end $fn$;
revoke all on function public.leaderboard(int) from public, anon;
grant execute on function public.leaderboard(int) to authenticated;
