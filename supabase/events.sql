-- Events on the stats page (4.36.1). The game notes each booking, cancellation and event day (one row each,
-- player-owned, no personal data), and admin_events sums them up with what resorts' saves hold right now:
-- events booked this season, bookings still to come and traditions. Additive only. Safe to run again.
-- Dec 4: split in two so the stats page shows the log at once: admin_events_log(days) (the log, a few ms) and
-- admin_event_saves() (the saves, which have to be unpacked: about 85 MB a week, so it reads each save once and keeps
-- only its four event fields; 1.6 s → 0.5 s warm). admin_events(days) still returns both, as before.
begin;
create schema if not exists analytics_private;
revoke all on schema analytics_private from public, anon, authenticated;
create table if not exists analytics_private.event_log (
  player uuid not null references auth.users(id) on delete cascade,
  k text not null,              -- the game's own key, so a replayed day or a resent note counts once
  at timestamptz not null default now(),
  mountain uuid,
  what text not null check (what in ('book', 'cancel', 'day')),
  type text not null,
  size smallint,
  info jsonb not null default '{}'::jsonb,
  primary key (player, k)
);
alter table analytics_private.event_log enable row level security;
create index if not exists event_log_at on analytics_private.event_log(at);

-- From the game: what = book | cancel | day. A day played again (a reload) keeps its latest result.
create or replace function public.record_event(pwhat text, pk text, pmountain uuid, ptype text, psize int, pinfo jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or pwhat is null or pwhat not in ('book', 'cancel', 'day') or length(pk) > 80 or length(ptype) > 20
     or psize not between 0 and 5 or octet_length(coalesce(pinfo, '{}'::jsonb)::text) > 2000 then return false; end if;
  -- numbers where the stats page sums them, so a tampered note can't break it
  if pinfo is not null and jsonb_typeof(pinfo) <> 'object' then return false; end if;
  if pinfo is not null and (exists (select 1 from jsonb_each(pinfo) x where x.key in ('score', 'guests', 'notice', 'sat', 'rep', 'before', 'back', 'cost', 'refund', 'need', 'short', 'days')
                and jsonb_typeof(x.value) <> 'number')
     or (pinfo ? 'pen' and jsonb_typeof(pinfo -> 'pen') <> 'object')
     or (jsonb_typeof(pinfo -> 'pen') = 'object' and exists (select 1 from jsonb_each(pinfo -> 'pen') x where jsonb_typeof(x.value) <> 'number'))
     or (pinfo ? 'cover' and jsonb_typeof(pinfo -> 'cover') <> 'boolean')
     or (pinfo ? 'grade' and jsonb_typeof(pinfo -> 'grade') <> 'string')
     or (pinfo ? 'miss' and jsonb_typeof(pinfo -> 'miss') <> 'array')) then return false; end if;
  insert into analytics_private.event_log as e (player, k, mountain, what, type, size, info)
  values (auth.uid(), pk, pmountain, pwhat, ptype, psize, coalesce(pinfo, '{}'::jsonb))
  on conflict (player, k) do update set info = excluded.info, at = now() where e.what = 'day';
  return true;
end;
$$;
revoke all on function public.record_event(text, text, uuid, text, int, jsonb) from public, anon;
grant execute on function public.record_event(text, text, uuid, text, int, jsonb) to authenticated;

-- Owner-only, for the stats page's Events tab. days: the window, 1 to 90.
create or replace function public.admin_events_log(days int default 14)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d int := greatest(1, least(coalesce(days, 14), 90)); since timestamptz;
begin
  if auth.uid() is null or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com'
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  since := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - make_interval(days => d - 1);
  return (
  with l as (select * from analytics_private.event_log where at >= since),
  dd as (select *, (info ->> 'score')::numeric score, info ->> 'grade' grade from l where what = 'day')
  select jsonb_build_object(
    'days', d,
    'since', (select min(at) from analytics_private.event_log),
    'played', (select count(distinct player) from analytics_private.player_days where day >= since::date),
    'totals', (select jsonb_build_object(
        'bookings', count(*) filter (where what = 'book'), 'bookers', count(distinct player) filter (where what = 'book'),
        'cancels', count(*) filter (where what = 'cancel'),
        'days', count(*) filter (where what = 'day'), 'hosts', count(distinct player) filter (where what = 'day')) from l),
    'grades', (select jsonb_build_object('great', count(*) filter (where grade = 'Great'), 'good', count(*) filter (where grade = 'Good'),
        'poor', count(*) filter (where grade = 'Poor'), 'score', round(avg(score))) from dd),
    'by_type', (select coalesce(jsonb_agg(r order by r.bookings desc, r.days desc), '[]'::jsonb) from (
        select type, count(*) filter (where what = 'book') bookings, count(*) filter (where what = 'cancel') cancels,
          count(*) filter (where what = 'book' and size = 0) local, count(*) filter (where what = 'book' and size = 1) regional,
          count(*) filter (where what = 'book' and size = 2) big,
          count(*) filter (where what = 'day') days, round(avg((info ->> 'score')::numeric) filter (where what = 'day')) score,
          count(*) filter (where what = 'day' and info ->> 'grade' = 'Poor') poor,
          round(avg((info ->> 'guests')::numeric) filter (where what = 'day')) guests,
          round(avg((info ->> 'notice')::numeric) filter (where what = 'book')) notice,
          count(*) filter (where what = 'day' and (info ->> 'cover')::boolean) cover
        from l group by type) r),
    -- why event days lost points: days a check failed (3+ points off) and the points lost on average when it did
    'checks', (select coalesce(jsonb_agg(r order by r.failed desc, r.pts desc nulls last), '[]'::jsonb) from (
        select p.key, count(*) filter (where p.value::numeric >= 3) failed, round(avg(p.value::numeric) filter (where p.value::numeric >= 3)) pts
        from dd, jsonb_each_text(case when jsonb_typeof(info -> 'pen') = 'object' then info -> 'pen' else '{}' end) p group by p.key) r),
    'per_day', (select coalesce(jsonb_agg(r order by r.day desc), '[]'::jsonb) from (
        select g::date as day,
          (select count(*) from l where what = 'book' and (at at time zone 'UTC')::date = g::date) bookings,
          (select count(*) from l where what = 'day' and (at at time zone 'UTC')::date = g::date) held,
          (select count(distinct player) from l where (at at time zone 'UTC')::date = g::date) players
        from generate_series(since, now(), interval '1 day') g) r),
    'recent', (select coalesce(jsonb_agg(r order by r.at desc), '[]'::jsonb) from (
        select dd.at, dd.mountain, mt.summary ->> 'name' as name, coalesce(mt.public, false) public, dd.type, dd.size, dd.grade, dd.score,
          (dd.info ->> 'guests')::numeric guests, dd.info -> 'miss' miss
        from dd left join public.mountains mt on mt.id = dd.mountain order by dd.at desc limit 40) r)));
end;
$$;
revoke all on function public.admin_events_log(int) from public, anon;
grant execute on function public.admin_events_log(int) to authenticated;

-- Owner-only: resorts saved this week (not sandboxes): what they've booked this season, what's still to come, traditions.
-- Each save is unpacked once (offset 0 keeps the clock from being worked out again per field) and only its event fields kept.
create or replace function public.admin_event_saves()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com'
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (
  with m as materialized (
        select x.c -> 'eventsHeld' -> 'types' held, x.c -> 'events' evs, x.c -> 'event' ev1, x.c -> 'traditions' trad
        from public.mountains mt cross join lateral (select mt.save -> 'clock' c offset 0) x
        where mt.updated_at > now() - interval '7 days' and not coalesce((x.c ->> 'sandbox')::boolean, false)),
  held as (select t from m, jsonb_array_elements_text(case when jsonb_typeof(held) = 'array' then held else '[]' end) t),
  ahead as (select e ->> 'type' type, coalesce((e ->> 'size')::int, 1) size from m,
            jsonb_array_elements(case when jsonb_typeof(evs) = 'array' then evs
                                      when jsonb_typeof(ev1) = 'object' then jsonb_build_array(ev1) else '[]' end) e),
  trad as (select t.key type, (t.value ->> 'n')::int n from m, jsonb_each(case when jsonb_typeof(trad) = 'object' then trad else '{}' end) t)
  select jsonb_build_object(
        'resorts', (select count(*) from m),
        'held', (select count(*) from m where jsonb_typeof(held) = 'array' and jsonb_array_length(held) > 0),
        'types', (select coalesce(jsonb_object_agg(t, n), '{}'::jsonb) from (select t, count(*) n from held group by t) x),
        'ahead', (select coalesce(jsonb_agg(r), '[]'::jsonb) from (select type, size, count(*) n from ahead group by type, size order by count(*) desc) r),
        'traditions', (select coalesce(jsonb_agg(r order by r.n1 desc), '[]'::jsonb) from (
            select type, count(*) filter (where n >= 1) n1, count(*) filter (where n >= 3) n3 from trad group by type) r)));
end;
$$;
revoke all on function public.admin_event_saves() from public, anon;
grant execute on function public.admin_event_saves() to authenticated;

-- Both together, as before (for a stats page opened before the split). Each part checks it's the owner.
create or replace function public.admin_events(days int default 14)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return public.admin_events_log(days) || jsonb_build_object('saves', public.admin_event_saves());
end;
$$;
revoke all on function public.admin_events(int) from public, anon;
grant execute on function public.admin_events(int) to authenticated;
commit;
