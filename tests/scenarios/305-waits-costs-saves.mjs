// 4.52 from the Dec 14 simulation audit:
// 1) A guest who switches lift lines keeps the minutes already spent waiting: their mood, the complaint and the day's
//    average wait count the whole wait; each lift's own figures count only its own line.
// 2) A plan's estimated lift power includes a mid-station's extra draw, as the bill does.
// 3) Night rides don't count toward a lift's daytime use on the report.
// 4) The mid-station's seat estimate and the shuttle station turn are saved with a mid-day save, and start afresh each day.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7`);

  // the mid-station estimate: open a plan's costs before and after building one
  const est = await g.ev(`(() => { const P = opsState().plans.weekday, L = world.lifts[0], a = planCosts(P).lifts;
    select({ kind: 'lift', obj: L }); openMidTool(L); buildMid(); setTool('explore'); computeNetwork(); const b = planCosts(P).lifts;
    return { a: Math.round(a), b: Math.round(b), up: !!L.midUp, MID_OP }; })()`);
  assert(est.up, 'a mid-station on the chair');
  eq(est.b, Math.round(est.a * (1 + est.MID_OP)), 'the plan’s lift power estimate adds the mid-station’s draw');

  // a day: switch lines partway, and board
  const hop = await g.ev(`(() => { state.day = 41; openDay(); state.speed = 0; let n = 0; while (state.time < 600 && n++ < 9000) simStep(1.5);
    const L = world.lifts[0], x = makeGuest({ id: null }, L.a.x + 2, L.a.z); guests.push(x); gById.set(x.id, x); Object.assign(x, { pat: 5, sat: 80, onSkis: true });
    x.st = 'queue'; x.L = L; x.qStart = state.time - 8; L.queue.push(x);
    L.queue.splice(L.queue.indexOf(x), 1); hopLine(x, { M: L, mode: 'walk', cost: 0 }); // gave up after 8 minutes, off to the line beside
    const prior = x.qPrior; let k = 0; while (x.st !== 'queue' && k++ < 400) simStep(0.5);
    const inLine = { st: x.st, prior: x.qPrior };
    // three minutes in the new line, then on
    x.qStart = state.time - 3; L.queue.splice(L.queue.indexOf(x), 1);
    const w0 = today.waitSum, lw0 = today.liftWait[L.id] || 0, c0 = today.complaints.wait, s0 = x.sat;
    boardLine(x, L, L);
    return { prior: Math.round(prior), inLine, all: Math.round(today.waitSum - w0), lift: Math.round((today.liftWait[L.id] || 0) - lw0), complaint: today.complaints.wait - c0, sat: Math.round(s0 - x.sat), after: x.qPrior }; })()`);
  eq(hop.prior, 8, 'switching lines keeps the 8 minutes already waited');
  eq(hop.inLine, { st: 'queue', prior: 8 }, '…all the way into the next line');
  eq([hop.all, hop.lift, hop.complaint, hop.after], [11, 3, 1, 0], 'the guest waited 11 minutes in all; the lift served a 3-minute wait; one complaint');
  eq(hop.sat, Math.round((11 - 5) * 1.1), 'their mood counts the whole wait');
  // a fresh trip to the lift starts from nothing
  eq(await g.ev(`(() => { const L = world.lifts[0], x = makeGuest({ id: null }, L.a.x + 2, L.a.z); guests.push(x); gById.set(x.id, x); x.qPrior = 6; x.qHopT = state.time - 60;
    goQueue(x, L, 'walk'); let k = 0; while (x.st !== 'queue' && k++ < 400) simStep(0.5); return [x.st, x.qPrior]; })()`), ['queue', 0], 'a line given up long ago doesn’t carry over');

  // a mid-day save keeps the mid-station's seat estimate and the station turn
  const sv = await g.ev(`(() => { const L = world.lifts[0]; L.midFree = 0.37; stnTurn = 5; applySave(JSON.parse(JSON.stringify(saveData(true)))); return [world.lifts[0].midFree, stnTurn, state.phase]; })()`);
  eq(sv, [0.37, 5, 'open'], 'mid-station seats and the station turn survive a mid-day save');
  await g.ev(SETUPS.finishDay);
  eq(await g.ev(`(() => { $('report').hidden = true; world.lifts[0].midFree = 0.2; stnTurn = 3; nextDay(); openDay(); return [world.lifts[0].midFree ?? null, stnTurn]; })()`), [null, 0], 'and start afresh each day');
  await g.ev(SETUPS.finishDay);

  // night rides: counted on the lift, but not as daytime use
  const night = await g.ev(`(() => { $('report').hidden = true; nextDay();
    for (const t of world.lifts[0].departing) t.lit = true; rebuildLights(); computeNetwork();
    for (const k of Object.keys(opsState().plans)) opsState().plans[k].night = 1200;
    openDay(); let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5);
    const r = state.lastReport, L = world.lifts[0], o = r.ops.lifts.find((x) => x.id === L.id), nr = ((today.liftNight || {})[L.id] || 0) * AGENT;
    return { night: nr, rides: o.rides, use: o.use, dayUse: (o.rides - nr) / Math.max(1, L.stats.cap * ((DAY_CLOSE - DAY_OPEN) / 60)) }; })()`);
  assert(night.night > 0, `night skiers rode the lift (${JSON.stringify(night)})`);
  assert(Math.abs(night.use - night.dayUse) < 1e-9, `the lift's use is its daytime rides over daytime capacity (${JSON.stringify(night)})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `line switch 8 + 3 = 11 min; mid-station estimate ×${1 + est.MID_OP}; ${night.night} night rides kept out of daytime use`;
}
