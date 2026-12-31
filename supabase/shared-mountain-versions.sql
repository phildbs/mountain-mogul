-- My creations and updates to shared mountains (Phil, Dec 31; ON LIVE since Dec 31, migration shared_mountain_versions): a maker manages the mountains they share, and can share an
-- update to one without starting again from nothing.
--   A mountain's row in shared_mountains stays as its page, for good: its id is the link, and its likes, stars, comments
-- and reports hang on it. Its doc stays the first version, so links, older games and resorts already on it carry on.
-- Later versions go in shared_mountain_versions, each under its own fingerprint, and `cur` names the one that's played now.
-- The page's name, height and picture are the current ones (a doc's own name is part of its fingerprint, so it can't change).
-- Run after shared-mountains.sql, shared-mountains-admin.sql, shared-mountain-photos.sql, shared-mountain-picks.sql,
-- comments.sql, mountain-names-admin.sql and mountain-stats.sql. Additive only: new columns, a new table, new functions; the functions it
-- replaces take and return all they did. Safe to run more than once.

-- 1. The page: a few words from its maker, whether it's off the lists, and when it was renamed and updated.
alter table public.shared_mountains add column if not exists descr text check (descr is null or char_length(descr) between 1 and 200);
alter table public.shared_mountains add column if not exists hidden boolean not null default false;
alter table public.shared_mountains add column if not exists renamed_at timestamptz;
alter table public.shared_mountains add column if not exists updated_at timestamptz;
alter table public.shared_mountains add column if not exists cur text; -- the version played now (null: the first)

-- 2. Versions after the first. Read and written only through the functions below.
create table if not exists public.shared_mountain_versions (
  id text primary key check (id ~ '^c:m[0-9a-z]{14}$'),
  mountain_id text not null references public.shared_mountains (id) on delete cascade,
  n integer not null check (n >= 2),
  doc jsonb not null check (octet_length(doc::text) < 400000),
  vertical integer not null default 0 check (vertical between 0 and 20000),
  note text check (note is null or char_length(note) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (mountain_id, n)
);
alter table public.shared_mountain_versions enable row level security;
revoke all on public.shared_mountain_versions from public, anon, authenticated;

-- The page a version belongs to (a page's own id is its first version).
create or replace function public.shared_mountain_root(pid text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select v.mountain_id from shared_mountain_versions v where v.id = pid), pid);
$$;
revoke all on function public.shared_mountain_root(text) from public, anon, authenticated;

-- The maker's name as it is now if their profile is public, else as it was when they shared.
create or replace function public.shared_mountain_maker(puid uuid, pwas text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select left(btrim(p.name), 24) from profiles p where p.id = puid and p.public and btrim(coalesce(p.name, '')) <> ''), pwas);
$$;
revoke all on function public.shared_mountain_maker(uuid, text) from public, anon, authenticated;

-- Checks a document from the editor, as share_mountain does.
create or replace function public.shared_mountain_check(pid text, pdoc jsonb)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(pid, '') !~ '^c:m[0-9a-z]{14}$' or jsonb_typeof(pdoc) is distinct from 'object' or pdoc ->> 'v' is distinct from '1' or coalesce(pdoc ->> 'h', '') = ''
    or char_length(btrim(coalesce(pdoc ->> 'name', ''))) not between 1 and 28 or octet_length(pdoc::text) >= 400000 then
    raise exception 'bad_mountain' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.shared_mountain_check(text, jsonb) from public, anon, authenticated;

-- 3. Opens a mountain by its page's id or any version's: the page, its totals, every version, and the current ground.
create or replace function public.open_mountain(pid text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'owner', m.owner, 'creator', shared_mountain_maker(m.owner, m.creator), 'name', m.name, 'descr', m.descr,
    'vertical', m.vertical, 'allow_copy', m.allow_copy, 'hidden', m.hidden, 'created_at', m.created_at, 'updated_at', m.updated_at,
    'cur', coalesce(v.id, m.id), 'n', coalesce(v.n, 1), 'doc', coalesce(v.doc, m.doc),
    'versions', (select jsonb_agg(jsonb_build_object('id', x.id, 'n', x.n, 'note', x.note, 'created_at', x.created_at) order by x.n desc) from (
      select m.id, 1 as n, null::text as note, m.created_at union all
      select w.id, w.n, w.note, w.created_at from shared_mountain_versions w where w.mountain_id = m.id) x),
    'likes', (select count(*) from shared_mountain_likes l where l.mountain_id = m.id),
    'ratings', (select count(*) from shared_mountain_ratings r where r.mountain_id = m.id),
    'rating', (select round(avg(r.stars), 1) from shared_mountain_ratings r where r.mountain_id = m.id),
    'resorts', (select count(*) from mountains r where r.summary ->> 'mt' in (
      select m.id union all select w.id from shared_mountain_versions w where w.mountain_id = m.id)))
  from shared_mountains m left join shared_mountain_versions v on v.id = m.cur and v.mountain_id = m.id
  where m.id = shared_mountain_root(pid);
$$;
revoke all on function public.open_mountain(text) from public;
grant execute on function public.open_mountain(text) to anon, authenticated;

-- 4. My creations: the signed-in maker's mountains with their totals, hidden ones too, newest first (no ground).
create or replace function public.my_mountains()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(t) order by t.created_at desc), '[]'::jsonb) from (
    select m.id, m.name, m.descr, m.vertical, m.allow_copy, m.hidden, m.created_at, m.renamed_at, m.updated_at,
      coalesce(v.id, m.id) cur, coalesce(v.n, 1) n, coalesce(v.doc, m.doc) ->> 'name' cur_name, coalesce((m.doc ->> 'size')::int, 0) size,
      (select count(*) from shared_mountain_versions w where w.mountain_id = m.id)::int + 1 versions,
      (select count(*) from shared_mountain_likes l where l.mountain_id = m.id)::int likes,
      (select count(*) from shared_mountain_ratings r where r.mountain_id = m.id)::int ratings,
      (select round(avg(r.stars), 1) from shared_mountain_ratings r where r.mountain_id = m.id) rating,
      x.resorts, x.players
    from shared_mountains m
    left join shared_mountain_versions v on v.id = m.cur and v.mountain_id = m.id
    left join lateral (select count(*)::int resorts, count(distinct r.owner) filter (where r.owner <> m.owner)::int players from mountains r
      where r.summary ->> 'mt' in (select m.id union all select w.id from shared_mountain_versions w where w.mountain_id = m.id)) x on true
    where m.owner = auth.uid()) t;
$$;
revoke all on function public.my_mountains() from public, anon;
grant execute on function public.my_mountains() to authenticated;

-- 5. Saves the maker's changes to a page, all or nothing (a null leaves that part as it is; '' clears the words).
-- One new name a week, so a mountain players know doesn't keep changing under them.
create or replace function public.edit_mountain(pid text, pname text default null, pdescr text default null, phidden boolean default null, pallow boolean default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.shared_mountains;
  n text := nullif(btrim(regexp_replace(regexp_replace(coalesce(pname, ''), '[<>&"'']', '', 'g'), '\s+', ' ', 'g')), '');
  d text := nullif(btrim(regexp_replace(coalesce(pdescr, ''), '\s+', ' ', 'g')), '');
begin
  select * into m from shared_mountains where id = pid and owner = auth.uid() for update;
  if not found then raise exception 'not_yours' using errcode = '42501'; end if;
  if n is not null and n <> m.name then
    if char_length(n) > 28 then raise exception 'bad_name' using errcode = '22023'; end if;
    if m.renamed_at > now() - interval '7 days' then raise exception 'rename_wait' using errcode = 'P0001'; end if;
    if not public.match_clean(n) then raise exception 'name_not_allowed' using errcode = '22023'; end if;
    m.name := n; m.renamed_at := now();
  end if;
  if pdescr is not null then
    if char_length(coalesce(d, '')) > 200 then raise exception 'bad_descr' using errcode = '22023'; end if;
    if d is not null and d is distinct from m.descr and not public.match_clean(d) then raise exception 'descr_not_allowed' using errcode = '22023'; end if;
    m.descr := d;
  end if;
  update shared_mountains set name = m.name, renamed_at = m.renamed_at, descr = m.descr, hidden = coalesce(phidden, hidden), allow_copy = coalesce(pallow, allow_copy)
    where id = pid;
  return jsonb_build_object('id', pid, 'name', m.name, 'descr', m.descr, 'renamed_at', m.renamed_at, 'hidden', coalesce(phidden, m.hidden), 'allow_copy', coalesce(pallow, m.allow_copy));
end;
$$;
revoke all on function public.edit_mountain(text, text, text, boolean, boolean) from public, anon;
grant execute on function public.edit_mountain(text, text, text, boolean, boolean) to authenticated;

-- 6. Shares an update: the ground, road, weather and all become the version new resorts start on. The same map size, one
-- a day, 40 at most. Sharing a version it already has goes back to that one.
create or replace function public.update_mountain(proot text, pid text, pdoc jsonb, pvertical integer, pnote text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.shared_mountains;
  k integer;
  t text := nullif(btrim(regexp_replace(coalesce(pnote, ''), '\s+', ' ', 'g')), '');
  has text;
begin
  select * into m from shared_mountains where id = proot and owner = auth.uid() for update;
  if not found then raise exception 'not_yours' using errcode = '42501'; end if;
  perform shared_mountain_check(pid, pdoc);
  if coalesce(pdoc ->> 'size', '0') <> coalesce(m.doc ->> 'size', '0') then raise exception 'other_size' using errcode = '22023'; end if;
  if char_length(coalesce(t, '')) > 120 then raise exception 'bad_note' using errcode = '22023'; end if;
  if not public.match_clean(pdoc ->> 'name') or (t is not null and not public.match_clean(t)) then raise exception 'note_not_allowed' using errcode = '22023'; end if;
  if pid = coalesce(m.cur, m.id) then raise exception 'no_change' using errcode = '22023'; end if;
  if m.updated_at > now() - interval '1 day' then raise exception 'update_wait' using errcode = 'P0001'; end if;
  if pid = m.id then k := 1;
  else
    if exists (select 1 from shared_mountains where id = pid) then raise exception 'shared_already' using errcode = '22023'; end if;
    select mountain_id, n into has, k from shared_mountain_versions where id = pid;
    if has is not null and has <> m.id then raise exception 'shared_already' using errcode = '22023'; end if;
    if has is null then
      select coalesce(max(n), 1) + 1 into k from shared_mountain_versions where mountain_id = m.id;
      if k > 40 then raise exception 'version_limit' using errcode = 'P0001'; end if;
      insert into shared_mountain_versions (id, mountain_id, n, doc, vertical, note) values (pid, m.id, k, pdoc, greatest(0, least(20000, coalesce(pvertical, 0))), t);
    end if;
  end if;
  update shared_mountains set cur = nullif(pid, id), updated_at = now(), vertical = greatest(0, least(20000, coalesce(pvertical, 0))),
    creator = coalesce((select left(btrim(p.name), 24) from profiles p where p.id = m.owner and btrim(coalesce(p.name, '')) <> ''), creator) where id = m.id;
  return jsonb_build_object('id', m.id, 'cur', pid, 'n', k);
end;
$$;
revoke all on function public.update_mountain(text, text, jsonb, integer, text) from public, anon;
grant execute on function public.update_mountain(text, text, jsonb, integer, text) to authenticated;

-- 7. What's become of the mountains some resorts are on: each one's page, its name now, its version and the current one.
create or replace function public.mountain_news(pids text[])
returns table (id text, root text, name text, n integer, cur_n integer)
language sql stable security definer set search_path = public as $$
  select a.id, m.id, m.name, coalesce(v.n, 1), coalesce(c.n, 1)
  from (select distinct unnest(pids[1:50]) id) a
  left join shared_mountain_versions v on v.id = a.id
  join shared_mountains m on m.id = coalesce(v.mountain_id, a.id)
  left join shared_mountain_versions c on c.id = m.cur and c.mountain_id = m.id;
$$;
revoke all on function public.mountain_news(text[]) from public;
grant execute on function public.mountain_news(text[]) to anon, authenticated;

-- 8. share_mountain as it was, but a version of a mountain already shared can't be shared again as another one.
create or replace function public.share_mountain(pid text, pdoc jsonb, pvertical integer, pallow boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  n text;
  mine public.shared_mountains;
begin
  if uid is null or not public.is_profile_user(uid) then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  select btrim(name) into n from profiles where id = uid;
  if coalesce(n, '') = '' then raise exception 'name_needed' using errcode = '22023'; end if;
  perform shared_mountain_check(pid, pdoc);
  if not public.match_clean(pdoc ->> 'name') then raise exception 'name_not_allowed' using errcode = '22023'; end if;
  select * into mine from shared_mountains where id = pid;
  if found then
    if mine.owner <> uid then raise exception 'shared_by_another' using errcode = '42501'; end if;
    update shared_mountains set allow_copy = coalesce(pallow, true) where id = pid;
  else
    if exists (select 1 from shared_mountain_versions where id = pid) then raise exception 'shared_already' using errcode = '22023'; end if;
    if (select count(*) from shared_mountains where owner = uid) >= 30 then raise exception 'share_limit' using errcode = 'P0001'; end if;
    insert into shared_mountains (id, owner, creator, name, doc, vertical, allow_copy)
    values (pid, uid, left(n, 24), btrim(pdoc ->> 'name'), pdoc, greatest(0, least(20000, coalesce(pvertical, 0))), coalesce(pallow, true));
  end if;
  return jsonb_build_object('id', pid, 'creator', left(n, 24), 'allow_copy', coalesce(pallow, true));
end;
$$;
revoke all on function public.share_mountain(text, jsonb, integer, boolean) from public, anon;
grant execute on function public.share_mountain(text, jsonb, integer, boolean) to authenticated;

-- 9. The lists: resorts on any version count for the mountain, hidden ones are left out, and makers go by their name now.
create or replace function public.shared_mountain_list(psort text default 'new', psearch text default '', plimit integer default 60, poffset integer default 0)
returns table (id text, owner uuid, creator text, name text, vertical integer, allow_copy boolean, created_at timestamptz,
  likes integer, rating numeric, ratings integer, resorts integer)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.owner, w.name, m.name, m.vertical, m.allow_copy, m.created_at,
    coalesce(l.n, 0)::integer, round(r.avg, 1), coalesce(r.n, 0)::integer, coalesce(x.n, 0)::integer
  from shared_mountains m
  cross join lateral (select shared_mountain_maker(m.owner, m.creator) as name) w
  left join (select mountain_id, count(*) n from shared_mountain_likes group by 1) l on l.mountain_id = m.id
  left join (select mountain_id, count(*) n, avg(stars) avg, sum(stars) total from shared_mountain_ratings group by 1) r on r.mountain_id = m.id
  left join (select coalesce(v.mountain_id, g.mt) mt, sum(g.n) n from (select summary ->> 'mt' mt, count(*) n from mountains where summary ->> 'mt' like 'c:m%' group by 1) g
    left join shared_mountain_versions v on v.id = g.mt group by 1) x on x.mt = m.id
  where not m.hidden and (coalesce(psearch, '') = '' or m.name ilike '%' || replace(replace(replace(psearch, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    or w.name ilike '%' || replace(replace(replace(psearch, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  order by
    case when psort = 'likes' then coalesce(l.n, 0) when psort = 'resorts' then coalesce(x.n, 0) else 0 end desc,
    case when psort = 'rating' then (coalesce(r.total, 0) + 6.0) / (coalesce(r.n, 0) + 2) else 0 end desc,
    m.created_at desc
  limit least(greatest(coalesce(plimit, 60), 1), 60) offset greatest(coalesce(poffset, 0), 0);
$$;
revoke all on function public.shared_mountain_list(text, text, integer, integer) from public;
grant execute on function public.shared_mountain_list(text, text, integer, integer) to anon, authenticated;

create or replace function public.shared_mountain_picks(pmin integer default 10, plimit integer default 12)
returns table (id text, owner uuid, creator text, name text, vertical integer, created_at timestamptz,
  players integer, resorts integer, likes integer, rating numeric, ratings integer, scenario boolean)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.owner, shared_mountain_maker(m.owner, m.creator), m.name, m.vertical, m.created_at,
    coalesce(x.players, 0)::integer, coalesce(x.n, 0)::integer, coalesce(l.n, 0)::integer, round(r.avg, 1), coalesce(r.n, 0)::integer,
    (coalesce(c.doc, m.doc) ? 'scn')
  from shared_mountains m
  left join shared_mountain_versions c on c.id = m.cur and c.mountain_id = m.id
  left join (select s.id mt, count(*) n, count(distinct m2.owner) players from mountains m2
    left join shared_mountain_versions v on v.id = m2.summary ->> 'mt'
    join shared_mountains s on s.id = coalesce(v.mountain_id, m2.summary ->> 'mt')
    where m2.summary ->> 'mt' like 'c:m%' and m2.owner <> s.owner group by 1) x on x.mt = m.id
  left join (select mountain_id, count(*) n from shared_mountain_likes group by 1) l on l.mountain_id = m.id
  left join (select mountain_id, count(*) n, avg(stars) avg from shared_mountain_ratings group by 1) r on r.mountain_id = m.id
  where not m.hidden and coalesce(x.players, 0) >= greatest(coalesce(pmin, 10), 1)
    and (select count(*) from shared_mountain_reports p where p.mountain_id = m.id) < 3
  order by coalesce(x.players, 0) desc, m.created_at desc
  limit least(greatest(coalesce(plimit, 12), 1), 30);
$$;
revoke all on function public.shared_mountain_picks(integer, integer) from public;
grant execute on function public.shared_mountain_picks(integer, integer) to anon, authenticated;

-- 10. The owner's page: resorts on any version count, and each mountain says its words, version and whether it's hidden.
create or replace function public.admin_shared_mountains()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'admin_shared_mountains: not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'totals', jsonb_build_object(
      'shared', (select count(*) from shared_mountains),
      'makers', (select count(distinct owner) from shared_mountains),
      'shared_7d', (select count(*) from shared_mountains where created_at > now() - interval '7 days'),
      'likes', (select count(*) from shared_mountain_likes),
      'ratings', (select count(*) from shared_mountain_ratings),
      'stars', (select round(avg(stars), 1) from shared_mountain_ratings),
      'hand_resorts', (select count(*) from mountains where summary ->> 'mt' like 'c:m%'),
      'hand_resorts_built', (select count(*) from mountains where summary ->> 'mt' like 'c:m%' and coalesce((summary ->> 'lifts')::int, 0) > 0),
      'shared_resorts', (select count(*) from mountains x where x.summary ->> 'mt' in (select id from shared_mountains union all select id from shared_mountain_versions)),
      'updates', (select count(*) from shared_mountain_versions),
      'reports', (select count(*) from shared_mountain_reports)),
    'mountains', coalesce((select jsonb_agg(row_to_json(t) order by t.reports desc, t.created_at desc) from (
      select m.id, m.name, m.creator, m.owner, m.created_at, m.vertical, m.allow_copy, m.descr, m.hidden, m.updated_at,
        (select count(*) from shared_mountain_versions w where w.mountain_id = m.id) + 1 versions,
        (select count(*) from shared_mountain_likes l where l.mountain_id = m.id) likes,
        (select count(*) from shared_mountain_ratings r where r.mountain_id = m.id) ratings,
        (select round(avg(stars), 1) from shared_mountain_ratings r where r.mountain_id = m.id) rating,
        (select count(*) from mountains x where x.summary ->> 'mt' in (select m.id union all select w.id from shared_mountain_versions w where w.mountain_id = m.id)) resorts,
        (select count(*) from shared_mountain_reports p where p.mountain_id = m.id) reports,
        (select jsonb_agg(p.reason order by p.created_at desc) from shared_mountain_reports p where p.mountain_id = m.id and coalesce(p.reason, '') <> '') reasons
      from shared_mountains m) t), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_shared_mountains() from public, anon;
grant execute on function public.admin_shared_mountains() to authenticated;

create or replace function public.admin_mountain_names()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'admin_mountain_names: not allowed' using errcode = '42501';
  end if;
  -- the 40 most-played by name (reading one save each: reading every save took 6 s), plus totals for the rest
  return jsonb_build_object(
    'total', (select count(*) from mountains where summary ->> 'mt' like 'c:%' and coalesce((summary ->> 'lifts')::int, 0) > 0),
    'kinds', (select count(distinct coalesce(v.mountain_id, summary ->> 'mt')) from mountains left join shared_mountain_versions v on v.id = summary ->> 'mt'
      where summary ->> 'mt' like 'c:%' and coalesce((summary ->> 'lifts')::int, 0) > 0),
    'top', coalesce((select jsonb_agg(t order by t.n desc) from (
      select c.mt, c.n, s.id is not null as shared,
        coalesce(s.name, (select y.save -> 'map' ->> 'name' from mountains y where y.summary ->> 'mt' = c.mt and y.save -> 'map' ->> 'name' is not null limit 1)) as name
      from (select coalesce(v.mountain_id, summary ->> 'mt') as mt, count(*) as n from mountains left join shared_mountain_versions v on v.id = summary ->> 'mt'
            where summary ->> 'mt' like 'c:%' and coalesce((summary ->> 'lifts')::int, 0) > 0 group by 1 order by 2 desc limit 40) c
      left join shared_mountains s on s.id = c.mt) t), '[]'::jsonb));
end;
$$;

-- 11. The stats page's Mountains tab (mountain-stats.sql), as it was, with resorts on any version counted for their mountain.
create or replace function public.admin_mountains()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics_private.owner_only();
  return (with r as (
      select coalesce(m.summary ->> 'mt', '') mt, m.updated_at, m.created_at,
        case when jsonb_typeof(m.summary -> 'lifts') = 'number' then (m.summary ->> 'lifts')::numeric > 0 else false end built,
        case when jsonb_typeof(m.summary -> 'season') = 'number' then (m.summary ->> 'season')::numeric >= 2 else false end as second
      from public.mountains m where m.summary ->> 'sandbox' is distinct from 'true'),
    g as (select case when r.mt like 'c:%' then 'c:' else r.mt end mt, count(*) n, count(*) filter (where r.built) built, count(*) filter (where r.built and r.second) as second,
        count(*) filter (where r.updated_at > now() - interval '7 days') week, count(*) filter (where r.created_at > now() - interval '7 days') new,
        count(*) filter (where r.created_at > now() - interval '14 days' and r.created_at <= now() - interval '7 days') prev from r group by 1),
    s as (select x.id mt, count(*) filter (where r.built) built, count(*) filter (where r.updated_at > now() - interval '7 days') week
      from r left join public.shared_mountain_versions v on v.id = r.mt join public.shared_mountains x on x.id = coalesce(v.mountain_id, r.mt) group by 1)
  select jsonb_build_object('list', (select coalesce(jsonb_agg(to_jsonb(g) order by g.week desc, g.n desc), '[]') from g),
    'shared', (select coalesce(jsonb_object_agg(s.mt, jsonb_build_object('built', s.built, 'week', s.week)), '{}') from s)));
end;
$$;
revoke all on function public.admin_mountains() from public, anon;
grant execute on function public.admin_mountains() to authenticated;
