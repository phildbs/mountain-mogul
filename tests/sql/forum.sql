-- Checks supabase/forum.sql on a throwaway database (after Supabase stubs, schema.sql, profiles.sql, profile-names.sql,
-- social.sql, multiplayer.sql, match-chat.sql, blog.sql, roadmap.sql and forum.sql, run with Phil's test account in
-- auth.users before forum.sql so the roadmap ideas are copied). Synthetic users only.
create temp table fo_users(n integer primary key, id uuid, email text, anon boolean);
insert into fo_users(n, id, email, anon) select 4, id, email, false from auth.users where email = 'phildbs@gmail.com';
insert into fo_users(n, id, email, anon) values (1, gen_random_uuid(), 'a@fo.invalid', false), (2, gen_random_uuid(), 'b@fo.invalid', false), (3, gen_random_uuid(), '', true), (5, gen_random_uuid(), 'c@fo.invalid', false);
insert into auth.users(id, email, is_anonymous) select id, email, anon from fo_users where n <> 4;
insert into public.match_blocked_words(word) values ('badword') on conflict do nothing;
insert into public.mountains(id, owner, public, summary, save) select gen_random_uuid(), id, true, '{"name":"Snowy Peak","mt":"juniper"}', '{}' from fo_users where n = 1;
insert into public.mountains(id, owner, public, summary, save) select gen_random_uuid(), id, false, '{"name":"Hidden Hill","mt":"juniper"}', '{}' from fo_users where n = 1;
create temp table fo_results(name text);
create temp table fo_ids(k text primary key, v bigint);
grant all on fo_users, fo_results, fo_ids to anon, authenticated;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is distinct from true then raise exception 'FORUM TEST FAILED: %', label; end if; insert into fo_results values (label); end; $$;
create function pg_temp.err(sql text) returns text language plpgsql as $$ begin execute sql; return null; exception when others then return sqlerrm; end; $$;
create function pg_temp.as_user(k integer) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce((select id::text from fo_users where n = k), ''), false);
  perform set_config('request.jwt.claims', coalesce(jsonb_build_object('sub', (select id from fo_users where n = k), 'email', (select email from fo_users where n = k), 'is_anonymous', (select anon from fo_users where n = k)), '{}')::text, false);
end; $$;
create function pg_temp.id(k text) returns bigint language sql as $$ select v from fo_ids where k = $1 $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- the Dev blog, moved in (forum.sql has run twice)
select pg_temp.ok((select count(*) from public.forum_threads where cat = 'blog') = 2, 'both blog posts are threads, once');
select pg_temp.ok((select string_agg(post, ',' order by created_at) from public.forum_threads where cat = 'blog') = 'hello-players,happy-december', 'with their own dates');
select pg_temp.ok((select created_at from public.forum_threads where post = 'happy-december') = '2026-12-02 08:59:00+00', 'a minute before the first comment when that came before noon');
select pg_temp.ok((select body like E'Happy December, everybody!\n\nSome of you%' and body like E'%along the way.\n\nPhil' and dev from public.forum_threads where post = 'happy-december'), 'word for word, by the Developer');
select pg_temp.ok((select replies from public.forum_threads where post = 'happy-december') = 2 and (select count(*) from public.forum_replies r join public.forum_threads t on t.id = r.thread_id where t.post = 'happy-december') = 3, 'every comment copied once, the hidden one still hidden');
select pg_temp.ok((select dev and created_at = '2026-12-03 10:00:00+00' from public.forum_replies where body = 'Noted!'), 'as written, when written');
select pg_temp.ok((select last_at from public.forum_threads where post = 'happy-december') = '2026-12-03 10:00:00+00', 'last activity is the newest comment');
select pg_temp.ok((select count(*) from public.forum_reactions) = 5, 'every reaction copied once');

-- the old roadmap, copied
select pg_temp.ok((select count(*) from public.forum_threads where idea is not null) = 22, 'roadmap ideas copied');
select pg_temp.ok((select votes from public.forum_threads where idea = 'freeride-bowl') = 2, 'their up votes carried over (not down votes, not Phil''s)');
select pg_temp.ok((select status from public.forum_threads where idea = 'quick-snowmaking') = 'released' and (select dev from public.forum_threads where idea = 'marketing'), 'statuses set, marked Developer');
select pg_temp.ok((select last_at from public.forum_threads where idea = 'freeride-bowl') < now() - interval '1 day', 'dated from the roadmap, so new threads come first');

set role authenticated;
select pg_temp.as_user(1); select public.set_profile('Snowy', true);
select pg_temp.as_user(2); select public.set_profile('Quiet One', false);

-- who can post
select pg_temp.as_user(3);
select pg_temp.ok(pg_temp.err($$select public.forum_post('general', 'Hello all', 'hi', null)$$) = 'sign_in_needed', 'a guest can''t start a thread');
select pg_temp.ok(pg_temp.err($$select public.forum_reply(1, 'hi')$$) = 'sign_in_needed', 'a guest can''t reply');
select pg_temp.as_user(5);
select pg_temp.ok(pg_temp.err($$select public.forum_post('general', 'Hello all', 'hi', null)$$) = 'name_needed', 'an account without a name can''t post');
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err($$select public.forum_post('news', 'Hello all', 'hi', null)$$) = 'no_such_category', 'categories checked');
select pg_temp.ok(pg_temp.err($$select public.forum_post('blog', 'My blog', 'hi', null)$$) = 'no_such_category', 'only Phil posts on the Dev blog');
select pg_temp.ok(pg_temp.err($$select public.forum_post('general', ' a ', 'hi', null)$$) = 'title_short', 'a title is needed');
select pg_temp.ok(pg_temp.err($$select public.forum_post('general', 'Hello', E' \n ', null)$$) = 'empty', 'empty refused');
select pg_temp.ok(pg_temp.err($$select public.forum_post('general', 'You BADWORD', 'hi', null)$$) = 'not_friendly', 'rude titles refused');
select pg_temp.ok(pg_temp.err($$select public.forum_post('tips', 'My hill', 'hi', (select id::text from public.mountains where summary->>'name' = 'Hidden Hill'))$$) = 'not_found', 'only public resorts can be linked');
insert into fo_ids select 'tip', public.forum_post('tips', E'  Lift   lines\n tip ', E'Build a  second chair\r\n\n\n\nnext to the first.', (select id::text from public.mountains where summary->>'name' = 'Snowy Peak'));
select pg_temp.ok((select title from public.forum_threads where id = pg_temp.id('tip')) = 'Lift lines tip', 'title on one line');
select pg_temp.ok((select body from public.forum_threads where id = pg_temp.id('tip')) = E'Build a second chair\n\nnext to the first.', 'body tidied, one empty line kept');
select pg_temp.ok((select resort_name = 'Snowy Peak' and resort_mt = 'juniper' and status is null and not dev from public.forum_threads where id = pg_temp.id('tip')), 'a public resort linked; no status outside feature requests');
select pg_temp.ok(pg_temp.err($$select public.forum_post('ideas', 'Another idea', 'hi', null)$$) = 'slow_down', 'one thread a minute');
reset role; update public.forum_threads set created_at = now() - interval '2 minutes' where name = 'Snowy'; set role authenticated;
insert into fo_ids select 'idea', public.forum_post('ideas', 'Night skiing races', repeat('a', 2500), null);
select pg_temp.ok((select status = 'exploring' and char_length(body) = 2000 from public.forum_threads where id = pg_temp.id('idea')), 'feature requests start Exploring; long posts cut to 2,000');
select pg_temp.ok(pg_temp.err($$insert into public.forum_threads (cat, user_id, name, title, body) values ('general', auth.uid(), 'Snowy', 'Direct', 'x')$$) is not null, 'no writing the table directly');

-- replies
select pg_temp.as_user(2);
insert into fo_ids select 'r1', public.forum_reply(pg_temp.id('tip'), 'Thanks, that helped!');
select pg_temp.ok((select replies = 1 and last_at > now() - interval '1 minute' from public.forum_threads where id = pg_temp.id('tip')), 'a reply counts and bumps the thread');
select pg_temp.ok(pg_temp.err($$select public.forum_reply(pg_temp.id('tip'), 'again')$$) = 'slow_down', 'one reply every 20 seconds');
select pg_temp.ok(pg_temp.err($$select public.forum_reply(999999, 'hi')$$) = 'not_found', 'no replies to a missing thread');
reset role; update public.forum_replies set created_at = now() - interval '1 minute'; set role authenticated;
select pg_temp.ok(pg_temp.err($$select public.forum_reply(pg_temp.id('tip'), 'badword!')$$) = 'not_friendly', 'rude replies refused');

-- votes: guests too, once, never your own
select pg_temp.as_user(3);
select pg_temp.ok(public.forum_vote(pg_temp.id('idea'), true) = 1, 'a guest can vote');
select pg_temp.ok(public.forum_vote(pg_temp.id('idea'), true) = 1, 'once each');
select pg_temp.as_user(2);
select pg_temp.ok(public.forum_vote(pg_temp.id('idea'), true) = 2, 'a second player votes');
select pg_temp.ok((select count(*) from public.forum_votes) = 1, 'players see only their own votes');
select pg_temp.ok(public.forum_vote(pg_temp.id('idea'), false) = 1, 'a vote taken back');
select pg_temp.ok(public.forum_vote(pg_temp.id('idea'), false) = 1, 'taking it back twice changes nothing');
select pg_temp.as_user(1);
select pg_temp.ok(pg_temp.err($$select public.forum_vote(pg_temp.id('idea'), true)$$) = 'own_post', 'not on your own thread');

-- reports: anyone, once, not your own
select pg_temp.as_user(3);
insert into public.forum_reports (kind, target, reason) values ('reply', pg_temp.id('r1'), 'rude');
select pg_temp.ok(pg_temp.err($$insert into public.forum_reports (kind, target) values ('reply', pg_temp.id('r1'))$$) is not null, 'reported once');
select pg_temp.as_user(2);
select pg_temp.ok(pg_temp.err($$insert into public.forum_reports (kind, target) values ('reply', pg_temp.id('r1'))$$) is not null, 'not your own reply');
insert into public.forum_reports (kind, target) values ('thread', pg_temp.id('tip'));
select pg_temp.ok(pg_temp.err($$select public.admin_forum_reports()$$) is not null, 'only Phil sees the queue');

-- Phil
select pg_temp.as_user(4);
select pg_temp.ok(jsonb_array_length(public.admin_forum_reports()) = 2, 'Phil sees both reported posts');
select pg_temp.ok((select (x ->> 'thread_title') = 'Lift lines tip' and (x -> 'reasons') = '["rude"]' from jsonb_array_elements(public.admin_forum_reports()) x where x ->> 'kind' = 'reply'), 'with the thread and the reason');
select pg_temp.ok(public.admin_forum_keep('thread', pg_temp.id('tip')) = 1, 'keeping a post clears its reports');
select pg_temp.ok((select (public.forum_mod(pg_temp.id('idea'), '{"status": "planned", "note": " Next month ", "pinned": true}')).status = 'planned'), 'Phil sets a status');
select pg_temp.ok((select pinned and status_note = 'Next month' from public.forum_threads where id = pg_temp.id('idea')), 'and pins it, with a note');
select public.forum_mod(pg_temp.id('tip'), '{"locked": true}');
select pg_temp.ok(public.forum_reply(pg_temp.id('tip'), 'Locked now, thanks all.') > 0, 'Phil can still reply to a locked thread');
select pg_temp.ok((select dev from public.forum_replies where body like 'Locked now%'), 'marked Developer');
select pg_temp.ok(public.forum_delete('reply', pg_temp.id('r1')), 'Phil takes a reply down');
select pg_temp.ok((select replies from public.forum_threads where id = pg_temp.id('tip')) = 1, 'and the count follows');
select pg_temp.ok(jsonb_array_length(public.admin_forum_reports()) = 0, 'a post taken down leaves the queue');
select pg_temp.as_user(2);
select pg_temp.ok(pg_temp.err($$select public.forum_reply(pg_temp.id('tip'), 'one more')$$) = 'locked', 'others can''t reply to a locked thread');
select pg_temp.ok(pg_temp.err($$select public.forum_mod(pg_temp.id('tip'), '{"locked": false}')$$) = 'not_allowed', 'only Phil moderates');
select pg_temp.ok(pg_temp.err($$select public.forum_delete('thread', pg_temp.id('tip'))$$) = 'not_yours', 'not someone else''s thread');
select pg_temp.ok((select count(*) from public.forum_replies where id = pg_temp.id('r1')) = 0, 'a reply taken down isn''t shown');
select pg_temp.as_user(1);
select pg_temp.ok(public.forum_delete('thread', pg_temp.id('tip')), 'a writer takes their own thread down');
select pg_temp.ok((select count(*) from public.forum_threads where id = pg_temp.id('tip')) = 0, 'and it''s gone for everyone');
select pg_temp.ok((select count(*) from public.forum_replies r where r.thread_id = pg_temp.id('tip')) = 0, 'with its replies');
select pg_temp.ok(not public.forum_delete('thread', pg_temp.id('tip')), 'taking it down twice is false');
select pg_temp.as_user(3);
select pg_temp.ok(pg_temp.err($$select public.forum_vote(pg_temp.id('tip'), true)$$) = 'not_found', 'no votes on a thread taken down');

-- reactions on the Dev blog: guests too, once per emoji, only there
select pg_temp.as_user(3);
insert into public.forum_reactions (thread_id, emoji) select id, 'wow' from public.forum_threads where post = 'hello-players';
select pg_temp.ok(pg_temp.err($$insert into public.forum_reactions (thread_id, emoji) select id, 'wow' from public.forum_threads where post = 'hello-players'$$) is not null, 'once per emoji');
select pg_temp.ok(pg_temp.err($$insert into public.forum_reactions (thread_id, emoji) select id, 'heart' from public.forum_threads where idea = 'marketing'$$) is not null, 'only on the Dev blog');
select pg_temp.ok((select public.forum_reaction_counts(array[(select id from public.forum_threads where post = 'hello-players')]) -> (select id::text from public.forum_threads where post = 'hello-players')) = '{"wow": 1, "party": 1}', 'everyone''s totals');
select pg_temp.ok((select count(*) from public.forum_reactions) = 1, 'players see only their own');
delete from public.forum_reactions where emoji = 'wow';
select pg_temp.as_user(4);
insert into fo_ids select 'blog', public.forum_post('blog', 'A long post', repeat('b', 9000), null);
select pg_temp.ok((select char_length(body) = 8000 and cat = 'blog' and dev from public.forum_threads where id = pg_temp.id('blog')), 'Phil posts on the Dev blog, up to 8,000 letters');

-- a blog comment can be reported from the forum
reset role;
insert into public.blog_comments (post, user_id, name, body) select 'hello-players', id, 'Snowy', 'Great post' from fo_users where n = 1;
set role authenticated;
select pg_temp.as_user(2);
insert into public.forum_reports (kind, target) select 'blog', id from public.blog_comments where body = 'Great post';
select pg_temp.as_user(4);
select pg_temp.ok((select x ->> 'post' from jsonb_array_elements(public.admin_forum_reports()) x) = 'hello-players', 'blog comment reports reach the queue');
reset role;
select count(*) || ' forum checks passed' from fo_results;
