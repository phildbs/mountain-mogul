// The game notes bookings, cancellations and event days for supabase/events.sql (4.36.1, Phil, Dec 3). The stats page's
// Events tab that read them went on Dec 31, 2026 (Phil: not needed any more).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; state.day = 14; state.passPrice = 0; state.resortName = 'Stat Peak'; refreshSnowState(todayWx()); })()`);
  assert(await g.ev(`!!CLOUD.uid`), 'playing as a guest with an account id');
  const log = () => g.ev(`(JSON.parse(localStorage.getItem('FAKE_DB')).eventLog || []).map((r) => ({ what: r.what, type: r.type, size: r.size, k: r.k, mountain: r.mountain, info: r.info }))`);
  // a regional parade booked and cancelled, then a local one (each event once a season)
  await g.ev(`bookEvent('torch', 25, 1)`); await g.ev(`cancelBooking(state.events[0].id)`);
  await g.ev(`bookEvent('torch', 18, 0)`); await g.wait(200);
  eq(await g.ev(`state.events.map((e) => [e.type, e.size, e.days[0]])`), [['torch', 0, 18]], 'a local parade booked');
  let L = await log();
  eq(L.map((r) => [r.what, r.type, r.size]), [['book', 'torch', 1], ['cancel', 'torch', 1], ['book', 'torch', 0]], 'bookings and the cancellation are noted');
  eq([L[0].info.notice, L[0].info.cost, L[1].info.before, L[2].info.notice, L[2].mountain], [11, 20000, 11, 4, await g.ev('slots.active')], 'with notice, cost, days before and the resort');
  // the parade night
  await g.ev(`(() => { while (state.day < 18) waitDay(); for (let k = 0; k < NV*NV; k++) NS[k] = 50; refreshSnowState(todayWx()); refreshTimebar(true); })()`);
  await g.ev(`openDay()`);
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < 700 && n < 90000) { simStep(1.5); n++; } })()`);
  await g.ev(SETUPS.finishDay); await g.wait(200);
  L = await log();
  const day = L.find((r) => r.what === 'day'), r = await g.ev(`state.lastReport`);
  assert(day, 'the event day is noted');
  eq([day.type, day.size, day.info.score, day.info.grade, day.info.guests, day.info.need, day.info.of], ['torch', 0, r.evGrade.score, r.evGrade.grade, r.guests, 0, [1, 1]], 'with its score, grade and crowd');
  eq(Object.keys(day.info.pen).sort(), ['food', 'guests', 'lines', 'parking', 'restrooms', 'setup'], 'and the points lost on each check');
  eq(day.info.miss, r.evGrade.checks.filter((c) => !c.ok).map((c) => c.key), 'and what it fell short on');
  // nothing from a sandbox or a visit
  await g.ev(`(() => { state.sandbox = true; bookEvent('torch', 25, 0); state.sandbox = false; })()`);
  eq((await log()).length, L.length, 'sandbox bookings aren’t noted');
  await g.ev(`(async () => { CLOUD.lastUp = 0; await cloudSave(false); })()`);
  eq(g.errors, [], 'no page errors');

  await g.page.close();
  return 'bookings, cancellations and event days noted, not from sandboxes';
}
