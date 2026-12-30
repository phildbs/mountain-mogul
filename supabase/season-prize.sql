-- The season's places and prize (Phil, Dec 30, 2026). Everyone who placed gets a badge on their player page, and the top
-- three on points and the top three photos in People's Choice each get one more mountain slot on their account, to keep.
-- Additive, and safe to run more than once. Needs profiles.sql and seasons.sql first.
--
-- It happens by itself. The first player to open the game (or save a new mountain) after voting closes sets it off, and
-- every place is written down once, so nothing changes later if a resort is deleted. The lists are the ones players see
-- (season_standings and season_gallery_list): ties share a place, and someone in both lists gets one slot, not two.
-- To take a prize back: delete the player's rows from season_places. Later seasons have no prize until prize_slots is set.

alter table public.seasons add column if not exists prize_slots integer not null default 0; -- extra slots for each winner
alter table public.seasons add column if not exists awarded_at timestamptz;                 -- when the places were written down
update public.seasons set prize_slots = 1 where id = 'first-tracks' and awarded_at is null;

create table if not exists public.season_places (
  season text not null references public.seasons (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  list text not null constraint season_places_list check (list in ('points', 'votes')),
  place integer not null,
  of integer not null,    -- how many placed in this list
  score bigint not null,  -- points, or votes
  awarded_at timestamptz not null default now(),
  primary key (season, user_id, list)
);
alter table public.season_places enable row level security;
drop policy if exists "read own places" on public.season_places;
create policy "read own places" on public.season_places for select using (auth.uid() = user_id);
revoke all on public.season_places from anon, authenticated;
grant select on public.season_places to authenticated;

-- Writes down the places of any season that has closed, once (every finished entry on points, the top three photos): the update marks the season first, so two players
-- arriving together can't both do it.
create or replace function public.season_award()
returns void language plpgsql security definer set search_path = ''
as $$
declare s record;
begin
  if not exists (select 1 from public.seasons where awarded_at is null and closes_at <= now()) then return; end if;
  for s in update public.seasons set awarded_at = now() where awarded_at is null and closes_at <= now() returning id loop
    insert into public.season_places (season, user_id, list, place, of, score)
      select s.id, t.owner, 'points', t.rank::integer, (count(*) over ())::integer, t.score from public.season_standings(s.id) t where t.rank is not null
      on conflict do nothing;
    insert into public.season_places (season, user_id, list, place, of, score)
      select s.id, m.owner, 'votes', g.place, (select count(*) from public.season_gallery x where x.season = s.id)::integer, g.votes from public.season_gallery_list(s.id) g join public.mountains m on m.id = g.id where g.place <= 3 and g.votes > 0
      on conflict do nothing;
  end loop;
end;
$$;
revoke all on function public.season_award() from public, anon, authenticated;

-- How many ordinary mountains an account can keep: five, and the slots it has won.
create or replace function public.mountain_slots(uid uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  perform public.season_award();
  return 5 + coalesce((select sum(s.prize_slots) from public.seasons s where exists (select 1 from public.season_places p where p.season = s.id and p.user_id = uid and p.place <= 3)), 0)::integer;
end;
$$;
revoke all on function public.mountain_slots(uuid) from public, anon, authenticated;

create or replace function public.my_mountain_slots()
returns integer language sql security definer set search_path = ''
as $$ select case when auth.uid() is null then 5 else public.mountain_slots(auth.uid()) end $$;
revoke all on function public.my_mountain_slots() from public;
grant execute on function public.my_mountain_slots() to anon, authenticated;

-- A player's badges, for their player page: only while their profile is public, like the page itself.
create or replace function public.season_badges(pid uuid)
returns table (season text, name text, list text, place integer, "of" integer, score bigint)
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.season_award();
  return query select p.season, s.name, p.list, p.place, p.of, p.score from public.season_places p join public.seasons s on s.id = p.season
    where p.user_id = pid and exists (select 1 from public.profiles f where f.id = pid and f.public)
    order by s.closes_at desc, p.list;
end;
$$;
revoke all on function public.season_badges(uuid) from public;
grant execute on function public.season_badges(uuid) to anon, authenticated;

-- As in seasons.sql, with the account's own number in place of five.
create or replace function public.mountains_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if exists (select 1 from public.mountains where id = new.id) then return new; end if;
  if new.season is not null then return new; end if;
  select count(*) into n from public.mountains where owner = new.owner and season is null;
  if n >= 5 and n >= public.mountain_slots(new.owner) then
    raise exception 'mountain_limit' using hint = 'This account has no free mountain slot.';
  end if;
  return new;
end;
$$;
