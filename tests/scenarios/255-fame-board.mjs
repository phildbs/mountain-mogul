// Fame, the leaderboard that took Reputation's place: guests on a typical recent winter day × reputation. Older
// saves start from the days they remember (summer and closed days left out), the rolling average is saved, and
// resorts whose online summary predates Fame (or sandboxes) stay off the board rather than being guessed at.
import { openGame, eq, assert } from '../harness.mjs';
const seed = `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}');
  const row = (id, s) => d.rows.push({ id, owner: 'u' + id, public: true, updated_at: new Date().toISOString(), summary: { v: 1, mt: 'juniper', when: 'Season 2', trails: 9, lifts: 3, bestGuests: 4000, ...s } });
  row('a', { name: 'Big Loved', rep: 1.5, fame: 6000, ff: 1 });
  row('b', { name: 'Middling', rep: 1.2, fame: 3000, ff: 1 });
  row('c', { name: 'Old Summary', rep: 1.5, bestGuests: 9000 }); // saved before Fame: not on its board
  row('s', { name: 'Sandbox', rep: 1.5, fame: 99999, ff: 1, sandbox: true });
  localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1280, height: 800 });
  await g.page.evaluate(seed); await g.page.reload(); await g.reloaded();
  await g.click('#startBtn'); await g.wait(300);
  // an older save: no rolling average yet, so Fame starts from the open winter days it remembers
  await g.ev(`(() => { state.records = newRecords(); state.reputation = 1.2;
    state.history = [{ guests: 1000 }, { guests: 2000 }, { guests: 500, summer: 'Summer' }, { guests: 0 }]; })()`);
  eq(await g.ev(`recentGuests()`), 1500, 'from remembered winter days, leaving out summer and closed days');
  eq(await g.ev(`summaryDoc().fame`), 1800, 'Fame is those guests times reputation');
  await g.ev(`recordDay({ guests: 3000 })`);
  eq(await g.ev(`Math.round(state.records.recentGuests)`), 1700, 'a new day moves the average, about a 14-day window');
  await g.ev(`recordDay({ guests: 0 })`);
  eq(await g.ev(`Math.round(state.records.recentGuests)`), 1700, 'a closed day leaves it alone');
  eq(await g.ev(`summaryDoc().fame`), 2040, 'and Fame follows');
  // the average is saved with the resort
  await g.ev(`saveNow()`);
  await g.page.reload(); await g.reloaded(); await g.click('#startBtn'); await g.wait(300);
  eq(await g.ev(`Math.round(state.records.recentGuests)`), 1700, 'kept through a reload');
  await g.ev(`state.reputation = 1.2`);
  // a brand-new resort has no Fame until it opens with guests
  eq(await g.ev(`(() => { const r = state.records, h = state.history; state.records = newRecords(); state.history = []; const f = summaryDoc().fame; state.records = r; state.history = h; return f === undefined; })()`), true, 'no Fame before a day with guests');
  // the board
  await g.ev(`openCommunity('board')`); await g.wait(600);
  await g.ev(`document.querySelector('#cmBoard .metrics [data-v=fame]').click()`); await g.wait(200);
  eq(await g.ev(`[...document.querySelectorAll('#cmBoard .metrics button')].map((b) => b.dataset.v)`), ['guests', 'day', 'season', 'visitors', 'size', 'fame', 'likes'], 'seven boards: Fame in, Reputation out');
  eq(await g.ev(`ranked('fame').map((m) => m.name)`), ['Big Loved', 'Middling', await g.ev(`state.resortName`)], 'ranked by Fame; old summaries and sandboxes left off');
  eq(await g.ev(`document.querySelector('#cmBoard .podium .p1 .pv').textContent`), '6,000 · Excellent', 'shows the Fame score and reputation word');
  assert(await g.ev(`/typical winter day/.test(document.querySelector('#cmBoard .board-note').textContent)`), 'explains what Fame is');
  assert(await g.ev(`/960 fame behind Middling/.test($('cmStanding').textContent)`), 'your gap to the next resort up');
  await g.ev(`document.querySelector('#cmBoard .metrics [data-v=day]').click()`); await g.wait(100);
  eq(await g.ev(`!!document.querySelector('#cmBoard .board-note')`), false, 'a board that needs no explaining has no note');
  eq(g.errors, [], 'no page errors');
}
