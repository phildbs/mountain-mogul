// 4.91.0 Opening hours for lifts and trails (forum thread 52, Dowager and James Rothman), and wind limits by kind of lift
// (thread 49, 2ez). Hours stop guests choosing a lift or trail, and never leave anyone stuck on the mountain.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const setHrs = (o, a, b) => `(() => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].hrs[${o}.id] = [${a}, ${b}]; })()`;
const clear = `(() => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].hrs = {}; })()`;
const calm = `(() => { const w = todayWx(); w.type = 'sunny'; w.snow = 0; w.wind = w.windPm = 5; setWindHolds(5); })()`;
const open = `(() => { if (state.phase === 'report') nextDay(); state.day = 40; ${calm}; openDay(); state.speed = 0; return state.phase; })()`;
const until = (t) => `(() => { let n = 0; while (state.phase === 'open' && state.time < ${t} && n++ < 90000) simStep(1.5); return state.time; })()`;
// The rest of the day: rides and runs begun out of hours, and who was hurt by it
const finish = `(() => { const T = today; let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5); return { stranded: T.complaints.stranded, refunded: T.refunded, swept: T.swept || 0, guests: T.guests, home: T.satN, still: guests.filter((g) => !g.gone && g.st !== 'incar').length, phase: state.phase }; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);
  // an upper lift from the first one's top, with a run back to it and nothing else
  eq(await g.ev(`(() => { const L = world.lifts[0]; for (const dx of [6, -6, 9, -9, 3]) for (const dz of [-2, 0, -5]) for (const len of [30, 24, 36]) { const i = evalLift({ x: L.b.x + dx, z: L.b.z + dz }, { x: L.b.x + dx, z: L.b.z + dz - len }, 'double');
    if (i.problems.length) continue; commitLift(i, 'double'); computeNetwork(); const U = world.lifts[1];
    for (const s of [1, -1]) for (const w of [8, 12, 16]) { const pts = [[U.b.x + 3 * s, U.b.z + 2], [U.b.x + w * s, (U.a.z + U.b.z) / 2], [U.a.x + 2 * s, U.a.z + 1]].map(([x, z]) => ({ x, z, y: heightAt(x, z) })), t = evalTrail(pts, 'wide');
      if (!t.an.problems.length) { commitTrail(t, pts, 'wide'); computeNetwork(); syncLabels(); return [world.lifts.length, U.fromBase]; } } return 'no trail'; } return 'no lift'; })()`), [2, false], 'an upper lift with its own run');

  // no hours set: nothing in the day's plan, so the day plays as it always did
  await g.ev(open); eq(await g.ev(`[hrsMap, 'hrs' in today.ops]`), [null, false], 'no hours, no change');
  const plain = await g.ev(finish); eq(plain.still, 0, 'an ordinary day'); const cost0 = await g.ev(`planCosts(opsState().plans.weekday).lifts`);

  // the upper lift and its run close at 1: the line clears, then it stands still and costs nothing
  await g.ev(setHrs('world.lifts[1]', 0, 780)); await g.ev(setHrs('world.lifts[1].departing[0]', 600, 780));
  assert(await g.ev(`planCosts(opsState().plans.weekday).lifts`) < cost0, 'a shorter day costs less power');
  await g.ev(open); eq(await g.ev(`hrsShut(world.lifts[1].departing[0])`), true, 'not open yet at 8');
  await g.ev(until(779)); assert(await g.ev(`(today.liftRiders[world.lifts[1].id] || 0) > 3`), 'busy in the morning');
  await g.ev(until(781)); eq(await g.ev(`[hrsShut(world.lifts[1]), runnable(world.lifts[1].departing[0]), liftStatus(world.lifts[1])[0]]`), [true, false, 'Closed 1:00 PM'], 'shut at 1');
  await g.ev(until(840)); const c1 = await g.ev(`[today.liftCost[world.lifts[1].id], today.liftRiders[world.lifts[1].id]]`);
  await g.ev(until(955)); const c2 = await g.ev(`[today.liftCost[world.lifts[1].id], today.liftRiders[world.lifts[1].id]]`);
  assert(c2[0] - c1[0] < 0.15 * c1[0] && c2[1] - c1[1] <= 3, `it stands still after its line (${c1} to ${c2})`);
  const d1 = await g.ev(finish); eq([d1.still, d1.stranded <= plain.stranded, d1.phase], [0, true, 'report'], `everyone gets home (${JSON.stringify(d1)})`);

  // guests up there as every way out shuts: the only trails to the base and the lift they'd need
  await g.ev(clear); await g.ev(`(() => { for (const T of world.lifts[0].departing) for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].hrs[T.id] = [0, 720]; })()`); await g.ev(setHrs('world.lifts[1]', 0, 720));
  await g.ev(open); await g.ev(until(719)); assert(await g.ev(`guests.filter((x) => x.st === 'ski' || x.st === 'ride').length`) > 5, 'guests are out there');
  const d2 = await g.ev(finish); eq([d2.still, d2.stranded <= plain.stranded], [0, true], `nobody hikes out (${JSON.stringify(d2)})`); assert(d2.swept > 0, 'they took the closed way down');

  // the base opens late: guests come later or wait, and nobody asks for a refund
  await g.ev(clear); await g.ev(setHrs('world.lifts[0]', 600, 0)); await g.ev(open);
  await g.ev(`(() => { const e = schedule[schedule.length - 1]; e.t = 482; })()`); await g.ev(until(560));
  assert(await g.ev(`guests.some((x) => x.st === 'rope' || (x.then && x.then.k === 'rope'))`), 'an early carload waits for the lift');
  // a save and a reload keep the hours and whoever is waiting
  eq(await g.ev(`(() => { const a = JSON.parse(JSON.stringify(saveData(true))), n = guests.filter((x) => x.st === 'rope').length; applySave(a); return [!!hrsMap, guests.filter((x) => x.st === 'rope').length === n]; })()`), [true, true], 'saved with the day');
  await g.ev(until(620)); assert(await g.ev(`today.liftRiders[world.lifts[0].id] > 0 && !guests.some((x) => x.st === 'rope')`), 'and rides once it opens');
  const d3 = await g.ev(finish); eq([d3.still, d3.refunded, d3.stranded <= plain.stranded], [0, 0, true], `a late start (${JSON.stringify(d3)})`);
  // closing the base at noon ends the day early for new guests
  await g.ev(clear); await g.ev(setHrs('world.lifts[0]', 0, 720)); await g.ev(open); assert(await g.ev(`schedule.every((e) => e.night || e.evening || e.hotel || e.t < 676)`), 'nobody sets off for a lift that has shut');
  const d4 = await g.ev(finish); eq([d4.still, d4.refunded], [0, 0], `an early finish (${JSON.stringify(d4)})`);
  await g.ev(clear); await g.ev(`(() => { if (state.phase === 'report') nextDay(); })()`);

  // set from the card: phone size, and it lands in the right plan
  await g.ev(`select({ kind: 'lift', obj: world.lifts[1] })`); await g.click('#sheet [data-v=hrs]');
  await g.page.selectOption('#sheet select[data-hrs="1"][data-plan=weekday]', '840'); await g.page.selectOption('#sheet select[data-hrs="0"][data-plan=weekday]', '600');
  eq(await g.ev(`[opsState().plans.weekday.hrs[world.lifts[1].id], opsState().plans.weekend.hrs]`), [[600, 840], {}], 'just that plan');
  assert(await g.ev(`/Weekdays 10:00 AM–2:00 PM/.test($('sheet').innerText)`), 'said on the card');
  eq(await g.ev(`[...$('sheet').querySelectorAll('select[data-hrs="1"][data-plan=weekday] option')].map((o) => +o.value)[0]`), 660, 'at least an hour open');
  await g.page.selectOption('#sheet select[data-hrs="1"][data-plan=weekday]', '0'); await g.page.selectOption('#sheet select[data-hrs="0"][data-plan=weekday]', '0');
  eq(await g.ev(`opsState().plans.weekday.hrs`), {}, 'and back to all day');
  await g.ev(`select({ kind: 'trail', obj: realTrails()[0] })`); await g.page.selectOption('#sheet select[data-hrs="1"][data-plan=weekday]', '840');
  await g.ev(`opsEdit = 'weekday', openManage('ops')`); await g.click('#sheet [data-v=hrsAll]'); assert(await g.ev(`$('sheet').querySelectorAll('.ops-row select[data-hrs]').length`) === 6, 'Operations lists both lifts and the trail');

  // First Tracks entries keep the old rules until the season is over: no hours, the old wind limits
  const w = await g.ev(`(() => { const L = world.lifts[0], was = L.type, out = {}; for (const t of ['double', 'quad', 'hsq', 'six', 'eight', 'gondola', 'tbar']) { L.type = t; out[t] = windLimit(L); } L.type = 'six'; L.bubble = true; out.bubble = windLimit(L); L.bubble = undefined; L.type = was; return out; })()`);
  assert(w.quad > w.hsq && w.quad >= w.six && w.eight > w.six && w.six > w.hsq && w.bubble < w.six && w.gondola < w.hsq && w.tbar > w.eight, `wind limits by kind (${JSON.stringify(w)})`);
  const ft = await g.ev(`(() => { const S = SEASONS['first-tracks'], keep = [S.closes, S.locks], P = opsState().plans.weekday, L = world.lifts[0], was = L.type; P.hrs[L.id] = [600, 0]; state.cmp = { id: 'first-tracks', run: 1, years: [] };
    const look = () => { L.type = 'quad'; const q = windLimit(L); L.type = 'hsq'; const e = windLimit(L); L.type = was; return [!!resolvePlan('weekday').hrs, hrsSection(L) !== '', q <= e]; };
    S.closes = S.locks = '2099-01-01T00:00:00Z'; const during = look(); S.closes = S.locks = '2020-01-01T00:00:00Z'; const after = look(); [S.closes, S.locks] = keep; state.cmp = null; P.hrs = {}; return { during, after }; })()`);
  eq(ft, { during: [false, false, true], after: [true, true, false] }, 'First Tracks keeps its rules until it closes');
  eq(g.errors, [], 'no errors');
  await g.page.close();
}
