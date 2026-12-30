-- Daily challenges for Certified members: one wake-up and one "apply to 5 offers" a day.
-- Only members with the Certified role in Discord (and admins) see or can claim them.
-- Lives here, not in discord-bot, so editing it does not restart the bot. Run in Supabase → SQL Editor after quest-proof.sql and certified.sql (applied Dec 30, 2026). Safe to run more than once.
begin;

alter table public.quests add column if not exists track text not null default 'pool';  -- pool | wake | apply | off
alter table public.quests add column if not exists closes_hour int;  -- wake-ups: proof is due before this hour, member's local time

insert into public.quests (id, label, pts, href, track, closes_hour) values
  (101, 'Wake up before 7 AM and snap a photo showing the time', 5, null, 'wake', 7),
  (102, 'Wake up before 8 AM and say good morning in the Discord chat', 5, null, 'wake', 8),
  (103, 'Wake up before 8 AM and post your 3 daily commitments', 5, null, 'wake', 8),
  (104, 'Wake up before 8 AM and make your bed', 5, null, 'wake', 8),
  (105, 'Wake up before 8 AM and move for 10 minutes', 5, null, 'wake', 8),
  (111, 'Apply to 5 offers on the job board', 10, '/jobs/', 'apply', null),
  (112, 'Apply to 5 offers and message one hiring manager directly', 10, '/jobs/', 'apply', null),
  (113, 'Apply to 5 offers and send a Loom intro with one of them', 10, '/jobs/', 'apply', null),
  (114, 'Apply to 5 offers posted in the last 7 days', 10, '/jobs/', 'apply', null),
  (115, 'Apply to 5 offers and follow up on one you already sent', 10, '/jobs/', 'apply', null)
on conflict (id) do update set label = excluded.label, pts = excluded.pts, href = excluded.href,
  track = excluded.track, closes_hour = excluded.closes_hour;

-- The two old job board tasks leave the everyone pool: only Certified members can open the board.
update public.quests set track = 'off' where id in (6, 7);

create or replace function public.is_certified()
returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from members m where m.email = lower(auth.jwt()->>'email') and m.role = 'admin')
      or exists (select 1 from discord_users d where d.user_id = auth.uid() and d.certified);
$fn$;
revoke all on function public.is_certified() from public, anon;
grant execute on function public.is_certified() to authenticated;

-- Today's list: the Certified pair first (Certified only), then the three everyone gets.
drop function if exists public.today_quests();
create function public.today_quests()
returns table (id int, label text, pts int, href text, done boolean, track text, closes_hour int)
language sql stable security definer set search_path = public as $fn$
  with d as (select (now() at time zone 'America/Los_Angeles')::date as today),
  extra as (
    select q.*, row_number() over (partition by q.track order by q.id) - 1 as n, count(*) over (partition by q.track) as total
    from quests q where q.track in ('wake', 'apply') and public.is_certified()
  ),
  pool as (select q.* from quests q, d where q.track = 'pool' order by md5(q.id::text || d.today::text) limit 3),
  picked as (
    select e.id, e.label, e.pts, e.href, e.track, e.closes_hour, case e.track when 'wake' then 0 else 1 end as pos
    from extra e, d where e.n = (d.today - date '2026-01-01') % e.total
    union all
    select p.id, p.label, p.pts, p.href, p.track, p.closes_hour, 2 from pool p
  )
  select k.id, k.label, k.pts, k.href,
    exists (select 1 from xp_events e, d where e.user_id = auth.uid() and e.kind = 'q' || k.id and e.day = d.today),
    k.track, k.closes_hour
  from picked k, d
  order by k.pos, md5(k.id::text || d.today::text);
$fn$;
revoke all on function public.today_quests() from public, anon;
grant execute on function public.today_quests() to authenticated;

-- Submit proof: same as before, plus the wake-up window (4 AM to closing hour, member's local time).
drop function if exists public.submit_quest_proof(int, text, text);
create or replace function public.submit_quest_proof(p_id int, p_path text, p_note text default null, p_tz text default null)
returns jsonb language plpgsql security definer set search_path = public, storage as $fn$
declare t record; h int; d date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> auth.uid()::text then raise exception 'bad proof'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'quest-proof' and o.name = p_path) then
    raise exception 'Upload your proof first.';
  end if;
  select q.pts, q.closes_hour into t from public.today_quests() q where q.id = p_id;
  if not found then raise exception 'That task isn''t on today''s list.'; end if;
  if t.closes_hour is not null then
    if p_tz is null or not exists (select 1 from pg_timezone_names z where z.name = p_tz) then
      raise exception 'Refresh the page to send today''s wake-up proof.';
    end if;
    h := extract(hour from now() at time zone p_tz);
    if h < 4 or h >= t.closes_hour then
      raise exception 'Today''s wake-up challenge is open from 4 AM to % AM your time.', t.closes_hour;
    end if;
  end if;
  insert into public.quest_proofs (user_id, quest_id, day, path, note)
  values (auth.uid(), p_id, d, p_path, nullif(left(trim(coalesce(p_note, '')), 500), ''))
  on conflict (user_id, quest_id, day) do nothing;
  insert into public.xp_events (user_id, kind, points) values (auth.uid(), 'q' || p_id, t.pts) on conflict do nothing;
  return public.my_progress();
end $fn$;
revoke all on function public.submit_quest_proof(int, text, text, text) from public, anon;
grant execute on function public.submit_quest_proof(int, text, text, text) to authenticated;

commit;
