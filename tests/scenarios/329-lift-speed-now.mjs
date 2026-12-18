// A lift's speed can change in the middle of a day (a player's idea, Dec 18): Full, Slow or Off from its panel,
// a Slow today chip in the Lifts list. It lasts until tonight, survives a reload, and guests arriving later notice.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(400);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`state.day = 37; openDay()`);
  await g.ev(`(() => { let n = 0; while (state.time < 600 && n < 90000) { simStep(1.5); n++; } })()`);
  const id = await g.ev(`world.lifts[0].id`);
  eq(await g.ev(`[liftMode(world.lifts[0]), today.letdown]`), ['full', 0], 'starts at full speed, nothing cut');

  // the panel's Right now switch
  await g.ev(`select({ kind: 'lift', obj: world.lifts[0] })`); await g.wait(100);
  assert(/Right now/.test(await g.ev(`$('sheet').innerText`)), 'panel shows Right now while open');
  await g.click(`[data-action=liftNow][data-v=slow]`);
  const s = await g.ev(`({ m: liftMode(world.lifts[0]), plan: state.ops.plans[planFor(state.day)].lifts[${id}] || null, let: today.letdown, pill: document.querySelector('#sheet .status .pill').textContent })`);
  eq([s.m, s.plan, s.pill], ['slow', null, 'Running slow'], 'slow now, the saved plan untouched');
  assert(s.let > 0, `guests arriving now notice (${s.let})`);
  const c0 = await g.ev(`today.liftCost[${id}] || 0`);
  await g.ev(`(() => { let n = 0; const t = state.time + 30; while (state.time < t && n < 9000) { simStep(1.5); n++; } })()`);
  const slowCost = await g.ev(`today.liftCost[${id}]`) - c0;

  await g.click(`[data-action=liftNow][data-v=off]`);
  eq(await g.ev(`[world.lifts[0].open, !!world.lifts[0].planOff, world.lifts[0].queue.length, runOps.off.includes(${id})]`), [false, true, 0, true], 'off for today, line sent away');
  const c1 = await g.ev(`today.liftCost[${id}] || 0`);
  await g.ev(`(() => { let n = 0; const t = state.time + 30; while (state.time < t && n < 9000) { simStep(1.5); n++; } })()`);
  eq(Math.round(await g.ev(`today.liftCost[${id}] || 0`) - c1), 0, 'no power while off');

  // survives a reload mid-day
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  eq(await g.ev(`[state.phase, world.lifts[0].open, !!world.lifts[0].planOff, liftMode(world.lifts[0])]`), ['open', false, true, 'off'], 'still off after a reload');

  // back to full from the panel, then the Lifts list chip
  await g.ev(`select({ kind: 'lift', obj: world.lifts[0] })`); await g.wait(100);
  await g.click(`[data-action=liftNow][data-v=full]`);
  eq(await g.ev(`[world.lifts[0].open, !!world.lifts[0].planOff, liftMode(world.lifts[0]), today.letdown]`), [true, false, 'full', 0], 'running full again');
  const c2 = await g.ev(`today.liftCost[${id}] || 0`);
  await g.ev(`(() => { let n = 0; const t = state.time + 30; while (state.time < t && n < 9000) { simStep(1.5); n++; } })()`);
  const fullCost = await g.ev(`today.liftCost[${id}]`) - c2;
  assert(slowCost < fullCost * 0.7, `slow draws less power (${Math.round(slowCost)} < ${Math.round(fullCost)})`);
  await g.ev(`openManage('lifts')`); await g.wait(150);
  await g.click(`[data-action=qLiftSlow][data-id="${id}"]`);
  eq(await g.ev(`liftMode(world.lifts[0])`), 'slow', 'Slow today chip in the Lifts list');

  // the next day runs the plan again
  await g.ev(SETUPS.finishDay); await g.click('#rpNext'); await g.wait(200);
  await g.ev(`openDay()`);
  eq(await g.ev(`[world.lifts[0].open, liftMode(world.lifts[0])]`), [true, 'full'], 'tomorrow follows the plan');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
