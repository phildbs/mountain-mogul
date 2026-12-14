// The Forum card counts what's new (4.49.2, Phil, Dec 14: "an orange (x new) on the forum title card when new threads/
// replies appear"): threads and replies posted since you last had the forum open, as "3 new". A Dev blog post you haven't
// seen still says New post; someone who has never opened the forum sees plain New; replies you write with the forum open,
// and hidden ones, don't count. An old mm.forumSeen (the newest thread id, before 4.49.2) stands in once.
import { openGame, eq } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split("\n")[0]}`); });
export default async function ({ browser, url }) {
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const th = (id, cat, title, at, last) => `{ id: ${id}, cat: '${cat}', user_id: 'kim', name: 'Kim', dev: false, title: '${title}', body: 'Words', resort: null, resort_name: null, resort_mt: null,
    status: null, status_note: null, post: null, pinned: false, locked: false, hidden: false, votes: 0, replies: 0, last_at: '${last || at}', created_at: '${at}' }`;
  const seed = `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}');
    d.profiles = { kim: { name: 'Kim', public: true }, 'user-A': { name: 'Sam', public: true } };
    d.forum = { threads: [${th(1, 'blog', 'Hello players!', ago(100))}, ${th(2, 'general', 'Powder day', ago(50))}], replies: [], votes: [], reports: [] };
    localStorage.setItem('FAKE_DB', JSON.stringify(d)); localStorage.setItem('mm.blogSeen', '1'); })()`;
  const check = async (g) => { await g.ev(`(async () => { blogAt = 0; await checkBlog(); })()`); return g.ev(`[$('blogNew').hidden, $('blogNew').textContent, $('mBlog').classList.contains('isnew')]`); };
  const add = (g, code) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); const F = d.forum; ${code}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  const reply = (id, thread, at, extra = '') => `F.replies.push({ id: ${id}, thread_id: ${thread}, user_id: 'kim', name: 'Kim', dev: false, body: 'Me too', hidden: false, created_at: '${at}'${extra} }); F.threads.find((t) => t.id === ${thread}).last_at = '${at}'`;

  // never opened the forum: plain New
  const g = await openGame(browser, url);
  await g.ev(seed); await until(g, `CLOUD.ready`);
  eq(await check(g), [false, 'New', true], 'first visit: New');
  await g.ev(`openForum()`); await until(g, `FORUM && FORUM.list`);
  await g.ev(`closeForum()`); await until(g, `localStorage.getItem('mm.forumSeenAt')`);
  eq(await check(g), [true, 'New', false], 'seen: no tag');

  // a new thread and two replies since: 3 new
  await add(g, `F.threads.push(${th(3, 'ideas', 'Night skiing', ago(1))}); ${reply(1, 2, ago(0.5))}; ${reply(2, 3, ago(0.2))}`);
  eq(await check(g), [false, '3 new', true], 'a thread and two replies: 3 new');
  // a hidden reply doesn't count
  await add(g, `${reply(3, 2, ago(0.1), ', hidden: true')}`);
  eq(await check(g), [false, '3 new', true], 'hidden replies are left out');
  // a new Dev blog post says New post first
  await add(g, `F.threads.push(Object.assign(${th(4, 'blog', 'Happy holidays', ago(0.05))}, { post: 'happy-holidays' }))`);
  eq(await check(g), [false, 'New post', true], 'an unseen blog post: New post');

  // opening the forum clears it; a reply posted with it open isn't new afterwards
  await g.ev(`openForum()`); await until(g, `FORUM && FORUM.list`);
  eq(await g.ev(`$('blogNew').hidden`), true, 'opening the forum clears the tag');
  await add(g, `${reply(4, 3, new Date().toISOString())}`);
  await g.ev(`closeForum()`); await until(g, `localStorage.getItem('mm.forumSeenAt') > '${ago(0.01)}'`);
  eq(await check(g), [true, 'New post', false], 'what was posted while it was open is seen');

  // more than 99: 99+
  await add(g, `for (let i = 0; i < 120; i++) { ${reply('10 + i', 2, new Date(Date.now() + 1000).toISOString())} }`);
  eq(await check(g), [false, '99+ new', true], 'lots: 99+ new');

  // before 4.49.2 only the newest thread id was kept: that thread's time stands in
  await g.ev(`localStorage.removeItem('mm.forumSeenAt'); localStorage.setItem('mm.forumSeen', '3')`);
  await add(g, `F.replies = F.replies.filter((r) => r.id < 10); F.threads.find((t) => t.id === 2).last_at = '${ago(0.5)}'`);
  eq(await check(g), [false, '4 new', true], 'an old mm.forumSeen: counted from that thread (blog post, three replies)');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
