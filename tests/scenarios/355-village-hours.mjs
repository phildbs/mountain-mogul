// 4.92.0 Opening hours for a village gondola (in-game feedback, Elk Bowl). Outside its hours guests out skiing don't use it
// to get about, but it still runs for anyone who needs it to get home or to reach an open lift: nobody is stranded.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
import { build } from '../twin-resort.mjs';
const setHrs = (o, a, b) => `(() => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].hrs[${o}.id] = [${a}, ${b}]; })()`;
const clear = `(() => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].hrs = {}; })()`;
const open = `(() => { if (state.phase === 'report') nextDay(); state.day = 40; const w = todayWx(); w.type = 'sunny'; w.snow = 0; w.wind = w.windPm = 5; setWindHolds(5); openDay(); state.speed = 0; return [state.phase, today.expected]; })()`;
// Plays on to t, noting everyone who joins the gondola's line while it's shut and why
const until = (t) => `(() => { const V = world.lifts.find(isVillage), T = today, out = window.__xq || (window.__xq = { home: 0, need: 0, free: 0 }), was = new Set(); let n = 0;
  while (state.phase === 'open' && state.time < ${t} && n++ < 90000) { simStep(1.5); if (!hrsShut(V)) { was.clear(); for (const g of guests) if (g.st === 'xq') was.add(g.id); continue; }
    for (const g of guests) if (g.st === 'xq' && !was.has(g.id)) { was.add(g.id); if (g.leaving || (g.xNext && g.xNext.k === 'car')) out.home++; else if (!world.lifts.some((L) => L.fromBase && !isVillage(L) && baseOf(L.a) === baseOf(g) && canRide(L, g))) out.need++; else { out.free++; out.last = Math.round(state.time); } } }
  return { t: state.time, x: T.crossings || 0, stranded: T.crossStranded || 0, still: guests.filter((g) => !g.gone && !g.hotel).length, q: { ...out } }; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { mountain: 'twin' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(build);
  await g.ev(`(() => { state.welcomed = true; select(null); state.cash = 1e8; state.reputation = 1.2; state.lotLayout = [[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 0, 1], [0, 1, 1], [0, 2, 1]]; state.lotSections = 6; lotsFromSections();
    const W = (u, v) => ({ x: 160 * u - 80, z: 80 - 160 * v }); for (const dz of [2, 4, -6, -8, 0]) { const A = W(0.62, 0.14), B = W(0.34, 0.14); A.z += dz; B.z += dz; const i = evalLift(A, B, 'village'); if (!i.problems.length) { commitLift(i, 'village'); computeNetwork(); break; } } })()`);
  await g.ev(SETUPS.midwinter);
  const V = 'world.lifts.find(isVillage)';
  await g.ev(open); eq(await g.ev('hrsMap'), null, 'no hours, no change');
  const plain = await g.ev(until(9999)); assert(plain.x > 5 && !plain.stranded, `an ordinary day has guests crossing (${JSON.stringify(plain)})`);
  const cost0 = await g.ev(`planCosts(opsState().plans.weekday).lifts`), want = await g.ev(`(() => { state.phase === 'report' && nextDay(); state.day = 40; return demandForDay(); })()`);

  // shut from 11: the trips after that are guests who need it, and everyone gets home
  await g.ev(setHrs(V, 0, 660)); assert(await g.ev(`planCosts(opsState().plans.weekday).lifts`) < cost0, 'a shorter day costs less power');
  const o = await g.ev(open); eq(await g.ev(`[!!hrsMap, crossCost(0, 1) < Infinity]`), [true, true], 'in the morning it’s the way across');
  await g.ev(until(661)); eq(await g.ev(`[hrsShut(${V}), crossCost(0, 1) === Infinity, late(() => crossCost(0, 1)) < Infinity, liftStatus(${V})[0]]`), [true, true, true, 'Closed 11:00 AM'], 'then only for those who need it');
  const c1 = await g.ev(`today.liftCost ? today.liftCost[${V}.id] || 0 : 0`);
  const d1 = await g.ev(until(9999)); eq([d1.stranded, d1.still, !d1.q.free || d1.q.last < 685], [0, 0, true], `nobody is stranded, and only guests already on their way at 11 still cross for fun (${JSON.stringify(d1)})`);
  assert(d1.q.home > 0, `guests parked at the other base still ride home (${JSON.stringify(d1)})`);

  // 5.12.3: with night skiing and après on, one shut from 3 stays shut all evening (Elk Bowl: it started again at 4), and takes guests home
  const nights = `(() => { for (const k of ['weekday', 'weekend', 'quiet']) { const P = opsState().plans[k]; P.night = 1200; P.apres = 'on'; P.lastCall = 1260; } })()`;
  const eve = `(() => { const V = ${V}, T = today, r = { home: 0, out: 0, ski: 0, st: {} }, was = new Set(); let n = 0;
    while (state.phase === 'open' && n++ < 90000) { simStep(1.5); if (state.phase !== 'open' || state.time < 965) { was.clear(); for (const g of guests) if (g.st === 'xq') was.add(g.id); continue; }
      r.st[liftStatus(V)[0]] = 1; for (const g of guests) if (g.st === 'xq' && !was.has(g.id)) { was.add(g.id); r[g.leaving || (g.xNext && g.xNext.k === 'car') ? 'home' : hadRun(g) ? 'out' : 'ski']++; } }
    return { ...r, st: Object.keys(r.st), stranded: T.crossStranded || 0, still: guests.filter((g) => !g.gone && !g.hotel).length, night: T.night.guests }; })()`;
  await g.ev(`(() => { state.phase === 'report' && nextDay(); const Lf = world.lifts.find((L) => L.fromBase && !isVillage(L) && baseOf(L.a) === 0); for (const t of Lf.departing) (t.parent || t).lit = true; Lf.lit = true; computeNetwork(); })()`);
  await g.ev(nights); await g.ev(clear); await g.ev(open); const e0 = await g.ev(eve);
  assert(e0.out + e0.ski > 0 && e0.night > 0, `with no closing time it carries guests out for the evening (${JSON.stringify(e0)})`);
  await g.ev(setHrs(V, 0, 900)); await g.ev(open); const e1 = await g.ev(eve); console.log('   evening', JSON.stringify(e0), JSON.stringify(e1));
  eq([e1.st, e1.out, e1.stranded, e1.still], [['Closed 3:00 PM'], 0, 0, 0], `shut for the evening, and nobody is stranded (${JSON.stringify(e1)})`);
  assert(e1.home > 0, `still takes guests home (${JSON.stringify(e1)})`);
  await g.ev(setHrs(V, 600, 0)); await g.ev(open); await g.ev(until(965)); eq(await g.ev(`hrsShut(${V})`), false, 'with only a late start it runs all evening');
  await g.ev(until(9999)); await g.ev(`(() => { for (const k of ['weekday', 'weekend', 'quiet']) { const P = opsState().plans[k]; P.night = 0; P.apres = 'off'; } })()`);

  // shut all morning, with the only lift at one base shut too: guests there still get across to ski
  await g.ev(clear); await g.ev(setHrs(V, 780, 0)); await g.ev(setHrs('world.lifts.find((L) => L.fromBase && !isVillage(L) && baseOf(L.a) === 1)', 720, 0));
  await g.ev('window.__xq = null'); await g.ev(open); const d2 = await g.ev(until(775)); eq([d2.stranded, d2.q.free], [0, 0], `needed only (${JSON.stringify(d2)})`);
  // saved mid-morning and loaded back
  eq(await g.ev(`(() => { const n = guests.length; applySave(JSON.parse(JSON.stringify(saveData(true)))); return [guests.length === n, hrsShut(${V})]; })()`), [true, true], 'saved with the day');
  const d3 = await g.ev(until(9999)); eq([d3.stranded, d3.still], [0, 0], `a late start (${JSON.stringify(d3)})`);

  // the card and Operations list it
  await g.ev(`state.phase === 'report' && nextDay()`); await g.ev(clear); await g.ev(`select({ kind: 'lift', obj: ${V} })`); await g.click('#sheet [data-v=hrs]');
  await g.page.selectOption('#sheet select[data-hrs="1"][data-plan=weekday]', '960').catch(() => {}); await g.page.selectOption('#sheet select[data-hrs="1"][data-plan=weekday]', '840');
  eq(await g.ev(`[opsState().plans.weekday.hrs[${V}.id], /get back to their car/.test($('sheet').innerText)]`), [[0, 840], true], 'set from its card');
  eq(await g.ev(`(() => { opsEdit = 'weekday'; opsFold.hrsAll = true; return hrsOps(opsState().plans.weekday).includes(esc(world.lifts.find(isVillage).name)); })()`), true, 'and in Operations');
  assert(want > 0 && o[1] > 0, 'guests come');
  eq(g.errors, [], 'no errors');
}
