-- 6-month goals on the profile. Each member reads and writes only their own.
alter table public.members add column if not exists goals jsonb not null default '{}'::jsonb;

create or replace function public.set_my_goals(p_goals jsonb)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(p_goals::text) > 6000 then raise exception 'That''s a bit long. Trim it down a little.'; end if;
  update members set goals = coalesce(p_goals, '{}'::jsonb) || jsonb_build_object('updated_at', now())
  where lower(email) = lower(auth.jwt()->>'email');
end $fn$;
grant execute on function public.set_my_goals(jsonb) to authenticated;

create or replace function public.my_goals()
returns jsonb language sql stable security definer set search_path = public as $fn$
  select goals from members where lower(email) = lower(auth.jwt()->>'email');
$fn$;
grant execute on function public.my_goals() to authenticated;
