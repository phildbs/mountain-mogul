-- Comments and likes on resorts and shared mountains (4.28, Phil, Nov 30): from the cards in Explore resorts, a
-- player's page and the mountain browser.
-- Comments: players with a name (a signed-in account with a profile) only, under that name, through comment_post,
-- which checks the words (match_clean, from match-chat.sql), the pace and that the resort or mountain is public with
-- comments on. Owners can comment on their own (to answer), take any comment on theirs down, and turn comments off.
-- Phil takes any down from stats.html. Reports: a player reports someone else's comment once.
-- Likes: players can now take back a like on a resort (a delete policy; likes from social.sql).
-- Run after social.sql, profiles.sql, match-chat.sql and shared-mountains.sql. Additive only. Safe to run more than once.

create table if not exists public.comments (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('resort', 'mountain')),
  target text not null check (char_length(target) between 1 and 60), -- the resort's id, or the shared mountain's
  owner uuid,                                  -- the resort's or mountain's owner when it was written
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  body text not null check (char_length(body) between 1 and 280),
  hidden boolean not null default false,       -- taken down by its writer, the owner or Phil
  created_at timestamptz not null default now()
);
create index if not exists comments_target on public.comments (kind, target, id desc);
create index if not exists comments_user on public.comments (user_id, created_at desc);
create index if not exists comments_owner on public.comments (owner, created_at desc);

-- Resorts and mountains whose owner turned comments off.
create table if not exists public.comments_off (
  kind text not null check (kind in ('resort', 'mountain')),
  target text not null,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (kind, target)
);

create table if not exists public.comment_reports (
  comment_id bigint not null references public.comments (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.comments enable row level security;
alter table public.comments_off enable row level security;
alter table public.comment_reports enable row level security;

-- Anyone can read the comments that are up, and which resorts have comments off. Written only through the functions.
drop policy if exists "read comments" on public.comments;
create policy "read comments" on public.comments for select using (not hidden);
revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon, authenticated;
drop policy if exists "read comments off" on public.comments_off;
create policy "read comments off" on public.comments_off for select using (true);
revoke all on public.comments_off from anon, authenticated;
grant select on public.comments_off to anon, authenticated;

-- Reports: your own rows; someone else's comment, once.
drop policy if exists "own comment reports" on public.comment_reports;
create policy "own comment reports" on public.comment_reports for select using (user_id = auth.uid());
drop policy if exists "report others' comments" on public.comment_reports;
create policy "report others' comments" on public.comment_reports for insert with check (user_id = auth.uid() and public.is_profile_user(auth.uid())
  and exists (select 1 from public.comments c where c.id = comment_id and not c.hidden and c.user_id is distinct from auth.uid()));
revoke all on public.comment_reports from anon, authenticated;
grant select, insert on public.comment_reports to authenticated;

-- Likes on resorts: take your own back.
drop policy if exists "take back a like" on public.likes;
create policy "take back a like" on public.likes for delete using (user_id = auth.uid());
grant delete on public.likes to authenticated;

-- The owner of a public resort or shared mountain (null if there's no such public one).
create or replace function public.comment_target_owner(pkind text, ptarget text)
returns uuid language sql stable security definer set search_path = public
as $$
  select case pkind
    when 'resort' then (select m.owner from mountains m where m.id::text = ptarget and m.public)
    when 'mountain' then (select s.owner from shared_mountains s where s.id = ptarget)
  end;
$$;
revoke all on function public.comment_target_owner(text, text) from public, anon, authenticated;

-- Totals for the cards: every resort and mountain with a comment, and when the newest was written.
create or replace function public.comment_counts()
returns table (kind text, target text, comments int, last_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select c.kind, c.target, count(*)::int, max(c.created_at) from comments c where not c.hidden group by c.kind, c.target;
$$;
revoke all on function public.comment_counts() from public;
grant execute on function public.comment_counts() to anon, authenticated;

-- Post a comment under your player name. Returns the new comment's id.
create or replace function public.comment_post(pkind text, ptarget text, pbody text)
returns bigint language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); who text; b text; nid bigint; own uuid;
  boss boolean := lower(coalesce(auth.jwt() ->> 'email', '')) = 'phildbs@gmail.com' and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
begin
  if uid is null or not public.is_profile_user(uid) then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  select p.name into who from public.profiles p where p.id = uid;
  if coalesce(btrim(who), '') = '' then raise exception 'name_needed' using errcode = '22023'; end if;
  if exists (select 1 from public.match_chat_bans where user_id = uid and until > now()) then raise exception 'not_now' using errcode = '42501'; end if;
  own := public.comment_target_owner(pkind, ptarget);
  if own is null then raise exception 'not_found' using errcode = '22023'; end if;
  if exists (select 1 from public.comments_off o where o.kind = pkind and o.target = ptarget) then raise exception 'comments_off' using errcode = '42501'; end if;
  b := left(btrim(regexp_replace(coalesce(pbody, ''), '\s+', ' ', 'g')), 280);
  if b = '' then raise exception 'empty' using errcode = '22023'; end if;
  if not boss then
    if exists (select 1 from public.comments where user_id = uid and created_at > now() - interval '20 seconds') then raise exception 'slow_down'; end if;
    if (select count(*) from public.comments where user_id = uid and created_at > now() - interval '1 day') >= 30 then raise exception 'slow_down'; end if;
    if not public.match_clean(b) then raise exception 'not_friendly' using errcode = '22023'; end if;
  end if;
  insert into public.comments (kind, target, owner, user_id, name, body) values (pkind, ptarget, own, uid, left(btrim(who), 24), b) returning id into nid;
  return nid;
end;
$$;
revoke all on function public.comment_post(text, text, text) from public, anon;
grant execute on function public.comment_post(text, text, text) to authenticated;

-- Take a comment down: your own, any on your resort or mountain, or any of them for Phil. True if it was up.
create or replace function public.comment_delete(pid bigint)
returns boolean language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); c public.comments;
  boss boolean := lower(coalesce(auth.jwt() ->> 'email', '')) = 'phildbs@gmail.com' and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
begin
  if uid is null then raise exception 'sign_in_needed' using errcode = '42501'; end if;
  select * into c from public.comments where id = pid and not hidden;
  if not found then return false; end if;
  if not (boss or c.user_id = uid or c.owner = uid or public.comment_target_owner(c.kind, c.target) = uid) then raise exception 'not_yours' using errcode = '42501'; end if;
  update public.comments set hidden = true where id = pid;
  return true;
end;
$$;
revoke all on function public.comment_delete(bigint) from public, anon;
grant execute on function public.comment_delete(bigint) to authenticated;

-- The owner turns comments on or off for their resort or mountain. Returns whether they're off now.
create or replace function public.comments_set_off(pkind text, ptarget text, poff boolean)
returns boolean language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or uid is distinct from (case pkind
      when 'resort' then (select m.owner from mountains m where m.id::text = ptarget)
      when 'mountain' then (select s.owner from shared_mountains s where s.id = ptarget) end) then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  if coalesce(poff, false) then insert into public.comments_off (kind, target, owner) values (pkind, ptarget, uid) on conflict do nothing;
  else delete from public.comments_off where kind = pkind and target = ptarget; end if;
  return coalesce(poff, false);
end;
$$;
revoke all on function public.comments_set_off(text, text, boolean) from public, anon;
grant execute on function public.comments_set_off(text, text, boolean) to authenticated;

-- The owner's page (stats.html): totals, and the newest 200 comments plus every reported one, reported first.
create or replace function public.admin_comments()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'admin_comments: not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'totals', jsonb_build_object(
      'comments', (select count(*) from comments where not hidden),
      'comments_7d', (select count(*) from comments where not hidden and created_at > now() - interval '7 days'),
      'writers', (select count(distinct user_id) from comments where not hidden),
      'hidden', (select count(*) from comments where hidden),
      'reports', (select count(*) from comment_reports r join comments c on c.id = r.comment_id where not c.hidden),
      'off', (select count(*) from comments_off),
      'likes_7d', (select count(*) from likes where created_at > now() - interval '7 days')),
    'comments', coalesce((select jsonb_agg(row_to_json(t) order by t.reports desc, t.created_at desc) from (
      select c.id, c.kind, c.target, c.name, c.user_id, c.body, c.created_at,
        case c.kind when 'resort' then (select m.summary ->> 'name' from mountains m where m.id::text = c.target)
          else (select s.name from shared_mountains s where s.id = c.target) end as target_name,
        (select count(*) from comment_reports r where r.comment_id = c.id)::int as reports,
        coalesce((select jsonb_agg(r.reason) from comment_reports r where r.comment_id = c.id and r.reason is not null), '[]'::jsonb) as reasons
      from comments c where not c.hidden
        and (c.id in (select comment_id from comment_reports) or c.id in (select id from comments where not hidden order by id desc limit 200))) t), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_comments() from public, anon;
grant execute on function public.admin_comments() to authenticated;
