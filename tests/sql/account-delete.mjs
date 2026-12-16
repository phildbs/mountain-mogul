// Delete my account (supabase/account-delete.sql), on a real Postgres (PGlite) with Supabase's auth stubbed. Not part
// of the browser suite. Run from the repo root:
//   npm i --no-save --prefix /tmp/pg @electric-sql/pglite && NODE_PATH=/tmp/pg/node_modules node tests/sql/account-delete.mjs
// Prints one line per check; exits 1 if a check fails.
import { createRequire } from 'module'; import fs from 'fs';
const require = createRequire(import.meta.url);
const { PGlite } = require('@electric-sql/pglite');
const repo = process.cwd();
const db = new PGlite();
const sql = (f) => fs.readFileSync(`${repo}/supabase/${f}`, 'utf8');
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users (id uuid primary key, email text, is_anonymous boolean default false, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select 'authenticated' $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;`);
for (const f of ['schema.sql', 'profiles.sql', 'seasons.sql', 'errors.sql', 'account-delete.sql']) {
  try { await db.exec(sql(f)); } catch (e) { console.log('LOAD', f, e.message); }
}
// comments.sql and rotd.sql need much else; their tables as they are, for the columns cleared here
await db.exec(`create table if not exists public.comments (id bigint generated always as identity primary key, owner uuid, user_id uuid references auth.users (id) on delete cascade, body text);
create table if not exists public.rotd (id bigint generated always as identity primary key, mountain_id uuid, owner uuid);`);
const U = '11111111-1111-1111-1111-111111111111', V = '22222222-2222-2222-2222-222222222222', G = '33333333-3333-3333-3333-333333333333', P = '44444444-4444-4444-4444-444444444444';
await db.exec(`insert into auth.users (id, email, is_anonymous, created_at) values ('${U}', 'u@x.invalid', false, now() - interval '10 days'), ('${V}', 'v@x.invalid', false, now()), ('${G}', null, true, now()), ('${P}', 'phildbs@gmail.com', false, now());
insert into profiles (id, name, public) values ('${U}', 'Pinecone', true), ('${V}', 'Birchy', true);
update seasons set opens_at = now() - interval '3 days', locks_at = now() - interval '1 day', closes_at = now() + interval '1 day';
insert into mountains (id, owner, summary, public, save) values
 ('aaaaaaaa-0000-0000-0000-000000000001', '${U}', '{"name":"Fox Run"}', true, '{}'), ('aaaaaaaa-0000-0000-0000-000000000002', '${U}', '{"name":"Elk"}', false, '{}'),
 ('aaaaaaaa-0000-0000-0000-000000000003', '${V}', '{"name":"Birch"}', true, '{}');
insert into errors (user_id, version, message) values ('${U}', '4.68.0', 'oops'), ('${V}', '4.68.0', 'other');
insert into comments (owner, user_id, body) values ('${U}', '${V}', 'nice resort'), ('${V}', '${U}', 'thanks');
insert into rotd (mountain_id, owner) values ('aaaaaaaa-0000-0000-0000-000000000001', '${U}');`);
const as = async (uid, q) => { await db.exec(`set t.uid = '${uid}'; set role authenticated`); try { const r = await db.query(q); return r.rows[0]; } catch (e) { return 'ERR ' + e.message; } finally { await db.exec(`reset role; reset t.uid`); } };
const one = async (q) => (await db.query(q)).rows[0];
let bad = 0;
const ok = (c, label, extra) => { console.log(c ? 'ok  ' : 'FAIL', label, extra === undefined ? '' : JSON.stringify(extra)); if (!c) bad++; };

let r = await as(G, `select delete_my_account() r`);
ok(/sign_in_needed/.test(r), 'a guest is refused', r);
r = await as(P, `select delete_my_account() r`);
ok(/owner_account/.test(r), "the developer's own account is refused", r);
// V has a season entry, and the season is locked for judging
await db.exec(`insert into mountains (id, owner, summary, public, save, season) values ('aaaaaaaa-0000-0000-0000-000000000004', '${V}', '{"name":"Entry"}', true, '{}', null)`);
await db.exec(`alter table mountains disable trigger user; update mountains set season = 'first-tracks' where id = 'aaaaaaaa-0000-0000-0000-000000000004'; alter table mountains enable trigger user`);
r = await as(V, `select delete_my_account() r`);
ok(/season_locked/.test(r), 'refused while a season entry is locked', r);
ok((await one(`select count(*)::int n from auth.users where id = '${V}'`)).n === 1, 'and nothing was deleted');
r = await as(U, `select delete_my_account() r`);
ok(r && r.r && r.r.deleted === true && r.r.resorts === 2, 'U deletes their account', r);
ok((await one(`select count(*)::int n from auth.users where id = '${U}'`)).n === 0, 'the login is gone');
ok((await one(`select count(*)::int n from mountains where owner = '${U}'`)).n === 0, 'their resorts are gone');
ok((await one(`select count(*)::int n from profiles where id = '${U}'`)).n === 0, 'their profile is gone');
ok((await one(`select count(*)::int n from errors where user_id is null and message = 'oops'`)).n === 1, 'their crash report stays, with no account');
ok((await one(`select count(*)::int n from comments where owner is null and body = 'nice resort'`)).n === 1, "a comment on their resort loses the owner stamp");
ok((await one(`select count(*)::int n from comments where body = 'thanks'`)).n === 0, 'their own comment is gone');
ok((await one(`select count(*)::int n from rotd where owner is null`)).n === 1, 'Resort of the day loses the owner stamp');
ok((await one(`select count(*)::int n from mountains where owner = '${V}'`)).n === 2, "another player's resorts stay");
const d = await one(`select count(*)::int n, max(age_days) a, max(resorts) m from analytics_private.account_deletions`);
ok(d.n === 1 && d.a === 10 && d.m === 2, 'one deletion counted, with no player id', d);
r = await as(U, `select delete_my_account() r`);
ok(r && r.r && r.r.deleted === false, 'a second try finds nothing to delete', r);
r = await as(U, `select * from analytics_private.account_deletions`);
ok(/permission denied/.test(r), 'players cannot read the deletion count', r);
// after the season closes, V can go
await db.exec(`update seasons set locks_at = now() - interval '3 days', closes_at = now() - interval '1 day'`);
r = await as(V, `select delete_my_account() r`);
ok(r && r.r && r.r.deleted === true, 'V can delete once the season is over', r);
if (bad) { console.log(bad, 'FAILED'); process.exit(1); }
console.log('all passed');
