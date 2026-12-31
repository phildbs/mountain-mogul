// Likes and comments from the cards (4.28, Phil, Nov 30): a heart on every card in Explore resorts and the mountain
// browser (tap again to take it back), and a speech bubble for its comments. Named players comment; anyone can report;
// owners answer, take comments down and turn them off; your resort's title card says how many are new.
import { openGame, eq, assert } from '../harness.mjs';
const db = (g) => g.ev(`JSON.parse(localStorage.getItem('FAKE_DB'))`);
const box = (g) => g.ev(`$('cmtBox').hidden ? '' : $('cmtBody').innerText.replace(/\\s+/g, ' ')`);
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 });
const toastText = (g) => g.ev(`$('toast').textContent`);
const card = (g, id) => g.ev(`(() => { const a = document.querySelector('#cmBrowseTab .bc-acts[data-v="${id}"]'); if (!a) return null; const l = a.querySelector('.bc-like'), c = a.querySelector('.bc-cmt'); return { like: l.textContent.trim(), pressed: l.getAttribute('aria-pressed'), cmt: c ? c.textContent.trim() : null }; })()`);
export default async function ({ browser, url }) {
  const now = new Date().toISOString();
  const seed = (extra) => `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}');
    for (const [i, name] of [[0, 'Elk Pines'], [1, 'Fresh Pow']]) d.rows.push({ id: 'b' + i, owner: 'o' + i, public: true, updated_at: '${now}', summary: { name, season: 2, bestGuests: 900 - i, lifts: 4, trails: 9, mt: 'maple', creator: 'Ana' } });
    d.profiles = { 'user-A': { name: 'Sam', public: true }, o0: { name: 'Ana', public: true } };
    d.comments = [{ id: 1, kind: 'resort', target: 'b0', owner: 'o0', user_id: 'kim', name: 'Kim', body: 'Great lifts!', hidden: false, created_at: '2026-11-29T10:00:00Z' }];
    d.shared = [{ id: 'c:m0000000aaaaaaa', owner: 'o1', creator: 'Ana', name: 'Stony Top', doc: { v: 1 }, vertical: 1500, allow_copy: true, created_at: '${now}' }];
    ${extra || ''}
    localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;

  // A signed-in player with a name, in Explore resorts
  const g = await openGame(browser, url);
  await g.ev(seed());
  await g.ev(`__fakeSwitch('user-A', 'a@example.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile`);
  await g.ev(`(async () => { CLOUD.boardAt = 0; await loadBoard(true); openCommunity('browse'); await loadCmts(true); })()`);
  await until(g, `document.querySelector('#cmBrowseTab .bc-acts[data-v="b0"] .bc-cmt')`);
  eq(await card(g, 'b0'), { like: '♡ 0', pressed: 'false', cmt: '💬 1' }, 'a card has a heart to tap and its comment count');
  await g.click('#cmBrowseTab .bc-acts[data-v="b0"] .bc-like'); await g.wait(300);
  eq(await card(g, 'b0'), { like: '❤ 1', pressed: 'true', cmt: '💬 1' }, 'liked from the card');
  eq((await db(g)).likes.length, 1, 'the like is saved');
  assert(await g.ev(`$('community').hidden === false && !visiting`), 'liking doesn’t visit the resort');
  await g.click('#cmBrowseTab .bc-acts[data-v="b0"] .bc-like'); await g.wait(300);
  eq((await card(g, 'b0')).like, '♡ 0', 'a second tap takes it back');
  eq((await db(g)).likes.length, 0, 'and the like is gone');

  // Comments: read, post, report someone else's, delete your own
  await g.click('#cmBrowseTab .bc-acts[data-v="b0"] .bc-cmt'); await g.wait(400);
  eq(await g.ev(`$('cmtTitle').textContent`), 'Elk Pines', 'the window is headed by the resort');
  assert(/Kim .*Great lifts!/.test(await box(g)) && /As Sam/.test(await box(g)), `others' comments, and a box to write in under your name (${await box(g)})`);
  await g.page.fill('#cmtBody textarea', '  What a   view from the top ');
  eq(await g.ev(`$('cmtBody').querySelector('[data-cmt=left]').textContent`), String(280 - 29), 'letters left');
  await g.click('#cmtBody [data-cmt=post]'); await g.wait(400);
  const t = await box(g);
  assert(/Sam .*What a view from the top.*Kim/.test(t), `posted, newest first (${t})`);
  eq(await g.ev(`$('cmtBody').querySelector('textarea').value`), '', 'the box is emptied');
  eq((await card(g, 'b0')).cmt, '💬 2', 'the card behind counts it');
  await g.page.fill('#cmtBody textarea', 'and again');
  await g.click('#cmtBody [data-cmt=post]'); await g.wait(300);
  assert(/Slow down/.test(await toastText(g)), `not twice in 20 seconds (${await toastText(g)})`);
  // report Kim's, after asking
  await g.click('#cmtBody [data-cmt=rep]'); await g.wait(100);
  assert(/Report it to the game’s owner\?/.test(await box(g)), 'Report asks first');
  await g.click('#cmtBody [data-cmt=repYes]'); await g.wait(300);
  eq((await db(g)).commentReports.map((r) => r.comment_id), [1], 'the report is sent');
  assert(/Reported/.test(await box(g)), 'and it says so');
  // your own: Delete, after asking; no Report on it; no Take down on Kim's
  eq(await g.ev(`[...$('cmtBody').querySelectorAll('[data-cmt=del]')].map((b) => b.textContent)`), ['Delete'], 'only your own can be deleted');
  await g.click('#cmtBody [data-cmt=del]'); await g.click('#cmtBody [data-cmt=delYes]'); await g.wait(400);
  assert(!/What a view/.test(await box(g)), 'deleted');
  eq((await card(g, 'b0')).cmt, '💬 1', 'and the card counts one again');
  await g.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  assert(await g.ev(`$('cmtBox').hidden && !$('community').hidden`), 'Escape closes the comments, not Explore');

  // The mountain browser: a heart and comments on each mountain's card, which don't open the mountain
  await g.click('#cmClose');
  await g.ev(`openMapBrowser()`);
  await until(g, `document.querySelector('#mbList .bc-acts .bc-like[data-action=likeCard]')`);
  await g.click('#mbList .bc-like'); await g.wait(300);
  eq((await db(g)).sLikes.length, 1, 'a shared mountain liked from its card');
  eq(await g.ev(`document.querySelector('#mbList .bc-like').textContent.trim()`), '❤ 1', 'its heart counts it');
  assert(await g.ev(`$('crisis').classList.contains('mbrowse')`), 'still in the list');
  await g.click('#mbList .bc-cmt'); await g.wait(300);
  eq(await g.ev(`$('cmtTitle').textContent`), 'Stony Top', 'its comments open over the list');
  await g.page.fill('#cmtBody textarea', 'Lovely shape');
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); for (const c of d.comments) c.created_at = '2026-11-29T10:00:00Z'; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`); // past the 20 seconds
  await g.click('#cmtBody [data-cmt=post]'); await g.wait(400);
  assert(/Lovely shape/.test(await box(g)), 'a comment on a mountain');
  eq(await g.ev(`document.querySelector('#mbList .bc-cmt').textContent.trim()`), '💬 1', 'its card counts it');
  await g.click('#cmtClose');

  // Your own resort: comments on its title card, and the owner's tools
  await g.ev(`$('crisis').hidden = true; $('crisis').classList.remove('mbrowse')`);
  await g.click('#startBtn'); await g.wait(800);
  const id = await g.ev(`(async () => { CLOUD.lastUp = 0; await cloudSave(false); return slots.active; })()`);
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.comments.push({ id: 50, kind: 'resort', target: '${id}', owner: 'user-A', user_id: 'kim', name: 'Kim', body: 'Nice trails', hidden: false, created_at: '2026-11-29T10:00:00Z' }, { id: 51, kind: 'resort', target: '${id}', owner: 'user-A', user_id: 'lee', name: 'Lee', body: 'Too many lines', hidden: false, created_at: '2026-11-29T11:00:00Z' }); localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.ev(`localStorage.setItem('mm.seenSocial', JSON.stringify({ '${id}': { v: 0, l: 0 } }))`); // played before comments came in
  await g.ev(`showTitle()`); await g.wait(300);
  const line = async () => { await g.ev(`(async () => { OWN_SOCIAL.at = 0; await loadOwnSocial(); renderSlots(); })()`); return g.ev(`[...document.querySelectorAll('#title .sc-social')].map((x) => x.textContent).join(' | ')`); };
  assert(/2 new comments since you last played/.test(await line()), `the title card says how many comments are new (${await line()})`);
  await g.click('#title .sc-cmt'); await g.wait(400);
  const own = await box(g);
  assert(/Your resort: you can answer and take any comment down/.test(own) && /Allow comments/.test(own), `the owner's tools (${own})`);
  eq(await g.ev(`[...$('cmtBody').querySelectorAll('[data-cmt=del]')].map((b) => b.textContent)`), ['Take down', 'Take down'], 'the owner can take any comment down');
  await g.click('#cmtBody [data-cmt=del]'); await g.click('#cmtBody [data-cmt=delYes]'); await g.wait(400);
  assert(!/Too many lines/.test(await box(g)) && /Nice trails/.test(await box(g)), 'taken down');
  await g.click('#cmtBody [data-cmt=off]'); await g.wait(300);
  eq((await db(g)).commentsOff, [{ kind: 'resort', target: id, owner: 'user-A' }], 'comments turned off');
  assert(/Comments are off, so nobody can add one/.test(await box(g)) && !(await g.ev(`!!$('cmtBody').querySelector('textarea')`)), 'no box to write in while off');
  await g.click('#cmtClose');
  eq(await line(), '', 'once opened, those comments are seen');
  // in the game: the menu has your resort's comments
  await g.click('#startBtn'); await g.wait(600);
  await g.click('#badge'); await g.wait(200);
  const mi = await g.ev(`$('mCmts').hidden ? '' : $('mCmts').textContent.replace(/\\s+/g, ' ').trim()`);
  eq(mi, 'Comments on your resort 1', 'the game menu has your resort’s comments, with how many');
  await g.click('#mCmts'); await g.wait(400);
  assert(/Nice trails/.test(await box(g)) && /Allow comments/.test(await box(g)) && (await g.ev(`$('menu').hidden`)), 'it opens them, with the owner’s tools');
  await g.click('#cmtClose');
  // visiting someone else's: the visit menu has its comments
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')), me = d.rows.find((r) => r.id === '${id}'), b = d.rows.find((r) => r.id === 'b0'); b.save = me.save; b.summary.mt = me.summary.mt; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`); // something to visit
  await g.ev(`(async () => { CLOUD.boardAt = 0; await loadBoard(true); await visitResort('b0'); })()`); await g.wait(800);
  await until(g, `!$('visitCmts').hidden && /\(1\)/.test($('visitCmts').textContent)`);
  await g.click('#visitCmts'); await g.wait(400);
  eq(await g.ev(`$('cmtTitle').textContent`), 'Elk Pines', 'the visit menu opens the resort’s comments');
  assert(/Great lifts!/.test(await box(g)) && /As Sam/.test(await box(g)), `read and write while visiting (${await box(g)})`);
  await g.click('#cmtClose');
  eq(g.errors, [], 'no page errors');
  // the game's owner: the stats page's Comments tab, reported first, and Take down
  await g.page.evaluate(() => localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })));
  await g.page.goto(url + 'stats.html?owner#comments'); await g.page.waitForSelector('#comments [data-cmdel]', { timeout: 10000 });
  const st = await g.page.innerText('#comments');
  assert(/Elk Pines\s+1 report\s+Great lifts!\s+Kim[\s\S]*Stony Top/i.test(st) && (await g.page.innerText('#cmBadge')) === '1', `stats: the reported comment first, a badge (${st.slice(0, 400)})`);
  await g.click('[data-cmdel="1"]'); await g.click('[data-cmdel="1"]'); await g.wait(500);
  assert(!/Great lifts!/.test(await g.page.innerText('#comments')) && (await g.page.evaluate(() => JSON.parse(localStorage.getItem('FAKE_DB')).comments.find((c) => c.id === 1).hidden)), 'Take down hides it');
  eq(g.errors, [], 'no page errors (stats)');
  await g.page.close();

  // A guest: sees comments but can't like or post; and before supabase/comments.sql, no comment bubbles
  for (const noComments of [false, true]) {
    const q = await openGame(browser, url);
    await q.ev(seed(noComments ? 'd.noComments = true;' : '')); await q.ev('location.reload()').catch(() => {}); await q.reloaded();
    await until(q, `CLOUD.ready`);
    await q.ev(`(async () => { CLOUD.boardAt = 0; await loadBoard(true); openCommunity('browse'); await loadCmts(true); })()`);
    await until(q, `document.querySelector('#cmBrowseTab .bc-acts[data-v="b0"]')`);
    if (noComments) { eq((await card(q, 'b0')).cmt, null, 'no comment bubble before the database has comments'); await q.page.close(); continue; }
    await q.click('#cmBrowseTab .bc-acts[data-v="b0"] .bc-like'); await q.wait(200);
    assert(/Sign in on the title screen to like/.test(await toastText(q)), 'a guest is asked to sign in to like');
    await q.click('#cmBrowseTab .bc-acts[data-v="b0"] .bc-cmt'); await q.wait(300);
    assert(/Great lifts!/.test(await box(q)) && /Sign in on the title screen to leave a comment/.test(await box(q)) && !/Report/.test(await box(q)), `a guest reads, but can't write or report (${await box(q)})`);
    eq(q.errors, [], 'no page errors (guest)');
    await q.page.close();
  }
  return 'like and take back, comments, reports, owner tools, title card note';
}
