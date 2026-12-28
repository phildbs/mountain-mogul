// 4.92.1 The night crowd is at most half the day's (Zac, forum thread 59: a full day of 6,500 drew about 7,000 more at
// night), groomers leave learning areas alone in summer (in-game feedback), and Operations says why a First Tracks entry
// has no opening hours or guest limit.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e7; state.welcomed = true; for (const t of realTrails()) t.lit = true; rebuildLights(); computeNetwork();
    for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].night = 1260;
    const w = todayWx(); w.type = 'sunny'; w.snow = 0; w.lo = 20; w.hi = 30; w.wind = w.windPm = 5; setWindHolds(5); openDay(); state.speed = 0; })()`);

  // the crowd: capped at a good name, untouched below it, still answering to its price, and bigger for a glow ski
  const n = await g.ev(`(() => { opsFold.hrsAll = true; const S = SEASONS['first-tracks'], keep = [S.closes, S.locks], rep = state.reputation, price = state.prices.night, at = (r, p) => { state.reputation = r; state.prices.night = p; return nightDemand(1000); };
    const o = { lit: nightTrails().size, till: nightEnd(), big: at(1.5, 15), dear: at(1.5, 140), quiet: at(0.3, 35) };
    state.events = [{ type: 'glow', days: [state.day], size: 1, at: state.day - 7 }]; o.glow = at(1.5, 15); state.events = [];
    state.cmp = { id: 'first-tracks', run: 1, years: [] };
    S.closes = S.locks = '2099-01-01T00:00:00Z'; o.ft = at(1.5, 15); o.ftQuiet = at(0.3, 35); o.ftText = hrsOps(opsState().plans.weekday); o.ftSummer = hrsOps(opsState().plans.summer);
    S.closes = S.locks = '2020-01-01T00:00:00Z'; o.over = at(1.5, 15); o.overText = hrsOps(opsState().plans.weekday);
    [S.closes, S.locks] = keep; state.cmp = null; state.reputation = rep; state.prices.night = price; return o; })()`);
  assert(n.lit > 0 && n.till === 1260, `night skiing is on (${JSON.stringify(n)})`);
  eq([n.big, n.over], [500, 500], 'at most half the day’s, First Tracks too once it closes');
  assert(n.ft > 500 && n.glow > 500, `First Tracks keeps its crowds while it’s on, and a glow ski draws more (${n.ft}, ${n.glow})`);
  assert(n.dear > 0 && n.dear < 500, `a dear ticket still puts people off (${n.dear})`);
  eq(n.quiet, n.ftQuiet, 'a crowd under half is as it was');
  assert(/aren’t in First Tracks resorts/.test(n.ftText) && !/<select/.test(n.ftText), 'Operations says why there are no hours');
  eq([n.ftSummer, /aren’t in/.test(n.overText), /<select/.test(n.overText)], ['', false, true], 'not in summer, and they arrive when it closes');

  // the groomers: a learning area and a garage, in winter and then in summer
  const c = await g.ev(`(() => { if (state.phase === 'open') { state.phase = 'closed'; today = null; } setTool('clear'); state.landMode = 'area'; state.brushR = 3.6;
    for (let z = 56; z >= 40; z -= 2) for (const x of [-12, -8, -4, -1]) areaPaintAt({ x, z });
    commitArea(); setTool('explore'); computeNetwork(); let B = null;
    for (let k = 0; k < 200 && !B; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 1); if (!v.problems.length) { B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); buyGroomer(B, 1); break; } } }
    const look = () => { const P = planGrooming(0); return [P.cats.length, P.areas]; };
    const winter = look(); state.summer = true; const summer = look(); state.summer = false; return { winter, summer, again: look() }; })()`);
  eq(c, { winter: [1, 1], summer: [1, 0], again: [1, 1] }, 'learning areas are groomed in winter only');
  eq(g.errors, [], 'no errors');
}
