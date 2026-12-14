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
values ('first-tracks', 'First Tracks', 20261215, 1, 3, '2026-12-17 00:00+00', '2026-12-30 00:00+00', '2027-01-01 00:00+00')
on conflict (id) do nothing;

alter table public.mountains add column if not exists season text references public.seasons (id);
alter table public.mountains add column if not exists season_at timestamptz; -- when its score last changed (ties)
create index if not exists mountains_season on public.mountains (season) where season is not null;

-- At most five ordinary resorts per account; season resorts don't count (seasons check their own).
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
  select * into s from public.seasons where id = new.season;
  if not found or now() < s.opens_at then raise exception 'season_closed' using hint = 'This season isn''t open.'; end if;
  if now() >= s.locks_at then raise exception 'season_locked' using hint = 'This season has closed.'; end if;
  if nc is null or nc ->> 'id' is distinct from s.id or coalesce((nc ->> 'rules')::int, 0) <> s.rules then
    raise exception 'season_rules' using hint = 'Made with different rules.';
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.mountains m where m.owner = new.owner and m.season = new.season and m.id <> new.id) then
      raise exception 'season_entry' using hint = 'One resort per account in each season.';
    end if;
    new.season_at := now();
    return new;
  end if;
  oc := old.summary -> 'cmp';
  if oc is not null and (coalesce((nc ->> 'run')::int, 1), coalesce((nc ->> 'y')::int, 1), coalesce((nc ->> 'd')::int, 0))
                      < (coalesce((oc ->> 'run')::int, 1), coalesce((oc ->> 'y')::int, 1), coalesce((oc ->> 'd')::int, 0)) then
    raise exception 'season_rewind' using hint = 'A newer copy is saved online.';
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

-- The standings: public entries, by their finished winters (the first `years` only, added up here rather than taken
-- from the resort's own total), then this winter so far, then whoever got there first.
create or replace function public.season_standings(pid text)
returns table (rank bigint, id uuid, owner uuid, name text, guest boolean, score bigint, live bigint, y integer, d integer,
               sum boolean, done boolean, years jsonb, at timestamptz, summary jsonb)
language sql stable set search_path = ''
as $$
  with e as (
    select m.*, coalesce((select sum(v::bigint) from jsonb_array_elements_text(case when jsonb_typeof(m.summary -> 'cmp' -> 'years') = 'array' then m.summary -> 'cmp' -> 'years' else '[]'::jsonb end) with ordinality t(v, i)
                          where i <= s.years), 0)::bigint as pts,
      case when jsonb_typeof(m.summary -> 'cmp' -> 'live') = 'number' then (m.summary -> 'cmp' ->> 'live')::numeric::bigint end as so_far
    from public.mountains m join public.seasons s on s.id = m.season
    where m.season = pid and m.public
  )
  select row_number() over (order by e.pts desc, e.so_far desc nulls last, e.season_at asc nulls last, e.id),
    e.id, e.owner, e.summary ->> 'name', coalesce((e.summary ->> 'guest')::boolean, false), e.pts, e.so_far,
    (e.summary -> 'cmp' ->> 'y')::numeric::int, (e.summary -> 'cmp' ->> 'd')::numeric::int, coalesce((e.summary -> 'cmp' ->> 'sum')::boolean, false),
    coalesce((e.summary -> 'cmp' ->> 'done')::boolean, false), e.summary -> 'cmp' -> 'years', e.season_at, e.summary
  from e order by 1;
$$;
grant execute on function public.season_standings(text) to anon, authenticated;
