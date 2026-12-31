-- More about the vote on a season's mountain, for the stats page (Dec 31, 2026). ON LIVE since Dec 31 (migration map_vote_stats). Owner only.
-- Replaces admin_map_vote from season-stats.sql, keeping everything it returned and adding `list` (when each counted vote
-- was first cast and for which mountain; g: a guest, f: they had entered a season by then; no names or ids) and the turnout:
-- `players` who saved online between the first vote and the close, and how many of them `voted`. Safe to run again.
create or replace function public.admin_map_vote(pidea text, pcloses timestamptz)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (with v as (
    select r.user_id, r.vote, r.created_at, r.created_at < pcloses as counts, coalesce(u.is_anonymous, false) as guest,
      coalesce(u.is_anonymous, false) and not exists (select 1 from public.mountains m where m.owner = r.user_id) as bare,
      exists (select 1 from public.mountains m where m.owner = r.user_id and m.season is not null and m.season_joined < r.created_at) as entrant
    from public.roadmap_votes r left join auth.users u on u.id = r.user_id where r.idea = pidea
  ),
  s as (select min(v.created_at) as at from v),
  p as (select distinct m.owner as player from public.mountains m, s where m.updated_at >= s.at
    and (m.updated_at < pcloses or exists (select 1 from analytics_private.player_days d where d.player = m.owner and d.day >= s.at::date and d.day <= pcloses::date)))
  select jsonb_build_object(
    'votes', (select coalesce(jsonb_agg(jsonb_build_object('vote', z.vote, 'n', z.n, 'guests', z.guests, 'empty', z.bare)), '[]')
      from (select v.vote, count(*) as n, count(*) filter (where v.guest) as guests, count(*) filter (where v.bare) as bare from v where v.counts group by v.vote) z),
    'late', (select count(*) from v where not v.counts),
    'list', (select coalesce(jsonb_agg(jsonb_build_object('t', v.created_at, 'v', v.vote, 'g', v.guest, 'f', v.entrant) order by v.created_at), '[]') from v where v.counts),
    'players', (select count(*) from p),
    'voted', (select count(*) from p where exists (select 1 from v where v.user_id = p.player and v.counts))));
end;
$$;
revoke all on function public.admin_map_vote(text, timestamptz) from public, anon;
grant execute on function public.admin_map_vote(text, timestamptz) to authenticated;
