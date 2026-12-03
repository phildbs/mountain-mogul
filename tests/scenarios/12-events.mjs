// Events: availability rules, booking, the crowd on the day, and clearing afterwards.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(400);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  // Tue Dec 15: the next Saturday (Dec 19) is in the holiday window
  await g.ev(`(() => { state.day = 14; state.passPrice = 0; refreshSnowState(todayWx()); openManage('events'); })()`); await g.wait(200);
  const why = await g.ev(`eventSlot('race').why`);
  assert(/black diamond/.test(why), `race needs a black diamond: ${why}`);
  assert(/spring/.test(await g.ev(`eventSlot('pond').why`)), 'pond skim waits for spring');
  eq(await g.ev(`eventSlot('torch').days`), [18], 'torchlight parade on Saturday Dec 19');
  const cash0 = await g.ev(`state.cash`);
  await g.click('[data-action=bookEvent][data-v=torch]'); await g.wait(200);
  eq(await g.ev(`state.cash`), cash0 - 20000, 'booking costs $20k');
  eq(await g.ev(`state.events.map((e) => [e.type, e.size, e.days])`), [['torch', 1, [18]]], 'booked, regional, for Saturday');
  assert(/Weather cover/.test(await g.ev(`$('sheet').innerText`)), 'panel shows the booking');
  // one event a weekend: a glow ski (lit trails) can't share it, but can go the week after
  await g.ev(`(() => { world.trails[0].lit = true; renderSheet(); })()`);
  assert(/already has the torchlight parade/.test(await g.ev(`eventSlot('glow', 18).why`)), 'one event a weekend');
  eq(await g.ev(`eventSlot('glow', 25).days`), [25], 'another weekend is free');
  await g.ev(`world.trails[0].lit = false`);
  await g.ev(`select(null)`);
  // wait to the Saturday, open, and check the crowd came
  await g.ev(`(() => { while (state.day < 18) waitDay(); for (let k = 0; k < NV*NV; k++) NS[k] = 50; refreshSnowState(todayWx()); })()`);
  eq(await g.ev(`eventToday() && eventToday().type`), 'torch', 'event day');
  await g.ev(`refreshTimebar(true)`);
  assert(/Parade tonight/.test(await g.ev(`$('tbSub').innerText`)), 'top bar shows the event');
  await g.ev(`openDay()`);
  // guests stay on after closing to watch, and the day doesn't end before the fireworks
  // at 4x, the game drops to 1x for the show, locks the fast speeds, and goes back to 4x afterwards
  await g.ev(`(() => { state.speed = 4; let n = 0; while (state.phase === 'open' && state.time < 990 && n < 90000) { simStep(1.5); n++; } syncShowSpeed(); refreshTimebar(true); })()`);
  eq(await g.ev(`state.speed`), 1, 'slowed to 1x for the show');
  eq(await g.ev(`$('tbSpeed').querySelector('[data-s="4"]').disabled`), true, 'fast speeds locked during the show');
  await g.ev(`(() => { $('tbSpeed').querySelector('[data-s="4"]').click(); syncShowSpeed(); })()`);
  eq(await g.ev(`state.speed`), 1, 'stays at 1x');
  eq(await g.ev(`state.phase`), 'open', 'still open for the show');
  assert(await g.ev(`guests.filter((x) => x.st === 'watch').length`) > 0, 'guests watching');
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < 1016 && n < 90000) { simStep(1.5); n++; } syncShowSpeed(); refreshTimebar(true); })()`);
  eq(await g.ev(`state.speed`), 4, 'back to 4x after the fireworks');
  eq(await g.ev(`$('tbSpeed').querySelector('[data-s="4"]').disabled`), false, 'fast speeds unlocked');
  await g.ev(SETUPS.finishDay);
  assert(await g.ev(`state.lastReport.showGuests`) > 0, 'report counts the show crowd');
  assert(/stayed after the lifts closed/.test(await g.ev(`$('rpBody').innerText`)), 'report mentions the show');
  eq(await g.ev(`state.lastReport.event`), 'torch', 'report knows the event');
  assert(/Torchlight parade/.test(await g.ev(`$('rpBody').innerText`)), 'report mentions the event');
  const gr = await g.ev(`state.lastReport.evGrade`);
  assert(gr && gr.type === 'torch' && ['Great', 'Good', 'Poor'].includes(gr.grade) && gr.checks.length === 6, `the day is graded: ${JSON.stringify(gr)}`);
  assert(/out of 100/.test(await g.ev(`$('rpBody').innerText`)), 'report shows the grade');
  await g.click('#rpNext'); await g.wait(200);
  eq(await g.ev(`state.events`), [], 'booking clears after the day');
  eq(await g.ev(`state.traditions.torch.n`), gr.score >= 60 ? 1 : 0, 'a good parade starts a tradition');
  eq(await g.ev(`eventSlot('torch').why`), 'Already held this season.', 'once a season');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
