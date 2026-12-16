// The forum (4.48, Phil, Dec 13): threads in five categories (the Dev blog's are in 229-dev-blog), from the title card
// and the menu. Guests read, vote and report; named players start threads (with one of their public resorts) and reply;
// Phil pins, locks, sets a status and works through reports. A thread's link opens it, and a visit from a thread comes
// back to it. Before forum.sql is run, it says it isn't open yet.
import { openGame, eq, assert } from '../harness.mjs';
const db = (g) => g.ev(`JSON.parse(localStorage.getItem('FAKE_DB'))`);
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split("\n")[0]}`); });
const body = (g) => g.ev(`$('forum').hidden ? '' : $('fBody').innerText.replace(/\\s+/g, ' ')`);
const rows = (g) => g.ev(`[...$('fBody').querySelectorAll('.f-row b')].map((b) => b.textContent)`);
const toastText = (g) => g.ev(`$('toast').textContent`);
const fsel = (f, v) => `#fBody [data-f=${f}]${v != null ? `[data-v="${v}"]` : ''}`;
export default async function ({ browser, url }) {
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const seed = `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}');
    d.rows.push({ id: 'r-sam', owner: 'user-A', public: true, updated_at: '${day(0)}', summary: { name: 'Sam Peak', season: 2, bestGuests: 800, lifts: 4, trails: 9, mt: 'juniper', creator: 'Sam' } });
    d.rows.push({ id: 'r-kim', owner: 'kim', public: true, updated_at: '${day(0)}', summary: { name: 'Kim Bowl', season: 3, bestGuests: 900, lifts: 5, trails: 12, mt: 'maple', creator: 'Kim' } });
    d.profiles = { 'user-A': { name: 'Sam', public: true }, kim: { name: 'Kim', public: true }, 'u-phil': { name: 'Phil', public: true } };
    const T = [], H = Date.parse('Nov 16, 2026'); // the older blog post's date: four old threads are older still
    for (let i = 1; i <= 24; i++) T.push({ id: i, cat: i % 2 ? 'general' : 'tips', user_id: 'kim', name: 'Kim', dev: false, title: 'Old thread ' + i, body: 'Words ' + i, resort: null, resort_name: null, resort_mt: null,
      status: null, status_note: null, pinned: false, locked: false, hidden: false, votes: 0, replies: 0, last_at: new Date(H + (i - 4.5) * 3600e3).toISOString(), created_at: '${day(30)}' });
    T.push({ id: 25, cat: 'ideas', user_id: 'u-phil', name: 'Phil', dev: true, title: 'Freeride bowl', body: 'Mark out an ungroomed bowl.\\n\\nFrom the old roadmap.', resort: null, resort_name: null, resort_mt: null,
      status: 'exploring', status_note: null, idea: 'freeride-bowl', pinned: false, locked: false, hidden: false, votes: 67, replies: 1, last_at: '${day(1)}', created_at: '${day(20)}' });
    T.push({ id: 26, cat: 'ideas', user_id: 'kim', name: 'Kim', dev: false, title: 'Night races', body: 'Races under the lights', resort: null, resort_name: null, resort_mt: null,
      status: 'exploring', status_note: null, pinned: false, locked: false, hidden: false, votes: 3, replies: 0, last_at: '${day(2)}', created_at: '${day(2)}' });
    const blog = (id, post, title, text, at, last, replies) => ({ id, cat: 'blog', user_id: 'u-phil', name: 'Phil', dev: true, title, body: text + '\\n\\nPhil', post, resort: null, resort_name: null, resort_mt: null,
      status: null, status_note: null, pinned: false, locked: false, hidden: false, votes: 0, replies, last_at: last, created_at: at });
    T.push(blog(27, 'hello-players', 'Hello players!', 'One month ago, I started Mountain Mogul.', new Date(H).toISOString(), new Date(H).toISOString(), 0));
    T.push(blog(28, 'happy-december', 'Happy December!', 'Happy December, everybody!', '2026-12-02T12:00:00Z', '${day(9)}', 1));
    d.forum = { threads: T, replies: [{ id: 1, thread_id: 25, user_id: 'kim', name: 'Kim', dev: false, body: 'Yes please!', hidden: false, created_at: '${day(1)}' },
      { id: 2, thread_id: 28, user_id: 'kim', name: 'Kim', dev: false, body: 'Campaign mode!', hidden: false, created_at: '${day(9)}' }], votes: [], reports: [] };
    localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;

  // A guest on the title screen: the Forum card says there's something new
  const g = await openGame(browser, url);
  await g.ev(seed);
  await until(g, `CLOUD.ready`);
  await g.ev(`(async () => { blogAt = 0; await checkBlog(); })()`);
  eq(await g.ev(`[$('blogNew').hidden, $('blogCard').querySelector('b').textContent]`), [false, 'Forum'], 'the Forum card is tagged new');
  await g.click('#blogCard');
  await until(g, `FORUM && FORUM.list`);
  eq(await g.ev(`$('blogNew').hidden`), true, 'opening it clears the tag');
  let r = await rows(g);
  eq(r.slice(0, 3), ['Freeride bowl', 'Night races', 'Happy December!'], 'Latest: newest activity first, the Dev blog’s posts among them');
  eq(r.length, 20, 'a page of 20 threads');
  assert(await g.ev(`!!$('fBody').querySelector('[data-f=more]')`), 'Show more');
  await g.click(fsel('more')); await until(g, `!$('fBody').querySelector('[data-f=more]')`);
  r = await rows(g);
  eq([r.length, r[23], r[r.length - 1]], [28, 'Hello players!', 'Old thread 1'], 'the rest, with the older blog post in its place');
  assert(/📝 Dev blog Hello players!/.test(await body(g)), 'tagged Dev blog');
  assert(/💡 Feature requests.*Exploring/.test(await body(g)), 'the category and status show under All');

  // Feature requests: Top first; vote as a guest
  await g.click(fsel('cat', 'ideas')); await until(g, `FORUM.cat === 'ideas' && FORUM.list`);
  eq([await rows(g), await g.ev(`FORUM.sort`)], [['Freeride bowl', 'Night races'], 'top'], 'feature requests, most wanted first');
  // (4.66) an author's name in the list opens their card, not the thread; the rest of the row opens the thread
  await until(g, `$('fBody').querySelector('.f-row .who-link[data-who=kim]')`);
  await g.ev(`$('fBody').querySelector('.f-row .who-link[data-who=kim]').click()`);
  await until(g, `!$('plBox').hidden && CR.st !== 'loading'`);
  eq(await g.ev(`[FORUM.view, $('plTitle').textContent]`), ['list', 'Kim'], 'the name opens Kim’s card over the list');
  await g.ev(`closeCreator()`);
  const box = await g.ev(`(() => { const r = $('fBody').querySelector('.f-open[data-v="25"]').closest('.f-row').getBoundingClientRect(); return [r.right - 30, r.bottom - 8]; })()`);
  await g.page.mouse.click(box[0], box[1]); await until(g, `FORUM.thread && FORUM.thread.id === 25 && FORUM.replies`); // a corner of the row, away from the title

  let b = await body(g);
  assert(/Freeride bowl.*Phil Developer.*Mark out an ungroomed bowl\. From the old roadmap\./i.test(b) && /1 reply.*Kim.*Yes please!/.test(b), `the thread and its replies (${b})`);
  assert(/Sign in on the title screen to reply/.test(b), 'a guest is told how to reply');
  assert(!(await g.ev(`!!$('fBody').querySelector('[data-f=quote]')`)), 'no Reply buttons for a guest');
  await g.click(fsel('vote')); await until(g, `FORUM.votes.has(25)`);
  eq(await g.ev(`$('fBody').querySelector('[data-f=vote]').textContent`), '👍 I’d use this · 68', 'a guest votes');
  await g.click(fsel('vote')); await until(g, `!FORUM.votes.has(25)`);
  eq(await g.ev(`$('fBody').querySelector('[data-f=vote]').textContent`), '👍 I’d use this · 67', 'and takes it back');
  await g.click(fsel('rep')); await g.click(fsel('repYes')); await until(g, `FORUM.reported.size === 1`);
  eq((await db(g)).forum.reports.map((x) => [x.kind, x.target]), [['thread', 25]], 'a guest reports a thread');

  // the Dev blog: Phil's posts, newest first, with nothing to start for anyone else
  await g.click(fsel('back')); await g.click(fsel('cat', 'blog')); await until(g, `FORUM.cat === 'blog' && FORUM.list`);
  eq(await rows(g), ['Happy December!', 'Hello players!'], 'the Dev blog’s posts');
  assert(!(await g.ev(`!!$('fBody').querySelector('[data-f=new]')`)), 'no New thread on the blog');

  // a named player: a new tip with their resort, then a reply
  await g.ev(`__fakeSwitch('user-A', 'a@example.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile`);
  await g.ev(`CLOUD.own = [{ id: 'r-sam', name: 'Sam Peak', mt: 'juniper', public: true }]`);
  await g.click('#blogCard'); await until(g, `FORUM && FORUM.list`);
  await g.click(fsel('cat', 'tips')); await until(g, `FORUM.cat === 'tips' && FORUM.list`);
  await g.click(fsel('new'));
  eq(await g.ev(`$('fBody').querySelector('[data-f=ncat]').value`), 'tips', 'a new thread starts in the category you were in');
  await g.click(fsel('post')); await g.wait(100);
  assert(/title of a few words/.test(await toastText(g)), 'a title is needed');
  await g.page.fill('#fBody [data-f=ntitle]', 'Two chairs side by side');
  await g.page.fill('#fBody [data-f=nbody]', 'Build a second chair  next to the first.\n\n\n\nLines halve.');
  await g.page.selectOption('#fBody [data-f=nresort]', 'r-sam');
  await g.click(fsel('post')); await until(g, `FORUM.view === 'thread' && FORUM.thread && FORUM.thread.id === 29`);
  b = await body(g);
  assert(/Two chairs side by side.*Sam.*Build a second chair next to the first\. Lines halve\./.test(b) && /Resort Sam Peak Visit/i.test(b), `posted, tidied, with the resort (${b})`);
  assert(!(await g.ev(`!!$('fBody').querySelector('[data-f=vote]')`)) && !(await g.ev(`!!$('fBody').querySelector('[data-f=rep]')`)), 'no vote or report on your own');
  await g.page.fill('#fBody textarea[data-f=reply]', 'Worked for me.');
  await g.click(fsel('send')); await until(g, `FORUM.replies && FORUM.replies.length === 1`);
  assert(/1 reply.*Sam Started it.*Worked for me\./i.test(await body(g)), 'a reply, marked as from the thread’s starter');
  // a reply can show one of your resorts too (4.66, Phil: "allow replies to embed their resort")
  await g.page.fill('#fBody textarea[data-f=reply]', 'Here is mine.');
  await g.page.selectOption('#fBody [data-f=rresort]', 'r-sam');
  await g.click(fsel('send')); await until(g, `FORUM.replies && FORUM.replies.length === 2`);
  assert(/Here is mine\. Resort Sam Peak Visit/i.test(await body(g)), 'the reply shows the resort, with Visit');
  eq(await g.ev(`[$('fBody').querySelector('[data-f=rresort]').value, $('fBody').querySelectorAll('.cmt-list .f-resort [data-f=visit][data-v="r-sam"]').length]`), ['', 1], 'the choice goes back to None; one Visit in the replies');
  // before supabase/forum-reply-resort.sql is run: the reply still goes, without the resort, and says so
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.noReplyResort = true; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.page.fill('#fBody textarea[data-f=reply]', 'And again.');
  await g.page.selectOption('#fBody [data-f=rresort]', 'r-sam');
  await g.click(fsel('send')); await until(g, `FORUM.replies && FORUM.replies.length === 3`);
  { const tt = await toastText(g); assert(/without the resort/.test(tt), 'it says the resort was left out: ' + tt + ' ' + JSON.stringify(await g.ev(`FORUM.replies.map((r) => [r.body, r.resort])`))); }
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); delete d.noReplyResort; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  // Reply quotes (Phil, Dec 16: "a quote reply or reply feature for the forum"): a reply's Reply button puts "> Name: words"
  // in the box after what's written, the post's too; posted, a quote shows as a grey block with the name in bold
  await g.page.fill('#fBody textarea[data-f=reply]', 'Agreed.');
  const rid = (t) => g.ev(`FORUM.replies.find((r) => r.body === ${JSON.stringify(t)}).id`);
  await g.click(`#fBody .cmt-list [data-f=quote][data-id="${await rid('Worked for me.')}"]`);
  eq(await g.ev(`[$('fBody').querySelector('textarea[data-f=reply]').value, FORUM.draft === $('fBody').querySelector('textarea[data-f=reply]').value, document.activeElement.dataset.f]`),
    ['Agreed.\n\n> Sam: Worked for me.\n\n', true, 'reply'], 'Reply adds a quote after the words already there, and focuses the box');
  await g.page.fill('#fBody textarea[data-f=reply]', '');
  await g.click('#fBody .f-acts [data-f=quote][data-id="0"]');
  await g.page.keyboard.type('Yes, it halves them.');
  await g.click(fsel('send')); await until(g, `FORUM.replies && FORUM.replies.length === 4`);
  eq((await db(g)).forum.replies.at(-1).body, '> Sam: Build a second chair next to the first. Lines halve.\n\nYes, it halves them.', 'the post quoted, then the answer');
  eq(await g.ev(`(() => { const li = [...$('fBody').querySelectorAll('.cmt-list > li')].at(-1), q = li.querySelector('blockquote.f-quote'); return [q && q.querySelector('b').textContent, q && q.textContent, li.querySelector('p').textContent]; })()`),
    ['Sam:', 'Sam: Build a second chair next to the first. Lines halve.', 'Yes, it halves them.'], 'the quote shows as a block, the answer below it');
  // quoting a reply that quotes leaves the older quote out
  await g.click(`#fBody .cmt-list [data-f=quote][data-id="${await g.ev('FORUM.replies.at(-1).id')}"]`);
  eq(await g.ev(`$('fBody').querySelector('textarea[data-f=reply]').value`), '> Sam: Yes, it halves them.\n\n', 'only the newest words are quoted');
  await g.page.fill('#fBody textarea[data-f=reply]', ''); await g.ev(`FORUM.draft = ''`);
  await g.click(fsel('back')); await until(g, `FORUM.view === 'list' && FORUM.list`);
  eq((await rows(g))[0], 'Two chairs side by side', 'the new thread is first in Tips');
  await g.click(fsel('new')); await g.page.fill('#fBody [data-f=ntitle]', 'Another one'); await g.page.fill('#fBody [data-f=nbody]', 'x');
  await g.click(fsel('post')); await g.wait(200);
  assert(/Slow down/.test(await toastText(g)), 'one thread a minute');
  await g.click(fsel('back'));

  // bug reports point to private feedback
  await g.click(fsel('cat', 'bugs')); await until(g, `FORUM.cat === 'bugs' && FORUM.list`);
  assert(/Send it privately/.test(await body(g)), 'bug reports offer private feedback');
  await g.click(fsel('feedback'));
  eq(await g.ev(`[$('forum').hidden, $('feedbackBox').hidden]`), [true, false], 'which opens Feedback');
  await g.ev(`$('feedbackBox').hidden = true`);

  // a thread's link opens it; Visit goes to the resort, and Back to the forum comes back
  await g.page.goto(url + '?thread=29'); await until(g, `CLOUD.ready && FORUM && FORUM.thread && FORUM.thread.id === 29`);
  assert(/Two chairs side by side/.test(await body(g)), 'the link opened the thread');
  eq(await g.ev(`location.search`), '', 'and is tidied from the address');
  await g.ev(`(async () => { const d = JSON.parse(localStorage.getItem('FAKE_DB')), k = d.rows.find((r) => r.id === 'r-kim');
    k.save = saveData(false); k.summary.mt = 'juniper'; const t = d.forum.threads.find((x) => x.id === 29); Object.assign(t, { resort: 'r-kim', resort_name: 'Kim Bowl', resort_mt: 'juniper' });
    localStorage.setItem('FAKE_DB', JSON.stringify(d)); CLOUD.boardAt = 0; await loadBoard(true); await forumOpen('29'); })()`);
  await g.click(fsel('visit')); await until(g, `visiting && visiting.id === 'r-kim'`);
  eq(await g.ev(`[$('visitHome').textContent, $('forum').hidden]`), ['Back to the forum', true], 'visiting, with the way back');
  await g.click('#visitHome'); await until(g, `!visiting && FORUM && FORUM.thread && FORUM.thread.id === 29`);
  assert(/Two chairs side by side/.test(await body(g)), 'back on the thread');
  // from a resort on another mountain the page reloads: the thread is kept for the title screen
  await g.ev(`sessionStorage.setItem('mm.forumBack', '25')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && FORUM && FORUM.thread && FORUM.thread.id === 25`);
  eq(await g.ev(`sessionStorage.getItem('mm.forumBack')`), null, 'back on the thread after a reload, once');
  await g.ev(`closeForum()`);

  // Phil: owner tools and the reports queue
  await g.ev(`__fakeSwitch('u-phil', 'phildbs@gmail.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile`);
  await g.ev(`openForum({ thread: '26' })`); await until(g, `FORUM.thread && FORUM.thread.id === 26`);
  await g.page.selectOption('#fBody [data-f=modstatus]', 'planned'); await until(g, `FORUM.thread.status === 'planned'`);
  await g.page.fill('#fBody [data-f=modnote]', 'Next month'); await g.click(fsel('modnoteSave')); await until(g, `FORUM.thread.status_note === 'Next month'`);
  await g.click(`#fBody [data-f=mod][data-k=pinned]`); await until(g, `FORUM.thread.pinned`);
  await g.click(`#fBody [data-f=mod][data-k=locked]`); await until(g, `FORUM.thread.locked`);
  assert(/📌 Pinned.*Planned · Next month.*🔒 Locked/.test(await body(g)), 'pinned, planned with a note, locked');
  await g.click(fsel('back')); await until(g, `FORUM.view === 'list' && FORUM.list`);
  eq((await rows(g))[0], 'Night races', 'a pinned thread comes first');
  await g.click(fsel('cat', 'reports')); await until(g, `FORUM.reports`);
  assert(/Phil.*1 report.*Freeride bowl/i.test(await body(g)), `the reported thread is in the queue (${await body(g)})`);
  await g.click(fsel('qkeep')); await until(g, `FORUM.reports && FORUM.reports.length === 0`);
  assert(/No reports waiting/.test(await body(g)), 'kept: the queue is empty');
  eq((await db(g)).forum.reports.length, 0, 'and its report is cleared');

  // others can't reply to a locked thread
  await g.ev(`__fakeSwitch('user-A', 'a@example.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile`);
  await g.ev(`openForum({ thread: '26' })`); await until(g, `FORUM.thread && FORUM.thread.id === 26`);
  assert(/This thread is locked/.test(await body(g)) && !(await g.ev(`!!$('fBody').querySelector('textarea')`)) && !(await g.ev(`!!$('fBody').querySelector('[data-f=quote]')`)), 'locked: no reply box or Reply buttons');
  assert(!(await g.ev(`!!$('fBody').querySelector('.f-mod')`)), 'no owner tools for players');

  // on a phone: the whole screen, nothing wider than it
  const p = await openGame(browser, url, { width: 390, height: 800, hasTouch: true });
  await p.ev(seed); await until(p, `CLOUD.ready`);
  await p.ev(`openForum()`); await until(p, `FORUM && FORUM.list`);
  eq(await p.ev(`(() => { const r = document.querySelector('#forum .fmodal').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), $('fBody').scrollWidth <= $('fBody').clientWidth]; })()`), [390, 800, true], 'full screen on a phone');
  await p.click(fsel('open', '25')); await until(p, `FORUM.thread && FORUM.replies`);
  eq(await p.ev(`$('fBody').scrollWidth <= $('fBody').clientWidth`), true, 'a thread fits too');

  // before forum.sql: it says so
  await p.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.noForum = true; localStorage.setItem('FAKE_DB', JSON.stringify(d)); closeForum(); })()`);
  await p.ev(`openForum()`); await until(p, `FORUM && FORUM.list`);
  assert(/isn’t open yet/.test(await body(p)), 'the forum says it isn’t open yet');

  eq(g.errors, [], 'no page errors');
  eq(p.errors, [], 'no page errors on the phone');
  await g.page.close(); await p.page.close();
}
