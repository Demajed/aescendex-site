-- Aescendex: call reviews. Students send in their own sales calls; the bot has AI review each one.
-- A student sees only their own calls and the feedback written to them. Only the owner sees everyone's calls and the
-- private breakdown (summary, how it went, how to coach them). All of it is enforced here by row level security.
-- Each call, its recording and its review are deleted for good 7 days after it was sent in.
-- Run in Supabase → SQL Editor. Safe to run again.
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email') and role = 'admin')
     and lower(auth.jwt()->>'email') = 'demajejackson11@gmail.com';
$fn$;
create or replace function public.is_member() returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email'));
$fn$;

-- Submissions are open while the bot keeps saying so. If the bot or the AI key stops working, they close by themselves.
create table if not exists public.call_review_state (id int primary key default 1 check (id = 1), open_until timestamptz not null default '-infinity');
insert into public.call_review_state (id) values (1) on conflict do nothing;
alter table public.call_review_state enable row level security; -- no policies: only the functions below touch it
create or replace function public.reviews_open() returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select open_until > now() from call_review_state where id = 1), false);
$fn$;

create table if not exists public.call_submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  link text check (link ~ '^https://fathom\.video/share/[A-Za-z0-9_-]+$'), -- either a Fathom link with its transcript…
  transcript text check (length(transcript) between 200 and 200000),
  path text unique,                                                        -- …or an uploaded recording
  note text check (length(note) <= 1000),
  consent boolean not null check (consent),                                -- "everyone on this call agreed to be recorded"
  status text not null default 'pending' check (status in ('pending','processing','done','failed')),
  attempts int not null default 0,
  next_try_at timestamptz not null default now(),
  started_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  check (num_nonnulls(link, path) = 1),
  check (link is null or transcript is not null),
  -- exactly <own folder>/<random id>.<type>, so a path can't climb (../) into anyone else's files
  check (path is null or (split_part(path, '/', 1) = user_id::text and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{3,4}$'))
);
create index if not exists call_submissions_user on public.call_submissions (user_id, created_at desc);
alter table public.call_submissions enable row level security;
drop policy if exists "calls: read own or owner" on public.call_submissions;
drop policy if exists "calls: submit own" on public.call_submissions;
create policy "calls: read own or owner" on public.call_submissions for select to authenticated using (user_id = auth.uid() or public.is_owner());
create policy "calls: submit own" on public.call_submissions for insert to authenticated
  with check (user_id = auth.uid() and public.is_member() and public.reviews_open());
revoke all on public.call_submissions from anon, authenticated;
-- Column by column, so nobody can set their own status, or read the technical error text.
grant select (id, user_id, link, transcript, path, note, consent, status, created_at) on public.call_submissions to authenticated;
grant insert (link, transcript, path, note, consent) on public.call_submissions to authenticated;

-- 3 calls per student in any 24 hours (the owner has no limit).
create or replace function public.call_limit() returns trigger language plpgsql security definer set search_path = public as $fn$
begin
  if public.is_owner() then return new; end if;
  perform pg_advisory_xact_lock(hashtext('call:' || new.user_id::text));
  if (select count(*) from call_submissions where user_id = new.user_id and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'daily limit reached';
  end if;
  return new;
end $fn$;
drop trigger if exists call_limit on public.call_submissions;
create trigger call_limit before insert on public.call_submissions for each row execute function public.call_limit();

-- Separate tables, so the owner's notes can never ride along with what a student reads.
create table if not exists public.call_analyses (
  submission_id bigint primary key references public.call_submissions(id) on delete cascade,
  summary text not null, how_it_went text not null, advice text not null,
  created_at timestamptz not null default now()
);
alter table public.call_analyses enable row level security;
drop policy if exists "analyses: owner only" on public.call_analyses;
create policy "analyses: owner only" on public.call_analyses for select to authenticated using (public.is_owner());
revoke all on public.call_analyses from anon, authenticated;
grant select on public.call_analyses to authenticated; -- written only by the bot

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
grant select on public.call_feedback to authenticated; -- written only by the bot

-- Private storage: each student uploads into, and reads, only their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('call-recordings', 'call-recordings', false, 52428800, array['audio/mpeg','audio/m4a','audio/aac','audio/wav','audio/webm','audio/ogg','audio/flac'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "call-recordings: upload own" on storage.objects;
drop policy if exists "call-recordings: read own or owner" on storage.objects;
create policy "call-recordings: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'call-recordings' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member() and public.reviews_open());
create policy "call-recordings: read own or owner" on storage.objects for select to authenticated
  using (bucket_id = 'call-recordings' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_owner()));

-- Website: everything the page needs. p_all gives the owner every student's calls; for anyone else it changes nothing.
create or replace function public.call_reviews_page(p_all boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare own boolean := public.is_owner();
begin
  if auth.uid() is null or not public.is_member() then raise exception 'members only'; end if;
  return jsonb_build_object('open', public.reviews_open(), 'owner', own,
    'left', case when own then 99 else greatest(0, 3 - (select count(*) from call_submissions where user_id = auth.uid() and created_at > now() - interval '24 hours')) end,
    'calls', coalesce((select jsonb_agg(c order by (c->>'id')::bigint desc) from (
      select jsonb_build_object('id', s.id, 'link', s.link, 'path', s.path, 'note', s.note, 'status', s.status, 'at', s.created_at, 'feedback', f.feedback)
        || case when own then jsonb_build_object('mine', s.user_id = auth.uid(), 'error', s.error, 'summary', a.summary, 'how', a.how_it_went, 'advice', a.advice,
             'name', coalesce(nullif(m.username, ''), nullif(u.raw_user_meta_data->>'full_name', ''), nullif(u.raw_user_meta_data->>'name', ''), split_part(u.email, '@', 1))) else '{}'::jsonb end as c
      from call_submissions s join auth.users u on u.id = s.user_id left join members m on lower(m.email) = lower(u.email)
      left join call_feedback f on f.submission_id = s.id left join call_analyses a on a.submission_id = s.id
      where s.user_id = auth.uid() or (own and p_all)
      order by s.id desc limit 200) x), '[]'::jsonb));
end $fn$;

-- Owner: try a failed call again.
create or replace function public.retry_call(p_id bigint) returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  update call_submissions set status = 'pending', attempts = 0, next_try_at = now(), error = null where id = p_id and status = 'failed';
end $fn$;

-- Bot only, from here down.
create or replace function public.bot_calls_open(p_open boolean) returns void language sql security definer set search_path = public as $fn$
  insert into call_review_state (id, open_until) values (1, case when p_open then now() + interval '10 minutes' else '-infinity' end)
  on conflict (id) do update set open_until = excluded.open_until;
$fn$;
-- Hands out the oldest waiting call. One stuck for 30 minutes (the bot restarted mid-review) goes back in line.
create or replace function public.bot_claim_call() returns jsonb language plpgsql security definer set search_path = public as $fn$
declare r call_submissions;
begin
  update call_submissions set status = case when attempts >= 4 then 'failed' else 'pending' end, error = 'The review was interrupted'
    where status = 'processing' and started_at < now() - interval '30 minutes';
  select * into r from call_submissions where status = 'pending' and next_try_at <= now() order by next_try_at, id limit 1 for update skip locked;
  if not found then return null; end if;
  update call_submissions set status = 'processing', attempts = attempts + 1, started_at = now() where id = r.id;
  return jsonb_build_object('id', r.id, 'link', r.link, 'transcript', r.transcript, 'path', r.path, 'note', r.note);
end $fn$;
create or replace function public.bot_finish_call(p_id bigint, p_summary text, p_how text, p_advice text, p_feedback text)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  insert into call_analyses (submission_id, summary, how_it_went, advice) values (p_id, p_summary, p_how, p_advice)
    on conflict (submission_id) do update set summary = excluded.summary, how_it_went = excluded.how_it_went, advice = excluded.advice, created_at = now();
  insert into call_feedback (submission_id, feedback) values (p_id, p_feedback)
    on conflict (submission_id) do update set feedback = excluded.feedback, created_at = now();
  update call_submissions set status = 'done', error = null where id = p_id;
end $fn$;
-- 'retry' waits longer each time and gives up after 4 tries; 'wait' is for account trouble and costs no try; 'stop' gives up now.
create or replace function public.bot_fail_call(p_id bigint, p_error text, p_mode text)
returns text language plpgsql security definer set search_path = public as $fn$
declare st text;
begin
  update call_submissions set error = left(p_error, 500),
    status = case when p_mode = 'stop' or (p_mode = 'retry' and attempts >= 4) then 'failed' else 'pending' end,
    next_try_at = now() + case when p_mode = 'wait' then interval '10 minutes' else attempts * attempts * interval '2 minutes' end,
    attempts = case when p_mode = 'wait' then greatest(attempts - 1, 0) else attempts end
    where id = p_id returning status into st;
  return st;
end $fn$;

-- Cleanup after 7 days. The bot removes the files through the storage service first (a row delete would leave the file behind),
-- then the calls; a call stays listed until its file is really gone. Reviews and feedback go with the call.
create or replace function public.bot_expired_files() returns jsonb language sql stable security definer set search_path = public as $fn$
  select coalesce(jsonb_agg(name), '[]'::jsonb) from (select name from storage.objects
    where bucket_id = 'call-recordings' and created_at < now() - interval '7 days' order by created_at limit 100) x;
$fn$;
create or replace function public.bot_delete_expired_calls() returns int language plpgsql security definer set search_path = public as $fn$
declare n int;
begin
  delete from call_submissions s where s.created_at < now() - interval '7 days'
    and not exists (select 1 from storage.objects o where o.bucket_id = 'call-recordings' and o.name = s.path);
  get diagnostics n = row_count;
  return n;
end $fn$;

revoke all on function public.is_owner(), public.is_member(), public.reviews_open(), public.call_reviews_page(boolean), public.retry_call(bigint) from public, anon;
grant execute on function public.is_owner(), public.is_member(), public.reviews_open(), public.call_reviews_page(boolean), public.retry_call(bigint) to authenticated;
revoke all on function public.call_limit(), public.bot_calls_open(boolean), public.bot_claim_call(), public.bot_finish_call(bigint,text,text,text,text), public.bot_fail_call(bigint,text,text), public.bot_expired_files(), public.bot_delete_expired_calls() from public, anon, authenticated;
grant execute on function public.bot_calls_open(boolean), public.bot_claim_call(), public.bot_finish_call(bigint,text,text,text,text), public.bot_fail_call(bigint,text,text), public.bot_expired_files(), public.bot_delete_expired_calls() to service_role;
