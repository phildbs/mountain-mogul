-- Checks supabase/season-prize.sql on a throwaway database (after Supabase stubs, schema.sql, profiles.sql, seasons.sql and season-prize.sql):
-- nothing before the close, the winners written down once, ties, one slot for both lists, a sixth mountain and no seventh.
\set ON_ERROR_STOP 1
create temp table u(n int primary key, id uuid default gen_random_uuid()); insert into u(n) select generate_series(1, 9);
insert into auth.users(id, email, is_anonymous) select id, 'p' || n || '@x.invalid', false from u;
create function pg_temp.id(k int) returns uuid language sql as $$ select id from u where n = k $$;
create function pg_temp.err(q text) returns text language plpgsql as $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create function pg_temp.ok(c boolean, l text) returns void language plpgsql as $$ begin if c is distinct from true then raise exception 'PRIZE TEST FAILED: %', l; end if; raise notice 'ok: %', l; end $$;
create function pg_temp.slots(k int) returns text language plpgsql as $$ declare r text; begin perform set_config('request.jwt.claim.sub', pg_temp.id(k)::text, true); select public.my_mountain_slots()::text into r; return r; end $$;
create function pg_temp.add(k int) returns text language sql as $$ select pg_temp.err(format('insert into public.mountains(id, owner, public, summary) values (gen_random_uuid(), %L, true, ''{"name":"O"}'')', pg_temp.id(k))) $$;
update public.seasons set opens_at = now() - interval '3 days', locks_at = now() + interval '1 day', closes_at = now() + interval '2 days', prize_slots = 1, awarded_at = null where id = 'first-tracks';
-- entries 1 to 8: points 800 down to 100 (8 has none); photos from 1, 4, 5, 6, 7
insert into public.mountains(id, owner, public, summary, season) select gen_random_uuid(), id, true, jsonb_build_object('name', 'R' || n, 'cmp', jsonb_build_object('id', 'first-tracks', 'run', 1, 'rules', 1, 'y', 2, 'd', 5, 'years', case when n = 8 then '[]'::jsonb else jsonb_build_array(900 - n * 100) end)), 'first-tracks' from u where n <= 8;
insert into public.season_gallery(mountain_id, season, owner, photo) select m.id, 'first-tracks', m.owner, 'p' from public.mountains m join u on u.id = m.owner where m.season is not null and u.n in (1, 4, 5, 6, 7);
-- votes: 4 has three, 1 has two, 5 and 6 one each (a tie for third), 7 none
insert into public.season_votes(season, voter, mountain_id) select 'first-tracks', pg_temp.id(v), (select id from public.mountains where owner = pg_temp.id(e) and season is not null) from (values (1,4),(2,4),(3,4),(2,1),(3,1),(7,5),(8,6)) x(v, e);
select pg_temp.ok(pg_temp.add(k) is null, 'five mountains for ' || k) from (values (1),(9)) x(k), generate_series(1, 5);
select pg_temp.ok(pg_temp.slots(1) = '5' and pg_temp.add(1) like '%mountain_limit%', 'five while the season is open');
update public.seasons set locks_at = now() - interval '1 day' where id = 'first-tracks';
select pg_temp.ok(pg_temp.slots(1) = '5' and (select count(*) from public.season_places) = 0, 'five while voting is on');
update public.seasons set closes_at = now() - interval '1 second' where id = 'first-tracks';
select pg_temp.ok(pg_temp.add(9) like '%mountain_limit%' , 'not placed: still no sixth');
select pg_temp.ok(pg_temp.add(1) is null, 'first on points: a sixth mountain');
select pg_temp.ok(pg_temp.add(1) like '%mountain_limit%', 'and no seventh, though in both lists');
select pg_temp.ok((select string_agg(u.n || p.list || p.place, ',' order by p.list, p.place, u.n) from public.season_places p join u on u.id = p.user_id) = '1points1,2points2,3points3,4points4,5points5,6points6,7points7,4votes1,1votes2,5votes3,6votes3', 'every place on points, and the top three photos with a tie: ' || (select string_agg(u.n || p.list || p.place, ',' order by p.list, p.place, u.n) from public.season_places p join u on u.id = p.user_id));
select pg_temp.ok((select string_agg(pg_temp.slots(n), ',' order by n) from u) = '6,6,6,6,6,6,5,5,5', 'slots for each');
-- a winner's entry deleted later: nobody loses or gains one
delete from public.mountains where owner = pg_temp.id(1) and season is not null;
select pg_temp.ok((select string_agg(pg_temp.slots(n), ',' order by n) from u) = '6,6,6,6,6,6,5,5,5', 'kept when a resort is deleted');
-- badges: for anyone to see while the profile is public, and still there without the resort
insert into public.profiles(id, name, public) select id, 'P' || n, n <> 2 from u;
create function pg_temp.badges(k int) returns text language sql as $$ select coalesce(string_agg(b.list || b.place || '/' || b.of || ':' || b.score, ',' order by b.list), '') from public.season_badges(pg_temp.id(k)) b $$;
grant all on u to anon; set role anon;
select pg_temp.ok(pg_temp.badges(1) = 'points1/7:800,votes2/5:2' and pg_temp.badges(7) = 'points7/7:200', 'badges: ' || pg_temp.badges(1) || ' ' || pg_temp.badges(7));
select pg_temp.ok(pg_temp.badges(2) = '' and pg_temp.badges(8) = '', 'none for a private profile, nor without a place');
reset role;
-- players can't award, look up others or write prizes
select set_config('request.jwt.claim.sub', pg_temp.id(9)::text, false);
grant all on u to authenticated;
set role authenticated;
select pg_temp.ok(pg_temp.err('select public.season_award()') like '%permission denied%' and pg_temp.err('select public.mountain_slots(gen_random_uuid())') like '%permission denied%', 'internal functions are closed');
select pg_temp.ok(pg_temp.err('insert into public.season_places(season, user_id, list, place, of, score) values (''first-tracks'', auth.uid(), ''points'', 1, 1, 1)') like '%permission denied%', 'nobody writes their own prize');
select pg_temp.ok((select count(*) from public.season_places) = 0, 'only your own prizes show');
reset role;
