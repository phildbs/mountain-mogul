// Android beta card taps (supabase/beta.sql), on a real Postgres (PGlite) with Supabase's auth stubbed. Not part
// of the browser suite. Run from the repo root:
//   npm i --no-save --prefix /tmp/pg @electric-sql/pglite && NODE_PATH=/tmp/pg/node_modules node tests/sql/beta-taps.mjs
import { createRequire } from 'module'; import fs from 'fs';
const require = createRequire(import.meta.url);
const { PGlite } = require('@electric-sql/pglite');
const db = new PGlite();
await db.exec(`create role anon; create role authenticated;
create schema auth; create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('t.jwt', true), ''), '{}')::jsonb $$;`);
const src = fs.readFileSync('supabase/beta.sql', 'utf8');
await db.exec(src); await db.exec(src); // safe to run again
const U = '11111111-1111-1111-1111-111111111111', V = '22222222-2222-2222-2222-222222222222', P = '44444444-4444-4444-4444-444444444444';
await db.exec(`insert into auth.users values ('${U}', null), ('${V}', null), ('${P}', 'phildbs@gmail.com')`);
const as = async (uid, q, jwt = '{}') => { await db.exec(`set t.uid = '${uid}'; set t.jwt = '${jwt}'; set role authenticated`); try { return (await db.query(q)).rows[0]; } catch (e) { return 'ERR ' + e.message; } finally { await db.exec(`reset role; reset t.uid; reset t.jwt`); } };
let bad = 0; const ok = (c, label, x) => { console.log(c ? 'ok  ' : 'FAIL', label, x === undefined ? '' : JSON.stringify(x)); if (!c) bad++; };
ok((await as(U, `select record_beta_tap('card', 'android') r`)).r === true, 'a player records a tap');
await as(U, `select record_beta_tap('card', 'android')`); await as(U, `select record_beta_tap('optin', 'android')`);
await as(V, `select record_beta_tap('card', 'desktop')`);
ok((await as(U, `select record_beta_tap('nope', 'android') r`)).r === false, 'an unknown step is refused');
ok((await as(U, `select record_beta_tap('card', 'iphone') r`)).r === false, 'an unknown device is refused');
ok(/denied/.test(await as(U, `select count(*) from analytics_private.beta_taps`)), 'players cannot read the table');
ok(/not allowed/.test(await as(U, `select admin_beta_taps(14)`)), 'only the owner reads the stats');
const s = (await as(P, `select admin_beta_taps(14) s`, '{"email":"phildbs@gmail.com"}')).s;
const t = Object.fromEntries(s.total.map((r) => [r.device, r]));
ok(t.android.card === 1 && t.android.optin === 1 && t.desktop.card === 1 && t.desktop.optin === 0, 'totals by device, each player once', s.total);
ok(s.days.length === 28 && s.since, 'two rows a day for 14 days');
await db.exec(`delete from auth.users where id = '${U}'`);
ok((await db.query(`select count(*)::int n from analytics_private.beta_taps`)).rows[0].n === 1, 'deleting an account removes its taps');
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
