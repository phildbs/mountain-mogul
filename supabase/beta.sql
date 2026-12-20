-- The Android beta card on the title screen (4.80.0), for the stats page. The game notes the first time each day a
-- player sees the card, opens it, taps each of its three steps or hides it, and whether that was on an Android
-- device or a computer. Guests count too. One row per player, day and step; no personal data. Additive only. Safe to run again.
begin;
create schema if not exists analytics_private;
revoke all on schema analytics_private from public, anon, authenticated;
create table if not exists analytics_private.beta_taps (
  player uuid not null references auth.users(id) on delete cascade,
  day date not null,
  step text not null check (step in ('seen', 'card', 'group', 'optin', 'install', 'hide')),
  device text not null check (device in ('android', 'desktop')),
  primary key (player, day, step)
);
alter table analytics_private.beta_taps enable row level security;
create index if not exists beta_taps_day on analytics_private.beta_taps(day);

create or replace function public.record_beta_tap(step text, device text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or step is null or step not in ('seen', 'card', 'group', 'optin', 'install', 'hide')
     or device is null or device not in ('android', 'desktop') then return false; end if;
  insert into analytics_private.beta_taps (player, day, step, device)
  values (auth.uid(), (statement_timestamp() at time zone 'UTC')::date, step, device) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.record_beta_tap(text, text) from public, anon;
grant execute on function public.record_beta_tap(text, text) to authenticated;

-- Owner-only: players at each step, per day and over the window (each player once), split by device.
create or replace function public.admin_beta_taps(days int default 14)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d int := greatest(1, least(coalesce(days, 14), 90)); today date := (now() at time zone 'UTC')::date;
begin
  if auth.uid() is null or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com'
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (
  with o as (select * from analytics_private.beta_taps where day > today - d)
  select jsonb_build_object(
    'since', (select min(day) from analytics_private.beta_taps),
    'days', (select coalesce(jsonb_agg(r order by r.day desc), '[]'::jsonb) from (
      select g::date as day, dev.device,
             (select count(*) from o where o.day = g::date and o.device = dev.device and o.step = 'seen') as seen,
             (select count(*) from o where o.day = g::date and o.device = dev.device and o.step = 'card') as card,
             (select count(*) from o where o.day = g::date and o.device = dev.device and o.step = 'group') as "group",
             (select count(*) from o where o.day = g::date and o.device = dev.device and o.step = 'optin') as optin,
             (select count(*) from o where o.day = g::date and o.device = dev.device and o.step = 'install') as install,
             (select count(*) from o where o.day = g::date and o.device = dev.device and o.step = 'hide') as hide
      from generate_series(today - (d - 1), today, interval '1 day') g cross join (values ('android'), ('desktop')) dev(device)) r),
    'total', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
      select dev.device,
             (select count(distinct player) from o where o.device = dev.device and o.step = 'seen') as seen,
             (select count(distinct player) from o where o.device = dev.device and o.step = 'card') as card,
             (select count(distinct player) from o where o.device = dev.device and o.step = 'group') as "group",
             (select count(distinct player) from o where o.device = dev.device and o.step = 'optin') as optin,
             (select count(distinct player) from o where o.device = dev.device and o.step = 'install') as install,
             (select count(distinct player) from o where o.device = dev.device and o.step = 'hide') as hide
      from (values ('android'), ('desktop')) dev(device)) t)));
end;
$$;
revoke all on function public.admin_beta_taps(int) from public, anon;
grant execute on function public.admin_beta_taps(int) to authenticated;
commit;
