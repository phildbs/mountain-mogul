-- A new player name, or going private, during and after a season's lock (review, Dec 16). set_profile stamps the name
-- (blank when private) on every resort the player owns, season entries included, in one go; from the lock on the season
-- check refused the entry's update, so the whole profile change failed and the player stayed public under the old name.
-- This replaces mountains_season with the same checks plus one exception: a change to summary.creator alone, to the
-- name on the profile now (blank if private), goes through at any time. Nothing else about an entry can change.
-- Additive (create or replace, same trigger). The same function as supabase/seasons.sql; keep the two the same.
-- Safe to run more than once.

create or replace function public.mountains_season()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  s public.seasons;
  nc jsonb := new.summary -> 'cmp';
  oc jsonb;
begin
  if tg_op = 'UPDATE' and old.season is distinct from new.season then
    raise exception 'season_entry' using hint = 'A resort can''t join or leave a season.';
  end if;
  if new.season is null then return new; end if;
  -- set_profile puts the player's name (blank when private) on every resort, entries too, so a new name or going
  -- private worked only while the season was open (review, Dec 16). That one change is let through at any time: nothing
  -- else differs, and the name is the one on the profile now. (supabase/profile-season-lock.sql applies just this.)
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'summary') = (to_jsonb(old) - 'summary')
     and (new.summary - 'creator') = (old.summary - 'creator')
     and coalesce(new.summary ->> 'creator', '') = coalesce((select case when p.public then p.name else '' end from public.profiles p where p.id = new.owner), '') then
    return new;
  end if;
  select * into s from public.seasons where id = new.season;
  if not found or now() < s.opens_at then raise exception 'season_closed' using hint = 'This season isn''t open.'; end if;
  if now() >= s.locks_at then raise exception 'season_locked' using hint = 'This season has closed.'; end if;
  if nc is null or nc ->> 'id' is distinct from s.id or coalesce((nc ->> 'rules')::int, 0) <> s.rules then
    raise exception 'season_rules' using hint = 'Made with different rules.';
  end if;
  -- A game older than 4.54.0 scores happiness per day, not per guest (Phil, Dec 14): its saves are refused, and the game
  -- says to reload. (A change that leaves the save alone keeps the copy already checked.)
  if new.save is not null and (coalesce(new.save ->> 'gv', '') !~ '^[0-9]+(\.[0-9]+)*$'
      or string_to_array(new.save ->> 'gv', '.')::int[] < '{4,54,0}'::int[]) then
    raise exception 'season_rules' using hint = 'Reload the page to update the game.';
  end if;
  -- Finished winters: a list of whole numbers, no more than the season counts (review, Dec 14).
  if jsonb_typeof(nc -> 'years') is distinct from 'array' or jsonb_array_length(nc -> 'years') > s.years
     or exists (select 1 from jsonb_array_elements(nc -> 'years') t(v) where jsonb_typeof(t.v) <> 'number' or (t.v #>> '{}')::numeric <> round((t.v #>> '{}')::numeric)) then
    raise exception 'season_rules' using hint = 'The winters don''t add up.';
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.mountains m where m.owner = new.owner and m.season = new.season and m.id <> new.id) then
      raise exception 'season_entry' using hint = 'One resort per account in each season.';
    end if;
    new.season_at := now(); new.season_joined := now();
    return new;
  end if;
  oc := old.summary -> 'cmp';
  if oc is not null and (coalesce((nc ->> 'run')::int, 1), coalesce((nc ->> 'y')::int, 1), coalesce((nc ->> 'd')::int, 0))
                      < (coalesce((oc ->> 'run')::int, 1), coalesce((oc ->> 'y')::int, 1), coalesce((oc ->> 'd')::int, 0)) then
    raise exception 'season_rewind' using hint = 'A newer copy is saved online.';
  end if;
  if oc is not null and coalesce((nc ->> 'run')::int, 1) = coalesce((oc ->> 'run')::int, 1) and jsonb_typeof(oc -> 'years') = 'array'
     and exists (select 1 from jsonb_array_elements(oc -> 'years') with ordinality o(v, i) where (nc -> 'years' -> (o.i::int - 1)) is distinct from o.v) then
    raise exception 'season_rewind' using hint = 'A finished winter can''t change.'; -- within a run, finished winters stay as they were
  end if;
  if oc is not null and coalesce((nc ->> 'run')::int, 1) > coalesce((oc ->> 'run')::int, 1) then
    delete from public.season_gallery g where g.mountain_id = new.id; -- a restart takes its People's Choice photo with it
  end if;
  if (oc -> 'years') is distinct from (nc -> 'years') or (oc -> 'run') is distinct from (nc -> 'run') or old.season_at is null then new.season_at := now(); end if;
  return new;
end;
$$;
