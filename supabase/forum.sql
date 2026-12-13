-- Forum (4.48, Phil, Dec 13): threads and replies in five categories: Dev blog (only Phil starts threads there, up to
-- 8,000 letters, and anyone can add an emoji reaction, guests too), General, Feature requests, Tips & tricks and Bug reports.
-- The Dev blog moved in from blog.html (Phil: "as if they were on the forum all along"): its posts are threads with
-- their own dates, its comments replies (from_blog) and its reactions the threads' (blog_comments and blog_reactions
-- stay as they were, no longer written). Running this again copies any blog comments or reactions made since.
-- Posting (threads and replies): players with a name (a signed-in account with a profile) only, under that name,
-- through forum_post and forum_reply, which check the words (match_clean, from match-chat.sql), chat bans and the pace.
-- One "I'd use this" / "Helpful" / "Happens to me too" per player per thread, guests too (as roadmap votes were),
-- never on your own: forum_vote. Reports: anyone with a game session, once per post, never their own.
-- Phil: posts marked Developer, pins, locks, moves, sets a feature request's status (Exploring, Planned, Released, with
-- a note such as the version), takes anything down and clears reports (forum_mod, forum_delete, admin_forum_reports).
-- Feature requests start with the old roadmap's ideas, their up votes carried over (they were up votes for the idea).
-- Run after schema.sql, profiles.sql, match-chat.sql, blog.sql and roadmap.sql. Additive only. Safe to run more than once.

create table if not exists public.forum_threads (
  id bigint generated always as identity primary key,
  cat text not null check (cat in ('blog', 'general', 'ideas', 'tips', 'bugs')),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  dev boolean not null default false,          -- written by Phil: shows Developer
  title text not null check (char_length(title) between 3 and 80),
  body text not null check (char_length(body) between 1 and 8000), -- 2,000 for players (forum_post)
  resort text check (resort is null or char_length(resort) between 1 and 60), -- a public resort it points to
  resort_name text check (resort_name is null or char_length(resort_name) <= 40),
  resort_mt text check (resort_mt is null or char_length(resort_mt) <= 60),
  status text check (status is null or status in ('exploring', 'planned', 'released')), -- feature requests only
  status_note text check (status_note is null or char_length(status_note) <= 80),
  idea text unique check (idea is null or idea ~ '^[a-z0-9-]{1,40}$'), -- the old roadmap idea it came from
  post text unique check (post is null or post ~ '^[a-z0-9-]{1,60}$'), -- the blog.html post it came from (old links)
  pinned boolean not null default false,
  locked boolean not null default false,
  hidden boolean not null default false,       -- taken down by its writer or Phil
  votes int not null default 0,
  replies int not null default 0,
  last_at timestamptz not null default now(),  -- newest reply, for Latest
  created_at timestamptz not null default now()
);
create index if not exists forum_threads_latest on public.forum_threads (last_at desc) where not hidden;
create index if not exists forum_threads_cat on public.forum_threads (cat, last_at desc) where not hidden;
create index if not exists forum_threads_user on public.forum_threads (user_id, created_at desc);

create table if not exists public.forum_replies (
  id bigint generated always as identity primary key,
  thread_id bigint not null references public.forum_threads (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  dev boolean not null default false,
  body text not null check (char_length(body) between 1 and 1000),
  hidden boolean not null default false,
  from_blog bigint unique,                     -- the blog comment it was copied from
  created_at timestamptz not null default now()
);
create index if not exists forum_replies_thread on public.forum_replies (thread_id, id);
create index if not exists forum_replies_user on public.forum_replies (user_id, created_at desc);

-- A database that ran the first version of this file (Dec 13, before the Dev blog moved in) catches up.
alter table public.forum_threads add column if not exists post text unique check (post is null or post ~ '^[a-z0-9-]{1,60}$');
alter table public.forum_replies add column if not exists from_blog bigint unique;
alter table public.forum_threads drop constraint if exists forum_threads_cat_check;
alter table public.forum_threads add constraint forum_threads_cat_check check (cat in ('blog', 'general', 'ideas', 'tips', 'bugs'));
alter table public.forum_threads drop constraint if exists forum_threads_body_check;
alter table public.forum_threads add constraint forum_threads_body_check check (char_length(body) between 1 and 8000);

-- Emoji reactions on Dev blog threads: anyone with a game session, once per emoji per thread (as on the old blog).
create table if not exists public.forum_reactions (
  thread_id bigint not null references public.forum_threads (id) on delete cascade,
  emoji text not null check (emoji in ('heart', 'thumbs', 'party', 'laugh', 'wow', 'ski')),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thread_id, emoji, user_id)
);

create table if not exists public.forum_votes (
  thread_id bigint not null references public.forum_threads (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);
create index if not exists forum_votes_user on public.forum_votes (user_id);

-- kind 'blog' is a comment on a Dev blog post (blog_comments), shown in the forum.
create table if not exists public.forum_reports (
  kind text not null check (kind in ('thread', 'reply', 'blog')),
  target bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (kind, target, user_id)
);

alter table public.forum_threads enable row level security;
alter table public.forum_replies enable row level security;
alter table public.forum_votes enable row level security;
alter table public.forum_reports enable row level security;
alter table public.forum_reactions enable row level security;

-- Anyone can read what's up. Written only through the functions below.
drop policy if exists "read threads" on public.forum_threads;
create policy "read threads" on public.forum_threads for select using (not hidden);
drop policy if exists "read replies" on public.forum_replies;
create policy "read replies" on public.forum_replies for select using (not hidden and exists (select 1 from public.forum_threads t where t.id = thread_id and not t.hidden));
revoke all on public.forum_threads, public.forum_replies from anon, authenticated;
grant select on public.forum_threads, public.forum_replies to anon, authenticated;

-- Votes: your own rows, to show which you've given; given and taken back through forum_vote (it keeps the totals).
drop policy if exists "see own votes" on public.forum_votes;
create policy "see own votes" on public.forum_votes for select using (user_id = auth.uid());
revoke all on public.forum_votes from anon, authenticated;
grant select on public.forum_votes to authenticated;

-- Reactions: your own rows (everyone's totals through forum_reaction_counts); on a Dev blog thread that's up.
drop policy if exists "see own reactions" on public.forum_reactions;
create policy "see own reactions" on public.forum_reactions for select using (user_id = auth.uid());
drop policy if exists "react to a blog post" on public.forum_reactions;
create policy "react to a blog post" on public.forum_reactions for insert with check (user_id = auth.uid()
  and exists (select 1 from public.forum_threads t where t.id = thread_id and t.cat = 'blog' and not t.hidden));
drop policy if exists "take back a reaction" on public.forum_reactions;
create policy "take back a reaction" on public.forum_reactions for delete using (user_id = auth.uid());
revoke all on public.forum_reactions from anon, authenticated;
grant select, insert, delete on public.forum_reactions to authenticated;

-- Reports: your own rows; someone else's post that's up, once.
drop policy if exists "own reports" on public.forum_reports;
create policy "own reports" on public.forum_reports for select using (user_id = auth.uid());
drop policy if exists "report others' posts" on public.forum_reports;
create policy "report others' posts" on public.forum_reports for insert with check (user_id = auth.uid() and case kind
  when 'thread' then exists (select 1 from public.forum_threads t where t.id = target and not t.hidden and t.user_id is distinct from auth.uid())
  when 'reply' then exists (select 1 from public.forum_replies r where r.id = target and not r.hidden and r.user_id is distinct from auth.uid())
  else exists (select 1 from public.blog_comments b where b.id = target and not b.hidden and b.user_id is distinct from auth.uid()) end);
revoke all on public.forum_reports from anon, authenticated;
grant select, insert on public.forum_reports to authenticated;

-- Phil, signed in with his own account.
create or replace function public.forum_boss()
returns boolean language sql stable set search_path = public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'phildbs@gmail.com' and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;
revoke all on function public.forum_boss() from public;
grant execute on function public.forum_boss() to anon, authenticated;

-- Spaces tidied and paragraph breaks kept (at most one empty line), cut to n letters.
create or replace function public.forum_tidy(t text, n int)
returns text language sql immutable
as $$
  select left(btrim(regexp_replace(regexp_replace(regexp_replace(replace(coalesce(t, ''), E'\r', ''), '[ \t]+', ' ', 'g'), E' ?\n ?', E'\n', 'g'), E'\n{3,}', E'\n\n', 'g'), E' \n'), n);
$$;

-- The writer's name, if they may post now (raises otherwise).
create or replace function public.forum_writer()
returns text language plpgsql stable security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); who text;
begin
  if uid is null or not public.is_profile_user(uid) then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  select p.name into who from public.profiles p where p.id = uid;
  if coalesce(btrim(who), '') = '' then raise exception 'name_needed' using errcode = '22023'; end if;
  if exists (select 1 from public.match_chat_bans where user_id = uid and until > now()) then raise exception 'not_now' using errcode = '42501'; end if;
  return left(btrim(who), 24);
end;
$$;
revoke all on function public.forum_writer() from public, anon, authenticated;

-- Totals for some threads: { "12": { "heart": 4, "ski": 1 }, ... }
create or replace function public.forum_reaction_counts(pids bigint[])
returns jsonb language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_object_agg(thread_id::text, e), '{}'::jsonb) from (
    select thread_id, jsonb_object_agg(emoji, n) as e from (select thread_id, emoji, count(*) as n from forum_reactions where thread_id = any(pids) group by thread_id, emoji) x group by thread_id) y;
$$;
revoke all on function public.forum_reaction_counts(bigint[]) from public;
grant execute on function public.forum_reaction_counts(bigint[]) to anon, authenticated;

-- Start a thread (the Dev blog: Phil only). presort: a public resort's id to point to, or null. Returns the new thread's id.
create or replace function public.forum_post(pcat text, ptitle text, pbody text, presort text)
returns bigint language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); who text := public.forum_writer(); boss boolean := public.forum_boss();
  t text; b text; rn text; rmt text; nid bigint;
begin
  if coalesce(pcat, '') not in ('blog', 'general', 'ideas', 'tips', 'bugs') or (pcat = 'blog' and not boss) then raise exception 'no_such_category' using errcode = '22023'; end if;
  t := left(btrim(regexp_replace(coalesce(ptitle, ''), '\s+', ' ', 'g')), 80);
  if char_length(t) < 3 then raise exception 'title_short' using errcode = '22023'; end if;
  b := public.forum_tidy(pbody, case when boss then 8000 else 2000 end);
  if b = '' then raise exception 'empty' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(presort, '')), '') is not null then
    select left(coalesce(nullif(btrim(m.summary ->> 'name'), ''), 'A resort'), 40), left(m.summary ->> 'mt', 60) into rn, rmt
      from mountains m where m.id::text = btrim(presort) and m.public;
    if rn is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  if not boss then
    if exists (select 1 from public.forum_threads where user_id = uid and created_at > now() - interval '1 minute') then raise exception 'slow_down'; end if;
    if (select count(*) from public.forum_threads where user_id = uid and created_at > now() - interval '1 day') >= 6 then raise exception 'slow_down'; end if;
    if not public.match_clean(t) or not public.match_clean(b) then raise exception 'not_friendly' using errcode = '22023'; end if;
  end if;
  insert into public.forum_threads (cat, user_id, name, dev, title, body, resort, resort_name, resort_mt, status)
    values (pcat, uid, who, boss, t, b, case when rn is not null then btrim(presort) end, rn, rmt, case when pcat = 'ideas' then 'exploring' end)
    returning id into nid;
  return nid;
end;
$$;
revoke all on function public.forum_post(text, text, text, text) from public, anon;
grant execute on function public.forum_post(text, text, text, text) to authenticated;

-- Reply to a thread that's up and not locked (Phil can reply to a locked one). Returns the new reply's id.
create or replace function public.forum_reply(pthread bigint, pbody text)
returns bigint language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); who text := public.forum_writer(); boss boolean := public.forum_boss(); th public.forum_threads; b text; nid bigint;
begin
  select * into th from public.forum_threads where id = pthread and not hidden;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if th.locked and not boss then raise exception 'locked' using errcode = '42501'; end if;
  b := public.forum_tidy(pbody, 1000);
  if b = '' then raise exception 'empty' using errcode = '22023'; end if;
  if not boss then
    if exists (select 1 from public.forum_replies where user_id = uid and created_at > now() - interval '20 seconds') then raise exception 'slow_down'; end if;
    if (select count(*) from public.forum_replies where user_id = uid and created_at > now() - interval '1 day') >= 40 then raise exception 'slow_down'; end if;
    if not public.match_clean(b) then raise exception 'not_friendly' using errcode = '22023'; end if;
  end if;
  insert into public.forum_replies (thread_id, user_id, name, dev, body) values (pthread, uid, who, boss, b) returning id into nid;
  update public.forum_threads set replies = replies + 1, last_at = now() where id = pthread;
  return nid;
end;
$$;
revoke all on function public.forum_reply(bigint, text) from public, anon;
grant execute on function public.forum_reply(bigint, text) to authenticated;

-- Give (pon) or take back your vote on someone else's thread. Guests too. Returns the thread's total.
create or replace function public.forum_vote(pthread bigint, pon boolean)
returns int language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); th public.forum_threads;
begin
  if uid is null then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  select * into th from public.forum_threads where id = pthread and not hidden;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if th.user_id = uid then raise exception 'own_post' using errcode = '42501'; end if;
  if coalesce(pon, false) then
    insert into public.forum_votes (thread_id, user_id) values (pthread, uid) on conflict do nothing;
    if found then update public.forum_threads set votes = votes + 1 where id = pthread; end if;
  else
    delete from public.forum_votes where thread_id = pthread and user_id = uid;
    if found then update public.forum_threads set votes = greatest(0, votes - 1) where id = pthread; end if;
  end if;
  return (select votes from public.forum_threads where id = pthread);
end;
$$;
revoke all on function public.forum_vote(bigint, boolean) from public, anon;
grant execute on function public.forum_vote(bigint, boolean) to authenticated;

-- Take a thread or reply down: your own, or any for Phil. True if it was up.
create or replace function public.forum_delete(pkind text, pid bigint)
returns boolean language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); boss boolean := public.forum_boss(); tid bigint;
begin
  if uid is null then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  if pkind = 'thread' then
    update public.forum_threads set hidden = true where id = pid and not hidden and (user_id = uid or boss);
    if found then return true; end if;
  elsif pkind = 'reply' then
    update public.forum_replies set hidden = true where id = pid and not hidden and (user_id = uid or boss) returning thread_id into tid;
    if tid is not null then update public.forum_threads set replies = greatest(0, replies - 1) where id = tid; return true; end if;
  else raise exception 'no_such_kind' using errcode = '22023';
  end if;
  if exists (select 1 from public.forum_threads where pkind = 'thread' and id = pid and not hidden union all select 1 from public.forum_replies where pkind = 'reply' and id = pid and not hidden) then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  return false;
end;
$$;
revoke all on function public.forum_delete(text, bigint) from public, anon;
grant execute on function public.forum_delete(text, bigint) to authenticated;

-- Phil's tools on a thread: any of pinned, locked (booleans), cat, status ('' clears it) and note. Returns the thread.
create or replace function public.forum_mod(pid bigint, pset jsonb)
returns public.forum_threads language plpgsql security definer set search_path = public, auth
as $$
declare th public.forum_threads;
begin
  if not public.forum_boss() then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into th from public.forum_threads where id = pid;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if pset ? 'pinned' then th.pinned := coalesce((pset ->> 'pinned')::boolean, false); end if;
  if pset ? 'locked' then th.locked := coalesce((pset ->> 'locked')::boolean, false); end if;
  if pset ? 'hidden' then th.hidden := coalesce((pset ->> 'hidden')::boolean, false); end if; -- put back one taken down
  if pset ? 'cat' then th.cat := pset ->> 'cat'; end if;
  if pset ? 'status' then th.status := nullif(pset ->> 'status', ''); end if;
  if pset ? 'note' then th.status_note := nullif(left(btrim(coalesce(pset ->> 'note', '')), 80), ''); end if;
  update public.forum_threads set pinned = th.pinned, locked = th.locked, hidden = th.hidden, cat = th.cat, status = th.status, status_note = th.status_note
    where id = pid returning * into th;
  return th;
end;
$$;
revoke all on function public.forum_mod(bigint, jsonb) from public, anon;
grant execute on function public.forum_mod(bigint, jsonb) to authenticated;

-- Phil's queue: every reported post that's still up, most reports first, with what was said and where.
create or replace function public.admin_forum_reports()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.forum_boss() then raise exception 'admin_forum_reports: not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(x) order by x.reports desc, x.last desc) from (
    select r.kind, r.target, count(*)::int as reports, max(r.created_at) as last,
      coalesce(jsonb_agg(r.reason) filter (where r.reason is not null), '[]'::jsonb) as reasons,
      coalesce(t.name, rp.name, b.name) as name, coalesce(t.body, rp.body, b.body) as body, coalesce(t.created_at, rp.created_at, b.created_at) as created_at,
      coalesce(t.id, rp.thread_id) as thread_id, coalesce(t.title, pt.title) as thread_title, b.post as post
    from forum_reports r
      left join forum_threads t on r.kind = 'thread' and t.id = r.target and not t.hidden
      left join forum_replies rp on r.kind = 'reply' and rp.id = r.target and not rp.hidden
      left join forum_threads pt on pt.id = rp.thread_id
      left join blog_comments b on r.kind = 'blog' and b.id = r.target and not b.hidden
    where t.id is not null or rp.id is not null or b.id is not null
    group by r.kind, r.target, t.id, t.name, t.body, t.created_at, t.title, rp.id, rp.name, rp.body, rp.created_at, rp.thread_id, pt.title, b.id, b.name, b.body, b.created_at, b.post) x), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_forum_reports() from public, anon;
grant execute on function public.admin_forum_reports() to authenticated;

-- Phil keeps a reported post: its reports are cleared. Returns how many.
create or replace function public.admin_forum_keep(pkind text, ptarget bigint)
returns int language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  if not public.forum_boss() then raise exception 'admin_forum_keep: not allowed' using errcode = '42501'; end if;
  delete from forum_reports where kind = pkind and target = ptarget;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.admin_forum_keep(text, bigint) from public, anon;
grant execute on function public.admin_forum_keep(text, bigint) to authenticated;

-- Feature requests to start with: the old roadmap's open ideas, written by Phil, dated from their first and newest
-- votes so new threads come first, with the up votes they had (not Phil's own). Only once each (by idea), and only
-- where Phil's account is there.
do $$
declare boss uuid; who text; i record; tid bigint;
begin
  select u.id into boss from auth.users u where lower(u.email) = 'phildbs@gmail.com' and not coalesce(u.is_anonymous, false) order by u.created_at limit 1;
  if boss is null then return; end if;
  select left(coalesce(nullif(btrim(p.name), ''), 'Phil'), 24) into who from public.profiles p where p.id = boss;
  who := coalesce(who, 'Phil');
  for i in select * from (values
    ('freeride-bowl', 'Freeride bowl', 'Mark out an ungroomed bowl for experts and host a freeride competition there. The bowl stays open between events.', 'exploring', null),
    ('summer-season', 'Summer season', 'Mountain biking, an alpine slide, scenic lift rides and weddings to keep the resort earning after the snow melts.', 'planned', 'Being built'),
    ('more-mountains', 'More mountains', 'New peaks with their own terrain, weather and crowds, beyond Juniper Ridge, Maple Notch and Raven Peak.', 'released', '4.39 mountain editor · 4.47 Large mountains'),
    ('more-events', 'More events', 'New events beyond races, torchlight parades and pond skims, and ways to advertise après-ski.', 'released', '4.36 the event planner'),
    ('more-lift-types', 'More lift types', 'Bubble chairlifts with covers that keep the wind off, bigger gondola cabins, an aerial tram and a 3S gondola for long, high spans.', 'released', '4.45 aerial trams'),
    ('roads-and-bridges', 'Editable roads and bridges', 'Place new roads and bridges around your resort, and edit their routes and positions as your mountain grows.', 'released', '4.17 roads · 4.20 bridges over roads'),
    ('second-base-area', 'A second base area', 'Open another base on a different side of the mountain, with its own access road, parking and shuttle.', 'planned', null),
    ('groomer-garages', 'Groomer garages', 'A garage for your snowcat groomers. They start the night’s grooming from there, so where you put it matters.', 'released', '4.32 groomers of your own'),
    ('marketing', 'Marketing', 'Ad campaigns, a snow report, and deals that bring in the crowds you want, when you want them.', 'exploring', null),
    ('interconnected-passes', 'Interconnected passes', 'Partner with another player’s resort on a joint season pass.', 'exploring', null),
    ('live-tree-snow', 'Snow on the trees, live', 'Trees turn white after a storm, but only overnight. Watch them frost over while the snow falls, then drip clean through a sunny afternoon.', 'exploring', null),
    ('terrain-smoothing', 'Terrain smoothing', 'A tool to smooth the ground into gentle slopes, so the flat spots you level for buildings blend in instead of leaving little cliffs.', 'exploring', null),
    ('skier-obstacle-avoidance', 'Skiers steer around obstacles', 'Skiers steer around other skiers, buildings, trees and other obstacles instead of passing through them.', 'exploring', null),
    ('guest-targeting', 'Choose your guest audience', 'Choose the type of guests you want to attract: thrill seekers for steep, extreme terrain, or beginners for a smaller, gentler mountain.', 'exploring', null),
    ('pumphouses', 'Pumphouses', 'Snowmaking that needs a pumphouse by the water: build and place them, and the snow guns they feed make better snow.', 'planned', null),
    ('quick-snowmaking', 'Quick snowmaking', 'One button to put snowmaking on your busiest trails.', 'released', '4.30 all snow guns at once'),
    ('theme-packs', 'More building themes', 'New looks for your buildings, like an Alpine village, a rustic mining town or a Japanese onsen resort. Mix them to give each base its own character.', 'planned', null),
    ('decorations', 'More decorations', 'More to place just for looks: trail map boards, statues, fountains, flags and banners, snowmen, ice sculptures, fences, igloos and an entrance arch with your resort’s name.', 'planned', null),
    ('staff', 'Staff', 'Hire lift operators, instructors and cooks yourself, and see pay, training and morale in line speed and service.', 'exploring', null),
    ('visit-rewards', 'Visit rewards', 'Earn something for visiting, liking and exploring other players’ resorts.', 'exploring', null),
    ('stash-buildings', 'Stash buildings while rearranging', 'Lift buildings off the map for a moment while you reshape a guest area or move lifts, then put them back before the next day starts.', 'exploring', null),
    ('shared-challenges', 'Shared challenges', 'Everyone starts the same mountain on the same day; compare profit and guest happiness at season’s end.', 'exploring', null)
  ) as v(idea, title, body, status, note) loop
    if exists (select 1 from public.forum_threads t where t.idea = i.idea) then continue; end if;
    insert into public.forum_threads (cat, user_id, name, dev, title, body, status, status_note, idea, created_at, last_at)
      values ('ideas', boss, who, true, i.title, i.body || E'\n\nFrom the old roadmap: votes for it there count here too.', i.status, i.note, i.idea,
        coalesce((select min(created_at) from public.roadmap_votes where idea = i.idea), now() - interval '30 days'),
        coalesce((select max(created_at) from public.roadmap_votes where idea = i.idea), now() - interval '30 days'))
      returning id into tid;
    insert into public.forum_votes (thread_id, user_id, created_at)
      select tid, v.user_id, v.created_at from public.roadmap_votes v where v.idea = i.idea and v.vote = 1 and v.user_id <> boss on conflict do nothing;
    update public.forum_threads set votes = (select count(*) from public.forum_votes where thread_id = tid) where id = tid;
  end loop;
end;
$$;

-- The Dev blog moves in: blog.html's posts (word for word, dated a minute before their first comment or reaction, or
-- noon UTC on their day), then every comment and reaction they have (again on a later run: any made since).
do $$
declare boss uuid; who text; p record; tid bigint;
begin
  select u.id into boss from auth.users u where lower(u.email) = 'phildbs@gmail.com' and not coalesce(u.is_anonymous, false) order by u.created_at limit 1;
  if boss is null then return; end if;
  select left(coalesce(nullif(btrim(pr.name), ''), 'Phil'), 24) into who from public.profiles pr where pr.id = boss;
  who := coalesce(who, 'Phil');
  for p in select * from (values
    ('hello-players', 'Hello players!', timestamptz '2026-11-16 12:00:00+00', $t$One month ago, I started Mountain Mogul with a single prompt into Claude. I had no coding experience, nor did I have any technical development experience. I still don’t. Since that first prompt, there have been 1000s more: adding features, fixing bugs, making it fun! I decided to put Mountain Mogul on the web and share it not to make money, but really because I was so impressed with what AI was able to do and create.

I was, and still am, shocked at the amount of people who stumbled upon this game and started creating their own mountains and resorts. Never in my wildest dreams could I envision 100s of players logging in daily to a game I put out on the web.

I do want to thank everyone for their words of encouragement, their feature requests, and bug reports submitted through the feedback button. I also appreciate the patience of players who may have errors or instability with their resorts. I do my best to try and troubleshoot with Claude and resolve the issues as soon as I can. I do have a full time job, so I try to check for feedback during my breaks to assist with players.

As the game has gotten more features and has become more complicated since its v1 days, please expect updates or at least major feature releases to slow. I’ve started to notice when adding one thing, lots of unexpected changes happen elsewhere.

Thank you all for playing!

Phil$t$),
    ('happy-december', 'Happy December!', timestamptz '2026-12-02 12:00:00+00', $t$Happy December, everybody!

Some of you will have noticed that King of the Mountain, the multiplayer beta, has been retired. Keeping single player and multiplayer in step with every new feature and fix was getting harder and harder, and honestly, not many players were playing it.

You may also have spotted something new on your mountain: groomers and groomer garages. Grooming now takes equipment of your own. Your groomers head out when the lifts close and groom as many trails as they can before morning, and the trails they miss turn to moguls and ice. It’s a big change, so every resort that already had trails gets a free garage and groomers for its mountain, and a hired crew grooms for a week until you place it. The player’s guide has all the details.

Next, I’d like to add something like a campaign mode. Everyone would start on the same mountain and face the same challenges over a season, playing on their own at their own pace. Winners could be decided by money earned, guests, or even a public vote. Suggestions? Comment below.

Thank you all again for playing, and an extra big thank you to everyone who has sent in feature ideas and bug reports along the way.

Phil$t$)
  ) as v(post, title, at, body) loop
    select id into tid from public.forum_threads where post = p.post;
    if tid is null then
      insert into public.forum_threads (cat, user_id, name, dev, title, body, post, created_at, last_at)
        select 'blog', boss, who, true, p.title, p.body, p.post, x.at, x.at from (select least(p.at,
          (select min(c.created_at) - interval '1 minute' from public.blog_comments c where c.post = p.post),
          (select min(r.created_at) - interval '1 minute' from public.blog_reactions r where r.post = p.post)) as at) x
        returning id into tid;
    end if;
    insert into public.forum_replies (thread_id, user_id, name, dev, body, hidden, created_at, from_blog)
      select tid, c.user_id, c.name, c.dev, c.body, c.hidden, c.created_at, c.id from public.blog_comments c where c.post = p.post order by c.id
      on conflict (from_blog) do nothing;
    insert into public.forum_reactions (thread_id, emoji, user_id, created_at)
      select tid, r.emoji, r.user_id, r.created_at from public.blog_reactions r where r.post = p.post on conflict do nothing;
    update public.forum_threads t set replies = (select count(*) from public.forum_replies r where r.thread_id = tid and not r.hidden),
      last_at = greatest(t.created_at, coalesce((select max(r.created_at) from public.forum_replies r where r.thread_id = tid and not r.hidden), t.created_at))
      where t.id = tid;
  end loop;
end;
$$;
