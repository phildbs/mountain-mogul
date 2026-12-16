-- About me on a player's card (Phil, Dec 16: "a text field where users could write something about themselves").
-- Run after profiles.sql, forum.sql (forum_boss, forum_tidy) and match-chat.sql (match_clean). Additive: a bio column
-- on profiles (readable like the rest of a public profile), set_profile_bio for your own, and clear_profile_bio for Phil
-- to take one down. set_profile is unchanged. Safe to run more than once.

alter table public.profiles add column if not exists bio text not null default '' check (char_length(bio) <= 200);

-- Your own About me: up to 200 letters, one blank line between paragraphs at most, through the word filter. Blank clears
-- it. Needs a profile (a name) first. Returns what was saved.
create or replace function public.set_profile_bio(pbio text)
returns text language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); b text := public.forum_tidy(pbio, 200);
begin
  if uid is null or not public.is_profile_user(uid) then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  if b <> '' and not public.forum_boss() and not public.match_clean(b) then raise exception 'not_friendly' using errcode = '22023'; end if;
  update public.profiles set bio = b, updated_at = now() where id = uid;
  if not found then raise exception 'name_needed' using errcode = '22023'; end if;
  return b;
end;
$$;
revoke all on function public.set_profile_bio(text) from public, anon;
grant execute on function public.set_profile_bio(text) to authenticated;

-- Phil takes one down (from the player's card).
create or replace function public.clear_profile_bio(pid uuid)
returns void language plpgsql security definer set search_path = public, auth
as $$
begin
  if not public.forum_boss() then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.profiles set bio = '' where id = pid;
end;
$$;
revoke all on function public.clear_profile_bio(uuid) from public, anon;
grant execute on function public.clear_profile_bio(uuid) to authenticated;
