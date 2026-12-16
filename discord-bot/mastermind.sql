-- Mastermind confirmations posted in Discord #announcements (written by the bot, read by the dashboard).
create table if not exists public.mastermind_posts (
  message_id text primary key,
  channel_id text not null,
  author text,
  content text,
  posted_at timestamptz not null,
  session_start timestamptz not null
);
create index if not exists mastermind_posts_session on public.mastermind_posts (session_start);
alter table public.mastermind_posts enable row level security;

create or replace function public.bot_mastermind_post(p_message text, p_channel text, p_author text, p_content text, p_posted timestamptz, p_session timestamptz)
returns void language sql security definer set search_path = public as $fn$
  insert into mastermind_posts (message_id, channel_id, author, content, posted_at, session_start)
  values (p_message, p_channel, p_author, p_content, p_posted, p_session)
  on conflict (message_id) do update set content = excluded.content, session_start = excluded.session_start;
$fn$;
revoke all on function public.bot_mastermind_post(text, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;

-- For the dashboard: confirmations for sessions that haven't finished yet (live window is 90 minutes).
create or replace function public.mastermind_status()
returns table (session_start timestamptz, message_id text, channel_id text, posted_at timestamptz, content text)
language sql stable security definer set search_path = public as $fn$
  select distinct on (p.session_start) p.session_start, p.message_id, p.channel_id, p.posted_at, p.content
  from mastermind_posts p
  where p.session_start > now() - interval '90 minutes'
  order by p.session_start, p.posted_at desc
  limit 4;
$fn$;
revoke all on function public.mastermind_status() from public, anon;
grant execute on function public.mastermind_status() to authenticated;
