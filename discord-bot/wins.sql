-- Aescendex: student wins. The bot saves wins posted in #share-wins (with a screenshot) and the website shows them.
create table if not exists public.wins (
  id bigserial primary key,
  discord_msg_id text unique not null,
  discord_id text not null,
  name text,
  avatar_url text,
  content text,
  image_url text,
  kind text,            -- 'Closed a deal', 'Landed a seat', 'Booked calls', 'Milestone'
  amount int,           -- biggest $ figure found in the post, if any
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.wins enable row level security;  -- no policies: only the functions below touch it

-- Public bucket for win screenshots (Discord's own image links expire).
insert into storage.buckets (id, name, public) values ('wins', 'wins', true) on conflict (id) do nothing;

-- Bot: save or update a win.
create or replace function public.bot_add_win(p_msg text, p_discord text, p_name text, p_avatar text, p_content text,
  p_image text, p_kind text, p_amount int, p_at timestamptz)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  perform bot_touch(p_discord, p_name);
  insert into wins (discord_msg_id, discord_id, name, avatar_url, content, image_url, kind, amount, created_at)
  values (p_msg, p_discord, p_name, p_avatar, p_content, p_image, p_kind, p_amount, coalesce(p_at, now()))
  on conflict (discord_msg_id) do update set content = excluded.content, kind = excluded.kind, amount = excluded.amount,
    name = excluded.name, avatar_url = excluded.avatar_url, image_url = coalesce(excluded.image_url, wins.image_url);
end $fn$;

-- Bot: the post was deleted in Discord.
create or replace function public.bot_remove_win(p_msg text)
returns void language sql security definer set search_path = public as $fn$
  delete from wins where discord_msg_id = p_msg;
$fn$;

revoke all on function public.bot_add_win(text, text, text, text, text, text, text, int, timestamptz) from public, anon, authenticated;
revoke all on function public.bot_remove_win(text) from public, anon, authenticated;
grant execute on function public.bot_add_win(text, text, text, text, text, text, text, int, timestamptz), public.bot_remove_win(text) to service_role;

-- Website: wins for signed-in members, newest first. Shows the portal username when their Discord is linked.
create or replace function public.list_wins(p_limit int default 100)
returns table (id bigint, name text, avatar_url text, content text, image_url text, kind text, amount int, created_at timestamptz, hidden boolean)
language plpgsql stable security definer set search_path = public as $fn$
declare adm boolean;
begin
  if auth.uid() is null or not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email')) then
    raise exception 'members only';
  end if;
  adm := exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email') and role = 'admin');
  return query
  select w.id,
    coalesce(nullif(m.username, ''), w.name, 'Member'), coalesce(m.avatar_url, w.avatar_url),
    w.content, w.image_url, w.kind, w.amount, w.created_at, w.hidden
  from wins w
  left join discord_users d on d.discord_id = w.discord_id
  left join auth.users u on u.id = d.user_id
  left join members m on lower(m.email) = lower(u.email)
  where adm or not w.hidden
  order by w.created_at desc limit greatest(1, least(p_limit, 500));
end $fn$;
revoke all on function public.list_wins(int) from public, anon;
grant execute on function public.list_wins(int) to authenticated;

-- Admins: hide or show a win on the website.
create or replace function public.set_win_hidden(p_id bigint, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email') and role = 'admin') then
    raise exception 'admins only';
  end if;
  update wins set hidden = p_hidden where id = p_id;
end $fn$;
revoke all on function public.set_win_hidden(bigint, boolean) from public, anon;
grant execute on function public.set_win_hidden(bigint, boolean) to authenticated;
