// A shorter menu, and unread dots in the forum (Phil, Dec 15: "the list is too long. Maybe have a settings card", "unread
// dots … so you can see where the new post or reply is"). Display options sit on a Settings card with a way back; a forum
// thread with something posted since you last read it has a dot until you open it, its new replies say New, and Mark all
// read clears them. Someone opening the forum for the first time sees no dots; a player from before starts at their last visit.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split("\n")[0]}`); });
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  // the menu
  const shown = () => g.ev(`[...document.querySelectorAll('#menu button, #menu a')].filter((b) => b.offsetParent).map((b) => b.id)`);
  await g.click('#badge');
  const main = await shown();
  for (const id of ['mGoalsMenu', 'commBtn', 'mBlog', 'mFeedback', 'mGuide', 'mSet', 'mTitle']) assert(main.includes(id), `${id} on the main menu (${main})`);
  for (const id of ['mUnits', 'mMusic', 'mGfx', 'mPrivacy', 'mFull']) assert(!main.includes(id), `${id} moved to Settings`);
  assert(main.length <= 14, `the main menu is short: ${main.length} items`);
  eq(await g.ev(`[$('mGuide').getAttribute('href'), $('mGuide').target]`), ['guide.html', '_blank'], 'the player’s guide opens in a new tab, so the game keeps running (4.63.0)');
  await g.click('#mSet');
  const set = await shown();
  for (const id of ['mSetBack', 'mUnits', 'mTemp', 'mClock', 'mEuro', 'mMusic', 'mGfx', 'mEdges', 'mTips', 'mHint', 'mPrivacy']) assert(set.includes(id), `${id} on the Settings card (${set})`);
  assert(!set.includes('mTitle'), 'the main list is hidden');
  await g.click('#mUnits'); eq(await g.ev(`[units.metric, $('menu').hidden, $('menuSet').hidden]`), [true, false, false], 'a setting changes and the card stays open');
  await g.click('#mSetBack'); assert((await shown()).includes('mTitle'), 'back to the main list');
  await g.click('#mSet'); await g.click('#badge'); await g.click('#badge');
  assert((await shown()).includes('mTitle'), 'opening the menu again starts on the main list');
  await g.click('#badge');

  // the forum
  const ago = (h) => // negative: after now, so after the forum was first opened
    new Date(Date.now() - h * 3600e3).toISOString();
  const th = (id, title, at) => `{ id: ${id}, cat: 'general', user_id: 'kim', name: 'Kim', dev: false, title: '${title}', body: 'Words', resort: null, resort_name: null, resort_mt: null, status: null, status_note: null, post: null, pinned: false, locked: false, hidden: false, votes: 0, replies: 0, last_at: '${at}', created_at: '${at}' }`;
  const rep = (id, thread, at) => `F.replies.push({ id: ${id}, thread_id: ${thread}, user_id: 'kim', name: 'Kim', dev: false, body: 'Reply ${id}', hidden: false, created_at: '${at}' }); Object.assign(F.threads.find((t) => t.id === ${thread}), { last_at: '${at}', replies: F.replies.filter((r) => r.thread_id === ${thread}).length })`;
  const add = (code) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); const F = d.forum; ${code}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.profiles = { kim: { name: 'Kim', public: true } };
    d.forum = { threads: [${th(1, 'Powder day', ago(50))}, ${th(2, 'Best lifts', ago(40))}], replies: [], votes: [], reports: [] }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await until(g, 'CLOUD.ready');
  const dots = async () => { await g.ev(`openForum()`); await until(g, `FORUM && FORUM.list`); return g.ev(`[...$('fBody').querySelectorAll('.f-row')].filter((r) => r.querySelector('.f-dot')).map((r) => r.querySelector('b').textContent)`); };
  eq(await dots(), [], 'first time in the forum: no dots');
  eq(await g.ev(`!!$('fBody').querySelector('[data-f=markAll]')`), false, 'and no Mark all read');
  await g.ev(`closeForum()`);
  await add(`F.threads.push(${th(3, 'Night skiing', ago(-0.05))}); ${rep(1, 1, ago(-0.06))}; ${rep(2, 1, ago(-0.07))}`);
  eq((await dots()).sort(), ['Night skiing', 'Powder day'], 'a new thread and a thread with new replies have dots');
  await g.ev(`forumOpen('1')`); await until(g, `FORUM.thread && FORUM.replies`);
  eq(await g.ev(`[...$('fBody').querySelectorAll('.cmt-list li.f-new')].length`), 2, 'its two new replies say New');
  await g.ev(`forumBack()`); await until(g, `FORUM.view === 'list' && FORUM.list`);
  eq(await g.ev(`[...$('fBody').querySelectorAll('.f-row .f-dot')].length`), 1, 'the opened thread loses its dot');
  await g.ev(`closeForum()`);
  await add(`${rep(3, 1, ago(-0.1))}`);
  eq((await dots()).sort(), ['Night skiing', 'Powder day'], 'a later reply brings the dot back');
  await g.ev(`forumOpen('1')`); await until(g, `FORUM.thread && FORUM.replies`);
  eq(await g.ev(`[...$('fBody').querySelectorAll('.cmt-list li.f-new')].map((li) => li.innerText.includes('Reply 3'))`), [true], 'only the newest reply says New');
  await g.ev(`forumBack()`); await until(g, `FORUM.view === 'list' && FORUM.list`);
  await g.click('#fBody [data-f=markAll]');
  eq(await g.ev(`[...$('fBody').querySelectorAll('.f-row .f-dot')].length`), 0, 'Mark all read clears the dots');
  await g.ev(`closeForum()`);
  eq(await dots(), [], 'and they stay cleared');
  await g.ev(`closeForum()`);

  // a player from before this release: what came since their last visit has dots
  await g.ev(`(() => { localStorage.removeItem('mm.forumBase'); localStorage.removeItem('mm.forumRead'); localStorage.setItem('mm.forumSeenAt', '${ago(45)}'); FPEEK.at = ''; })()`);
  eq((await dots()).sort(), ['Best lifts', 'Night skiing', 'Powder day'], 'everything since the last visit has a dot');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'Settings card; forum dots for new threads and replies';
}
