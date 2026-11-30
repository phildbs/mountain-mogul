-- Checks supabase/comments.sql on a throwaway database (after Supabase stubs, schema.sql, profiles.sql, profile-names.sql,
-- social.sql, multiplayer.sql, match-chat.sql, shared-mountains.sql and comments.sql). Synthetic users only.
create temp table cm_users(n integer primary key, id uuid default gen_random_uuid(), email text, anon boolean);
insert into cm_users(n, email, anon) values (1, 'owner@cm.invalid', false), (2, 'fan@cm.invalid', false), (3, '', true), (4, 'phildbs@gmail.com', false), (5, 'noname@cm.invalid', false);
insert into auth.users(id, email, is_anonymous) select id, email, anon from cm_users;
insert into public.profiles(id, name, public) select id, case n when 1 then 'Moss' when 2 then 'Sam' else 'Phil' end, true from cm_users where n in (1, 2, 4);
insert into public.match_blocked_words(word) values ('badword') on conflict do nothing;
insert into public.mountains(id, owner, public, summary) select '00000000-0000-0000-0000-0000000000a1', id, true, '{"name":"Moss Bowl"}' from cm_users where n = 1;
insert into public.mountains(id, owner, public, summary) select '00000000-0000-0000-0000-0000000000a2', id, false, '{"name":"Secret"}' from cm_users where n = 1;
insert into public.shared_mountains(id, owner, creator, name, doc) select 'c:m0000000aaaaaaa', id, 'Moss', 'Stony Top', '{"v":1}' from cm_users where n = 1;
create temp table cm_results(name text);
grant all on cm_users, cm_results to anon, authenticated;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'COMMENTS TEST FAILED: %', label; end if; insert into cm_results values (label); end; $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$ begin execute sql; return null; exception when others then return sqlerrm; end; $$;
create function pg_temp.as_user(k integer) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce((select id::text from cm_users where n = k), ''), false);
  perform set_config('request.jwt.claims', coalesce((select jsonb_build_object('sub', id, 'email', email, 'is_anonymous', anon)::text from cm_users where n = k), ''), false);
end; $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
set role authenticated;

select pg_temp.as_user(2);
select pg_temp.ok(public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', '  Love   the   bowl! ') > 0, 'a named player comments on a public resort');
select pg_temp.ok((select body = 'Love the bowl!' and name = 'Sam' and owner = (select id from cm_users where n = 1) from public.comments), 'spaces tidied, under their name, owner stamped');
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', 'again')$$) = 'slow_down', 'not twice in 20 seconds');
reset role; update public.comments set created_at = now() - interval '1 minute' where true; set role authenticated;
select pg_temp.ok(pg_temp.err($$select public.comment_post('mountain', 'c:m0000000aaaaaaa', 'what a BADWORD')$$) = 'not_friendly', 'rude words refused');
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', '00000000-0000-0000-0000-0000000000a2', 'hi')$$) = 'not_found', 'not on a private resort');
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', 'nope', 'hi')$$) = 'not_found', 'not on a resort that isn''t there');
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', '   ')$$) = 'empty', 'not an empty one');
select pg_temp.ok(public.comment_post('mountain', 'c:m0000000aaaaaaa', repeat('x', 400)) > 0, 'on a shared mountain');
select pg_temp.ok((select char_length(body) = 280 from public.comments where kind = 'mountain'), 'cut to 280 letters');
select pg_temp.ok(pg_temp.err($$insert into public.comments (kind, target, name, body) values ('resort', 'x', 'Sam', 'hi')$$) is not null, 'no writing the table directly');
select pg_temp.ok(pg_temp.err($$select public.comments_set_off('resort', '00000000-0000-0000-0000-0000000000a1', true)$$) = 'not_yours', 'only the owner turns comments off');
-- likes: like and take back
select pg_temp.ok(pg_temp.err($$insert into public.likes (mountain_id) values ('00000000-0000-0000-0000-0000000000a1')$$) is null, 'a like');
delete from public.likes where mountain_id = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.ok((select count(*) = 0 from public.likes), 'taken back');

select pg_temp.as_user(3);
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', 'hi')$$) = 'sign_in_needed', 'guests can''t comment');
select pg_temp.ok((select count(*) = 2 from public.comments), 'but can read them');
select pg_temp.ok((select comments = 1 from public.comment_counts() where target = '00000000-0000-0000-0000-0000000000a1'), 'counts for the cards');
select pg_temp.as_user(5);
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', 'hi')$$) in ('sign_in_needed', 'name_needed'), 'a player with no name can''t comment');

-- reports
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err($$insert into public.comment_reports (comment_id) select id from public.comments where kind = 'resort'$$) is null, 'the owner reports a comment');
select pg_temp.ok(pg_temp.err($$insert into public.comment_reports (comment_id) select id from public.comments where kind = 'resort'$$) is not null, 'only once');
select pg_temp.ok(public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', 'Thanks!') > 0, 'the owner answers on their own resort');
select pg_temp.ok(pg_temp.err($$insert into public.comment_reports (comment_id) select id from public.comments where body = 'Thanks!'$$) is not null, 'nobody reports their own');
select pg_temp.ok(pg_temp.err($$select public.admin_comments()$$) like '%not allowed%', 'only Phil sees the reports page');

-- the owner takes one down, then turns comments off
select pg_temp.ok(public.comment_delete((select id from public.comments where kind = 'mountain')), 'the owner takes a comment down on their mountain');
select pg_temp.ok((select count(*) = 0 from public.comments where kind = 'mountain'), 'gone from everyone''s view');
select pg_temp.ok(public.comments_set_off('resort', '00000000-0000-0000-0000-0000000000a1', true), 'comments off');
select pg_temp.ok(public.comments_set_off('resort', '00000000-0000-0000-0000-0000000000a1', true), 'twice is fine');
select pg_temp.ok((select count(*) = 1 from public.comments_off), 'anyone can see it''s off');
select pg_temp.as_user(2);
reset role; update public.comments set created_at = now() - interval '1 minute' where true; set role authenticated;
select pg_temp.ok(pg_temp.err($$select public.comment_post('resort', '00000000-0000-0000-0000-0000000000a1', 'hello')$$) = 'comments_off', 'no new comments while off');
select pg_temp.ok(pg_temp.err($$select public.comment_delete((select id from public.comments where name = 'Moss' limit 1))$$) = 'not_yours', 'nobody else takes the owner''s down');
select pg_temp.as_user(1);
select pg_temp.ok(not public.comments_set_off('resort', '00000000-0000-0000-0000-0000000000a1', false), 'on again');

-- Phil
select pg_temp.as_user(4);
select pg_temp.ok((select (public.admin_comments() -> 'comments' -> 0 ->> 'reports')::int = 1), 'Phil sees the reported one first');
select pg_temp.ok((select public.admin_comments() -> 'comments' -> 0 ->> 'target_name' = 'Moss Bowl'), 'with the resort''s name');
select pg_temp.ok(public.comment_delete((select id from public.comments where name = 'Sam' and kind = 'resort')), 'Phil takes one down');
select pg_temp.ok((select (public.admin_comments() -> 'totals' ->> 'reports')::int = 0), 'reports on taken-down comments stop counting');

reset role;
select count(*) || ' comment checks passed' from cm_results;
