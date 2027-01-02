-- Aescendex: the public funnel at aescendexco.com/start/ (the Instagram bio link).
-- Visitors can read only the video and the wins the owner picked. Only the owner can change either.
-- Needs is_owner() from call-reviews.sql. Run in Supabase → SQL Editor. Safe to run again.
create table if not exists public.funnel_video (
  id int primary key default 1 check (id = 1),
  kind text not null check (kind in ('file','youtube')),
  ref text not null check (ref ~ '^[A-Za-z0-9._-]{6,80}$'), -- file name in the funnel bucket, or YouTube video ID
  updated_at timestamptz not null default now()
);
create table if not exists public.funnel_wins (
  win_id bigint primary key references public.wins(id) on delete cascade,
  show_image boolean not null default false -- screenshots can show customers' details, so off unless the owner turns it on
);
alter table public.funnel_video enable row level security; -- no policies: only the functions below touch these
alter table public.funnel_wins enable row level security;
revoke all on public.funnel_video, public.funnel_wins from anon, authenticated;

create or replace function public.funnel_page() returns jsonb language sql stable security definer set search_path = public as $fn$
  select jsonb_build_object(
    'video', (select jsonb_build_object('kind', kind, 'ref', ref) from funnel_video where id = 1),
    'wins', coalesce((select jsonb_agg(jsonb_build_object('name', split_part(coalesce(nullif(trim(w.name), ''), 'Student'), ' ', 1),
        'kind', w.kind, 'amount', w.amount, 'text', left(w.content, 220), 'image', case when f.show_image then w.image_url end)
        order by w.amount desc nulls last, w.created_at desc)
      from funnel_wins f join wins w on w.id = f.win_id where not w.hidden), '[]'::jsonb));
$fn$;

create or replace function public.funnel_admin() returns jsonb language plpgsql stable security definer set search_path = public as $fn$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'kind', w.kind, 'amount', w.amount, 'text', left(w.content, 220),
      'image', w.image_url, 'on', f.win_id is not null, 'show_image', coalesce(f.show_image, false)) order by w.created_at desc)
    from wins w left join funnel_wins f on f.win_id = w.id where not w.hidden), '[]'::jsonb);
end $fn$;

create or replace function public.funnel_set_win(p_id bigint, p_on boolean, p_image boolean) returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if p_on then insert into funnel_wins (win_id, show_image) values (p_id, p_image) on conflict (win_id) do update set show_image = excluded.show_image;
  else delete from funnel_wins where win_id = p_id; end if;
end $fn$;

create or replace function public.funnel_set_video(p_kind text, p_ref text) returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if p_kind is null then delete from funnel_video where id = 1; return; end if;
  insert into funnel_video (id, kind, ref) values (1, p_kind, p_ref)
    on conflict (id) do update set kind = excluded.kind, ref = excluded.ref, updated_at = now();
end $fn$;

revoke all on function public.funnel_page(), public.funnel_admin(), public.funnel_set_win(bigint,boolean,boolean), public.funnel_set_video(text,text) from public, anon, authenticated;
grant execute on function public.funnel_page() to anon, authenticated;
grant execute on function public.funnel_admin(), public.funnel_set_win(bigint,boolean,boolean), public.funnel_set_video(text,text) to authenticated;

-- The uploaded video. Anyone can watch it; only the owner can add or remove one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('funnel', 'funnel', true, 52428800, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "funnel: owner upload" on storage.objects;
drop policy if exists "funnel: owner read" on storage.objects;
drop policy if exists "funnel: owner delete" on storage.objects;
create policy "funnel: owner upload" on storage.objects for insert to authenticated with check (bucket_id = 'funnel' and public.is_owner());
create policy "funnel: owner read" on storage.objects for select to authenticated using (bucket_id = 'funnel' and public.is_owner());
create policy "funnel: owner delete" on storage.objects for delete to authenticated using (bucket_id = 'funnel' and public.is_owner());
