-- A forum reply can show one of your resorts, like a thread (Phil, Dec 16: "allow replies to embed their resort").
-- Run after forum.sql. Additive: three columns on forum_replies (the same as forum_threads has) and forum_reply with a
-- third argument, presort, beside the two-argument one (which stays, unchanged, for older games). The resort must be
-- public and the replier's own; its name and mountain are copied in, so the reply still reads right if it's renamed.
-- Safe to run more than once.

alter table public.forum_replies add column if not exists resort text check (resort is null or char_length(resort) between 1 and 60);
alter table public.forum_replies add column if not exists resort_name text check (resort_name is null or char_length(resort_name) <= 40);
alter table public.forum_replies add column if not exists resort_mt text check (resort_mt is null or char_length(resort_mt) <= 60);

create or replace function public.forum_reply(pthread bigint, pbody text, presort text)
returns bigint language plpgsql security definer set search_path = public, auth
as $$
declare uid uuid := auth.uid(); who text := public.forum_writer(); boss boolean := public.forum_boss(); th public.forum_threads; b text; rn text; rmt text; nid bigint;
begin
  select * into th from public.forum_threads where id = pthread and not hidden;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if th.locked and not boss then raise exception 'locked' using errcode = '42501'; end if;
  b := public.forum_tidy(pbody, 1000);
  if b = '' then raise exception 'empty' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(presort, '')), '') is not null then
    select left(coalesce(nullif(btrim(m.summary ->> 'name'), ''), 'A resort'), 40), left(m.summary ->> 'mt', 60) into rn, rmt
      from mountains m where m.id::text = btrim(presort) and m.public and m.owner = uid;
    if rn is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  if not boss then
    if exists (select 1 from public.forum_replies where user_id = uid and created_at > now() - interval '20 seconds') then raise exception 'slow_down'; end if;
    if (select count(*) from public.forum_replies where user_id = uid and created_at > now() - interval '1 day') >= 40 then raise exception 'slow_down'; end if;
    if not public.match_clean(b) then raise exception 'not_friendly' using errcode = '22023'; end if;
  end if;
  insert into public.forum_replies (thread_id, user_id, name, dev, body, resort, resort_name, resort_mt)
    values (pthread, uid, who, boss, b, case when rn is not null then btrim(presort) end, rn, rmt) returning id into nid;
  update public.forum_threads set replies = replies + 1, last_at = now() where id = pthread;
  return nid;
end;
$$;
revoke all on function public.forum_reply(bigint, text, text) from public, anon;
grant execute on function public.forum_reply(bigint, text, text) to authenticated;
