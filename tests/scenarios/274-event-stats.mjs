// Events on the stats page (4.36.1, Phil, Dec 3): the game notes bookings, cancellations and event days for
// supabase/events.sql, and the owner's stats page has an Events tab; before the SQL is run it says how to set it up.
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

  // the owner's stats page
  await g.page.evaluate(() => localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })));
  await g.page.goto(url + 'stats.html?owner#events'); await g.page.waitForSelector('#events table', { timeout: 10000 });
  const txt = await g.page.innerText('#events');
  assert(/Booked\s*2\s*by 1 player ·/i.test(txt) && /Held\s*1\s*event day at 1 player’s/i.test(txt) && /Cancelled\s*1\b/i.test(txt), `totals: ${txt.slice(0, 400)}`);
  assert(/Torchlight parade/.test(txt) && /Latest event days/.test(txt) && /Stat Peak/.test(txt), 'by event and the latest days, naming the resort');
  assert(/Resorts saved this week/.test(txt) && /Booked this season/.test(txt), 'and what saved resorts hold');
  // Dec 4: the log and the saves come from two calls; changing the range reloads only the log
  eq(await g.page.evaluate(() => [window.__rpcN.admin_events_log, window.__rpcN.admin_event_saves, window.__rpcN.admin_events]), [1, 1, undefined], 'the log and the saves, each once');
  await g.click('[data-evdays="30"]'); await g.page.waitForFunction(() => window.__rpcN.admin_events_log === 2);
  await g.page.waitForFunction(() => /Booked this season/.test(document.querySelector('#evSaves').innerText));
  eq(await g.page.evaluate(() => [document.querySelector('[data-evdays="30"]').getAttribute('aria-pressed'), localStorage.getItem('mm.stats.evDays'), window.__rpcN.admin_event_saves]), ['true', '30', 1], 'the window can be changed, and is remembered; the saves aren’t read again');
  // a database from before the split: the all-in-one admin_events
  await g.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.oldEvents = true; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await g.page.reload(); await g.page.waitForSelector('#events table', { timeout: 10000 });
  await g.page.waitForFunction(() => /Booked this season/.test(document.querySelector('#evSaves').innerText));
  assert(/Torchlight parade/.test(await g.page.innerText('#events')) && !/err/.test(await g.page.innerHTML('#evSaves')), 'falls back to admin_events, saves included');
  // before supabase/events.sql is run
  await g.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.noEvents = true; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await g.page.reload(); await g.page.waitForSelector('#events .note', { timeout: 10000 }); await g.wait(500);
  assert(/Run supabase\/events.sql/.test(await g.page.innerText('#events')), 'says how to set it up');
  eq(g.errors, [], 'no page errors (stats)');
  await g.page.close();
  return 'bookings, cancellations and event days noted (not from sandboxes); stats Events tab and its fallback';
}
