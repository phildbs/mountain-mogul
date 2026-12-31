-- The stats page's other tabs, and tools for the owner (Dec 31, 2026). ON LIVE since Dec 31 (migration stats_tabs). Owner only; players see no change.
-- Additive: one new private table and new functions; nothing that exists is changed. Safe to run more than once. The page
-- works without it, tab by tab, as it did before. Run after events.sql, errors.sql, forum.sql, retention.sql, seasons.sql.

create schema if not exists analytics_private;

-- Only the owner, signed in: every function here asks first.
create or replace function analytics_private.owner_only()
returns void language plpgsql stable set search_path = ''
as $$
begin
  if auth.uid() is null or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;
revoke all on function analytics_private.owner_only() from public, anon, authenticated;

-- ---------- Done marks ----------
-- What the owner has dealt with, the same on every device: a forum thread that needs no reply (kind 'thread', by its id), an
-- error that's fixed ('error', by its message; `ver` is the live version at the time), or a reported comment that's fine
-- ('comment', by its id; `ver` is how many reports it had, so another one brings it back).
create table if not exists analytics_private.admin_marks (
  kind text not null check (kind in ('thread', 'error', 'comment')),
  key text not null check (char_length(key) between 1 and 500),
  ver text check (ver is null or ver ~ '^[0-9]+(\.[0-9]+){0,3}$'),
  at timestamptz not null default now(),
  primary key (kind, key)
);
alter table analytics_private.admin_marks enable row level security;
revoke all on analytics_private.admin_marks from public, anon, authenticated;

create or replace function public.admin_mark(pkind text, pkey text, pon boolean, pver text default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform analytics_private.owner_only();
  if pon then insert into analytics_private.admin_marks as a (kind, key, ver) values (pkind, pkey, pver) on conflict (kind, key) do update set at = now(), ver = excluded.ver;
  else delete from analytics_private.admin_marks a where a.kind = pkind and a.key = pkey; end if;
  return pon;
end;
$$;
revoke all on function public.admin_mark(text, text, boolean, text) from public, anon;
grant execute on function public.admin_mark(text, text, boolean, text) to authenticated;

create or replace function public.admin_marks(pkind text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics_private.owner_only();
  return (select coalesce(jsonb_object_agg(a.key, coalesce(a.ver, '')), '{}') from analytics_private.admin_marks a where a.kind = pkind);
end;
$$;
revoke all on function public.admin_marks(text) from public, anon;
grant execute on function public.admin_marks(text) to authenticated;

-- ---------- This week's saves, a part at a time ----------
-- admin_event_saves opened every save of the week in one go: 5.2 seconds on average by Dec 31 and 7.8 at worst, with a
-- limit of 8. This reads one part in `pparts` (about a second for one in eight) and the page adds the parts up. Each
-- save is unpacked once, so it also counts which lifts and buildings a resort has, at no extra cost.
create or replace function public.admin_saves_part(ppart int, pparts int)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics_private.owner_only();
  return (with m as materialized (
    select x.clock -> 'eventsHeld' -> 'types' held, x.clock -> 'events' evs, x.clock -> 'event' ev1, x.clock -> 'traditions' trad,
      jsonb_path_query_array(x.world, '$.lifts[*].type') lt, jsonb_path_query_array(x.world, '$.buildings[*].type') bt
    from public.mountains mt cross join lateral (select r.clock, r.world from jsonb_to_record(case when jsonb_typeof(mt.save) = 'object' then mt.save else '{}' end) r(clock jsonb, world jsonb) offset 0) x
    where mt.updated_at > now() - interval '7 days' and (hashtext(mt.id::text) & 2147483647) % greatest(1, least(coalesce(pparts, 8), 64)) = ppart
      and coalesce(x.clock ->> 'sandbox', 'false') <> 'true'),
  held as (select t from m, jsonb_array_elements_text(case when jsonb_typeof(m.held) = 'array' then m.held else '[]' end) t),
  ahead as (select e ->> 'type' type, coalesce(e ->> 'size', '1') size from m,
    jsonb_array_elements(case when jsonb_typeof(m.evs) = 'array' then m.evs when jsonb_typeof(m.ev1) = 'object' then jsonb_build_array(m.ev1) else '[]' end) e),
  trad as (select t.key type, case when jsonb_typeof(t.value -> 'n') = 'number' then (t.value ->> 'n')::numeric else 0 end n from m, jsonb_each(case when jsonb_typeof(m.trad) = 'object' then m.trad else '{}' end) t)
  select jsonb_build_object(
    'resorts', (select count(*) from m), 'built', (select count(*) from m where jsonb_array_length(m.lt) > 0),
    'held', (select count(*) from m where jsonb_typeof(m.held) = 'array' and jsonb_array_length(m.held) > 0),
    'types', (select coalesce(jsonb_object_agg(z.t, z.n), '{}') from (select t, count(*) n from held where t is not null group by t) z),
    'ahead', (select coalesce(jsonb_object_agg(z.k, z.n), '{}') from (select type || ':' || size k, count(*) n from ahead where type is not null group by 1) z),
    'trad', (select coalesce(jsonb_object_agg(z.type, jsonb_build_array(z.n1, z.n3)), '{}') from (select type, count(*) filter (where n >= 1) n1, count(*) filter (where n >= 3) n3 from trad group by type) z),
    'lifts', (select coalesce(jsonb_object_agg(z.t, z.n), '{}') from (select u.t, count(*) n from m, lateral (select distinct t from jsonb_array_elements_text(m.lt) t) u where u.t is not null group by u.t) z),
    'buildings', (select coalesce(jsonb_object_agg(z.t, z.n), '{}') from (select u.t, count(*) n from m, lateral (select distinct t from jsonb_array_elements_text(m.bt) t) u where u.t is not null and jsonb_array_length(m.lt) > 0 group by u.t) z)));
end;
$$;
revoke all on function public.admin_saves_part(int, int) from public, anon;
grant execute on function public.admin_saves_part(int, int) to authenticated;

-- ---------- Errors, one row for each ----------
-- admin_errors lists version and message pairs, the newest 40: on Dec 31 that was 40 of 310, back to the morning before.
-- There were only 40 messages. `fixed`: marked, and not seen since on a newer version than the one it was marked on.
create or replace function public.admin_error_list(pdays int default 14)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare d int := greatest(1, least(coalesce(pdays, 14), 60)); t0 date := (now() at time zone 'UTC')::date - (d - 1);
begin
  perform analytics_private.owner_only();
  return (with e as (select r.*, (r.created_at at time zone 'UTC')::date as day, case when r.version ~ '^[0-9]{1,5}(\.[0-9]{1,5})*$' then string_to_array(r.version, '.')::int[] else '{0}' end as va
      from public.errors r where r.created_at >= t0 at time zone 'UTC'),
    days as (select g::date as day from generate_series(t0, (now() at time zone 'UTC')::date, interval '1 day') g)
  select jsonb_build_object('days', d,
    'list', (select coalesce(jsonb_agg(to_jsonb(z) order by z.players desc, z.n desc), '[]') from (
      select e.message, count(*) n, count(distinct e.user_id) players, min(e.created_at) first_seen, max(e.created_at) last_seen,
        count(*) filter (where e.created_at > now() - interval '24 hours') n_24h, count(distinct e.version) versions,
        (array_agg(e.version order by e.va desc))[1] newest, (array_agg(e.version order by e.va))[1] oldest,
        (array_agg(e.source order by e.created_at desc))[1] source, (array_agg(e.device order by e.created_at desc))[1] device, (array_agg(e.version order by e.created_at desc))[1] last_version,
        (select jsonb_agg((select count(*) from e x where x.message = e.message and x.day = days.day) order by days.day) from days) by_day,
        max(k.ver) marked_ver, max(k.at) marked_at,
        max(k.at) is not null and not coalesce(bool_or(e.created_at > k.at and e.va > string_to_array(coalesce(k.ver, '0'), '.')::int[]), false) fixed
      from e left join analytics_private.admin_marks k on k.kind = 'error' and k.key = e.message
      group by e.message order by count(distinct e.user_id) desc, count(*) desc limit 150) z),
    'per_day', (select jsonb_agg(jsonb_build_object('day', days.day, 'hit', (select count(distinct e.user_id) from e where e.day = days.day),
      'active', (select count(*) from analytics_private.player_days p where p.day = days.day)) order by days.day) from days)));
end;
$$;
revoke all on function public.admin_error_list(int) from public, anon;
grant execute on function public.admin_error_list(int) to authenticated;

-- ---------- The forum: who's waiting for a reply ----------
-- A thread waits when a player posted last (or it's theirs and has no reply from the owner), until the owner replies or
-- marks it. `never`: no reply from the owner at all.
create or replace function public.admin_forum()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics_private.owner_only();
  return (with posts as (
      select t.id thread, t.created_at at, t.dev, t.name, t.body from public.forum_threads t where not t.hidden
      union all select r.thread_id, r.created_at, r.dev, r.name, r.body from public.forum_replies r join public.forum_threads t on t.id = r.thread_id where not r.hidden and not t.hidden),
    s as (select thread, max(at) filter (where dev) as mine, max(at) filter (where not dev) as theirs from posts group by thread),
    w as (select t.id, t.cat, t.title, t.status, t.votes, t.replies, s.theirs at, s.mine is null never, p.name, left(p.body, 220) body
      from s join public.forum_threads t on t.id = s.thread
      join lateral (select x.name, x.body from posts x where x.thread = s.thread and not x.dev order by x.at desc limit 1) p on true
      left join analytics_private.admin_marks k on k.kind = 'thread' and k.key = t.id::text
      where not t.locked and s.theirs is not null and s.theirs > coalesce(s.mine, '-infinity') and s.theirs > coalesce(k.at, '-infinity'))
  select jsonb_build_object(
    'threads', (select count(*) from public.forum_threads t where not t.hidden),
    'posts_7d', (select count(*) from posts where at > now() - interval '7 days' and not dev), 'posts_prev', (select count(*) from posts where at <= now() - interval '7 days' and at > now() - interval '14 days' and not dev),
    'people_7d', (select count(distinct name) from posts where at > now() - interval '7 days' and not dev),
    'reports', (select count(*) from (select distinct r.kind, r.target from public.forum_reports r) q),
    'waiting', (select coalesce(jsonb_agg(to_jsonb(w) order by w.never desc, w.at desc), '[]') from w)));
end;
$$;
revoke all on function public.admin_forum() from public, anon;
grant execute on function public.admin_forum() to authenticated;

-- ---------- Resorts: every one, sorted here ----------
-- The page used to get the 300 played last and sort those, so "All" by best day could miss the biggest resorts, and even
-- "Last 48 hours" had 311. pq looks for a resort, player or creator name.
create or replace function public.admin_resorts(psort text default 'best_guests', pdesc boolean default true, phours int default null, pq text default null, plim int default 15)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare q text := nullif(trim(coalesce(pq, '')), '');
begin
  perform analytics_private.owner_only();
  if q is not null then q := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%'; end if;
  return (with r as (
      select m.id, m.owner, m.public, m.season, m.updated_at, m.summary s, p.name player, w.g
      from public.mountains m left join public.profiles p on p.id = m.owner
      cross join lateral (select regexp_match(m.summary ->> 'when', '^(Summer after )?\w+ (\d{1,6})(?:\D+(\w{3}) (\d{1,2}))?') g) w
      where case when jsonb_typeof(m.summary -> 'lifts') = 'number' then (m.summary ->> 'lifts')::numeric > 0 else false end and (phours is null or m.updated_at > now() - make_interval(hours => phours))
        and (q is null or m.summary ->> 'name' ilike q or p.name ilike q or m.summary ->> 'creator' ilike q)),
    k as (select r.*, case psort when 'name' then lower(coalesce(r.s ->> 'name', '')) when 'mt' then coalesce(r.s ->> 'mt', '') end as kt,
      case psort when 'updated_at' then extract(epoch from r.updated_at)::numeric
        when 'featured' then (select count(*) from public.featured f where f.mountain_id = r.id and f.picked)
        when 'when' then case when r.g is null then 0 when r.g[1] is not null then r.g[2]::numeric * 1000 + 500 + coalesce(array_position('{May,Jun,Jul,Aug,Sep,Oct,Nov}'::text[], r.g[3]) * 40 + r.g[4]::int, 0)
          else r.g[2]::numeric * 1000 + coalesce(array_position('{Sep,Oct,Nov,Dec,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug}'::text[], r.g[3]) * 40 + r.g[4]::int, 0) end
        when 'name' then null when 'mt' then null
        else (select case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric end from (select r.s -> (case psort when 'lifts' then 'lifts' when 'trails' then 'trails' when 'cash' then 'cash' else 'bestGuests' end) v) z) end as kn from r),
    top as (select k.*, row_number() over (order by case when pdesc then k.kt end desc, case when not pdesc then k.kt end asc, case when pdesc then k.kn end desc nulls last, case when not pdesc then k.kn end asc nulls last, k.updated_at desc) i from k)
  select jsonb_build_object('total', (select count(*) from r), 'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'public', t.public, 'season', t.season, 'player', t.player, 'creator', t.s ->> 'creator', 'name', t.s ->> 'name', 'mt', t.s ->> 'mt', 'when', t.s ->> 'when',
      'lifts', t.s -> 'lifts', 'trails', t.s -> 'trails', 'best_guests', t.s -> 'bestGuests', 'cash', t.s -> 'cash', 'updated_at', t.updated_at,
      'featured', exists (select 1 from public.featured f where f.mountain_id = t.id and f.picked)) order by t.i), '[]') from top t where t.i <= greatest(1, least(coalesce(plim, 15), 500)))));
end;
$$;
revoke all on function public.admin_resorts(text, boolean, int, text, int) from public, anon;
grant execute on function public.admin_resorts(text, boolean, int, text, int) to authenticated;

-- ---------- This week against last ----------
-- The last seven full days (UTC) and the seven before. Came back: players who started, and saved again the next day; its
-- weeks are a day earlier, so that next day is over for everyone. Each is [this week, the week before].
create or replace function public.admin_week()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare t date := (now() at time zone 'UTC')::date;
begin
  perform analytics_private.owner_only();
  return (with w as (select * from (values (0, t - 7, t - 1), (1, t - 14, t - 8)) z(i, a, b)),
    u as (select id, (created_at at time zone 'UTC')::date d from auth.users where created_at > now() - interval '17 days')
  select jsonb_build_object(
    'since', (select (r.installed_at at time zone 'UTC')::date + 1 from analytics_private.retention_start r where r.id),
    'new', (select jsonb_agg((select count(*) from u where u.d between w.a and w.b) order by w.i) from w),
    'players', (select jsonb_agg((select count(distinct p.player) from analytics_private.player_days p where p.day between w.a and w.b) order by w.i) from w),
    'started', (select jsonb_agg((select count(*) from u where u.d between w.a - 1 and w.b - 1) order by w.i) from w),
    'back', (select jsonb_agg((select count(*) from u join analytics_private.player_days p on p.player = u.id and p.day = u.d + 1 where u.d between w.a - 1 and w.b - 1) order by w.i) from w),
    'errors', (select jsonb_agg((select count(distinct e.user_id) from public.errors e where (e.created_at at time zone 'UTC')::date between w.a and w.b) order by w.i) from w)));
end;
$$;
revoke all on function public.admin_week() from public, anon;
grant execute on function public.admin_week() to authenticated;

-- ---------- Speed and space ----------
-- How big the database is, and the slowest database calls the game and this page make, so one that nears the 8 second
-- limit shows up before it breaks. Times are from Postgres's own counts since they were last reset.
create or replace function public.admin_speed()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics_private.owner_only();
  return jsonb_build_object('bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'tables', (select jsonb_agg(to_jsonb(z)) from (select c.relname as name, pg_catalog.pg_total_relation_size(c.oid) as bytes from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public', 'auth', 'analytics_private') order by 2 desc limit 5) z),
    'since', (select i.stats_reset from extensions.pg_stat_statements_info i),
    'calls', (select coalesce(jsonb_agg(to_jsonb(z)), '[]') from (
      select substring(s.query from '"public"\."([a-z_]+)"') as name, case when s.query like '%INSERT INTO "public"%' then 'save' when s.query like '%UPDATE "public"%' then 'change' when s.query like '%pgrst_call%' then 'call' else 'read' end as kind,
        sum(s.calls) as calls, round((sum(s.total_exec_time) / sum(s.calls))::numeric) as mean, round(max(s.max_exec_time)::numeric) as worst, round(sum(s.total_exec_time)::numeric / 1000) as total
      from extensions.pg_stat_statements s where s.query like '%pgrst%' and s.query like '%"public".%' group by 1, 2) z where z.calls >= 5 and z.name is not null and (z.mean >= 40 or z.worst >= 1000 or z.total >= 300)));
end;
$$;
revoke all on function public.admin_speed() from public, anon;
grant execute on function public.admin_speed() to authenticated;
