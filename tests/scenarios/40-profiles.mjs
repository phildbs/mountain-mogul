// A signed-in player has one creator profile: its name shows on all their public resorts, and any name opens their card
// (4.66): their season entry first, then every other public resort, read for that one player (not from the boards), over
// whatever was open, and closing it goes back there. A private profile shows nothing. Guests are asked to sign in instead.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const fake = (f) => `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); (${f})(d); localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;
const cardText = (p) => p.ev(`$('plBox').hidden ? null : $('plBody').textContent`);
const until = (p, f, what) => p.page.waitForFunction(f, null, { timeout: 5000 }).catch(async () => { throw new Error('timed out: ' + what + ' ' + JSON.stringify(await p.ev(`[$('plBox').hidden, $('plBody').textContent.slice(0, 300), CR.st]`)) + ' ' + p.errors.join(' / ')); });
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(2000);
  await g.ev(`openCommunity('profile')`); await g.wait(200);
  assert(/need an account/.test(await g.ev(`$('cmMe').innerText`)), 'guests are asked to sign in for a profile');
  await g.ev(`$('community').hidden = true`);
  // sign in; an old per-resort creator name carries over onto the new profile
  await g.ev(`(() => { state.creator = 'Old Name'; saveNow(); })()`);
  await g.ev(`__fakeSwitch('sam', 'sam@example.com')`); await g.wait(1500);
  eq(await g.ev(`CLOUD.profile`), { name: 'Old Name', public: true }, 'the old creator name became the profile');
  // two resorts, both public, both show the profile name after one save
  await g.ev(`newMountain('juniper')`); await g.ev(SETUPS.juniperStarter);
  await g.ev(`(() => { startGame(); select(null); saveNow(); CLOUD.lastUp = 0; return cloudSave(false); })()`); await g.wait(800);
  await g.ev(`openCommunity('profile')`); await g.wait(200);
  await g.ev(`(() => { $('cmCreator').value = '  Sam   T '; $('cmMeForm').requestSubmit(); })()`); await g.wait(600);
  eq(await g.ev(`CLOUD.profile`), { name: 'Sam T', public: true, bio: '', banner: 'photo', patch: 'initial' }, 'saving the profile');
  const rows = () => g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).rows.filter((r) => r.owner === 'sam').map((r) => r.summary.creator)`);
  assert((await rows()).length >= 1 && (await rows()).every((c) => c === 'Sam T'), 'the name is on every one of their resorts');
  // About me: saved with the profile; the word filter can refuse it
  await g.ev(`(() => { $('cmCreator').value = 'Sam T'; $('cmBio').value = 'Total shit.'; $('cmMeForm').requestSubmit(); })()`); await g.wait(500);
  assert(/word the filter/.test(await g.ev(`$('toast').textContent`)), 'a rude About me is refused');
  await g.ev(`(() => { $('cmBio').value = '  I build big bowls.  '; $('cmMeForm').requestSubmit(); })()`); await g.wait(500);
  eq(await g.ev(`[CLOUD.profile.bio, JSON.parse(localStorage.getItem('FAKE_DB')).profiles.sam.bio]`), ['I build big bowls.', 'I build big bowls.'], 'About me saved');
  await g.ev(fake(`(d) => { d.shared = [{ id: 'm-sam', owner: 'sam', creator: 'Sam T', name: 'Sam Hills', vertical: 2040, allow_copy: true, created_at: new Date().toISOString(), doc: null }]; }`));
  // their page opens over Your profile, and closing it goes back there
  await g.click('#cmMyPage');
  await until(g, () => /Sam T/.test(document.getElementById('plTitle').textContent) && /Resorts/.test(document.getElementById('plBody').textContent), 'my card');
  const page = await cardText(g);
  assert(/Resorts/i.test(page) && /as other players see it/.test(page), 'my page, as others see it: ' + page);
  eq(await g.ev(`$('cmProfileTab').hidden || $('community').hidden`), false, 'Your profile stays open under it');
  await g.page.keyboard.press('Escape');
  eq(await g.ev(`[$('plBox').hidden, $('community').hidden, $('cmProfileTab').hidden]`), [true, false, false], 'Escape closes the card back to Your profile');

  // Sam's other resorts: five ordinary ones in all, a First Tracks entry, and one private resort. Only one of the five is
  // on the viewer's board (the boards hold the newest 500): the card reads Sam's own.
  const sum = (name, best) => ({ v: 1, mt: 'maple', name, creator: 'Sam T', lifts: 2, trails: 3, bestGuests: best, busy: best, stars: 1, guest: false });
  await g.ev(fake(`(d) => {
    const old = new Date(Date.now() - 864e5 * 30).toISOString();
    for (const [i, best] of [[1, 300], [2, 900], [3, 50], [4, 120]]) d.rows.push({ id: 'sam-r' + i, owner: 'sam', public: true, updated_at: old, summary: ${JSON.stringify(sum('Resort', 0))} });
    d.rows.filter((r) => /^sam-r/.test(r.id)).forEach((r, i) => { r.summary = { ...r.summary, name: 'Old Resort ' + (i + 1), bestGuests: [300, 900, 50, 120][i], busy: [300, 900, 50, 120][i] }; });
    d.rows.push({ id: 'sam-hidden', owner: 'sam', public: false, updated_at: old, summary: { ...${JSON.stringify(sum('Secret Bowl', 5000))} } });
    d.rows.push({ id: 'sam-ft', owner: 'sam', public: true, season: 'first-tracks', season_at: old, updated_at: old,
      summary: { ...${JSON.stringify(sum('Birch Entry', 700))}, mt: 'birch', cmp: { id: 'first-tracks', run: 1, rules: 1, y: 2, d: 10, sum: false, score: 1200, years: [1200], done: false, live: 300 } } });
  }`));
  const db = await g.ev(`localStorage.getItem('FAKE_DB')`);

  // another player
  const h = await openGame(browser, url);
  await h.ev(`localStorage.setItem('FAKE_DB', ${JSON.stringify(db)})`);
  await h.click('#startBtn'); await h.wait(1800);
  await h.ev(`(async () => { CLOUD.boardAt = 0; await loadBoard(true); })()`); await h.wait(300);
  await h.ev(`CLOUD.mountains = CLOUD.mountains.filter((m) => m.owner !== 'sam' || m.name === 'Old Resort 2')`); // a board that holds only one of Sam's
  await h.ev(`openCommunity('board')`); await h.wait(300);
  assert(await h.ev(`!!document.querySelector('#cmBoard .who-link[data-who=sam]')`), 'the name on the board is a link');
  await h.click('#cmBoard .who-link[data-who=sam]');
  await until(h, () => /Birch Entry/.test(document.getElementById('plBody').textContent), 'Sam’s card with the entry');
  const card = await h.ev(`(() => { const b = $('plBody'), sec = b.querySelector('.cmp-sec');
    return { title: $('plTitle').textContent, season: sec ? [...sec.querySelectorAll('.bcard b')].map((x) => x.textContent) : [], line: sec ? sec.querySelector('.cr-ph').textContent : '',
      others: [...b.querySelectorAll(':scope > ul.bcards .bcard')].map((x) => x.querySelector('b').textContent), visits: b.querySelectorAll('[data-action=visit].visitb').length,
      resorts: b.querySelector('.cr-stats dd').textContent, text: b.textContent, sec1: b.firstElementChild.className }; })()`);
  eq(card.title, 'Sam T', 'the card is titled with the name');
  eq(await h.ev(`$('plBody').querySelector('.cr-bio') && $('plBody').querySelector('.cr-bio').textContent`), 'I build big bowls.', 'About me shows on the card');
  eq(await h.ev(`[...$('plBody').querySelectorAll('.cr-mtn b')].map((b) => b.textContent)`), ['Sam Hills'], 'and the mountains Sam shared');
  const opened = await h.ev(`(() => { const was = openSharedMountain; let got = null; openSharedMountain = (id) => { got = id; }; $('plBody').querySelector('.cr-mtn').click(); openSharedMountain = was; return got; })()`);
  eq([opened, await h.ev(`$('plBox').hidden`)], ['m-sam', true], 'a mountain closes the card and opens its own page');
  await h.click('#cmBoard .who-link[data-who=sam]');
  await until(h, () => /Birch Entry/.test(document.getElementById('plBody').textContent), 'Sam’s card again');
  eq(card.season, ['Birch Entry'], 'the season entry leads, in its own section');
  assert(/Year 2 of 3 · 1,500 points so far/.test(card.line), 'the entry: its year and points so far: ' + card.line);
  eq(card.others.length, 5, `all five ordinary resorts, with no See all step (${card.others})`);
  eq(card.others[0], 'Old Resort 2', 'sorted by best day');
  eq([card.resorts, card.visits], ['6', 6], 'six resorts counted once each, each with Visit');
  assert(!/Secret Bowl/.test(card.text) && !/People/.test(card.text), 'no private resort, and nothing about People’s Choice');
  eq(await h.ev(`$('community').hidden`), false, 'the Leaderboards stay open under the card');
  // a resort that isn't on this player's board keeps its name on a visit
  const vis = await h.ev(`(() => { const was = visitResort; let got = null; visitResort = (id, o) => { got = { id, row: o && o.row && o.row.name }; }; $('plBody').querySelector('[data-action=visit][data-v="sam-r3"]').click(); visitResort = was; return got; })()`);
  eq(vis, { id: 'sam-r3', row: 'Old Resort 3' }, 'Visit from the card carries the resort along');
  eq(await h.ev(`$('plBox').hidden`), true, 'Visit closes the card');

  // comments: a name links once the profile is known to be public; the card opens over the comments and closes back
  // to them with the draft still there. A private player's name stays plain.
  await h.ev(fake(`(d) => { d.users = d.users || {}; d.users.priv = { email: 'p@example.com' }; d.profiles = d.profiles || {}; d.profiles.priv = { name: 'Quiet One', public: false };
    d.comments = [{ id: 1, kind: 'resort', target: 'sam-r2', user_id: 'sam', name: 'Sam T', body: 'Come and ski it!', created_at: new Date().toISOString() },
      { id: 2, kind: 'resort', target: 'sam-r2', user_id: 'priv', name: 'Quiet One', body: 'Nice lifts.', created_at: new Date().toISOString() }]; }`));
  await h.ev(`openComments('resort', 'sam-r2', 'Old Resort 2', 'sam')`);
  await until(h, () => !!document.querySelector('#cmtBody .who-link[data-who=sam]'), 'the commenter link');
  eq(await h.ev(`[...$('cmtBody').querySelectorAll('.cmt-who b')].map((b) => [b.textContent, !!b.querySelector('.who-link')])`), [['Quiet One', false], ['Sam T', true]], 'a public name links, a private one is plain');
  await h.ev(`(() => { const t = $('cmtBody').querySelector('textarea'); if (t) t.value = 'half a thought'; })()`);
  await h.click('#cmtBody .who-link[data-who=sam]');
  await until(h, () => /Sam T/.test(document.getElementById('plTitle').textContent), 'the card over comments');
  assert(await h.ev(`+getComputedStyle($('plBox')).zIndex > +getComputedStyle($('cmtBox')).zIndex`), 'the card is on top');
  await h.page.keyboard.press('Escape');
  eq(await h.ev(`[$('plBox').hidden, $('cmtBox').hidden]`), [true, false], 'Escape closes only the card');
  const draft = await h.ev(`(() => { const t = $('cmtBody').querySelector('textarea'); return t ? t.value : 'none'; })()`);
  assert(draft === 'half a thought' || draft === 'none', 'the draft is still there: ' + draft);
  await h.ev(`closeComments()`);

  // Sam goes private: the name disappears from their resorts, and the card says private even from a stale board
  await g.ev(`(() => { $('cmProfPublic').checked = false; $('cmMeForm').requestSubmit(); })()`); await g.wait(600);
  assert((await rows()).every((c) => c === ''), 'a private profile takes the name off their resorts');
  await h.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.profiles.sam.public = false; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await h.click('#cmBoard .who-link[data-who=sam]'); // the board hasn't refreshed: the old name is still a link
  await until(h, () => /private/.test(document.getElementById('plBody').textContent), 'the private card');
  const priv = await cardText(h);
  assert(!/Old Resort|Birch Entry|Resorts/.test(priv), 'nothing of theirs shows: ' + priv);
  // and their own page says why
  await g.ev(`openCreator(CLOUD.uid)`);
  await until(g, () => /Your profile is private/.test(document.getElementById('plBody').textContent), 'my private card');
  eq(g.errors.concat(h.errors), [], 'no page errors');
  await g.page.close(); await h.page.close();
}
