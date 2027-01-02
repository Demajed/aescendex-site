-- Aescendex: student revenue. What students closed, read from the screenshots they post as wins. Only the owner can see or
-- change it. This is the students' deal revenue, not Aescendex's own income.
-- Needs wins.sql and call-reviews.sql (is_owner, reviews_open) first. Run in Supabase → SQL Editor. Safe to run again.
create table if not exists public.win_revenue (
  msg text primary key,                    -- the win's Discord message: one line per win, so a deal is never added twice
  status text not null default 'pending' check (status in ('pending','counted','review','none')),
  amount numeric(12,2) check (amount > 0 and amount <= 5000000),
  commission numeric(12,2) check (commission > 0), -- the student's own pay, kept apart and never added to revenue
  deals numeric[] not null default '{}',   -- the separate sales in the screenshots, used to spot the same deal posted twice
  detail text, reason text,
  by_owner boolean not null default false, -- the owner decided this one; the bot never touches it again
  attempts int not null default 0,
  next_try_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'counted' or amount is not null)
);
alter table public.win_revenue enable row level security; -- no policies: only the functions below touch it
revoke all on public.win_revenue from anon, authenticated;

-- A win's text was edited: read it again. A win was deleted: its line goes too. Either way, the owner's own decisions stay.
create or replace function public.win_revenue_reset() returns trigger language plpgsql security definer set search_path = public as $fn$
begin
  delete from win_revenue where msg = old.discord_msg_id and not by_owner;
  return null;
end $fn$;
drop trigger if exists win_revenue_edit on public.wins;
create trigger win_revenue_edit after update of content on public.wins for each row
  when (old.content is distinct from new.content) execute function public.win_revenue_reset();
drop trigger if exists win_revenue_delete on public.wins;
create trigger win_revenue_delete after delete on public.wins for each row execute function public.win_revenue_reset();

-- Website, owner only.
create or replace function public.student_revenue() returns jsonb language plpgsql stable security definer set search_path = public as $fn$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  return jsonb_build_object('reading', public.reviews_open(),
    'total', (select coalesce(sum(amount), 0) from win_revenue where status = 'counted'),
    'total_30d', (select coalesce(sum(r.amount), 0) from win_revenue r join wins w on w.discord_msg_id = r.msg where r.status = 'counted' and w.created_at > now() - interval '30 days'),
    'wins', coalesce((select jsonb_agg(x order by x.at desc) from (
      select coalesce(r.msg, w.discord_msg_id) as msg, coalesce(nullif(m.username, ''), w.name, 'Deleted post') as name, w.content, w.image_url, coalesce(w.created_at, r.updated_at) as at,
        coalesce(r.status, 'pending') as status, r.amount, r.commission, r.detail, r.reason, coalesce(r.by_owner, false) as by_owner, w.id is null as deleted
      from wins w full join win_revenue r on r.msg = w.discord_msg_id
      left join discord_users d on d.discord_id = w.discord_id left join auth.users u on u.id = d.user_id left join members m on lower(m.email) = lower(u.email)
      where w.id is not null or r.status = 'counted'
      order by coalesce(w.created_at, r.updated_at) desc limit 500) x), '[]'::jsonb));
end $fn$;

-- Owner: set, confirm or correct a win's revenue. No amount = don't count it.
create or replace function public.set_win_revenue(p_msg text, p_amount numeric) returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if not exists (select 1 from wins where discord_msg_id = p_msg) and not exists (select 1 from win_revenue where msg = p_msg) then raise exception 'no such win'; end if;
  insert into win_revenue (msg, status, amount, by_owner) values (p_msg, case when p_amount is null then 'none' else 'counted' end, p_amount, true)
  on conflict (msg) do update set status = excluded.status, amount = excluded.amount, by_owner = true, reason = null, updated_at = now();
end $fn$;

-- Bot only, from here down.
create or replace function public.bot_revenue_next() returns jsonb language sql stable security definer set search_path = public as $fn$
  select jsonb_build_object('msg', w.discord_msg_id, 'name', w.name, 'content', w.content, 'at', w.created_at)
  from wins w left join win_revenue r on r.msg = w.discord_msg_id
  where r.msg is null or (r.status = 'pending' and not r.by_owner and r.next_try_at <= now())
  order by w.created_at limit 1; -- oldest first, so the first post of a deal is the one that counts
$fn$;
create or replace function public.bot_set_revenue(p_msg text, p_status text, p_amount numeric, p_commission numeric, p_deals numeric[], p_detail text, p_reason text)
returns text language plpgsql security definer set search_path = public as $fn$
declare w wins; st text := p_status; why text := p_reason; dup text;
begin
  select * into w from wins where discord_msg_id = p_msg;
  if not found then return 'gone'; end if;
  if st = 'counted' then -- does it look like a deal that's already counted?
    select case when o.discord_id = w.discord_id then 'They already have a counted win around that time that may include this deal.'
                else coalesce(o.name, 'Another student') || ' posted the same amount around that time. It may be one deal posted by two people.' end into dup
    from win_revenue r join wins o on o.discord_msg_id = r.msg
    where r.status = 'counted' and r.msg <> p_msg and (
      (o.discord_id = w.discord_id and abs(extract(epoch from o.created_at - w.created_at)) < 7 * 86400 and (r.amount = p_amount or r.deals && p_deals or r.amount = any(p_deals) or p_amount = any(r.deals)))
      or (o.discord_id = w.discord_id and abs(extract(epoch from o.created_at - w.created_at)) < 86400 and (cardinality(r.deals) = 0 or cardinality(p_deals) = 0))
      or (o.discord_id <> w.discord_id and abs(extract(epoch from o.created_at - w.created_at)) < 2 * 86400 and (r.amount = p_amount or r.deals && p_deals)))
    limit 1;
    if dup is not null then st := 'review'; why := dup; end if;
  end if;
  insert into win_revenue (msg, status, amount, commission, deals, detail, reason) values (p_msg, st, p_amount, p_commission, coalesce(p_deals, '{}'), left(p_detail, 400), left(why, 400))
  on conflict (msg) do update set status = excluded.status, amount = excluded.amount, commission = excluded.commission, deals = excluded.deals,
    detail = excluded.detail, reason = excluded.reason, updated_at = now() where not win_revenue.by_owner;
  return st;
end $fn$;
-- Couldn't read it: wait longer each time, then after 4 tries leave it for the owner.
create or replace function public.bot_fail_revenue(p_msg text) returns text language plpgsql security definer set search_path = public as $fn$
declare st text;
begin
  insert into win_revenue (msg) select discord_msg_id from wins where discord_msg_id = p_msg on conflict (msg) do nothing;
  update win_revenue set attempts = attempts + 1, next_try_at = now() + (attempts + 1) * (attempts + 1) * interval '5 minutes',
    status = case when attempts + 1 >= 4 then 'review' else 'pending' end,
    reason = case when attempts + 1 >= 4 then 'The screenshot couldn’t be read. Enter the amount yourself if there is one.' end
    where msg = p_msg and not by_owner returning status into st;
  return st;
end $fn$;

revoke all on function public.student_revenue(), public.set_win_revenue(text, numeric) from public, anon;
grant execute on function public.student_revenue(), public.set_win_revenue(text, numeric) to authenticated;
revoke all on function public.win_revenue_reset(), public.bot_revenue_next(), public.bot_set_revenue(text,text,numeric,numeric,numeric[],text,text), public.bot_fail_revenue(text) from public, anon, authenticated;
grant execute on function public.bot_revenue_next(), public.bot_set_revenue(text,text,numeric,numeric,numeric[],text,text), public.bot_fail_revenue(text) to service_role;
