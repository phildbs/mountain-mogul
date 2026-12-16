// The profile change through a season's lock (supabase/profile-season-lock.sql), on a real Postgres (PGlite) with
// Supabase's auth stubbed. Not part of the browser suite. Run from the repo root:
//   npm i --no-save --prefix /tmp/pg @electric-sql/pglite && NODE_PATH=/tmp/pg/node_modules node tests/sql/profile-season-lock.mjs
// Add "old" to run the trigger as it is in git HEAD instead. Prints one line per phase; exits 1 if a check fails.
import { createRequire } from 'module'; import fs from 'fs';
const require = createRequire(import.meta.url);
const { PGlite } = require('@electric-sql/pglite');
const repo = process.cwd(), old = process.argv[2] === 'old';
const db = new PGlite();
const sql = (f) => fs.readFileSync(`${repo}/supabase/${f}`, 'utf8');
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users (id uuid primary key, is_anonymous boolean default false);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select 'authenticated' $$;`);
for (const f of ['schema.sql', 'profiles.sql', 'profile-names.sql', 'seasons.sql']) {
  try { await db.exec(sql(f)); } catch (e) { console.log('LOAD', f, e.message); }
}
if (old) { // the trigger as it is on live: seasons.sql from git HEAD
  const { execSync } = await import('child_process');
  const s = execSync(`git -C ${repo} show HEAD:supabase/seasons.sql`).toString();
  await db.exec(s.match(/create or replace function public\.mountains_season\(\)[\s\S]*?\n\$\$;/)[0]);
} else await db.exec(sql('profile-season-lock.sql'));
const U = '11111111-1111-1111-1111-111111111111', V = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users (id) values ('${U}'), ('${V}');
insert into profiles (id, name, public) values ('${U}', 'Pinecone', true);
update seasons set opens_at = now() - interval '1 day', locks_at = now() + interval '1 day', closes_at = now() + interval '2 days';`);
const cmp = { id: 'first-tracks', rules: 1, years: [120], y: 2, d: 5, run: 1 };
await db.exec(`insert into mountains (id, owner, summary, public, save, season) values
 ('aaaaaaaa-0000-0000-0000-000000000001', '${U}', '{"name":"Fox Run","creator":"Pinecone"}', true, '{"gv":"4.65.0"}', null),
 ('aaaaaaaa-0000-0000-0000-000000000002', '${U}', '${JSON.stringify({ name: 'Birch', creator: 'Pinecone', cmp })}', true, '{"gv":"4.65.0"}', 'first-tracks')`);
const as = async (uid, q) => { await db.exec(`set t.uid = '${uid}'`); try { const r = await db.query(q); return r.rows; } catch (e) { return 'ERR ' + e.message; } finally { await db.exec(`reset t.uid`); } };
const state = async () => (await db.query(`select p.name, p.public, (select json_agg(json_build_object('n', m.summary->>'name', 'c', m.summary->>'creator', 'at', m.season_at) order by m.id) from mountains m where m.owner = p.id) ms from profiles p where p.id = '${U}'`)).rows[0];
const phase = async (ph) => {
  const t = { open: [`-1 day`, `1 day`, `2 days`], voting: [`-3 days`, `-1 day`, `1 day`], over: [`-3 days`, `-2 days`, `-1 day`] }[ph];
  await db.exec(`update seasons set opens_at = now() + interval '${t[0]}', locks_at = now() + interval '${t[1]}', closes_at = now() + interval '${t[2]}'`);
};
const out = [];
for (const ph of ['open', 'voting', 'over']) {
  await phase(ph);
  const at0 = (await state()).ms[1].at;
  const a = await as(U, `select set_profile('Pinecone', false)`);
  const s1 = await state();
  const b = await as(U, `select set_profile('Pine Cone ${ph}', true)`);
  const s2 = await state();
  // a real game edit on the entry must still be refused once locked
  const edit = await as(U, `update mountains set summary = summary || '{"name":"Hacked ${ph}"}' where id = 'aaaaaaaa-0000-0000-0000-000000000002'`);
  // and creator set to something other than the profile's name
  const fake = await as(U, `update mountains set summary = summary || '{"creator":"Someone"}' where id = 'aaaaaaaa-0000-0000-0000-000000000002'`);
  // creator plus a sneaky score change
  const sneak = await as(U, `update mountains set summary = jsonb_set(summary || '{"creator":"Pine Cone ${ph}"}', '{cmp,years}', '[999]') where id = 'aaaaaaaa-0000-0000-0000-000000000002'`);
  const s3 = await state();
  out.push({ ph, private: typeof a === 'string' ? a : 'ok', afterPrivate: s1.ms.map((m) => m.c), rename: typeof b === 'string' ? b : 'ok', afterRename: [s2.name, s2.public, ...s2.ms.map((m) => m.c)],
    edit: typeof edit === 'string' ? edit : 'allowed', fake: typeof fake === 'string' ? fake : 'allowed', sneak: typeof sneak === 'string' ? sneak : 'allowed', entry: s3.ms[1].n, seasonAtKept: s3.ms[1].at === at0 || ph === 'open' });
}
let bad = 0;
for (const r of out) {
  console.log(JSON.stringify(r));
  const ok = r.private === 'ok' && r.rename === 'ok' && r.afterPrivate.every((c) => c === '') && r.afterRename.slice(2).every((c) => c === r.afterRename[0]) && r.sneak !== 'allowed' && r.seasonAtKept
    && (r.ph === 'open' || (r.edit !== 'allowed' && r.fake !== 'allowed'));
  if (!ok) { bad++; console.log('FAIL', r.ph); }
}
process.exit(bad ? 1 : 0);
