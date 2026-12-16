-- Aescendex daily quests: a pool of 50, three new ones each day (same three for everyone).
create table if not exists public.quests (id int primary key, label text not null, pts int not null, href text);
alter table public.quests enable row level security;
insert into public.quests (id, label, pts, href) values
  (1, 'Practice one objection handle out loud 3 times', 15, '/objections/'),
  (2, 'Study the setting framework', 20, '/scripts/setting-framework/'),
  (3, 'Study the closing framework', 20, '/scripts/closing-framework/'),
  (4, 'Read the closing script start to finish', 20, '/scripts/closing-script/'),
  (5, 'Read the appointment setting script', 20, '/scripts/appointment-setting/'),
  (6, 'Browse the job board and pick 3 offers you''d apply to', 15, '/jobs/'),
  (7, 'Apply to one offer on the job board', 30, '/jobs/'),
  (8, 'Run an AI mock call', 30, '/communications/'),
  (9, 'Run a mock call on Tough', 30, '/communications/'),
  (10, 'Drill the money objection in a mock call', 25, '/communications/'),
  (11, 'Record your intro and listen back', 20, null),
  (12, 'Write down your top 3 goals for the next 6 months', 15, null),
  (13, 'Post a win in #share-wins', 20, null),
  (14, 'Help someone out in the Discord', 10, null),
  (15, 'Watch 15 minutes of a sales call breakdown', 15, null),
  (16, 'Role-play a call with another student', 30, null),
  (17, 'Write your own version of the intro', 20, '/scripts/setting-framework/'),
  (18, 'Practice the "think about it" handle', 15, '/objections/#think-about-it'),
  (19, 'Practice the spouse / parents handle', 15, '/objections/#spouse-parents'),
  (20, 'Practice the "burned before" handle', 15, '/objections/#burned'),
  (21, 'Learn the Island frame', 15, '/objections/#frame-island'),
  (22, 'Learn the Plane frame', 15, '/objections/#frame-plane'),
  (23, 'Learn the Bridge frame', 15, '/objections/#frame-bridge'),
  (24, 'Send 20 outreach messages', 25, null),
  (25, 'Follow up with 5 leads', 20, null),
  (26, 'Do 30 minutes of focused dials or DMs', 25, null),
  (27, 'Read 10 pages of a sales or mindset book', 15, null),
  (28, 'Write 5 fact-finding questions in your own words', 20, '/scripts/closing-framework/#fact-find'),
  (29, 'Say the close 5 different ways to work on tonality', 15, '/scripts/closing-script/#close'),
  (30, 'Review one of your calls and note 2 fixes', 25, null),
  (31, 'Teach one sales concept to someone else', 20, null),
  (32, 'Update your LinkedIn or résumé for sales roles', 20, null),
  (33, 'Write your 60-second "why sales" story for interviews', 20, null),
  (34, 'Write 3 questions to ask a hiring manager', 15, null),
  (35, 'Plan tomorrow''s top 3 tasks tonight', 10, null),
  (36, 'Do a 45-minute no-phone focus block', 20, null),
  (37, 'Work out or walk for 30 minutes', 10, null),
  (38, 'Practice the upfront commitment out loud', 15, '/scripts/closing-script/#commitment'),
  (39, 'Practice the test close', 15, '/scripts/closing-script/#test-close'),
  (40, 'Practice booking the call', 15, '/scripts/setting-framework/#book'),
  (41, 'Write a text follow-up from the framework', 15, '/scripts/setting-framework/#follow-up'),
  (42, 'Listen in on a live call', 25, null),
  (43, 'Post in #daily-accountability', 10, null),
  (44, 'Share one lesson you learned today in Discord', 15, null),
  (45, 'Memorize the 6 stages of the closing framework', 15, '/scripts/closing-framework/'),
  (46, 'Memorize the 6 stages of the setting framework', 15, '/scripts/setting-framework/'),
  (47, 'Do 3 mock-call reps in a row', 30, '/communications/'),
  (48, 'Rate your last call 1 to 10 and write why', 15, null),
  (49, 'Say the trade school frame out loud', 15, '/scripts/closing-framework/#commitment'),
  (50, 'Ask a coach or mentor for feedback', 20, null)
on conflict (id) do update set label = excluded.label, pts = excluded.pts, href = excluded.href;

create unique index if not exists xp_quest_once on public.xp_events (user_id, kind, day) where kind like 'q%';

create or replace function public.today_quests()
returns table (id int, label text, pts int, href text, done boolean)
language sql stable security definer set search_path = public as $fn$
  with d as (select (now() at time zone 'America/Los_Angeles')::date as today)
  select q.id, q.label, q.pts, q.href,
    exists (select 1 from xp_events e, d where e.user_id = auth.uid() and e.kind = 'q' || q.id and e.day = d.today)
  from quests q, d
  order by md5(q.id::text || d.today::text)
  limit 3;
$fn$;
grant execute on function public.today_quests() to authenticated;

create or replace function public.claim_quest(p_id int)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare pts int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select t.pts into pts from today_quests() t where t.id = p_id;
  if pts is null then raise exception 'That task isn''t on today''s list.'; end if;
  insert into xp_events (user_id, kind, points) values (auth.uid(), 'q' || p_id, pts) on conflict do nothing;
  return my_progress();
end $fn$;
grant execute on function public.claim_quest(int) to authenticated;
