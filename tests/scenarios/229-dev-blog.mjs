// The Dev blog (4.48, Phil, Dec 13: moved from blog.html into the forum, "as if they were on the forum all along"):
// Phil's posts are Dev blog threads that only he starts (up to 8,000 letters, web addresses become links); anyone
// replies, and anyone, guests too, adds emoji (once each, tap again to take it back). The Forum card says New post
// until the newest post is seen (an old mm.blogSeen from blog.html counts), and blog.html sends old links in.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split("\n")[0]}`); });
const body = (g) => g.ev(`$('forum').hidden ? '' : $('fBody').innerText.replace(/\\s+/g, ' ')`);
const rows = (g) => g.ev(`[...$('fBody').querySelectorAll('.f-row b')].map((b) => b.textContent)`);
const reacts = (g) => g.ev(`[...$('fBody').querySelectorAll('.f-react')].map((b) => b.dataset.v + ' ' + b.querySelector('b').textContent + (b.classList.contains('on') ? '*' : ''))`);
const fsel = (f, v) => `#fBody [data-f=${f}]${v != null ? `[data-v="${v}"]` : ''}`;
export default async function ({ browser, url }) {
  const seed = `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}');
    d.profiles = { kim: { name: 'Kim', public: true }, 'user-A': { name: 'Sam', public: true }, 'u-phil': { name: 'Phil', public: true } };
    const blog = (id, post, title, text, at, replies) => ({ id, cat: 'blog', user_id: 'u-phil', name: 'Phil', dev: true, title, body: text + '\\n\\nPhil', post, resort: null, resort_name: null, resort_mt: null,
      status: null, status_note: null, pinned: false, locked: false, hidden: false, votes: 0, replies, last_at: at, created_at: at });
    d.forum = { threads: [blog(1, 'hello-players', 'Hello players!', 'One month ago, I started Mountain Mogul.', '2026-11-16T12:00:00Z', 0),
        blog(2, 'happy-december', 'Happy December!', 'Happy December, everybody!\\n\\nThe guide at https://mtmogul.com/guide.html has all the details.', '2026-12-02T08:59:00Z', 1)],
      replies: [{ id: 1, thread_id: 2, user_id: 'kim', name: 'Kim', dev: false, body: 'Campaign mode!', hidden: false, created_at: '2026-12-02T09:00:00Z' }], votes: [], reports: [],
      reacts: [{ thread_id: 2, emoji: 'heart', user_id: 'kim' }, { thread_id: 2, emoji: 'heart', user_id: 'v2' }, { thread_id: 1, emoji: 'party', user_id: 'kim' }] };
    localStorage.setItem('FAKE_DB', JSON.stringify(d)); localStorage.setItem('mm.forumSeen', '2'); })()`;
  const check = async (g) => { await g.ev(`(async () => { blogAt = 0; await checkBlog(); })()`); return g.ev(`[$('blogNew').hidden, $('blogNew').textContent, $('mBlog').classList.contains('isnew')]`); };

  // a guest: the Forum card says New post; one who'd read the newest post on the old blog.html isn't told again
  const g = await openGame(browser, url);
  await g.ev(seed); await until(g, `CLOUD.ready`);
  eq(await g.ev(`[$('blogCard').getAttribute('href'), $('mBlog').textContent]`), ['./?forum=blog', 'Forum and dev blog'], 'the card (a link to the Dev blog without the game’s script) and the menu');
  eq(await check(g), [false, 'New post', true], 'tagged New post');
  await g.ev(`localStorage.setItem('mm.blogSeen', 'happy-december')`);
  eq(await check(g), [true, 'New post', false], 'read on the old blog: no tag');

  // the Dev blog: Phil's posts by the day they went up, his words, the comments as replies, emoji instead of votes
  await g.ev(`openForum({ cat: 'blog' })`); await until(g, `FORUM && FORUM.list`);
  eq(await rows(g), ['Happy December!', 'Hello players!'], 'the posts, newest first');
  assert(!(await g.ev(`!!$('fBody').querySelector('[data-f=new]')`)), 'nothing for a guest to start here');
  await g.click(fsel('open', '2')); await until(g, `FORUM.thread && FORUM.thread.reacts`);
  let b = await body(g);
  assert(/Happy December!.*Phil Developer.*Dec 2, 2026.*Happy December, everybody!/i.test(b) && /1 reply.*Kim.*Campaign mode!/.test(b), `the post and its comment (${b})`);
  eq(await g.ev(`[...$('fBody').querySelectorAll('.f-text a')].map((a) => [a.href, a.textContent, a.target])`), [['https://mtmogul.com/guide.html', 'https://mtmogul.com/guide.html', '_blank']], 'a web address is a link');
  eq(await g.ev(`!!$('fBody').querySelector('[data-f=vote]')`), false, 'no votes on a blog post');
  eq(await reacts(g), ['heart 2', 'thumbs 0', 'party 0', 'laugh 0', 'wow 0', 'ski 0'], 'six emoji, with everyone’s totals');
  await g.click(fsel('react', 'heart')); await until(g, `FORUM.thread.mine.has('heart')`);
  eq((await reacts(g))[0], 'heart 3*', 'a guest adds a heart');
  await g.click(fsel('react', 'heart')); await until(g, `!FORUM.thread.mine.has('heart')`);
  eq((await reacts(g))[0], 'heart 2', 'and takes it back');
  await g.click(fsel('react', 'ski')); await until(g, `FORUM.thread.mine.has('ski')`);
  await g.ev(`forumOpen('blog-happy-december')`); await until(g, `FORUM.thread && FORUM.thread.reacts`);
  eq(await reacts(g), ['heart 2', 'thumbs 0', 'party 0', 'laugh 0', 'wow 0', 'ski 1*'], 'kept, and the old blog’s link name still opens the post');
  eq(await g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).forum.reacts.filter((r) => r.thread_id === 2).length`), 3, 'stored once');

  // a named player replies, but can't start a Dev blog post
  await g.ev(`__fakeSwitch('user-A', 'a@example.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile`);
  await g.ev(`openForum({ thread: '2' })`); await until(g, `FORUM.thread && FORUM.thread.reacts`);
  await g.page.fill('#fBody textarea[data-f=reply]', 'Count me in'); await g.click(fsel('send'));
  await until(g, `FORUM.replies && FORUM.replies.length === 2`);
  assert(/2 replies.*Sam.*Count me in/.test(await body(g)), 'a reply');
  await g.click(fsel('back')); await until(g, `FORUM.view === 'list' && FORUM.list`);
  await g.click(fsel('cat', 'general')); await until(g, `FORUM.cat === 'general' && FORUM.list`);
  await g.click(fsel('new'));
  eq(await g.ev(`[...$('fBody').querySelectorAll('[data-f=ncat] option')].map((o) => o.value)`), ['general', 'ideas', 'tips', 'bugs'], 'no Dev blog to pick');
  eq(await g.ev(`CLOUD.sb.rpc('forum_post', { pcat: 'blog', ptitle: 'Mine now', pbody: 'Hi' }).then((r) => r.error && r.error.message)`), 'no_such_category', 'nor through the database');

  // Phil posts from the forum, up to 8,000 letters
  await g.ev(`__fakeSwitch('u-phil', 'phildbs@gmail.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile`);
  await g.ev(`openForum({ cat: 'blog' })`); await until(g, `FORUM && FORUM.list`);
  eq(await g.ev(`$('fBody').querySelector('[data-f=new]').textContent`), 'New post', 'Phil has New post');
  await g.click(fsel('new'));
  eq(await g.ev(`[$('fBody').querySelector('[data-f=ncat]').value, $('fBody').querySelector('[data-f=nbody]').maxLength, $('fBody').querySelector('[data-f=post]').textContent]`), ['blog', 8000, 'Post it'], 'a Dev blog post, 8,000 letters');
  await g.page.fill('#fBody [data-f=ntitle]', 'Season two');
  await g.page.fill('#fBody [data-f=nbody]', 'Big news.\n\n' + 'x'.repeat(5000));
  await g.click(fsel('post')); await until(g, `FORUM.thread && FORUM.thread.title === 'Season two'`);
  eq(await g.ev(`[FORUM.thread.cat, FORUM.thread.body.length, !!FORUM.thread.reacts]`), ['blog', 5011, true], 'posted whole, with emoji');

  // a guest sees New post for it; blog.html sends old links into the forum
  const p = await openGame(browser, url, { width: 390, height: 800, hasTouch: true });
  await p.ev(`(() => { localStorage.setItem('FAKE_DB', ${JSON.stringify(await g.ev(`localStorage.getItem('FAKE_DB')`))}); localStorage.setItem('mm.blogSeen', 'happy-december'); })()`);
  await until(p, `CLOUD.ready`);
  eq(await check(p), [false, 'New post', true], 'the new post is new');
  await p.page.goto(url + 'blog.html#hello-players'); await until(p, `typeof FORUM !== 'undefined' && FORUM && FORUM.thread && FORUM.thread.reacts`);
  eq(await p.ev(`[FORUM.thread.title, location.search]`), ['Hello players!', ''], 'blog.html#hello-players opens that post');
  eq(await reacts(p), ['heart 0', 'thumbs 0', 'party 1', 'laugh 0', 'wow 0', 'ski 0'], 'with its emoji');
  eq(await p.ev(`$('fBody').scrollWidth <= $('fBody').clientWidth`), true, 'fits a phone');
  await p.page.goto(url + 'blog.html'); await until(p, `typeof FORUM !== 'undefined' && FORUM && FORUM.list`);
  eq([await p.ev(`FORUM.cat`), await rows(p)], ['blog', ['Season two', 'Happy December!', 'Hello players!']], 'blog.html opens the Dev blog');

  eq(g.errors, [], 'no page errors');
  eq(p.errors, [], 'no page errors on the phone');
  await g.page.close(); await p.page.close();
}
