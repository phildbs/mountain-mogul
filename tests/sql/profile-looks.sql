-- Checks supabase/profile-looks.sql on a throwaway database (after schema.sql, profiles.sql, profile-names.sql, match-chat.sql's
-- match_clean, forum.sql's forum_boss and forum_tidy, profile-bio.sql, seasons.sql and profile-looks.sql, run twice).
create temp table pl_users(n integer primary key, id uuid default gen_random_uuid());
insert into pl_users(n) values (1), (2), (3);
insert into auth.users(id, email, is_anonymous) select id, n || '@pl.invalid', n = 3 from pl_users;
create temp table pl_results(name text);
grant all on pl_users, pl_results to anon, authenticated;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'LOOKS TEST FAILED: %', label; end if; insert into pl_results values (label); end; $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$ begin execute sql; return null; exception when others then return sqlerrm; end; $$;
create function pg_temp.as_user(k integer) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', (select id::text from pl_users where n = k), false);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', (select id from pl_users where n = k), 'email', k || '@pl.invalid', 'is_anonymous', k = 3)::text, false);
end; $$;
create function pg_temp.res(k integer) returns uuid language sql as $$ select ('aaaaaaaa-0000-0000-0000-00000000000' || k)::uuid $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
update public.seasons set opens_at = now() - interval '1 day', locks_at = now() + interval '1 day', closes_at = now() + interval '2 days';
-- 1 and 2 public, 3 private, 4 a season entry (all player 1's); 5 is player 2's
insert into public.mountains (id, owner, public, summary) select pg_temp.res(k), (select id from pl_users where n = case when k = 5 then 2 else 1 end), k <> 3, jsonb_build_object('name', 'R' || k) from unnest(array[1, 2, 3, 5]) k;
insert into public.mountains (id, owner, public, season, summary) values (pg_temp.res(4), (select id from pl_users where n = 1), true, 'first-tracks', '{"name":"R4","cmp":{"id":"first-tracks","rules":1,"years":[],"y":1,"d":1}}');
update public.seasons set locks_at = now() - interval '1 hour'; -- locked: saving a look must still work
create temp table pl_was as select id, updated_at from public.mountains;

set role authenticated;
select pg_temp.as_user(1);
select pg_temp.ok(public.save_profile('Pine', true, '  I build  villages. ', 'dusk', 'pines', pg_temp.res(1)) = jsonb_build_object('name', 'Pine', 'public', true, 'bio', 'I build villages.', 'banner', 'dusk', 'patch', 'pines', 'featured', pg_temp.res(1)), 'saves it all');
select pg_temp.ok((select array_agg(id) from public.mountains where featured) = array[pg_temp.res(1)], 'one resort marked');
select public.save_profile('Pine', true, 'I build villages.', 'photo', 'lift', pg_temp.res(2));
select pg_temp.ok((select array_agg(id) from public.mountains where featured) = array[pg_temp.res(2)], 'the mark moves');
-- refused, and nothing of it kept
select pg_temp.ok(pg_temp.err($$select public.save_profile('New Name', true, 'Changed', 'day', 'peaks', pg_temp.res(5))$$) = 'feature_gone', 'not another player''s resort');
select pg_temp.ok(pg_temp.err($$select public.save_profile('New Name', true, 'Changed', 'day', 'peaks', pg_temp.res(3))$$) = 'feature_gone', 'not a private one');
select pg_temp.ok(pg_temp.err($$select public.save_profile('New Name', true, 'Changed', 'day', 'peaks', pg_temp.res(4))$$) = 'feature_gone', 'not a season entry');
select pg_temp.ok(pg_temp.err($$select public.save_profile('New Name', true, 'Changed', 'lava', 'peaks')$$) = 'bad_look', 'only known banners');
select pg_temp.ok(pg_temp.err($$select public.save_profile('New Name', true, 'Changed', 'day', null)$$) = 'bad_look', 'only known patches');
select pg_temp.ok(pg_temp.err($$select public.save_profile('New Name', true, 'total shit', 'day', 'peaks')$$) = 'not_friendly', 'the word filter still checks');
select pg_temp.ok((select (name, bio, banner, patch) = ('Pine', 'I build villages.', 'photo', 'lift') from public.profiles where id = auth.uid()), 'a refused save changes nothing');
select pg_temp.ok((select bool_and(summary ->> 'creator' = 'Pine') from public.mountains where owner = auth.uid()), 'nor the name on resorts');
-- older games still save, and keep the look
select public.set_profile('Pine 2', true); select public.set_profile_bio('Hello');
select pg_temp.ok((select (name, bio, banner, patch) = ('Pine 2', 'Hello', 'photo', 'lift') from public.profiles where id = auth.uid()), 'an older tab keeps the look');
-- hidden with the resort, and back with it
update public.mountains set public = false where id = pg_temp.res(2);
select pg_temp.as_user(2);
select pg_temp.ok(not exists (select 1 from public.mountains where featured), 'a hidden resort hides its mark');
select pg_temp.err($$update public.profiles set banner = 'day'$$);
select pg_temp.ok((select banner from public.profiles where id = (select id from pl_users where n = 1)) = 'photo', 'nobody writes another''s look');
select pg_temp.ok(pg_temp.err($$select public.save_profile('PINE 2', true, '', 'day', 'initial')$$) = 'name_taken', 'a taken name');
select pg_temp.as_user(3);
select pg_temp.ok(pg_temp.err($$select public.save_profile('Guest', true, '', 'day', 'initial')$$) = 'sign_in_needed', 'not guests');
select pg_temp.as_user(1);
select public.save_profile('Pine 2', false, '', 'night', 'initial');
reset role;
select pg_temp.ok(not exists (select 1 from public.mountains where featured), 'None clears it, on a hidden resort too');
select pg_temp.ok(not exists (select 1 from public.mountains m join pl_was w using (id) where m.updated_at <> w.updated_at), 'no resort looks newly saved');
select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false);
set role anon;
select pg_temp.ok(not exists (select 1 from public.profiles where name = 'Pine 2'), 'a private profile shows no look');
select pg_temp.ok(pg_temp.err($$select public.save_profile('X', true, '', 'day', 'initial')$$) ~ 'permission denied', 'nor signed out');
reset role;
select 'LOOKS TESTS PASSED: ' || count(*) from pl_results;
