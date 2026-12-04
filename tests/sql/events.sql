-- Checks supabase/events.sql on a throwaway database (after Supabase stubs, a mountains table, retention.sql's
-- player_days and events.sql). Synthetic users only.
create temp table ev_users(n integer primary key, id uuid default gen_random_uuid(), email text, anon boolean);
insert into ev_users(n, email, anon) values (1, 'a@ev.invalid', false), (2, '', true), (4, 'phildbs@gmail.com', false);
insert into auth.users(id, email, is_anonymous) select id, email, anon from ev_users;
insert into analytics_private.player_days(player, day) select id, current_date from ev_users where n in (1, 2);
insert into public.mountains(id, owner, public, summary, save) select '00000000-0000-0000-0000-0000000000e1', id, true, '{"name":"Moss Bowl"}',
  '{"clock":{"eventsHeld":{"season":2,"types":["race","glow"]},"events":[{"id":3,"type":"glow","size":2,"days":[40]}],"event":{"type":"glow","days":[40]},"traditions":{"race":{"n":3,"season":2}}}}' from ev_users where n = 1;
insert into public.mountains(owner, summary, save) select id, '{"name":"Old"}', '{"clock":{"eventsHeld":{"season":1,"types":["torch"]},"event":{"type":"torch","days":[20]}}}' from ev_users where n = 2;
insert into public.mountains(owner, summary, save) select id, '{"name":"Sandbox"}', '{"clock":{"sandbox":true,"eventsHeld":{"season":1,"types":["pond"]}}}' from ev_users where n = 2;
create temp table ev_results(name text);
grant all on ev_users, ev_results to anon, authenticated;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'EVENTS TEST FAILED: %', label; end if; insert into ev_results values (label); end; $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$ begin execute sql; return null; exception when others then return sqlerrm; end; $$;
create function pg_temp.as_user(k integer) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce((select id::text from ev_users where n = k), ''), false);
  perform set_config('request.jwt.claims', coalesce((select jsonb_build_object('sub', id, 'email', email, 'is_anonymous', anon)::text from ev_users where n = k), ''), false);
end; $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
set role authenticated;

select pg_temp.as_user(1);
select pg_temp.ok(public.record_event('book', 'e1:b3', '00000000-0000-0000-0000-0000000000e1', 'glow', 2, '{"notice":14,"cost":44000}'), 'a booking is noted');
select pg_temp.ok(public.record_event('book', 'e1:b3', '00000000-0000-0000-0000-0000000000e1', 'glow', 2, '{"notice":99}'), 'sent twice');
select pg_temp.ok(public.record_event('day', 'e1:2:40:3', '00000000-0000-0000-0000-0000000000e1', 'glow', 2, '{"score":40,"grade":"Poor","guests":900,"pen":{"parking":30,"food":12,"lines":1},"miss":["parking","food"]}'), 'an event day');
select pg_temp.ok(public.record_event('day', 'e1:2:40:3', '00000000-0000-0000-0000-0000000000e1', 'glow', 2, '{"score":85,"grade":"Great","guests":1000,"pen":{"parking":0,"food":10,"lines":5},"miss":["food","lines"],"cover":true}'), 'the same day played again');
select pg_temp.ok(public.record_event('book', 'e1:b4', '00000000-0000-0000-0000-0000000000e1', 'race', 0, '{"notice":7}'), 'another booking');
select pg_temp.ok(public.record_event('cancel', 'e1:c4', '00000000-0000-0000-0000-0000000000e1', 'race', 0, '{}'), 'cancelled');
select pg_temp.ok(not public.record_event('party', 'x', null, 'race', 1, '{}'), 'unknown kinds refused');
select pg_temp.ok(not public.record_event('day', 'x', null, 'race', 1, jsonb_build_object('pad', repeat('x', 3000))), 'oversized notes refused');
select pg_temp.ok(not public.record_event('day', 'y', null, 'race', 1, '{"score":"lots"}'), 'a score that isn''t a number refused');
select pg_temp.ok(not public.record_event('day', 'y', null, 'race', 1, '{"pen":{"food":"x"}}'), 'points lost must be numbers');
select pg_temp.ok(not public.record_event('day', 'y', null, 'race', 1, '[1]'), 'notes are objects');
select pg_temp.ok(pg_temp.err($$select count(*) from analytics_private.event_log$$) is not null, 'players can''t read the log');
select pg_temp.ok(pg_temp.err($$select public.admin_events(14)$$) = 'not allowed', 'only the owner sees the stats');
select pg_temp.ok(pg_temp.err($$select public.admin_events_log(14)$$) = 'not allowed' and pg_temp.err($$select public.admin_event_saves()$$) = 'not allowed', 'nor either half');
select pg_temp.as_user(2);
select pg_temp.ok(public.record_event('book', 'g:b1', null, 'torch', 1, '{"notice":21}'), 'guests are counted too');
select pg_temp.as_user(4);
create temp table ev_out as select public.admin_events(14) r;
select pg_temp.ok((select r -> 'totals' = '{"bookings":3,"bookers":2,"cancels":1,"days":1,"hosts":1}' from ev_out), 'totals: ' || (select r ->> 'totals' from ev_out));
select pg_temp.ok((select r -> 'grades' = '{"great":1,"good":0,"poor":0,"score":85}' from ev_out), 'a replayed day keeps its latest result');
select pg_temp.ok((select (r ->> 'played')::int = 2 from ev_out), 'played from player_days');
select pg_temp.ok((select x @> '{"type":"glow","bookings":1,"big":1,"days":1,"score":85,"notice":14,"guests":1000,"cover":1}' from ev_out, jsonb_array_elements(r -> 'by_type') x where x ->> 'type' = 'glow'), 'by type: ' || (select r ->> 'by_type' from ev_out));
select pg_temp.ok((select x @> '{"type":"race","bookings":1,"cancels":1,"local":1,"cover":0}' from ev_out, jsonb_array_elements(r -> 'by_type') x where x ->> 'type' = 'race'), 'race booked local, then cancelled');
select pg_temp.ok((select r -> 'checks' = '[{"key":"food","failed":1,"pts":10},{"key":"lines","failed":1,"pts":5},{"key":"parking","failed":0,"pts":null}]' from ev_out), 'checks: ' || (select r ->> 'checks' from ev_out));
select pg_temp.ok((select r -> 'recent' -> 0 ->> 'name' = 'Moss Bowl' and (r -> 'recent' -> 0 ->> 'public')::boolean from ev_out), 'recent days name the resort');
select pg_temp.ok((select jsonb_array_length(r -> 'per_day') = 14 and (r -> 'per_day' -> 0 ->> 'bookings')::int = 3 from ev_out), 'a row per day, today first: ' || (select (r -> 'per_day' -> 0)::text from ev_out));
select pg_temp.ok((select r -> 'saves' -> 'resorts' = '2' and r -> 'saves' -> 'held' = '2' and r -> 'saves' -> 'types' = '{"glow":1,"race":1,"torch":1}' from ev_out), 'saves, not sandboxes: ' || (select r ->> 'saves' from ev_out));
select pg_temp.ok((select r -> 'saves' -> 'ahead' @> '[{"type":"glow","size":2,"n":1},{"type":"torch","size":1,"n":1}]' and jsonb_array_length(r -> 'saves' -> 'ahead') = 2 from ev_out), 'bookings ahead: new list first, the old single booking for older saves');
select pg_temp.ok((select r -> 'saves' -> 'traditions' = '[{"type":"race","n1":1,"n3":1}]' from ev_out), 'traditions');
select pg_temp.ok((select r = public.admin_events_log(14) || jsonb_build_object('saves', public.admin_event_saves()) from ev_out), 'the two halves make the whole');
select pg_temp.ok((select not (public.admin_events_log(14) ? 'saves') and public.admin_event_saves() ? 'resorts'), 'the log leaves the saves out');
reset role;
select 'events.sql: ' || count(*) || ' checks passed' from ev_results;
