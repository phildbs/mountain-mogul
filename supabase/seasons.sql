-- Seasons (beta, Dec 2026): one resort per account per season, on the same mountain, saved online until the cutoff.
-- Additive: a seasons table, two columns on mountains, a check on season rows, the five-mountain limit counting only
-- ordinary resorts, and the standings. Safe to run more than once. Plan: SEASONS_PLAN.md.
--
-- What the server can check (the game runs in the browser): the time by its own clock, one entry each, the rules
-- version, and that an entry's run, year and day only move forward (no rewinding through a file or an old device).
-- It can't replay the simulation, so the top resorts get a look by hand before results.

create table if not exists public.seasons (
  id text primary key,
  name text not null,
  seed bigint not null,
  rules integer not null default 1,
  years integer not null default 3,
  opens_at timestamptz not null,   -- entries open
  locks_at timestamptz not null,   -- no more saves count; People's Choice voting opens
  closes_at timestamptz not null   -- voting closes; results
);
alter table public.seasons enable row level security;
drop policy if exists "read seasons" on public.seasons;
create policy "read seasons" on public.seasons for select using (true);
grant select on public.seasons to anon, authenticated;

-- First Tracks. The game has the same numbers in SEASONS (index.html); change both together, before it opens.
insert into public.seasons (id, name, seed, rules, years, opens_at, locks_at, closes_at)
values ('first-tracks', 'First Tracks', 20261215, 1, 3, '2026-12-14 23:00+00', '2026-12-30 00:00+00', '2027-01-01 00:00+00')
on conflict (id) do nothing;
-- Opens at 6 PM Eastern on Dec 14 (Phil, Dec 14), not Dec 17.
update public.seasons set opens_at = '2026-12-14 23:00+00' where id = 'first-tracks' and opens_at = '2026-12-17 00:00+00';

alter table public.mountains add column if not exists season text references public.seasons (id);
alter table public.mountains add column if not exists season_at timestamptz; -- when its score last changed (ties)
alter table public.mountains add column if not exists season_joined timestamptz; -- when it entered (the stats page)
create index if not exists mountains_season on public.mountains (season) where season is not null;

-- At most five ordinary resorts per account; season resorts don't count (seasons check their own).
-- (season-prize.sql replaces this with one that counts won slots: run it again after this file.)
create or replace function public.mountains_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.mountains where id = new.id) then return new; end if;
  if new.season is not null then return new; end if;
  if (select count(*) from public.mountains where owner = new.owner and season is null) >= 5 then
    raise exception 'mountain_limit' using hint = 'Each account can keep 5 mountains.';
  end if;
  return new;
end;
$$;

-- Season rows: only while the season is open, one per account, this season's rules, and never backwards.
-- (An upsert runs the insert check first, then the update check when the row is already there.)
create or replace function public.mountains_season()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  s public.seasons;
  nc jsonb := new.summary -> 'cmp';
  oc jsonb;
begin
  if tg_op = 'UPDATE' and old.season is distinct from new.season then
    raise exception 'season_entry' using hint = 'A resort can''t join or leave a season.';
  end if;
  if new.season is null then return new; end if;
  -- set_profile puts the player's name (blank when private) on every resort, entries too, so a new name or going
  -- private worked only while the season was open (review, Dec 16). That one change is let through at any time: nothing
  -- else differs, and the name is the one on the profile now. (supabase/profile-season-lock.sql applies just this.)
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'summary') = (to_jsonb(old) - 'summary')
     and (new.summary - 'creator') = (old.summary - 'creator')
     and coalesce(new.summary ->> 'creator', '') = coalesce((select case when p.public then p.name else '' end from public.profiles p where p.id = new.owner), '') then
    return new;
  end if;
  select * into s from public.seasons where id = new.season;
  if not found or now() < s.opens_at then raise exception 'season_closed' using hint = 'This season isn''t open.'; end if;
  if now() >= s.locks_at then raise exception 'season_locked' using hint = 'This season has closed.'; end if;
  if nc is null or nc ->> 'id' is distinct from s.id or coalesce((nc ->> 'rules')::int, 0) <> s.rules then
    raise exception 'season_rules' using hint = 'Made with different rules.';
  end if;
  -- A game older than 4.54.0 scores happiness per day, not per guest (Phil, Dec 14): its saves are refused, and the game
  -- says to reload. (A change that leaves the save alone keeps the copy already checked.)
  if new.save is not null and (coalesce(new.save ->> 'gv', '') !~ '^[0-9]+(\.[0-9]+)*$'
      or string_to_array(new.save ->> 'gv', '.')::int[] < '{4,54,0}'::int[]) then
    raise exception 'season_rules' using hint = 'Reload the page to update the game.';
  end if;
  -- Finished winters: a list of whole numbers, no more than the season counts (review, Dec 14).
  if jsonb_typeof(nc -> 'years') is distinct from 'array' or jsonb_array_length(nc -> 'years') > s.years
     or exists (select 1 from jsonb_array_elements(nc -> 'years') t(v) where jsonb_typeof(t.v) <> 'number' or (t.v #>> '{}')::numeric <> round((t.v #>> '{}')::numeric)) then
    raise exception 'season_rules' using hint = 'The winters don''t add up.';
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.mountains m where m.owner = new.owner and m.season = new.season and m.id <> new.id) then
      raise exception 'season_entry' using hint = 'One resort per account in each season.';
    end if;
    new.season_at := now(); new.season_joined := now();
    return new;
  end if;
  oc := old.summary -> 'cmp';
  if oc is not null and (coalesce((nc ->> 'run')::int, 1), coalesce((nc ->> 'y')::int, 1), coalesce((nc ->> 'd')::int, 0))
                      < (coalesce((oc ->> 'run')::int, 1), coalesce((oc ->> 'y')::int, 1), coalesce((oc ->> 'd')::int, 0)) then
    raise exception 'season_rewind' using hint = 'A newer copy is saved online.';
  end if;
  if oc is not null and coalesce((nc ->> 'run')::int, 1) = coalesce((oc ->> 'run')::int, 1) and jsonb_typeof(oc -> 'years') = 'array'
     and exists (select 1 from jsonb_array_elements(oc -> 'years') with ordinality o(v, i) where (nc -> 'years' -> (o.i::int - 1)) is distinct from o.v) then
    raise exception 'season_rewind' using hint = 'A finished winter can''t change.'; -- within a run, finished winters stay as they were
  end if;
  if oc is not null and coalesce((nc ->> 'run')::int, 1) > coalesce((oc ->> 'run')::int, 1) then
    delete from public.season_gallery g where g.mountain_id = new.id; -- a restart takes its People's Choice photo with it
  end if;
  if (oc -> 'years') is distinct from (nc -> 'years') or (oc -> 'run') is distinct from (nc -> 'run') or old.season_at is null then new.season_at := now(); end if;
  return new;
end;
$$;
drop trigger if exists mountains_season on public.mountains;
create trigger mountains_season before insert or update on public.mountains
  for each row execute function public.mountains_season();

-- While People's Choice is on, entries stay put (the frozen version is the one voters tour).
create or replace function public.mountains_season_keep()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.season is not null and exists (select 1 from public.seasons s where s.id = old.season and now() >= s.locks_at and now() < s.closes_at) then
    raise exception 'season_locked' using hint = 'Season resorts stay until the results are out.';
  end if;
  return old;
end;
$$;
drop trigger if exists mountains_season_keep on public.mountains;
create trigger mountains_season_keep before delete on public.mountains
  for each row execute function public.mountains_season_keep();

-- The standings: public entries. A place needs a finished winter (review, Dec 14): ranked by their finished winters (the
-- first `years` only, added up here rather than taken from the resort's own total), then whoever got there first
-- (season_at: when the winters last changed). The rest follow, unranked (rank null), by this winter so far. Anything
-- that isn't a number is left out rather than stopping the list.
create or replace function public.season_standings(pid text)
returns table (rank bigint, id uuid, owner uuid, name text, guest boolean, score bigint, live bigint, y integer, d integer,
               sum boolean, done boolean, years jsonb, at timestamptz, summary jsonb)
language sql stable set search_path = ''
as $$
  with e as (
    select m.*, w.n, w.pts,
      case when jsonb_typeof(m.summary -> 'cmp' -> 'live') = 'number' then round((m.summary -> 'cmp' ->> 'live')::numeric)::bigint end as so_far,
      case when jsonb_typeof(m.summary -> 'cmp' -> 'y') = 'number' then (m.summary -> 'cmp' ->> 'y')::numeric::int end as yy,
      case when jsonb_typeof(m.summary -> 'cmp' -> 'd') = 'number' then (m.summary -> 'cmp' ->> 'd')::numeric::int end as dd
    from public.mountains m join public.seasons s on s.id = m.season
    cross join lateral (
      select count(*)::int as n, coalesce(sum(round((t.v #>> '{}')::numeric)), 0)::bigint as pts
      from jsonb_array_elements(case when jsonb_typeof(m.summary -> 'cmp' -> 'years') = 'array' then m.summary -> 'cmp' -> 'years' else '[]'::jsonb end) with ordinality t(v, i)
      where t.i <= s.years and jsonb_typeof(t.v) = 'number'
    ) w
    where m.season = pid and m.public
  )
  select case when e.n > 0 then row_number() over (partition by e.n > 0 order by e.pts desc, e.season_at asc nulls last, e.id) end,
    e.id, e.owner, e.summary ->> 'name', coalesce(jsonb_typeof(e.summary -> 'guest') = 'boolean' and (e.summary ->> 'guest')::boolean, false), e.pts, e.so_far,
    e.yy, e.dd, coalesce(jsonb_typeof(e.summary -> 'cmp' -> 'sum') = 'boolean' and (e.summary -> 'cmp' ->> 'sum')::boolean, false),
    coalesce(jsonb_typeof(e.summary -> 'cmp' -> 'done') = 'boolean' and (e.summary -> 'cmp' ->> 'done')::boolean, false), e.summary -> 'cmp' -> 'years', e.season_at, e.summary
  from e order by (e.n > 0) desc, e.pts desc, case when e.n > 0 then e.season_at end asc nulls last, e.so_far desc nulls last, e.season_at, e.id;
$$;
grant execute on function public.season_standings(text) to anon, authenticated;

-- ---------- People's Choice (the best-looking resort) ----------
-- Entrants put a photo of their own framing (and a short note) in the gallery while the season is open; the entry
-- freezes at the lock with the resort. Signed-in players then have three votes, for three different resorts, not their
-- own, until the close. While voting, the list has no creator names or totals; after the close it has both.
create table if not exists public.season_gallery (
  mountain_id uuid primary key references public.mountains (id) on delete cascade,
  season text not null references public.seasons (id),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  photo text not null constraint season_gallery_photo check (length(photo) < 200000),
  note text not null default '' constraint season_gallery_note check (length(note) <= 140),
  look text not null default 'day' constraint season_gallery_look check (look in ('day', 'dusk', 'night')),
  updated_at timestamptz not null default now()
);
create index if not exists season_gallery_season on public.season_gallery (season);
alter table public.season_gallery enable row level security;
drop policy if exists "read gallery" on public.season_gallery;
create policy "read gallery" on public.season_gallery for select using ( -- your own, or a public resort's (4.63.1)
  auth.uid() = owner or exists (select 1 from public.mountains m where m.id = season_gallery.mountain_id and m.public));
drop policy if exists "write own gallery" on public.season_gallery;
create policy "write own gallery" on public.season_gallery for insert with check (auth.uid() = owner);
drop policy if exists "update own gallery" on public.season_gallery;
create policy "update own gallery" on public.season_gallery for update using (auth.uid() = owner) with check (auth.uid() = owner);
drop policy if exists "delete own gallery" on public.season_gallery;
create policy "delete own gallery" on public.season_gallery for delete using (auth.uid() = owner);
grant select on public.season_gallery to anon, authenticated;
grant insert, update, delete on public.season_gallery to authenticated;

create or replace function public.season_gallery_check()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare s public.seasons; r record;
begin
  if tg_op = 'DELETE' then -- withdraw before the lock; kept while voting; gone with its resort after the results
    if exists (select 1 from public.seasons z where z.id = old.season and now() >= z.locks_at and now() < z.closes_at) then raise exception 'season_locked'; end if;
    return old;
  end if;
  select * into s from public.seasons where id = new.season;
  if not found or now() < s.opens_at then raise exception 'season_closed'; end if;
  if now() >= s.locks_at then raise exception 'season_locked' using hint = 'The gallery is frozen once the season closes.'; end if;
  select owner, season into r from public.mountains where id = new.mountain_id;
  if not found or r.owner is distinct from new.owner or r.season is distinct from new.season then
    raise exception 'season_entry' using hint = 'Only your own resort in this season.';
  end if;
  if tg_op = 'UPDATE' and (old.season, old.owner) is distinct from (new.season, new.owner) then raise exception 'season_entry'; end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists season_gallery_check on public.season_gallery;
create trigger season_gallery_check before insert or update or delete on public.season_gallery
  for each row execute function public.season_gallery_check();

create table if not exists public.season_votes (
  season text not null references public.seasons (id),
  voter uuid not null references auth.users (id) on delete cascade,
  mountain_id uuid not null references public.mountains (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (season, voter, mountain_id)
);
alter table public.season_votes enable row level security;
drop policy if exists "read own votes" on public.season_votes;
create policy "read own votes" on public.season_votes for select using (auth.uid() = voter);
grant select on public.season_votes to authenticated;

-- Vote (pon true) or take a vote back (false). Returns how many votes you have left.
create or replace function public.season_vote(pid text, mid uuid, pon boolean)
returns integer language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); s public.seasons; g public.season_gallery; n integer;
begin
  if uid is null or not public.is_profile_user(uid) then raise exception 'season_vote_signin'; end if;
  select * into s from public.seasons where id = pid;
  if not found or now() < s.locks_at or now() >= s.closes_at then raise exception 'season_vote_closed'; end if;
  if pon then
    select * into g from public.season_gallery where mountain_id = mid and season = pid;
    if not found or not exists (select 1 from public.mountains m where m.id = mid and m.public) then raise exception 'season_vote_entry'; end if;
    if g.owner = uid then raise exception 'season_vote_own'; end if;
    perform pg_advisory_xact_lock(hashtext(pid || uid::text));
    if not exists (select 1 from public.season_votes v where v.season = pid and v.voter = uid and v.mountain_id = mid) then
      if (select count(*) from public.season_votes v where v.season = pid and v.voter = uid) >= 3 then raise exception 'season_vote_full'; end if;
      insert into public.season_votes (season, voter, mountain_id) values (pid, uid, mid);
    end if;
  else
    delete from public.season_votes v where v.season = pid and v.voter = uid and v.mountain_id = mid;
  end if;
  select count(*) into n from public.season_votes v where v.season = pid and v.voter = uid;
  return 3 - n;
end;
$$;
revoke all on function public.season_vote(text, uuid, boolean) from public;
grant execute on function public.season_vote(text, uuid, boolean) to authenticated;

-- The gallery, without photos (fetch those a few at a time from season_gallery). Votes, places and creators only after
-- the close.
create or replace function public.season_gallery_list(pid text)
returns table (id uuid, name text, note text, look text, mine boolean, voted boolean, votes integer, place integer, creator text, summary jsonb)
language sql stable security definer set search_path = ''
as $$
  with s as (select * from public.seasons where seasons.id = pid),
  e as (
    select g.mountain_id, g.note, g.look, g.owner, m.summary, g.updated_at,
      (select count(*) from public.season_votes v where v.season = pid and v.mountain_id = g.mountain_id)::integer as n
    from public.season_gallery g join public.mountains m on m.id = g.mountain_id
    where g.season = pid and m.public
  )
  select e.mountain_id, e.summary ->> 'name', e.note, e.look, e.owner = auth.uid(),
    exists (select 1 from public.season_votes v where v.season = pid and v.voter = auth.uid() and v.mountain_id = e.mountain_id),
    case when now() >= s.closes_at then e.n end,
    case when now() >= s.closes_at then (rank() over (order by e.n desc))::integer end,
    case when now() >= s.closes_at then e.summary ->> 'creator' end,
    case when now() >= s.closes_at then e.summary else e.summary - 'creator' end
  from e, s
  order by case when now() >= s.closes_at then e.n end desc nulls last, e.updated_at; -- no hint of the totals while voting
$$;
grant execute on function public.season_gallery_list(text) to anon, authenticated;

-- ---------- Referral rewards stay out of the seasons (review, Dec 14) ----------
-- Everyone starts a season with the same money, so a reward can't be paid into a season resort. Refusing the insert
-- rolls the whole claim back: the reward stays available for an ordinary resort.
create or replace function public.season_referral_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.mountains m where m.id = new.mountain and m.season is not null) then
    raise exception 'season_referral' using hint = 'Rewards go to an ordinary resort, not a season one.';
  end if;
  return new;
end;
$$;
do $$ begin
  if to_regclass('referral_private.rewards') is not null then
    drop trigger if exists season_referral_guard on referral_private.rewards;
    create trigger season_referral_guard before insert on referral_private.rewards for each row execute function public.season_referral_guard();
  end if;
end $$;

-- ---------- The stats page's Seasons tab (owner only, Dec 14) ----------
-- Every entry, public or not: who plays it, how far it has got, what it has built, its score, when it last saved, and
-- its People's Choice entry and votes; with totals for the season. `new` (Dec 31): the account was made within a day of joining.
-- `gv` (the version that saved it) is always null since Dec 31: reading it opened every whole save, which was 2,030 of the
-- 2,036 ms for First Tracks' 193 entries, and a longer season would have passed the 8 second limit.
create or replace function public.admin_seasons(pid text default 'first-tracks')
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (with e as (
    select m.id, m.owner, m.public, m.updated_at, m.season_at, m.season_joined, m.summary s, m.summary -> 'cmp' c,
      coalesce(u.is_anonymous, false) as guest, pr.name as player, coalesce(u.created_at > m.season_joined - interval '1 day', false) as fresh,
      (select coalesce(sum(round((t.v #>> '{}')::numeric)), 0) from jsonb_array_elements(case when jsonb_typeof(m.summary -> 'cmp' -> 'years') = 'array' then m.summary -> 'cmp' -> 'years' else '[]' end) t(v) where jsonb_typeof(t.v) = 'number') as score,
      (case when jsonb_typeof(m.summary -> 'cmp' -> 'years') = 'array' then jsonb_array_length(m.summary -> 'cmp' -> 'years') else 0 end) as winters,
      exists (select 1 from public.season_gallery g where g.mountain_id = m.id) as pc,
      (select count(*) from public.season_votes v where v.mountain_id = m.id and v.season = pid) as votes
    from public.mountains m left join auth.users u on u.id = m.owner left join public.profiles pr on pr.id = m.owner
    where m.season = pid
  )
  select jsonb_build_object(
    'season', (select to_jsonb(x) - 'seed' from public.seasons x where x.id = pid),
    'totals', jsonb_build_object(
      'entries', (select count(*) from e), 'public', (select count(*) from e where e.public), 'guests', (select count(*) from e where e.guest),
      'active_24h', (select count(*) from e where e.updated_at > now() - interval '24 hours'),
      'joined_24h', (select count(*) from e where e.season_joined > now() - interval '24 hours'),
      'restarted', (select count(*) from e where coalesce((e.c ->> 'run')::int, 1) > 1),
      'winters', (select coalesce(jsonb_object_agg(w, n), '{}') from (select e.winters as w, count(*) as n from e group by e.winters) z),
      'years', (select coalesce(jsonb_object_agg(y, n), '{}') from (select coalesce(e.c ->> 'y', '1') as y, count(*) as n from e group by 1) z),
      'built', (select count(*) from e where jsonb_typeof(e.s -> 'lifts') = 'number' and (e.s ->> 'lifts')::numeric > 0),
      'gallery', (select count(*) from e where e.pc),
      'votes', (select count(*) from public.season_votes v where v.season = pid),
      'voters', (select count(distinct v.voter) from public.season_votes v where v.season = pid)),
    'entries', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'name', e.s ->> 'name', 'creator', e.s ->> 'creator', 'player', e.player, 'guest', e.guest, 'public', e.public,
      'run', coalesce((e.c ->> 'run')::int, 1), 'y', e.c -> 'y', 'd', e.c -> 'd', 'sum', e.c -> 'sum', 'done', e.c -> 'done', 'years', e.c -> 'years',
      'score', e.score, 'live', e.c -> 'live', 'winters', e.winters, 'when', e.s ->> 'when',
      'cash', e.s -> 'cash', 'rep', e.s -> 'rep', 'lifts', e.s -> 'lifts', 'trails', e.s -> 'trails', 'buildings', e.s -> 'buildings',
      'guests_total', e.s -> 'totalVisitors', 'best_day', e.s -> 'bestGuests',
      'joined', e.season_joined, 'scored', e.season_at, 'updated', e.updated_at, 'gv', null, 'new', e.fresh, 'pc', e.pc, 'votes', e.votes)
      order by e.score desc, e.season_at, e.updated_at desc), '[]') from e)));
end;
$$;
revoke all on function public.admin_seasons(text) from public, anon;
grant execute on function public.admin_seasons(text) to authenticated;
