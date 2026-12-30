// Search in the forum (4.99, Phil, Dec 28: "a search feature so players can search for threads and replies"): one box over
// every category, threads and replies by words or a player's name; a reply found opens its thread at that reply; Back
// returns to the results. SHOTS=1 also saves pictures of it.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split('\n')[0]}`); });
export default async function ({ browser, url }) {
  for (const phone of [false, true]) {
    const g = await openGame(browser, url, phone ? { width: 390, height: 780, hasTouch: true } : {});
    await until(g, 'CLOUD.ready');
    const at = (h) => new Date(Date.now() - h * 3600e3).toISOString();
    const T = (id, cat, name, title, body, h) => ({ id, cat, user_id: name.toLowerCase(), name, dev: false, title, body, resort: null, status: null, pinned: false, locked: false, hidden: false, votes: 2, replies: 0, last_at: at(h), created_at: at(h) });
    const R = (id, thread_id, name, body, h) => ({ id, thread_id, user_id: name.toLowerCase(), name, dev: false, body, hidden: false, created_at: at(h) });
    const forum = { votes: [], reports: [],
      threads: [T(1, 'ideas', 'Kim', 'Add a bobsled track', 'It would run beside the tubing hill.', 90), T(2, 'tips', 'Zac', 'Short lift lines', 'Build a gondola early, 100% worth it.', 80), T(3, 'general', 'Ola', 'Favorite mountain', 'Mine is Raven <b>Peak</b>.', 70),
        T(4, 'bugs', 'Kim', 'Secret gondola', 'taken down', 60), ...Array.from({ length: 30 }, (_, i) => T(10 + i, 'general', 'Ann', `Chatter ${i}`, 'Nothing much', 10))],
      replies: [...Array.from({ length: 24 }, (_, i) => R(1 + i, 3, 'Bo', `Filler number ${i}`, 60 - i)), R(30, 3, 'Zac', 'I don’t mind the gondola there, the views are great', 20), R(31, 3, 'Ola', '> Zac: I don’t mind the gondola there\n\nAgreed!', 19), R(32, 1, 'Bo', 'gondola to the bobsled, please', 5), R(33, 1, 'Bo', 'hidden gondola', 4)] };
    forum.threads[3].hidden = true; forum.replies[27].hidden = true;
    await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.forum = ${JSON.stringify(forum)}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); openForum({ cat: 'tips' }); })()`);
    await until(g, 'FORUM.list');
    const box = '#fBody [data-f=q]', rows = () => g.ev(`[...document.querySelectorAll('#fBody .f-open')].map((b) => b.textContent)`);
    const say = () => g.ev(`(document.querySelector('#fBody [role=status]') || {}).textContent || ''`);
    const search = async (q) => { await g.page.fill(box, q); await until(g, `FORUM.found && FORUM.words.join(' ') === fWords(${JSON.stringify(q)}).join(' ')`); };
    // typing letter by letter keeps the same box and its focus
    await g.ev(`void (window.__box = document.querySelector('${box}'))`);
    await g.page.click(box); await g.page.keyboard.type('gondola', { delay: 60 });
    await until(g, `FORUM.found && FORUM.words[0] === 'gondola'`);
    eq(await g.ev(`[document.querySelector('${box}') === window.__box, document.activeElement === window.__box, window.__box.value]`), [true, true, 'gondola'], 'the box is never swapped out while typing');
    eq(await rows(), ['Add a bobsled track', 'Favorite mountain', 'Short lift lines'], 'every category, by newest match; a thread or reply taken down stays out');
    eq(await say(), '3 threads for “gondola”, with 2 matching replies.', 'a reply that only quotes it is not counted');
    eq(await g.ev(`[...document.querySelectorAll('#fBody .f-hit')].map((b) => +b.dataset.r)`), [32, 30], 'the replies found show under their threads');
    assert(await g.ev(`[...document.querySelectorAll('#fBody mark')].every((m) => /^gondola$/i.test(m.textContent))`), 'the word is marked');
    eq(await g.ev(`(() => { const m = document.querySelector('#forum .fmodal'); return m.scrollWidth <= m.clientWidth; })()`), true, 'nothing runs off the side');
    if (process.env.SHOTS) await g.page.screenshot({ path: `out/forum-search-${phone ? 'phone' : 'desktop'}.png` });
    eq(await g.ev(`[...document.querySelectorAll('#fBody .f-snip')].map((x) => x.textContent)`), ['It would run beside the tubing hill.', 'Mine is Raven <b>Peak</b>.', 'Build a gondola early, 100% worth it.'], 'a post without the word shows its start');
    // to a reply, and back
    await g.page.click('#fBody .f-hit[data-r="30"]'); await until(g, `FORUM.thread && FORUM.replies`);
    assert(await g.ev(`(() => { const r = document.querySelector('#fBody li.f-found').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`), 'the thread opens at the reply');
    eq(await g.ev(`document.querySelector('#fBody li.f-found').dataset.r`), '30', 'the right one');
    if (process.env.SHOTS) await g.page.screenshot({ path: `out/forum-found-${phone ? 'phone' : 'desktop'}.png` });
    await g.ev(`document.querySelector('#fBody [data-f=back]').click()`);
    eq([await g.ev(`document.querySelector('${box}').value`), (await rows()).length], ['gondola', 3], 'Back returns to the results');
    // words, names, apostrophes, title first, odd characters
    await search('gondola great'); eq(await rows(), ['Favorite mountain'], 'every word has to be in the post');
    await search("don't mind"); eq(await rows(), ['Favorite mountain'], 'a straight apostrophe finds a curly one');
    await search('zac'); eq((await rows()).sort(), ['Favorite mountain', 'Short lift lines'], 'a player’s name finds their threads and replies');
    await search('bobsled'); eq((await rows())[0], 'Add a bobsled track', 'a title');
    await search('100% (worth", _it'); eq(await rows(), ['Short lift lines'], 'odd characters are harmless');
    await search('<b>peak'); eq(await g.ev(`[document.querySelectorAll('#fBody .f-snip b').length, document.querySelector('#fBody .f-snip').textContent.includes('<b>Peak</b>')]`), [0, true], 'a post’s own HTML stays text');
    await search('snowcat rally'); assert(/^Nothing found for “snowcat rally”/.test(await say()), await say());
    // clearing goes back to the category it was in; a category leaves the search; one letter isn't a search
    await g.click('#fBody [data-f=unsearch]');
    eq([await rows(), await g.ev(`document.querySelector('#fBody [data-f=unsearch]').hidden`)], [['Short lift lines'], true], 'cleared: Tips & tricks again');
    await g.page.fill(box, 'g'); eq(await rows(), ['Short lift lines'], 'one letter is not a search');
    await search('gondola'); await g.click('#fBody [data-f=cat][data-v=ideas]'); await until(g, 'FORUM.list');
    eq([await g.ev(`document.querySelector('${box}').value`), await rows()], ['', ['Add a bobsled track']], 'a category leaves the search');
    // Escape clears the search first, then closes
    await search('gondola'); await g.page.keyboard.press('Escape'); eq(await g.ev(`[FORUM.q, $('forum').hidden]`), ['', false], 'Escape clears');
    await g.page.keyboard.press('Escape'); eq(await g.ev(`$('forum').hidden`), true, 'and again closes');
    eq(g.errors, [], 'no page errors');
    await g.page.close();
  }
  return 'words, names and replies found; opens at the reply; Back, clear and Escape';
}
