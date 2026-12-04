-- Player mountains in the new-mountain list (Phil, Dec 4): shared mountains go on the list by themselves once enough
-- other players have built a resort on them (pmin, 10 in the game), most players first. A mountain with 3 or more
-- reports stays off the list (it can still be opened from its link or the browser). `players` counts different
-- owners other than the maker; `scenario` is true when the maker set goals or rules in the editor (doc.scn).
-- Run after shared-mountains.sql and shared-mountains-admin.sql. Additive only: one new function. Safe to run more than once.

create or replace function public.shared_mountain_picks(pmin integer default 10, plimit integer default 12)
returns table (id text, owner uuid, creator text, name text, vertical integer, created_at timestamptz,
  players integer, resorts integer, likes integer, rating numeric, ratings integer, scenario boolean)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.owner, m.creator, m.name, m.vertical, m.created_at,
    coalesce(x.players, 0)::integer, coalesce(x.n, 0)::integer, coalesce(l.n, 0)::integer, round(r.avg, 1), coalesce(r.n, 0)::integer,
    (m.doc ? 'scn')
  from shared_mountains m
  left join (select summary ->> 'mt' mt, count(*) n, count(distinct owner) players from mountains m2
    where summary ->> 'mt' like 'c:m%' and owner <> (select s.owner from shared_mountains s where s.id = m2.summary ->> 'mt') group by 1) x on x.mt = m.id
  left join (select mountain_id, count(*) n from shared_mountain_likes group by 1) l on l.mountain_id = m.id
  left join (select mountain_id, count(*) n, avg(stars) avg from shared_mountain_ratings group by 1) r on r.mountain_id = m.id
  where coalesce(x.players, 0) >= greatest(coalesce(pmin, 10), 1)
    and (select count(*) from shared_mountain_reports p where p.mountain_id = m.id) < 3
  order by coalesce(x.players, 0) desc, m.created_at desc
  limit least(greatest(coalesce(plimit, 12), 1), 30);
$$;
revoke all on function public.shared_mountain_picks(integer, integer) from public;
grant execute on function public.shared_mountain_picks(integer, integer) to anon, authenticated;
