-- Aescendex: every screenshot of a win, for posts with more than one. wins.image_url stays the first picture.
-- Needs wins.sql first. Run in Supabase → SQL Editor. Safe to run again.
alter table public.wins add column if not exists images text[] not null default '{}';
create or replace function public.bot_set_win_images(p_msg text, p_images text[]) returns void language sql security definer set search_path = public as $fn$
  update wins set images = coalesce(p_images, '{}') where discord_msg_id = p_msg;
$fn$;
-- Members: the full set for each win that has more than one, under both its id and its Discord message id. Hidden wins only for admins, as in list_wins.
create or replace function public.list_win_images() returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare adm boolean;
begin
  select bool_or(role = 'admin') into adm from members where lower(email) = lower(auth.jwt()->>'email');
  if auth.uid() is null or adm is null then raise exception 'members only'; end if;
  return coalesce((select jsonb_object_agg(k, images) from wins, lateral (values (id::text), (discord_msg_id)) v(k) where cardinality(images) > 1 and (adm or not hidden)), '{}'::jsonb);
end $fn$;
revoke all on function public.bot_set_win_images(text, text[]), public.list_win_images() from public, anon, authenticated;
grant execute on function public.bot_set_win_images(text, text[]) to service_role;
grant execute on function public.list_win_images() to authenticated;
