-- Support messages from the Support page (also emailed to the business Gmail via Netlify Forms).
create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  email text,
  username text,
  topic text not null,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.support_messages enable row level security;

create or replace function public.send_support_message(p_topic text, p_message text)
returns void language plpgsql security definer set search_path = public as $fn$
declare m record;
begin
  select * into m from members where lower(email) = lower(auth.jwt()->>'email');
  if auth.uid() is null or m is null then raise exception 'members only'; end if;
  if coalesce(length(trim(p_message)), 0) < 1 or length(p_message) > 3000 or length(coalesce(p_topic, '')) > 120 then raise exception 'bad message'; end if;
  -- simple flood guard: at most 10 messages an hour per person
  if (select count(*) from support_messages where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then raise exception 'slow down'; end if;
  insert into support_messages (user_id, email, username, topic, message) values (auth.uid(), m.email, m.username, p_topic, p_message);
end $fn$;
revoke all on function public.send_support_message(text, text) from public, anon;
grant execute on function public.send_support_message(text, text) to authenticated;

-- Admins can read support messages
create or replace function public.admin_support_messages(p_limit int default 100)
returns setof public.support_messages language plpgsql stable security definer set search_path = public as $fn$
begin
  if not exists (select 1 from members where lower(email) = lower(auth.jwt()->>'email') and role = 'admin') then raise exception 'admins only'; end if;
  return query select * from support_messages order by created_at desc limit greatest(1, least(p_limit, 500));
end $fn$;
revoke all on function public.admin_support_messages(int) from public, anon;
grant execute on function public.admin_support_messages(int) to authenticated;
