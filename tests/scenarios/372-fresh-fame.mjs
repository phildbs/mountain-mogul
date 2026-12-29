// 5.1.0 The Fame board started fresh (Zac, forum thread 59), as Busiest day did in 4.96 (scenario 364): its scores came from
// night crowds that 4.92.1 ended. A resort's average is worked out again from the days it remembers with the night crowd
// trimmed, its old score is kept for its owner's page, and resorts not played since aren't on the board.
import { openGame, eq, assert } from '../harness.mjs';
const night = (guests, n) => `{ guests: ${guests}, night: { guests: ${n} } }`;
const seed = `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'), at = new Date().toISOString();
  const row = (id, owner, s, save) => d.rows.push({ id, owner, public: true, updated_at: at, save, summary: { v: 1, mt: 'juniper', when: 'Season 2', trails: 9, lifts: 3, rep: 1.5, bestGuests: 100, busy: 100, ...s } });
  row('a', 'zed', { name: 'Back Again', creator: 'Zed', fame: 14000, ff: 1, fameWas: 25626 });
  row('b', 'zed', { name: 'Not Yet', creator: 'Zed', fame: 24000 }, { clock: { history: [${night(16000, 10000)}, ${night(9000, 3000)}, { guests: 900, summer: 'July' }] } });
  row('c', 'cy', { name: 'Small One', creator: 'Cy', fame: 3000, ff: 1 });
  row('e', 'dee', { name: 'Untouched', creator: 'Dee', fame: 2000 }, { clock: { history: [{ guests: 1300 }] } });
  row('s', 'cy', { name: 'Sandbox', fame: 99999, ff: 1, sandbox: true });
  d.profiles = [...(d.profiles || []), { id: 'zed', name: 'Zed', public: true }, { id: 'cy', name: 'Cy', public: true }, { id: 'dee', name: 'Dee', public: true }];
  localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.page.evaluate(seed); await g.page.reload(); await g.reloaded(); await g.click('#startBtn'); await g.wait(300);
  // where a resort from before starts, at reputation 1.5: [average, history, any lit trail] → average and the old score
  const from = (avg, hist, lit) => g.ev(`(() => { const T = world.trails, H = state.history, R = state.reputation; world.trails = ${lit} ? [{ lit: true }] : []; state.history = [${hist.join()}]; state.reputation = 1.5;
    const rc = { recentGuests: ${avg} }; try { freshFame(rc); } finally { world.trails = T; state.history = H; state.reputation = R; } return [rc.recentGuests, rc.fameWas || 0, rc.ff]; })()`);
  eq(await from(17000, [night(16000, 10000), night(9000, 3000), '{ guests: 8000, summer: "July" }', '{ guests: 0 }'], true), [9000, 25500, 1], 'its remembered winter days, the night crowd at most half the day’s');
  eq(await from('undefined', [night(18000, 12000)], true), [9000, 27000, 1], 'a save from before Fame starts from the same days');
  eq(await from(2400, ['{ guests: 700 }'], false), [2400, 0, 1], 'never any night skiing: it keeps its Fame');
  eq(await from(17000, ['{ guests: 8000, summer: "July" }'], true), [9750, 25500, 1], 'only summer days remembered: up to a full day and night');
  eq(await from(3000, [], true), [3000, 0, 1], 'and a smaller one keeps its own');
  eq(await from('undefined', [], false), [null, 0, 1], 'no days at all: no Fame yet');
  // an older save is worked out once as it loads, then days count as they come
  const r = await g.ev(`(() => { state.reputation = 1.5; state.records = { ...newRecords(), recentGuests: 17000 }; delete state.records.ff; state.history = [${night(16000, 10000)}];
    const s = () => { const d = summaryDoc(); return [d.fame, d.fameWas, d.ff]; }, load = () => applySave(JSON.parse(JSON.stringify(saveData(false))));
    load(); const a = s(); load(); const b = s(); state.reputation = 1.5; recordDay({ guests: 12000, night: { guests: 4000 } }); return { a, b, c: s() }; })()`);
  eq(r, { a: [13500, 25500, 1], b: [13500, 25500, 1], c: [14100, 25500, 1] }, 'worked out once, saved, and in its summary');
  // a First Tracks entry still has the old night crowds: they're trimmed
  eq(await g.ev(`(() => { const S = SEASONS['first-tracks'], keep = { ...S }, rc = state.records, h = state.history; state.records = newRecords(); state.history = []; state.cmp = { id: 'first-tracks', run: 1, years: [] }; S.closes = S.locks = '2099-01-01T00:00:00Z';
    recordDay(${night(15000, 9000)}); const f = state.records.recentGuests; Object.assign(S, keep); state.cmp = null; state.records = rc; state.history = h; return f; })()`), 9000, 'an open season’s nights count for half the day at most');

  // the board: only resorts played since, and it says why
  await g.ev(`state.records.recentGuests = 4000; state.reputation = 1.5; saveNow(); openCommunity('board')`); await g.wait(600);
  await g.ev(`document.querySelector('#cmBoard .metrics [data-v=fame]').click()`); await g.wait(200);
  eq(await g.ev(`ranked('fame').map((m) => [m.name, m.fame])`), [['Back Again', 14000], [await g.ev(`state.resortName`), 6000], ['Small One', 3000]], 'ranked by the fresh score');
  assert(await g.ev(`/started fresh on Dec 29/.test(document.querySelector('#cmBoard .board-note').textContent)`), 'the board says it started fresh');
  // the old score, on the player's page
  const page = async (id) => { await g.ev(`openCreator('${id}')`); await g.wait(600); return g.ev(`$('plBody').innerText`); };
  const z = await page('zed'), c = await page('cy'), e = await page('dee');
  assert(/Fame before Dec 29: 25,626 at Back Again/.test(z) && /14,000/.test(z), `the page has both scores (${z.slice(0, 200)})`);
  assert(/3,000/.test(c) && !/Fame before/.test(c), 'no line when nothing was lost');
  assert(/2,000/.test(e) && !/Fame before/.test(e), 'a resort not played since shows its score as it was');
  eq(g.errors, [], 'no page errors'); await g.page.close();

  // the ?boardDemo=fame preview works the start out from the days online
  const d = await openGame(browser, url, { keepStorage: true });
  await d.page.evaluate(seed); await d.page.goto(url + '?boardDemo=fame'); await d.page.waitForFunction(() => window.__dbg && window.__dbg('CLOUD.boardLoaded'));
  eq(await d.ev(`[NO_SAVE, $('community').hidden, CLOUD.board]`), [true, false, 'fame'], 'opens on the Fame board, never saves');
  eq(await d.ev(`['b', 'e'].map((id) => { const m = CLOUD.mountains.find((x) => x.id === id); return [m.fame, m.fameWas || 0]; })`), [[13500, 24000], [2000, 0]], 'from the days it remembers');
  eq(d.errors, [], 'no page errors');
}
