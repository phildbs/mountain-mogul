-- The player's guide on the stats page (4.63.0). The game notes the first time each day a player opens the guide from
-- each place: the title screen's card, the in-game menu, or the footer link (shown when the card is hidden). Guests
-- count too. One row per player, day and place; no personal data. Additive only. Safe to run again.
begin;
create schema if not exists analytics_private;
revoke all on schema analytics_private from public, anon, authenticated;
create table if not exists analytics_private.guide_opens (
  player uuid not null references auth.users(id) on delete cascade,
  day date not null,
  src text not null check (src in ('title', 'menu', 'footer')),
  primary key (player, day, src)
);
alter table analytics_private.guide_opens enable row level security;
create index if not exists guide_opens_day on analytics_private.guide_opens(day);

create or replace function public.record_guide_open(src text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or src is null or src not in ('title', 'menu', 'footer') then return false; end if;
  insert into analytics_private.guide_opens (player, day, src)
  values (auth.uid(), (statement_timestamp() at time zone 'UTC')::date, src) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.record_guide_open(text) from public, anon;
grant execute on function public.record_guide_open(text) to authenticated;

-- Owner-only, for the stats page: per day, players who opened the guide from each place and in all, against players
-- who played (saved online) that day; and the same over the whole window, each player once.
create or replace function public.admin_guide_opens(days int default 14)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d int := greatest(1, least(coalesce(days, 14), 90)); today date := (now() at time zone 'UTC')::date;
begin
  if auth.uid() is null or lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com'
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (
  with o as (select * from analytics_private.guide_opens where day > today - d)
  select jsonb_build_object(
    'since', (select min(day) from analytics_private.guide_opens),
    'days', (select coalesce(jsonb_agg(r order by r.day desc), '[]'::jsonb) from (
      select g::date as day,
             (select count(distinct player) from o where o.day = g::date) as opened,
             (select count(*) from o where o.day = g::date and o.src = 'title') as title,
             (select count(*) from o where o.day = g::date and o.src = 'menu') as menu,
             (select count(*) from o where o.day = g::date and o.src = 'footer') as footer,
             (select count(*) from analytics_private.player_days p where p.day = g::date) as played
      from generate_series(today - (d - 1), today, interval '1 day') g) r),
    'opened', (select count(distinct player) from o),
    'title', (select count(distinct player) from o where src = 'title'),
    'menu', (select count(distinct player) from o where src = 'menu'),
    'footer', (select count(distinct player) from o where src = 'footer'),
    'played', (select count(distinct player) from analytics_private.player_days where day > today - d)));
end;
$$;
revoke all on function public.admin_guide_opens(int) from public, anon;
grant execute on function public.admin_guide_opens(int) to authenticated;
commit;
