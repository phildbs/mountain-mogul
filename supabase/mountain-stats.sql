-- The stats page's Mountains tab (Dec 31, 2026): every mountain side by side, and reports marked reviewed on every device.
-- Owner only; players see no change. Additive: one new function, and one more kind of mark allowed. The page works without
-- it, with less on the tab. Safe to run more than once. Run after stats-tabs.sql and shared-mountains-admin.sql.

-- A shared mountain's reports, looked at (kind 'mountain', by its id; ver is how many it had, so another brings it back).
alter table analytics_private.admin_marks drop constraint if exists admin_marks_kind_check;
alter table analytics_private.admin_marks add constraint admin_marks_kind_check check (kind in ('thread', 'error', 'comment', 'mountain'));

-- How each mountain does, sandboxes left out: resorts ever, how many built a lift and how many of those reached a second
-- winter; resorts saved in the last 7 days; and new ones, those 7 days and the 7 before. Custom mountains together are
-- 'c:'; shared ones also one by one (this week, and built). Reads only the short summaries, never whole saves.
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
    s as (select r.mt, count(*) filter (where r.built) built, count(*) filter (where r.updated_at > now() - interval '7 days') week
      from r join public.shared_mountains x on x.id = r.mt group by 1)
  select jsonb_build_object('list', (select coalesce(jsonb_agg(to_jsonb(g) order by g.week desc, g.n desc), '[]') from g),
    'shared', (select coalesce(jsonb_object_agg(s.mt, jsonb_build_object('built', s.built, 'week', s.week)), '{}') from s)));
end;
$$;
revoke all on function public.admin_mountains() from public, anon;
grant execute on function public.admin_mountains() to authenticated;
