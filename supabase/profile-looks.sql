-- Player pages with a look of their own (Phil, Dec 30, 2026): a banner, a ski patch and one featured resort.
-- Run after profiles.sql, profile-names.sql, profile-bio.sql and seasons.sql. Additive: two columns on profiles, one on
-- mountains, and save_profile. set_profile and set_profile_bio are unchanged, so an older open tab still saves.
-- Safe to run more than once.
--
-- The banner and patch are names from a short list; the pictures are in the game. The featured resort is a mark on the
-- resort itself, not its id on the profile: a resort made private hides its mark with it, a deleted one takes it along,
-- and nothing public ever points at a resort others can't see.

alter table public.profiles add column if not exists banner text not null default 'photo'
  constraint profiles_banner check (banner in ('photo', 'day', 'dusk', 'night'));
alter table public.profiles add column if not exists patch text not null default 'initial'
  constraint profiles_patch check (patch in ('initial', 'pines', 'peaks', 'lift'));
alter table public.mountains add column if not exists featured boolean not null default false;

-- Saves the whole profile in one go: if any part is refused, none of it changes. Your own, signed in, as set_profile
-- and set_profile_bio check it. pfeatured is one of your own public resorts (not a season entry), or null for none.
create or replace function public.save_profile(pname text, ppublic boolean, pbio text, pbanner text, ppatch text, pfeatured uuid default null)
returns jsonb language plpgsql security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  r jsonb := public.set_profile(pname, ppublic); -- signed in, and a name nobody else has
  b text;
begin
  select bio into b from public.profiles where id = uid;
  if public.forum_tidy(pbio, 200) is distinct from b then b := public.set_profile_bio(pbio); end if; -- through the word filter
  if pbanner is null or pbanner not in ('photo', 'day', 'dusk', 'night') or ppatch is null or ppatch not in ('initial', 'pines', 'peaks', 'lift') then
    raise exception 'bad_look' using errcode = '22023';
  end if;
  if pfeatured is not null and not exists (select 1 from public.mountains m where m.id = pfeatured and m.owner = uid and m.public and m.season is null) then
    raise exception 'feature_gone' using errcode = '22023';
  end if;
  update public.profiles set banner = pbanner, patch = ppatch, updated_at = now() where id = uid;
  update public.mountains m set featured = (m.id is not distinct from pfeatured)
    where m.owner = uid and m.season is null and m.featured is distinct from (m.id is not distinct from pfeatured);
  return r || jsonb_build_object('bio', b, 'banner', pbanner, 'patch', ppatch, 'featured', pfeatured);
end;
$$;
revoke all on function public.save_profile(text, boolean, text, text, text, uuid) from public, anon;
grant execute on function public.save_profile(text, boolean, text, text, text, uuid) to authenticated;
