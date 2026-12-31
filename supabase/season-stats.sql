-- The stats page's Seasons tab, ready for more seasons (Dec 31, 2026). On live since Dec 31
-- (migration season_stats). Owner only; players see no change.
-- Additive: admin_seasons keeps everything it returned (`gv` is now null, see below) and admin_map_vote is new. Safe to
-- run more than once. The page works without it, just slower and with less detail. admin_seasons is the same as in
-- seasons.sql; keep the two the same.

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

-- ---------- The vote on a season's mountain ----------
-- Votes are in roadmap_votes under one idea (MAP_VOTE in index.html). The server doesn't close the vote, so only votes
-- first cast before `pcloses` count, and later ones are given apart. `empty`: guests who have never saved a resort, in
-- case someone votes again and again from fresh browsers.
create or replace function public.admin_map_vote(pidea text, pcloses timestamptz)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (with v as (
    select r.vote, r.created_at < pcloses as counts, coalesce(u.is_anonymous, false) as guest,
      coalesce(u.is_anonymous, false) and not exists (select 1 from public.mountains m where m.owner = r.user_id) as bare
    from public.roadmap_votes r left join auth.users u on u.id = r.user_id where r.idea = pidea
  )
  select jsonb_build_object(
    'votes', (select coalesce(jsonb_agg(jsonb_build_object('vote', z.vote, 'n', z.n, 'guests', z.guests, 'empty', z.bare)), '[]')
      from (select v.vote, count(*) as n, count(*) filter (where v.guest) as guests, count(*) filter (where v.bare) as bare from v where v.counts group by v.vote) z),
    'late', (select count(*) from v where not v.counts)));
end;
$$;
revoke all on function public.admin_map_vote(text, timestamptz) from public, anon;
grant execute on function public.admin_map_vote(text, timestamptz) to authenticated;
