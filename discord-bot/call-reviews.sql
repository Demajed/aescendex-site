-- PROPOSAL, NOT LIVE. Call reviews: a student sees only the calls they submitted; the owner sees everything.
-- Each student also sees the feedback on their own calls. The owner's breakdown (summary, how it went, how to coach
-- them) lives in a separate table only the owner can read. All of it is enforced here
-- by row level security, so no page or script can show one student another student's call.
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email') and role = 'admin')
     and lower(auth.jwt()->>'email') = 'demajejackson11@gmail.com';
$fn$;
create or replace function public.is_member() returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email'));
$fn$;

create table if not exists public.call_submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  link text check (link ~ '^https://fathom\.video/share/[A-Za-z0-9_-]+$'), -- either a Fathom link…
  path text,                                                               -- …or an uploaded phone recording
  transcript text check (length(transcript) <= 200000),                    -- optional, pasted by the student
  note text check (length(note) <= 1000),
  consent boolean not null check (consent),                                -- "everyone on this call agreed to be recorded"
  created_at timestamptz not null default now(),
  check (num_nonnulls(link, path) = 1),
  check (path is null or split_part(path, '/', 1) = user_id::text)
);
alter table public.call_submissions enable row level security;
drop policy if exists "calls: read own or owner" on public.call_submissions;
drop policy if exists "calls: submit own" on public.call_submissions;
create policy "calls: read own or owner" on public.call_submissions for select to authenticated using (user_id = auth.uid() or public.is_owner());
create policy "calls: submit own" on public.call_submissions for insert to authenticated with check (user_id = auth.uid() and public.is_member());
revoke all on public.call_submissions from anon, authenticated;
grant select, insert on public.call_submissions to authenticated;

-- Separate table so the owner's notes can never ride along with a student's own row.
create table if not exists public.call_analyses (
  submission_id bigint primary key references public.call_submissions(id) on delete cascade,
  summary text, how_it_went text, advice text,
  created_at timestamptz not null default now()
);
alter table public.call_analyses enable row level security;
drop policy if exists "analyses: owner only" on public.call_analyses;
create policy "analyses: owner only" on public.call_analyses for select to authenticated using (public.is_owner());
revoke all on public.call_analyses from anon, authenticated;
grant select on public.call_analyses to authenticated; -- written only by the server (service key)

-- What the student sees: feedback written to them, on their own call only.
create table if not exists public.call_feedback (
  submission_id bigint primary key references public.call_submissions(id) on delete cascade,
  feedback text not null,
  created_at timestamptz not null default now()
);
alter table public.call_feedback enable row level security;
drop policy if exists "feedback: read own or owner" on public.call_feedback;
create policy "feedback: read own or owner" on public.call_feedback for select to authenticated
  using (public.is_owner() or exists (select 1 from public.call_submissions s where s.id = submission_id and s.user_id = auth.uid()));
revoke all on public.call_feedback from anon, authenticated;
grant select on public.call_feedback to authenticated; -- written only by the server (service key)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('call-recordings', 'call-recordings', false, 52428800, array['audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/webm','audio/ogg','audio/amr','audio/3gpp','video/mp4','video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "call-recordings: upload own" on storage.objects;
drop policy if exists "call-recordings: read own or owner" on storage.objects;
create policy "call-recordings: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'call-recordings' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
create policy "call-recordings: read own or owner" on storage.objects for select to authenticated
  using (bucket_id = 'call-recordings' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_owner()));
