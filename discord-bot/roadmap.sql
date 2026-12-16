-- Hiring roadmap checkpoints: each one gives XP once (kind 'r:<id>'); students can untick to undo.
create table if not exists public.roadmap_steps (id text primary key, stage int not null, label text not null, pts int not null, sort int not null);
alter table public.roadmap_steps enable row level security;
insert into public.roadmap_steps (id, stage, label, pts, sort) values
 ('tracker',   1, 'Set up my application tracker', 5, 1),
 ('shortlist', 1, 'Shortlisted 3 offers that fit me', 10, 2),
 ('loom',      2, 'Recorded my Loom template', 10, 3),
 ('calls',     2, 'Picked my 2–3 best calls to share', 5, 4),
 ('numbers',   2, 'Built my numbers sheet', 5, 5),
 ('applied5',  2, 'Applied to 5 offers', 15, 6),
 ('intro',     3, 'Wrote my 60-second intro', 5, 7),
 ('screening', 3, 'Booked my first screening call', 15, 8),
 ('mock',      4, 'Did a mock role-play', 10, 9),
 ('roleplay',  4, 'Passed a role-play interview', 20, 10),
 ('questions', 5, 'Asked the key questions before joining', 10, 11),
 ('payplan',   5, 'Got the pay plan in writing', 15, 12),
 ('signed',    6, 'Signed with an offer', 30, 13),
 ('week1',     6, 'Finished my first week', 20, 14)
on conflict (id) do update set stage = excluded.stage, label = excluded.label, pts = excluded.pts, sort = excluded.sort;

create unique index if not exists xp_road_once on public.xp_events (user_id, kind) where kind like 'r:%';

create or replace function public.my_roadmap()
returns text[] language plpgsql stable security definer set search_path = public as $fn$
begin
  if auth.uid() is null or not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email')) then raise exception 'members only'; end if;
  return coalesce((select array_agg(substr(kind, 3)) from xp_events where user_id = auth.uid() and kind like 'r:%'), '{}');
end $fn$;
revoke all on function public.my_roadmap() from public, anon;
grant execute on function public.my_roadmap() to authenticated;

create or replace function public.roadmap_toggle(p_id text, p_done boolean)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare pts int;
begin
  if auth.uid() is null or not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email')) then raise exception 'members only'; end if;
  select s.pts into pts from roadmap_steps s where s.id = p_id;
  if pts is null then raise exception 'unknown step'; end if;
  if p_done then
    insert into xp_events (user_id, kind, points) values (auth.uid(), 'r:' || p_id, pts) on conflict do nothing;
  else
    delete from xp_events where user_id = auth.uid() and kind = 'r:' || p_id;
  end if;
  return jsonb_build_object('done', my_roadmap(), 'progress', my_progress());
end $fn$;
revoke all on function public.roadmap_toggle(text, boolean) from public, anon;
grant execute on function public.roadmap_toggle(text, boolean) to authenticated;
