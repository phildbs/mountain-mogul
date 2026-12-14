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
-- standings: 2 and 3 tie on 900 (2 got there first), 4 is a guest with 300, 1 has no finished winter (unranked) with 50 this winter; a private one is left out
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":2,"rules":1,"y":1,"d":30,"years":[],"score":0,"live":50}') is null, 'resort 1 plays on');
select pg_temp.ok(pg_temp.up(2, pg_temp.i('s2'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":2,"d":10,"years":[400,500],"score":999999}') is null, 'resort 2');
select pg_sleep(0.05);
select pg_temp.ok(pg_temp.up(3, pg_temp.i('s3'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":3,"d":10,"years":[900],"score":900}') is null, 'resort 3');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":4,"d":10,"years":[100,100,100,5000],"score":5300,"done":true}') like '%season_rules%', 'four winters are refused');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":2,"d":10,"years":[100,"x"]}') like '%season_rules%', 'a winter that isn''t a number is refused');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":2,"d":10,"years":{"a":1}}') like '%season_rules%', 'winters that aren''t a list are refused');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":3,"d":10,"years":[100,100],"score":200}') is null, 'resort 4 (a guest)');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":4,"d":10,"years":[100,999,100],"score":1199}') like '%season_rewind%', 'a finished winter can''t change');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":4,"d":10,"years":[100,100,100],"score":300,"done":true}') is null, 'resort 4 finishes');
select pg_temp.ok(pg_temp.up(3, pg_temp.i('p3'), null, null, false) is null, 'a private ordinary resort');
set role anon;
create temp table st as select * from public.season_standings('first-tracks');
reset role;
select pg_temp.ok((select string_agg(name || ':' || score || ':' || coalesce(rank::text, '-'), ',' order by rank nulls last) from st) = 'R2:900:1,R3:900:2,R4:300:3,R1:0:-', 'standings order: ' || (select string_agg(name || ':' || score || ':' || coalesce(rank::text, '-'), ',' order by rank nulls last) from st));
-- a tie goes to whoever got there first, not to who is ahead this winter: 3 plays on (same winters) with a big winter so far
select pg_temp.ok(pg_temp.up(3, pg_temp.i('s3'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":3,"d":20,"years":[900],"score":900,"live":99999}') is null, 'resort 3 plays on');
set role anon;
select pg_temp.ok((select string_agg(name, ',' order by rank) from public.season_standings('first-tracks') where rank <= 2) = 'R2,R3', 'the tie stays with resort 2');
reset role;
-- odd data doesn't stop the list: a stray value bypassing the checks
alter table public.mountains disable trigger user;
update public.mountains set summary = jsonb_set(summary, '{cmp,live}', '"lots"') where id = pg_temp.i('s1');
alter table public.mountains enable trigger user;
set role anon;
select pg_temp.ok((select count(*) from public.season_standings('first-tracks')) = 4, 'odd data still lists');
reset role;
select pg_temp.ok((select guest from st where name = 'R4') and not (select guest from st where name = 'R2'), 'guests are marked');
select pg_temp.ok((select live from st where name = 'R1') = 50, 'this winter so far');
-- People's Choice: entries while open, from your own season resort only
create function pg_temp.gal(k int, key text, note text default 'Hi') returns text language plpgsql as $$
begin perform pg_temp.as_user(k);
  return pg_temp.err(format($q$set local role authenticated; insert into public.season_gallery(mountain_id, season, photo, note) values (%L, 'first-tracks', 'data:image/jpeg;base64,x', %L)
    on conflict (mountain_id) do update set photo = excluded.photo, note = excluded.note$q$, pg_temp.i(key), note)); end $$;
reset role;
select pg_temp.ok(pg_temp.gal(1, 's1') is null, 'an entry in the gallery');
select pg_temp.ok(pg_temp.gal(1, 's1', 'Updated') is null, 'changed while open');
select pg_temp.ok(pg_temp.gal(2, 's3') like '%season_entry%' or pg_temp.gal(2, 's3') like '%row-level%', 'not someone else''s resort');
select pg_temp.ok(pg_temp.gal(1, 'o1') like '%season_entry%', 'not an ordinary resort');
select pg_temp.ok(pg_temp.gal(1, 's1', repeat('x', 141)) like '%season_gallery_note%', 'notes up to 140 letters');
select pg_temp.ok(pg_temp.gal(2, 's2') is null and pg_temp.gal(3, 's3') is null, 'two more entries');
create function pg_temp.vote(k int, key text, pon boolean default true) returns text language plpgsql as $$
begin perform pg_temp.as_user(k); return pg_temp.err(format('set local role authenticated; select public.season_vote(%L, %L, %L)', 'first-tracks', pg_temp.i(key), pon)); end $$;
reset role;
select pg_temp.ok(pg_temp.vote(2, 's1') like '%season_vote_closed%', 'no votes while the season is open');
create temp table gl as select * from public.season_gallery_list('first-tracks');
select pg_temp.ok((select count(*) from gl) = 3 and (select bool_and(votes is null and creator is null and place is null) from gl), 'the gallery lists entries without totals or creators');
-- a restart takes the People's Choice photo with it
select pg_temp.ok(pg_temp.gal(4, 's4') is null, 'resort 4 enters the gallery');
select pg_temp.ok(pg_temp.up(4, pg_temp.i('s4'), 'first-tracks', '{"id":"first-tracks","run":2,"rules":1,"y":1,"d":9,"years":[]}') is null, 'resort 4 restarts');
select pg_temp.ok(not exists (select 1 from public.season_gallery where mountain_id = pg_temp.i('s4')), 'a restart clears the gallery entry');
-- referral rewards can't go into a season resort, and the reward stays unclaimed
select pg_temp.ok(pg_temp.err(format('insert into referral_private.rewards(inviter, ordinal, invitation, mountain) values (%L, 1, null, %L)', (select id from u where n = 1), pg_temp.i('s1'))) like '%season_referral%', 'no referral reward into a season resort');
-- the lock
update public.seasons set locks_at = now() - interval '1 second' where id = 'first-tracks';
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":2,"rules":1,"y":1,"d":31,"years":[]}') like '%season_locked%', 'saves after the lock are refused');
select pg_temp.ok(pg_temp.up(1, pg_temp.i('o2'), null, null) is null, 'ordinary resorts still save');
select pg_temp.ok(pg_temp.gal(1, 's1', 'Late') like '%season_locked%', 'the gallery is frozen at the lock');
select pg_temp.ok(pg_temp.vote(2, 's1') is null, 'a vote');
select pg_temp.ok(pg_temp.vote(2, 's1') is null and (select count(*) from public.season_votes where voter = (select id from u where n = 2)) = 1, 'the same vote twice counts once');
select pg_temp.ok(pg_temp.vote(2, 's2') like '%season_vote_own%', 'not for your own resort');
select pg_temp.ok(pg_temp.vote(4, 's1') like '%season_vote_signin%', 'guests can''t vote');
select pg_temp.ok(pg_temp.vote(3, 's1') is null and pg_temp.vote(1, 's3') is null and pg_temp.vote(1, 's2') is null, 'more votes');
select pg_temp.ok(pg_temp.vote(1, 's3', false) is null and pg_temp.vote(1, 's3') is null, 'take a vote back and give it again');
insert into public.season_gallery(mountain_id, season, owner, photo) select pg_temp.i('s4'), 'first-tracks', (select id from u where n = 4), 'p' where false; -- (no fourth entry: three votes max is checked below)
select pg_temp.ok(pg_temp.vote(2, 's3') is null and pg_temp.vote(2, 's4') like '%season_vote_entry%', 'only resorts in the gallery');
select pg_temp.as_user(2);
set role authenticated;
select pg_temp.ok((select count(*) from public.season_votes) = 2, 'you see your own votes only');
reset role;
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err(format('set local role authenticated; delete from public.mountains where id = %L', pg_temp.i('s1'))) like '%season_locked%', 'no deleting during the vote');
reset role;
update public.seasons set closes_at = now() - interval '1 second' where id = 'first-tracks';
select pg_temp.ok(pg_temp.vote(3, 's2') like '%season_vote_closed%', 'no votes after the close');
create temp table res as select * from public.season_gallery_list('first-tracks');
select pg_temp.ok((select string_agg(name || ':' || votes || ':' || place, ',' order by place, name) from res) = 'R1:2:1,R3:2:1,R2:1:3', 'results: ' || (select string_agg(name || ':' || votes || ':' || place, ',' order by place, name) from res));
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err(format('set local role authenticated; delete from public.mountains where id = %L', pg_temp.i('s1'))) is null, 'deleting after the results');
reset role;
update public.seasons set opens_at = now() + interval '1 day', locks_at = now() + interval '2 days', closes_at = now() + interval '3 days' where id = 'first-tracks';
select pg_temp.ok(pg_temp.up(1, pg_temp.i('s1'), 'first-tracks', '{"id":"first-tracks","run":1,"rules":1,"y":1,"d":9,"years":[]}') like '%season_closed%', 'not open yet');
