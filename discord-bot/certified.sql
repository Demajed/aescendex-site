-- Aescendex: the job board is only for members with the ♛ CERTIFIED ♛ role in Discord.
-- The bot keeps discord_users.certified in step with that role; the website reads it through my_member().

alter table public.discord_users add column if not exists certified boolean not null default false;

-- Bot: one member gained or lost the role.
create or replace function public.bot_set_certified(p_discord text, p_name text, p_certified boolean)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  perform bot_touch(p_discord, p_name);
  update discord_users set certified = coalesce(p_certified, false) where discord_id = p_discord;
end $fn$;

-- Bot: full resync. p_ids = everyone who has the role right now; everyone else loses it.
create or replace function public.bot_sync_certified(p_ids text[], p_names text[])
returns int language plpgsql security definer set search_path = public as $fn$
declare k int;
begin
  for k in 1 .. coalesce(array_length(p_ids, 1), 0) loop
    perform bot_touch(p_ids[k], coalesce(p_names[k], p_ids[k]));
  end loop;
  update discord_users set certified = (discord_id = any(coalesce(p_ids, '{}')))
    where certified is distinct from (discord_id = any(coalesce(p_ids, '{}')));
  return coalesce(array_length(p_ids, 1), 0);
end $fn$;

revoke all on function public.bot_set_certified(text, text, boolean) from public, anon, authenticated;
revoke all on function public.bot_sync_certified(text[], text[]) from public, anon, authenticated;

-- Website: who am I. Adds whether my Discord is linked and whether I'm Certified (admins always are).
create or replace function public.my_member()
returns jsonb language sql stable security definer set search_path = public as $fn$
  select coalesce((
    select jsonb_build_object(
      'email', m.email, 'role', m.role, 'username', m.username,
      'discord_linked', exists (select 1 from discord_users d where d.user_id = auth.uid()),
      'certified', m.role = 'admin' or exists (select 1 from discord_users d where d.user_id = auth.uid() and d.certified))
    from members m where m.email = lower(auth.jwt()->>'email')), '{}'::jsonb);
$fn$;
