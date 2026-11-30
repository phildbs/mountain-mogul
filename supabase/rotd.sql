-- Resort of the day (4.29, Phil, Nov 30): one resort a day, the same for everyone, picked here and kept, so it can
-- follow rules: a public resort played in the last week, with at least 5 lifts and 10 trails, a photo and a creator
-- name, not a sandbox or a guest's, a name the chat filter allows; never the same resort twice in 30 days, nor the same
-- player twice in 14. Staff picks come up three times as often; the 10 busiest resorts a third as often, so others get a
-- turn. Nobody fits: a staff pick, as before. The game pays the owner $500,000 for each day theirs is picked.
-- Phil skips a day's pick from stats.html. Run after schema.sql, stats.sql (featured) and match-chat.sql (match_clean).
-- Additive only: a new table and new functions. Safe to run more than once.

create table if not exists public.rotd (
  id bigint generated always as identity primary key,
  day date not null,                         -- the UTC day it's for
  mountain_id uuid not null,
  owner uuid,
  name text,
  staff boolean not null default false,      -- a staff pick when it was picked
  skipped boolean not null default false,    -- skipped by Phil, or gone private during its day
  created_at timestamptz not null default now()
);
create unique index if not exists rotd_one_a_day on public.rotd (day) where not skipped;
create index if not exists rotd_mountain on public.rotd (mountain_id, day desc);
create index if not exists rotd_owner on public.rotd (owner, day desc);
alter table public.rotd enable row level security;
drop policy if exists "anyone reads the resorts of the day" on public.rotd;
create policy "anyone reads the resorts of the day" on public.rotd for select using (true);
revoke all on public.rotd from anon, authenticated;
grant select on public.rotd to anon, authenticated;

-- Today's resort: the one already picked, or a new pick (the first player to ask each day makes it).
create or replace function public.rotd_today()
returns table (day date, mountain_id uuid)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare d date := (now() at time zone 'utc')::date; r public.rotd; p record;
begin
  select * into r from rotd x where x.day = d and not x.skipped;
  if found and exists (select 1 from mountains m where m.id = r.mountain_id and m.public) then
    return query select r.day, r.mountain_id; return;
  end if;
  if found then update rotd set skipped = true where id = r.id; end if; -- gone private: another today
  select m.id, m.owner, m.summary ->> 'name' as name, (f.mountain_id is not null) as staff into p
  from mountains m left join featured f on f.mountain_id = m.id and f.picked
  where m.public and m.photo is not null and m.updated_at > now() - interval '7 days'
    and not coalesce((m.summary ->> 'sandbox')::boolean, false) and not coalesce((m.summary ->> 'guest')::boolean, false)
    and coalesce(btrim(m.summary ->> 'creator'), '') <> '' and coalesce(btrim(m.summary ->> 'name'), '') <> ''
    and coalesce((m.summary ->> 'lifts')::numeric, 0) >= 5 and coalesce((m.summary ->> 'trails')::numeric, 0) >= 10
    and public.match_clean(m.summary ->> 'name')
    and not exists (select 1 from rotd x where x.mountain_id = m.id and x.day > d - 30)
    and not exists (select 1 from rotd x where x.owner = m.owner and not x.skipped and x.day > d - 14)
  order by -ln(greatest(random(), 1e-9)) -- a weighted draw: weight 3 for a staff pick, a third for the 10 busiest
    / ((case when f.mountain_id is not null then 3 else 1 end)
      * (case when m.id in (select t.id from mountains t where t.public order by coalesce((t.summary ->> 'bestGuests')::numeric, 0) desc limit 10) then 0.3 else 1 end))
  limit 1;
  if p.id is null then -- nobody fits: a staff pick, one not shown for 30 days if there is one
    select m.id, m.owner, m.summary ->> 'name' as name, true as staff into p
    from featured f join mountains m on m.id = f.mountain_id
    where f.picked and m.public and coalesce(btrim(m.summary ->> 'name'), '') <> ''
    order by exists (select 1 from rotd x where x.mountain_id = m.id and x.day > d - 30), random() limit 1;
  end if;
  if p.id is null then return; end if;
  insert into rotd (day, mountain_id, owner, name, staff) values (d, p.id, p.owner, p.name, p.staff) on conflict (day) where not skipped do nothing;
  return query select x.day, x.mountain_id from rotd x where x.day = d and not x.skipped;
end;
$$;
revoke all on function public.rotd_today() from public;
grant execute on function public.rotd_today() to anon, authenticated;

-- The owner's page (stats.html): the last 30 days, and how many resorts could be picked today.
create or replace function public.admin_rotd()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare d date := (now() at time zone 'utc')::date;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'admin_rotd: not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'eligible', (select count(*) from mountains m where m.public and m.photo is not null and m.updated_at > now() - interval '7 days'
      and not coalesce((m.summary ->> 'sandbox')::boolean, false) and not coalesce((m.summary ->> 'guest')::boolean, false)
      and coalesce(btrim(m.summary ->> 'creator'), '') <> '' and coalesce((m.summary ->> 'lifts')::numeric, 0) >= 5 and coalesce((m.summary ->> 'trails')::numeric, 0) >= 10
      and public.match_clean(m.summary ->> 'name')
      and not exists (select 1 from rotd x where x.mountain_id = m.id and x.day > d - 30)
      and not exists (select 1 from rotd x where x.owner = m.owner and not x.skipped and x.day > d - 14)),
    'days', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'day', x.day, 'mountain_id', x.mountain_id, 'name', x.name, 'staff', x.staff, 'skipped', x.skipped,
        'creator', m.summary ->> 'creator', 'public', coalesce(m.public, false)) order by x.day desc, x.id desc)
      from rotd x left join mountains m on m.id = x.mountain_id where x.day > d - 30), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_rotd() from public, anon;
grant execute on function public.admin_rotd() to authenticated;

-- Phil skips today's pick: another is picked straight away (the skipped one doesn't come back for 30 days).
create or replace function public.admin_rotd_skip()
returns uuid language plpgsql security definer set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'admin_rotd_skip: not allowed' using errcode = '42501';
  end if;
  update rotd set skipped = true where day = (now() at time zone 'utc')::date and not skipped;
  return (select t.mountain_id from public.rotd_today() t);
end;
$$;
revoke all on function public.admin_rotd_skip() from public, anon;
grant execute on function public.admin_rotd_skip() to authenticated;
