-- Checks supabase/rotd.sql on a throwaway database (after Supabase stubs, schema.sql, profiles.sql, stats.sql,
-- multiplayer.sql, match-chat.sql and rotd.sql). Synthetic users and resorts only.
create temp table rd_users(n integer primary key, id uuid default gen_random_uuid(), email text);
insert into rd_users(n, email) select n, 'p' || n || '@rd.invalid' from generate_series(1, 6) n;
insert into rd_users(n, email) values (9, 'phildbs@gmail.com');
insert into auth.users(id, email, is_anonymous) select id, email, false from rd_users;
insert into public.match_blocked_words(word) values ('badword') on conflict do nothing;
-- resorts: a1 fits; a2 fits (same owner as a1); b too small; c a guest's; d no photo; e not played for 2 weeks; f a rude name;
-- g private; s a small staff pick (only as the fallback)
create temp table rd_m(k text, id uuid default gen_random_uuid(), n integer, pub boolean, photo text, age interval, summary jsonb);
insert into rd_m(k, n, pub, photo, age, summary) values
  ('a1', 1, true, 'p', '1 day', '{"name":"Alpha","creator":"Ann","lifts":6,"trails":12}'),
  ('a2', 1, true, 'p', '1 day', '{"name":"Alpine","creator":"Ann","lifts":8,"trails":20}'),
  ('b', 2, true, 'p', '1 day', '{"name":"Bitty","creator":"Bo","lifts":2,"trails":3}'),
  ('c', 3, true, 'p', '1 day', '{"name":"Guesty","creator":"","guest":true,"lifts":9,"trails":20}'),
  ('d', 4, true, null, '1 day', '{"name":"Dark","creator":"Di","lifts":9,"trails":20}'),
  ('e', 5, true, 'p', '14 days', '{"name":"Echo","creator":"Ed","lifts":9,"trails":20}'),
  ('f', 6, true, 'p', '1 day', '{"name":"badword hill","creator":"Fi","lifts":9,"trails":20}'),
  ('g', 6, false, 'p', '1 day', '{"name":"Ghost","creator":"Fi","lifts":9,"trails":20}'),
  ('s', 2, true, 'p', '30 days', '{"name":"Starry","creator":"Bo","lifts":1,"trails":1}');
insert into public.mountains(id, owner, public, photo, updated_at, summary) select m.id, u.id, m.pub, m.photo, now() - m.age, m.summary from rd_m m join rd_users u on u.n = m.n;
insert into public.featured(mountain_id, picked) select id, true from rd_m where k = 's';
create temp table rd_results(name text);
grant all on rd_users, rd_m, rd_results to anon, authenticated;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'ROTD TEST FAILED: %', label; end if; insert into rd_results values (label); end; $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$ begin execute sql; return null; exception when others then return sqlerrm; end; $$;
create function pg_temp.as_user(k integer) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce((select id::text from rd_users where n = k), ''), false);
  perform set_config('request.jwt.claims', coalesce((select jsonb_build_object('sub', id, 'email', email, 'is_anonymous', false)::text from rd_users where n = k), ''), false);
end; $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

set role anon;
select pg_temp.as_user(0);
select pg_temp.ok((select t.mountain_id in (select id from rd_m where k in ('a1', 'a2')) from public.rotd_today() t), 'a guest''s first ask picks a resort that fits');
select pg_temp.ok((select count(*) = 1 from public.rotd), 'kept');
select pg_temp.ok((select t.mountain_id = (select mountain_id from public.rotd) from public.rotd_today() t), 'the same one all day');
select pg_temp.ok(pg_temp.err($$insert into public.rotd (day, mountain_id) values (current_date, gen_random_uuid())$$) is not null, 'nobody writes it directly');

set role authenticated;
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err($$select public.admin_rotd_skip()$$) like '%not allowed%', 'only Phil skips');
select pg_temp.as_user(9);
select pg_temp.ok((public.admin_rotd() ->> 'eligible')::int = 0, 'the other of Ann''s resorts waits 14 days (owner rule)');
-- skipped: Ann's other resort becomes allowed (skips don't count for the owner), the skipped one doesn't come back
select pg_temp.ok(public.admin_rotd_skip() = (select id from rd_m where k = case when (select mountain_id from public.rotd where skipped) = (select id from rd_m where k = 'a1') then 'a2' else 'a1' end), 'Phil skips: Ann''s other resort');
select pg_temp.ok((select count(*) = 2 and count(*) filter (where skipped) = 1 from public.rotd), 'the skipped one is kept as skipped');
select pg_temp.ok(jsonb_array_length(public.admin_rotd() -> 'days') = 2, 'the stats page lists both');
-- skipping again: nothing fits, so the staff pick
select pg_temp.ok(public.admin_rotd_skip() = (select id from rd_m where k = 's'), 'nobody fits: a staff pick');
select pg_temp.ok((select staff from public.rotd where not skipped), 'marked as a staff pick');
-- the day's pick goes private: another (the staff pick is the only one left, so it stays empty after it)
reset role; update public.mountains set public = false where id = (select id from rd_m where k = 's'); set role anon;
select pg_temp.ok((select count(*) = 0 from public.rotd_today()), 'gone private, and nothing else fits: none today');
-- a new day: yesterday's picks don't block other resorts
reset role; update public.rotd set day = day - 15; update public.mountains set public = true where id = (select id from rd_m where k = 's'); set role anon;
select pg_temp.ok((select t.mountain_id = (select id from rd_m where k = 's') from public.rotd_today() t), 'the next day, within 30 days of both of Ann''s: the staff pick');
reset role; update public.rotd set day = day - 20; set role anon;
reset role; delete from public.rotd where day = (now() at time zone 'utc')::date; set role anon;
select pg_temp.ok((select t.mountain_id in (select id from rd_m where k in ('a1', 'a2')) from public.rotd_today() t), '30 days on, Ann''s come back');

reset role;
select count(*) || ' rotd checks passed' from rd_results;
