-- Aescendex: mastermind recordings. The bot reads #mastermind-chamber and keeps this list matching the channel;
-- the Mastermind page on aescendexco.com shows it, oldest first. Run in Supabase → SQL Editor. Safe to run again.
create table if not exists public.mastermind_recordings (
  discord_msg_id text not null,
  url text not null,
  title text not null,
  thumb_url text,
  posted_at timestamptz not null,
  primary key (discord_msg_id, url)
);
alter table public.mastermind_recordings enable row level security; -- no policies: only the functions below touch it

-- Bot: the full list as it is in Discord right now. Anything deleted there disappears here too.
create or replace function public.bot_sync_recordings(p_items jsonb)
returns int language plpgsql security definer set search_path = public as $fn$
declare n int;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'bad list'; end if;
  delete from mastermind_recordings r where not exists (
    select 1 from jsonb_array_elements(p_items) i where i->>'msg' = r.discord_msg_id and i->>'url' = r.url);
  insert into mastermind_recordings (discord_msg_id, url, title, thumb_url, posted_at)
  select distinct on (i->>'msg', i->>'url') i->>'msg', i->>'url', i->>'title', i->>'thumb', (i->>'at')::timestamptz
  from jsonb_array_elements(p_items) i
  on conflict (discord_msg_id, url) do update set title = excluded.title, thumb_url = coalesce(excluded.thumb_url, mastermind_recordings.thumb_url);
  select count(*) into n from mastermind_recordings;
  return n;
end $fn$;
revoke all on function public.bot_sync_recordings(jsonb) from public, anon, authenticated;
grant execute on function public.bot_sync_recordings(jsonb) to service_role;

-- Website: every recording for signed-in members, oldest first.
create or replace function public.list_recordings()
returns table (title text, url text, thumb_url text, posted_at timestamptz)
language plpgsql stable security definer set search_path = public as $fn$
begin
  if auth.uid() is null or not exists (select 1 from members m where lower(m.email) = lower(auth.jwt()->>'email')) then
    raise exception 'members only';
  end if;
  return query select r.title, r.url, r.thumb_url, r.posted_at from mastermind_recordings r order by r.posted_at, r.discord_msg_id, r.url;
end $fn$;
revoke all on function public.list_recordings() from public, anon;
grant execute on function public.list_recordings() to authenticated;
