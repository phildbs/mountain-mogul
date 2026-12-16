-- Delete my account (4.69.0, for the Google Play listing: an app that makes accounts must let players delete them, in the
-- game and from a web page). A signed-in player deletes their own account and its online data in one go. Deleting the
-- auth.users row removes everything that references it (`on delete cascade`): profile, online resorts with their
-- photos, likes, visits, comments, forum posts, votes, reports, shared mountains, season entries, gallery photos and
-- votes, invitation records and the analytics rows. Feedback stays, with no account (its user_id is set null).
-- Three tables hold a player id with no link to auth.users; they're cleared here first: crash reports (errors.user_id),
-- comments left on their resorts (comments.owner) and Resort of the day picks (rotd.owner).
-- Refused while a season entry of theirs is locked for judging (from locks_at to closes_at, two days), as deleting
-- that resort is; the game says when to try again. Refused for the developer's own account.
-- A row in analytics_private.account_deletions counts each deletion, with no player id.
-- Additive only: a new table and new functions. Safe to run more than once.
begin;
create schema if not exists analytics_private;
revoke all on schema analytics_private from public, anon, authenticated;
create table if not exists analytics_private.account_deletions (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  age_days int,                     -- how old the account was
  resorts int not null default 0    -- online resorts it had
);
alter table analytics_private.account_deletions enable row level security;

create or replace function public.delete_my_account()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  u record;
  n int;
  lk timestamptz;
begin
  if uid is null then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  select id, email, is_anonymous, created_at into u from auth.users where id = uid;
  if not found then return jsonb_build_object('deleted', false); end if;
  if coalesce(u.is_anonymous, false) then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  if lower(coalesce(u.email, '')) = 'phildbs@gmail.com' then raise exception 'owner_account' using errcode = '42501'; end if;
  select max(s.closes_at) into lk from public.seasons s
  where now() >= s.locks_at and now() < s.closes_at
    and (exists (select 1 from public.mountains m where m.owner = uid and m.season = s.id)
      or exists (select 1 from public.season_gallery g where g.owner = uid and g.season = s.id));
  if lk is not null then
    raise exception 'season_locked' using hint = to_char(lk at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  end if;
  select count(*) into n from public.mountains where owner = uid;
  update public.errors set user_id = null where user_id = uid;
  update public.comments set owner = null where owner = uid;
  update public.rotd set owner = null where owner = uid;
  insert into analytics_private.account_deletions (age_days, resorts)
  values (greatest(0, extract(day from now() - u.created_at))::int, n);
  delete from auth.users where id = uid;
  return jsonb_build_object('deleted', true, 'resorts', n);
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
