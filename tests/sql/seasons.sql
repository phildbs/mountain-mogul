-- Checks supabase/seasons.sql on a throwaway database (after Supabase stubs, schema.sql and seasons.sql): entry rules,
-- the five-mountain limit, no rewinding, restart, the lock and the standings. Synthetic users and resorts only.
\set ON_ERROR_STOP 1
create temp table u(n int primary key, id uuid default gen_random_uuid());
insert into u(n) select generate_series(1, 4);
insert into auth.users(id, email, is_anonymous) select id, 'p' || n || '@x.invalid', n = 4 from u;
grant all on u to anon, authenticated;
create function pg_temp.as_user(k int) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', (select id::text from u where n = k), false); end $$;
create function pg_temp.err(q text) returns text language plpgsql as $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create function pg_temp.ok(c boolean, l text) returns void language plpgsql as $$ begin if c is distinct from true then raise exception 'SEASONS TEST FAILED: %', l; end if; raise notice 'ok: %', l; end $$;
-- the season open now
update public.seasons set opens_at = now() - interval '1 day', locks_at = now() + interval '1 day', closes_at = now() + interval '2 days' where id = 'first-tracks';
create function pg_temp.up(k int, mid uuid, season text, cmp jsonb, pub boolean default true) returns text language plpgsql as $$
begin
  perform pg_temp.as_user(k);
  return pg_temp.err(format($q$set local role authenticated; insert into public.mountains(id, public, summary, season) values (%L, %L, %L, %L)
    on conflict (id) do update set public = excluded.public, summary = excluded.summary, season = excluded.season$q$,
    mid, pub, jsonb_build_object('name', 'R' || k) || case when cmp is null then '{}'::jsonb else jsonb_build_object('cmp', cmp) end, season));
end $$;
create temp table ids(k text primary key, id uuid default gen_random_uuid()); insert into ids(k) select 'o' || g from generate_series(1, 6) g; insert into ids(k) values ('s1'), ('s1b'), ('s2'), ('s3'), ('s4'), ('p3');
grant all on ids to anon, authenticated;
create function pg_temp.i(k text) returns uuid language sql as $$ select id from ids where ids.k = i.k $$;
reset role;
select pg_temp.ok(pg_temp.up(1, pg_temp.i('o' || g), null, null) is null, 'ordinary resort ' || g) from generate_series(1, 5) g;
select pg_temp.ok(pg_temp.up(1, pg_temp.i('o6'), null, null) like '%mountain_limit%', 'a sixth ordinary resort is refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":9,"years":[],"score":0}') is null, 'with five resorts, entering the season works');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1b'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":9,"years":[]}') like '%season_entry%', 'a second entry is refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('o1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":9,"years":[]}') like '%season_entry%', 'an ordinary resort can''t join');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), null, null) like '%season_entry%', 'a season resort can''t leave');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":2,"y":1,"d":20,"years":[]}') like '%season_rules%', 'other rules are refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":40,"years":[],"score":0,"live":120}') is null, 'moving forward');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":39,"years":[]}') like '%season_rewind%', 'an earlier day is refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":2,"d":-16,"years":[500],"score":500}') is null, 'into Year 2');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":150,"years":[]}') like '%season_rewind%', 'back to Year 1 is refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":2,"rules":1,"y":1,"d":9,"years":[],"score":0}') is null, 'a restart goes back to Year 1');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":3,"d":9,"years":[1,2]}') like '%season_rewind%', 'the run before a restart can''t come back');
-- standings: 2 and 3 tie on 900 (2 first), 4 is a guest with 300, 1 has 0 so far with 50 this winter; a private one is left out
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":2,"rules":1,"y":1,"d":30,"years":[],"score":0,"live":50}') is null, 'resort 1 plays on');
select pg_temp.ok(pg_temp.up(2, pg_temp.i('s2'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":2,"d":10,"years":[400,500],"score":999999}') is null, 'resort 2');
select pg_sleep(0.05);
select pg_temp.ok(pg_temp.up(3, pg_temp.i('s3'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":3,"d":10,"years":[900],"score":900}') is null, 'resort 3');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":4,"d":10,"years":[100,100,100,5000],"score":5300,"done":true}') is null, 'resort 4 (a guest, four winters)');
select pg_temp.ok(pg_temp.up(3, pg_temp.i('p3'), null, null, false) is null, 'a private ordinary resort');
set role anon;
create temp table st as select * from public.season_standings('first-tracks');
reset role;
select pg_temp.ok((select string_agg(name || ':' || score, ',' order by rank) from st) = 'R2:900,R3:900,R4:300,R1:0', 'standings order: ' || (select string_agg(name || ':' || score, ',' order by rank) from st));
select pg_temp.ok((select guest from st where name = 'R4') and not (select guest from st where name = 'R2'), 'guests are marked');
select pg_temp.ok((select live from st where name = 'R1') = 50, 'this winter so far');
-- the lock
update public.seasons set locks_at = now() - interval '1 second' where id = 'first-tracks';
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":2,"rules":1,"y":1,"d":31,"years":[]}') like '%season_locked%', 'saves after the lock are refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('o2'), null, null) is null, 'ordinary resorts still save');
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err(format('set local role authenticated; delete from public.mountains where id = %L', pg_temp.i('s1'))) like '%season_locked%', 'no deleting during the vote');
reset role;
update public.seasons set closes_at = now() - interval '1 second' where id = 'first-tracks';
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err(format('set local role authenticated; delete from public.mountains where id = %L', pg_temp.i('s1'))) is null, 'deleting after the results');
reset role;
update public.seasons set opens_at = now() + interval '1 day', locks_at = now() + interval '2 days', closes_at = now() + interval '3 days' where id = 'first-tracks';
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":9,"years":[]}') like '%season_closed%', 'not open yet');
