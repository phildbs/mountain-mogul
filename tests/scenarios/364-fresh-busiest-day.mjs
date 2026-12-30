// 4.96.0 The Busiest day board started fresh (Zac, forum thread 59): its records came from night crowds that 4.92.1 ended.
// A resort starts from the days it remembers with the night crowd trimmed, its old record is kept for its card and its
// owner's page, and resorts not played since aren't on the board.
import { openGame, eq, assert } from '../harness.mjs';
const night = (guests, n) => `{ guests: ${guests}, night: { guests: ${n} } }`;
const seed = `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'), at = new Date().toISOString();
  const row = (id, owner, s, save) => d.rows.push({ id, owner, public: true, updated_at: at, save, summary: { v: 1, mt: 'juniper', when: 'Season 2', trails: 9, lifts: 3, ...s } });
  row('a', 'zed', { name: 'Back Again', creator: 'Zed', bestGuests: 21658, busy: 9751, was: 21658 });
  row('b', 'zed', { name: 'Not Yet', creator: 'Zed', bestGuests: 18773 }, { clock: { history: [${night(18748, 12248)}, { guests: 900, summer: 'July' }] } });
  row('c', 'cy', { name: 'Small One', bestGuests: 3000, busy: 3000 });
  row('s', 'cy', { name: 'Sandbox', bestGuests: 99999, busy: 99999, sandbox: true });
  d.profiles = [...(d.profiles || []), { id: 'zed', name: 'Zed', public: true }];
  localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.page.evaluate(seed); await g.page.reload(); await g.reloaded(); await g.click('#startBtn'); await g.wait(300);
  // where a resort from before starts: [records, history, any lit trail] → busy and the record from before
  const from = (best, hist, lit) => g.ev(`(() => { const T = world.trails, H = state.history; world.trails = ${lit} ? [{ lit: true }] : []; state.history = [${hist.join()}]; const rc = { bestGuests: ${best} };
    try { freshBusy(rc); } finally { world.trails = T; state.history = H; } return [rc.busy, rc.was || 0]; })()`);
  eq(await from(23914, [night(16535, 11155), night(9000, 2000), '{ guests: 8000, summer: "July" }'], true), [9000, 23914], 'its best remembered day, the night crowd at most half the day’s, no summer days');
  eq(await from(18773, [night(18748, 12248)], true), [9750, 18773], '6,500 by day and half that at night');
  eq(await from(2400, ['{ guests: 700 }'], false), [2400, 0], 'never any night skiing: it keeps its record');
  eq(await from(2400, [], true), [0, 2400], 'nothing remembered: it starts again');
  // an older save is worked out once as it loads, then days count as they come
  const r = await g.ev(`(() => { state.records = { ...newRecords(), bestGuests: 20000, totalVisitors: 5 }; delete state.records.busy; state.history = [${night(18748, 12248)}];
    applySave(JSON.parse(JSON.stringify(saveData(false)))); const a = [state.records.busy, state.records.was, state.records.bestGuests];
    recordDay({ guests: 12000, night: { guests: 4000 } }); const b = [state.records.busy, state.records.was, state.records.bestGuests], s = summaryDoc();
    applySave(JSON.parse(JSON.stringify(saveData(false)))); return { a, b, s: [s.busy, s.was, s.bestGuests], again: state.records.busy }; })()`);
  eq(r, { a: [9750, 20000, 20000], b: [12000, 20000, 20000], s: [12000, 20000, 20000], again: 12000 }, 'worked out once, saved, and in its summary');
  // a First Tracks entry still has the old night crowds: they're trimmed
  eq(await g.ev(`(() => { const S = SEASONS['first-tracks'], keep = { ...S }, rc = state.records; state.records = newRecords(); state.cmp = { id: 'first-tracks', run: 1, years: [] }; S.closes = S.locks = '2099-01-01T00:00:00Z';
    recordDay(${night(15000, 9000)}); const b = state.records.busy; Object.assign(S, keep); state.cmp = null; state.records = rc; return b; })()`), 9000, 'an open season’s nights count for half the day at most');

  // the board: only resorts played since, and it says why
  await g.ev(`state.records.busy = 5000; state.records.was = 20000; saveNow(); openCommunity('board')`); await g.wait(600);
  const me = await g.ev(`state.resortName`);
  eq(await g.ev(`ranked('guests').map((m) => [m.name, BOARDS.guests.val(m)])`), [['Back Again', 9751], [me, 5000], ['Small One', 3000]], 'ranked by the fresh record');
  assert(await g.ev(`/started fresh on Dec 28/.test(document.querySelector('#cmBoard .board-note').textContent)`), 'the board says it started fresh');
  // the old record: on the player's page, and on the resort's card
  await g.ev(`openCreator('zed')`); await g.wait(600);
  const p = await g.ev(`$('plBody').innerText`);
  assert(/Record before Dec 28: 21,658 guests in a day at Back Again/.test(p) && /9,751/.test(p), `the page has both records (${p.slice(0, 200)})`);
  await g.ev(`$('plBox').hidden = true; $('community').hidden = true; showTitle()`); await g.wait(400);
  assert(await g.ev(`/5,000 guests\\s*20,000 before Dec 28/.test($('titleSlots').textContent)`), 'and the resort’s card has both');
  assert(await g.ev(`(() => { const mt = boardOf(MOUNTAIN.id), i = ranked('guests', mt).findIndex((m) => m.me); return i >= 0 && boardStanding().i === i; })()`), 'the title screen agrees on your place');
  eq(g.errors, [], 'no page errors'); await g.page.close();

  // the ?boardDemo=1 preview works the start out from the days online
  const d = await openGame(browser, url, { keepStorage: true });
  await d.page.evaluate(seed); await d.page.goto(url + '?boardDemo=1'); await d.page.waitForFunction(() => window.__dbg && window.__dbg('CLOUD.boardLoaded'));
  eq(await d.ev(`[NO_SAVE, $('community').hidden, CLOUD.board]`), [true, false, 'guests'], 'opens on the board, never saves');
  eq(await d.ev(`(() => { const m = CLOUD.mountains.find((x) => x.id === 'b'); return [m.busy, m.was]; })()`), [9750, 18773], 'from the days it remembers');
  eq(d.errors, [], 'no page errors');
}
