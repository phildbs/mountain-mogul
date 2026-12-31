// The forum tells you what's for you (5.10, Phil, Dec 31: "Yes, build the first three"): the Forum card and the menu say
// when someone answers your thread or quotes you, and when an idea you suggested or voted for is released; feature requests
// have Open, Planned and Released; a new thread's title (in the forum and the Feedback box) shows similar threads.
// SHOTS=1 also saves pictures of it.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split('\n')[0]}`); });
const at = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const T = (id, cat, who, title, status, h, x = {}) => ({ id, cat, user_id: who, name: who === 'user-A' ? 'Sam' : 'Kim', dev: false, title, body: x.body || 'Words', resort: null, resort_name: null, resort_mt: null, status, status_note: x.note || null, post: null,
  pinned: false, locked: false, hidden: false, votes: x.votes || 0, replies: 0, last_at: at(x.last ?? h), created_at: at(h) });
const R = (id, thread_id, who, body, h, x = {}) => ({ id, thread_id, user_id: who, name: x.dev ? 'MossQuake' : who === 'user-A' ? 'Sam' : 'Kim', dev: !!x.dev, body, hidden: !!x.hidden, created_at: at(h) });
const forum = () => ({ reports: [], votes: [{ thread_id: 4, user_id: 'user-A' }, { thread_id: 5, user_id: 'user-A' }, { thread_id: 6, user_id: 'user-A' }],
  threads: [T(1, 'ideas', 'user-A', 'Sauna', 'exploring', 300, { last: 5 }), T(2, 'general', 'kim', 'Powder day', null, 200, { last: 4 }), T(3, 'ideas', 'user-A', 'Night races', 'exploring', 1000, { last: 900 }),
    T(4, 'ideas', 'kim', 'Cross country skiing', 'released', 400, { last: 6, note: '5.6', votes: 6, body: 'A groomed trail with two tracks' }), T(5, 'ideas', 'kim', 'Ticket booth', 'released', 900, { last: 850, votes: 3 }),
    T(6, 'ideas', 'kim', 'Rope tow', 'exploring', 300, { votes: 2 }), T(7, 'ideas', 'kim', 'Helicopter', 'planned', 300, { votes: 4 }), T(8, 'ideas', 'kim', 'Moved here', null, 310)],
  replies: [R(1, 1, 'phil', 'Good idea!', 9, { dev: true }), R(2, 1, 'kim', 'Yes please', 5), R(3, 2, 'user-A', 'It snowed', 20), R(4, 2, 'kim', '> Sam: It snowed\n\nLots!', 4), R(5, 2, 'kim', '> Samuel: no\n\nNot for Sam', 3.9),
    R(6, 3, 'phil', 'Too long ago', 900, { dev: true }), R(7, 1, 'kim', 'taken down', 2, { hidden: true }), R(8, 6, 'phil', 'On someone else’s thread', 1, { dev: true })] });
export default async function ({ browser, url }) {
  for (const phone of [false, true]) {
    const g = await openGame(browser, url, phone ? { width: 390, height: 780, hasTouch: true } : {});
    await until(g, 'CLOUD.ready');
    await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.profiles = { 'user-A': { name: 'Sam', public: true } }; d.forum = ${JSON.stringify(forum())}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); __fakeSwitch('user-A', 'a@example.com'); })()`);
    await g.ev('location.reload()').catch(() => {}); await g.reloaded();
    await until(g, 'CLOUD.ready && CLOUD.profile');
    const edit = (code) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')), F = d.forum; ${code}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
    const check = async () => { await g.ev(`(async () => { blogAt = 0; await checkBlog(); })()`); return g.ev(`[$('blogNew').hidden ? '' : $('blogNew').textContent, $('mBlogYou').hidden ? '' : $('mBlogYou').textContent]`); };
    const you = () => g.ev(`FYOU.list.map((x) => [x.t.id, x.n, x.out, x.first ? x.first.id : 0])`);
    const shot = (n) => (process.env.SHOTS ? g.page.screenshot({ path: `out/forum-you-${n}-${phone ? 'phone' : 'desktop'}.png` }) : null);
    const fits = () => g.ev(`(() => { const m = document.querySelector('#forum .fmodal'); return m.scrollWidth <= m.clientWidth; })()`);

    // never opened the forum on this device: answers to your thread and quotes of you count, for 30 days; old releases don't
    eq([await check(), await you()], [['4 for you', '4 for you'], [[2, 1, false, 4], [1, 2, false, 1], [4, 0, true, 0]]], 'two answers, a quote and a released idea; not a longer name, a hidden reply, an old one or someone else’s thread');
    await shot('card');
    // more than one: the list, with what's for you on top
    await g.click('#blogCard'); await until(g, 'FORUM && FORUM.list');
    eq(await g.ev(`[...document.querySelectorAll('.f-you li b')].map((b) => b.textContent)`), ['Powder day', 'Sauna', 'Cross country skiing'], 'For you, newest first');
    const box = await g.ev(`document.querySelector('.f-you').innerText.replace(/\\s+/g, ' ')`);
    assert(/Kim replied to you/.test(box) && /2 replies, the newest from Kim/.test(box) && /Released · 5\.6 You voted for it/.test(box), box);
    eq(await fits(), true, 'nothing runs off the side'); await shot('list');
    // opening one goes to the first answer and takes it off; closing the forum keeps the rest on the card
    await g.click('.f-you [data-v="1"]'); await until(g, 'FORUM.thread && FORUM.replies.length');
    eq(await g.ev(`document.querySelector('#fBody li.f-found').dataset.r`), '1', 'opens at the first answer');
    await g.ev(`closeForum()`);
    eq(await g.ev(`$('blogNew').textContent`), '2 for you', 'the rest stay on the card');
    eq(await check(), ['2 for you', '2 for you'], 'and after looking again');
    await g.ev(`openForum({ thread: '4' })`); await until(g, 'FORUM.thread'); await g.ev('closeForum()');
    eq(await check(), ['1 reply to you', '1 reply to you'], 'a released idea is told once');
    // just one: the card opens its thread, and Back goes to the list
    await g.click('#blogCard'); await until(g, 'FORUM && FORUM.thread');
    eq(await g.ev(`[FORUM.thread.id, document.querySelector('#fBody li.f-found').dataset.r]`), [2, '4'], 'straight to the answer');
    await g.click('#fBody [data-f=back]'); await until(g, 'FORUM.list');
    eq(await g.ev(`!!document.querySelector('.f-you')`), false, 'nothing left for you'); await g.ev('closeForum()');
    await g.wait(50); eq((await check())[1], '', 'the menu’s tag goes');

    // an idea you voted for and one you suggested are released: told, once; Mark all read clears
    await edit(`F.threads.find((t) => t.id === 6).status = 'released'`); eq((await check())[0], 'Idea released', 'an idea you voted for');
    await edit(`F.threads.find((t) => t.id === 3).status = 'released'`); eq((await check())[0], '2 ideas released', 'and your own, though it’s old');
    await g.ev('openForum()'); await until(g, 'FORUM.list');
    assert(/You suggested it/.test(await g.ev(`document.querySelector('.f-you').innerText`)), 'your own says so');
    await g.click('#fBody [data-f=markAll]'); await g.ev('closeForum()'); await g.wait(50); eq((await check())[1], '', 'Mark all read');
    // writing in the thread, on any device, counts as reading it
    await edit(`F.replies.push(Object.assign(${JSON.stringify(R(20, 1, 'kim', 'More', 0))}, { created_at: new Date(Date.now() + 5000).toISOString() }))`);
    eq((await check())[1], '1 reply to you', 'a new answer');
    await edit(`F.replies.push(Object.assign(${JSON.stringify(R(21, 1, 'user-A', 'Thanks', 0))}, { created_at: new Date(Date.now() + 6000).toISOString() }))`);
    eq((await check())[1], '', 'you answered it elsewhere');
    // the menu looks too, and a guest on this device sees none of it
    await edit(`F.replies.push(Object.assign(${JSON.stringify(R(22, 1, 'kim', 'Once more', 0))}, { created_at: new Date(Date.now() + 7000).toISOString() }))`);
    await g.ev(`(() => { blogAt = 0; $('badge').click(); })()`); await until(g, `!$('mBlogYou').hidden`);
    eq(await g.ev(`$('mBlog').textContent`), 'Forum and dev blog1 reply to you', 'the menu says so'); await g.ev('closeMenu()');

    // Open, Planned and Released, with how many
    await g.ev('openForum()'); await until(g, 'FORUM.list'); await g.click('#fBody [data-f=cat][data-v=ideas]'); await until(g, `FORUM.list && FORUM.counts`);
    const rows = () => g.ev(`[...document.querySelectorAll('#fBody .f-open')].map((b) => b.textContent)`), tab = async (v) => { await g.click(`#fBody [data-f=show][data-v=${v}]`); await until(g, `FORUM.show === '${v}' && FORUM.list`); return rows(); };
    eq(await g.ev(`[...document.querySelectorAll('#fBody [data-f=show]')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : ''))`), ['Open 2*', 'Planned 1', 'Released 4'], 'three tabs');
    eq(await rows(), ['Sauna', 'Moved here'].sort((a, b) => (a < b ? -1 : 1)), 'Open first, one without a status too');
    eq([await tab('planned'), await tab('released')], [['Helicopter'], ['Cross country skiing', 'Rope tow', 'Ticket booth', 'Night races']], 'Planned; Released with the newest activity first');
    eq(await fits(), true, 'the tabs fit'); await shot('tabs');

    // similar threads while a title is written; opening one and coming back keeps what you wrote
    await g.click('#fBody [data-f=new]');
    const sim = (sel = '#fBody [data-f=sim]') => g.ev(`[...document.querySelectorAll('${sel} li b')].map((b) => b.textContent)`);
    await g.page.fill('#fBody [data-f=nbody]', 'With a groomer.'); await g.page.fill('#fBody [data-f=ntitle]', 'Please add cross-country trails');
    await until(g, `document.querySelector('#fBody [data-f=sim] li')`);
    eq(await sim(), ['Cross country skiing'], 'a similar thread'); eq(await fits(), true, 'it fits'); await shot('similar');
    await g.click('#fBody [data-f=simOpen]'); await until(g, 'FORUM.thread');
    assert(/Back to your new thread/.test(await g.ev(`$('fBody').innerText`)), 'a way back to the draft');
    await g.click('#fBody [data-f=back]');
    eq(await g.ev(`['ntitle', 'nbody'].map((f) => document.querySelector('#fBody [data-f=' + f + ']').value)`), ['Please add cross-country trails', 'With a groomer.'], 'what you wrote is still there');
    await until(g, `document.querySelector('#fBody [data-f=sim] li')`);
    await g.page.fill('#fBody [data-f=ntitle]', 'Curling rink'); await until(g, `!document.querySelector('#fBody [data-f=sim] li')`);
    await g.ev('closeForum()');
    // the Feedback box, when it also posts to the forum
    await g.ev(`openFeedback('idea')`); await g.page.fill('#fbText', 'A sauna by the hotel.'); await g.page.check('#fbPub');
    await until(g, `document.querySelector('#fbSim li')`); eq(await sim('#fbSim'), ['Sauna'], 'the Feedback box shows them too');
    await g.click('#fbSim [data-f=simOpen]'); await until(g, 'FORUM && FORUM.thread');
    eq(await g.ev(`[FORUM.thread.id, $('feedbackBox').hidden, $('fbText').value]`), [1, true, 'A sauna by the hotel.'], 'opens it and keeps the words');
    await g.ev('closeForum()');
    eq(g.errors, [], 'no page errors'); await g.page.close();
  }

  // a guest who voted hears when the idea is out
  const g = await openGame(browser, url); await until(g, 'CLOUD.ready');
  const gu = await g.ev(`CLOUD.uid`), F = forum(); F.votes = [{ thread_id: 6, user_id: gu }];
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.forum = ${JSON.stringify(F)}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.ev(`(async () => { blogAt = 0; await checkBlog(); })()`); eq(await g.ev(`$('mBlogYou').hidden`), true, 'nothing yet');
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.forum.threads.find((t) => t.id === 6).status = 'released'; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.ev(`(async () => { blogAt = 0; await checkBlog(); })()`); eq(await g.ev(`$('mBlogYou').textContent`), 'Idea released', 'a guest’s vote');

  // ?forumDemo=1: made-up replies, nothing sent or kept
  const db0 = await g.ev(`localStorage.getItem('FAKE_DB')`);
  await g.page.goto(url + '?forumDemo=1'); await g.reloaded(); await until(g, `FYOU.list.length`);
  eq(await g.ev(`[$('blogNew').textContent, FYOU.list.length]`), ['3 for you', 3], 'the demo’s card');
  await g.click('#blogCard'); await until(g, 'FORUM && FORUM.list'); await g.ev(`forumOpen('7')`); await until(g, 'FORUM.thread');
  await g.click('#fBody [data-f=vote]'); await until(g, 'FORUM.votes.has(7)'); eq(await g.ev('FORUM.thread.votes'), 5, 'a pretend vote');
  await g.page.fill('#fBody textarea[data-f=reply]', 'Hello'); await g.click('#fBody [data-f=send]'); await until(g, `/preview/.test($('toast').textContent)`);
  eq(await g.ev(`[JSON.stringify(JSON.parse(localStorage.getItem('FAKE_DB')).forum) === JSON.stringify(JSON.parse(${JSON.stringify(db0)}).forum), localStorage.getItem('mm.forumRead')]`), [true, null], 'nothing sent, nothing kept');
  eq(g.errors, [], 'no page errors'); await g.page.close();
  return 'answers, quotes and released ideas on the card, menu and list; Open, Planned, Released; similar threads; demo';
}
