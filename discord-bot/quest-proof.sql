-- Daily tasks need proof: a member uploads a screenshot or short video before the task's XP is given.
-- Run in Supabase → SQL Editor after quests.sql. Safe to run more than once.

-- 1. Private storage for proof. Each member can only upload into their own folder; admins can view everything.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quest-proof', 'quest-proof', false, 52428800,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
        'video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v', 'video/3gpp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "quest-proof: upload own" on storage.objects;
drop policy if exists "quest-proof: read own or admin" on storage.objects;
create policy "quest-proof: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'quest-proof' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "quest-proof: read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'quest-proof' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 2. One proof per member, per task, per day.
create table if not exists public.quest_proofs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id int not null references public.quests(id),
  day date not null default ((now() at time zone 'America/Los_Angeles')::date),
  path text not null,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, quest_id, day)
);
alter table public.quest_proofs enable row level security;
-- No policies: only the functions below touch this table.

-- 3. Submit proof (file already uploaded to the member's folder) and get the task's XP.
create or replace function public.submit_quest_proof(p_id int, p_path text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, storage as $fn$
declare pts int; d date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> auth.uid()::text then raise exception 'bad proof'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'quest-proof' and o.name = p_path) then
    raise exception 'Upload your proof first.';
  end if;
  select t.pts into pts from public.today_quests() t where t.id = p_id;
  if pts is null then raise exception 'That task isn''t on today''s list.'; end if;
  insert into public.quest_proofs (user_id, quest_id, day, path, note)
  values (auth.uid(), p_id, d, p_path, nullif(left(trim(coalesce(p_note, '')), 500), ''))
  on conflict (user_id, quest_id, day) do nothing;
  insert into public.xp_events (user_id, kind, points) values (auth.uid(), 'q' || p_id, pts) on conflict do nothing;
  return public.my_progress();
end $fn$;
revoke all on function public.submit_quest_proof(int, text, text) from public, anon;
grant execute on function public.submit_quest_proof(int, text, text) to authenticated;

-- 4. The old one-tap "Done" no longer gives XP.
create or replace function public.claim_quest(p_id int)
returns jsonb language plpgsql security definer set search_path = public as $fn$
begin
  raise exception 'Upload proof to finish this task.';
end $fn$;
grant execute on function public.claim_quest(int) to authenticated;

-- 5. Admins: recent proof, newest first.
create or replace function public.admin_quest_proofs(p_limit int default 100)
returns table (id bigint, username text, email text, quest text, pts int, day date, path text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $fn$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return query
  select p.id, m.username::text, lower(u.email)::text, q.label, q.pts, p.day, p.path, p.note, p.created_at
  from public.quest_proofs p
  join auth.users u on u.id = p.user_id
  left join public.members m on lower(m.email) = lower(u.email)
  join public.quests q on q.id = p.quest_id
  order by p.created_at desc
  limit greatest(1, least(p_limit, 500));
end $fn$;
revoke all on function public.admin_quest_proofs(int) from public, anon;
grant execute on function public.admin_quest_proofs(int) to authenticated;
