// Getting home from the wrong base, and long walks between bases (from feedback, Dec 28). A guest with a lift beside them
// and a run from its top down to their car walked the valley for an hour, or was stranded; now they ride up and ski over,
// by way of another base if need be. Walks between bases cost what they take, and keep to the low way between the lots.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
import { ridgeBuild } from '../ridge-resort.mjs';
// Sends a guest who's out skiing home from `at`, with their car at base `k`, and follows them to it.
const HELP = `window.__home = (at, k, ab, during) => {
  const g = guests.find((x) => x.st === 'ski' && !x.leaving && !x.hotel && !x.bus && carBase(x) === k && !x.used); if (!g) throw new Error('nobody parked at base ' + k);
  g.used = true; g.ab = ab; g.T = null; g.x = at.x; g.z = at.z; g.onSkis = true; g.leaving = true; g.homeAt = state.time;
  const from = state.time, r = { rode: [], skied: [], walk: 0, longest: 0, stranded: false }; goCar(g);
  r.over = !!g.over; r.first = g.st + ' ' + (g.L && g.then && g.then.k === 'queue' ? g.L.id : ''); let leg = 0, px = g.x, pz = g.z;
  for (let n = 0; n < 40000 && !g.gone && g.st !== 'incar' && state.phase === 'open'; n++) {
    if (during) during(g); simStep(1.5);
    if (g.st === 'ride' && r.rode[r.rode.length - 1] !== g.L.id) r.rode.push(g.L.id);
    if (g.st === 'ski' && g.T && r.skied[r.skied.length - 1] !== g.T.id) r.skied.push(g.T.id);
    if (g.st === 'walk' || g.st === 'glide') { leg += r.on ? Math.hypot(g.x - px, g.z - pz) : 0; r.on = true; r.longest = Math.max(r.longest, leg); } else { leg = 0; r.on = false; }
    if (g.th.some((t) => /wrong base/.test(t))) r.stranded = true; px = g.x; pz = g.z;
  }
  const c = cars.find((c) => c.id === g.car), s = c && c.stall != null && stalls[c.stall];
  r.home = g.gone || g.st === 'incar'; r.atCar = g.gone || (s && distXZ(g, s) < 6); r.min = Math.round(state.time - from); r.longest = Math.round(r.longest); return r;
}`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { mountain: 'ridgeback' });
  await g.click('#startBtn'); await g.wait(300);
  const b = await g.ev(ridgeBuild({ back: false })); eq([b.bases, b.at], [2, [0, 1, 1]], 'two bases, with a lift at one and two at the other');
  const T = Object.fromEntries(Object.entries(b.trails).map(([k, v]) => [k, v[0]]));
  await g.ev(SETUPS.midwinter); await g.ev(`openDay()`); await g.ev(HELP);
  const until = (t) => g.ev(`(() => { for (let n = 0; n < 90000 && state.time < ${t}; n++) simStep(1.5); return state.time; })()`);
  await until(660);
  const over = await g.ev(`__home({ x: -60, z: 54 }, 1, 1)`);
  assert(over.over && over.home && over.atCar && !over.stranded, `rides up, skis over and reaches the car (${JSON.stringify(over)})`);
  eq([over.rode[0], over.skied.includes(T.mainEast)], [b.M, true], 'up the main gondola and down the run to the East lot');
  assert(over.longest < 45, `no long walk (${JSON.stringify(over)})`);
  const near = await g.ev(`__home({ x: -50, z: 60 }, 0, 1)`);
  assert(!near.over && near.home && !near.rode.length, `parked close by: a short walk, no lift (${JSON.stringify(near)})`);
  const saved = await g.ev(`(() => { const g = guests.find((x) => x.st === 'ski' && !x.leaving); g.over = { x: 1, z: 2 }; g.overN = 1; const s = unpackGuests(JSON.parse(JSON.stringify(packLive([g]))))[0]; g.over = g.overN = undefined; return [s.over, s.overN]; })()`);
  eq(saved, [{ x: 1, z: 2 }, 1], 'a day saved partway keeps where they’re heading');
  const shut = await g.ev(`(() => { const M = world.lifts[0]; M.open = false; const r = __home({ x: -60, z: 54 }, 1, 1); M.open = true; return r; })()`);
  assert(!shut.over && !shut.rode.length && shut.home && !shut.stranded, `with the gondola shut they walk the valley, as before (${JSON.stringify(shut)})`);
  const mid = await g.ev(`(() => { const T = trailById(${T.mainEast}); const r = __home({ x: -60, z: 54 }, 1, 1, (g) => { if (g.st === 'ride') T.open = false; }); T.open = true; return r; })()`);
  assert(mid.over && mid.home && !mid.skied.includes(T.mainEast) && mid.rode.length <= 4, `the run closes while they ride: another way home, not round and round (${JSON.stringify(mid)})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // three bases: from the main base to the back lot there's no direct run, and no way across between those two
  const h = await openGame(browser, url, { mountain: 'ridgeback' });
  await h.click('#startBtn'); await h.wait(300);
  const c = await h.ev(ridgeBuild()); eq(c.bases, 3, 'three bases');
  eq(await h.ev(`crossCost(0, 2) === Infinity && crossCost(1, 2) < Infinity`), true, 'the main base has no link; the other two are a walk apart');
  await h.ev(SETUPS.midwinter); await h.ev(`openDay()`); await h.ev(HELP);
  await h.ev(`(() => { for (let n = 0; n < 90000 && state.time < 660; n++) simStep(1.5); })()`);
  for (const ab of [0, 2]) {
    const r = await h.ev(`__home({ x: -60, z: 54 }, 2, ${ab})`);
    assert(r.over && r.home && r.atCar && !r.stranded && r.rode[0] === c.M && r.rode.length <= 3, `ability ${ab}: over to the East base and on to the back lot (${JSON.stringify(r)})`);
  }
  // The low way between bases runs from lot to lot; from elsewhere at the base they go by the lot, not over the hill.
  const way = await h.ev(`(() => { const w = baseWalk(1, 2), out = { n: 0, bad: 0, via: 0 }, clear = (p, q) => onFoot(p, q, BASE_HILL / 3) || !!baseWay(p, q);
    for (let x = 5; x < 90; x += 6) for (let z = 10; z < 70; z += 6) { const p = { x, z }; if (!isBase(p) || baseOf(p) !== 1) continue; out.n++;
      const g = { id: -9, x, z, onSkis: true, st: 'walk', th: [], sat: 50 }; crossTo(g, 2, { k: 'base' }); const t = g.then.k === 'bway' ? g.then.next : g.then;
      if (t.k !== 'xwalk') { out.bad++; continue; } if (t.p) { out.via++; if (!clear(w.from, t.p)) out.bad++; } else if (g.then.k !== 'bway' && !clear(p, { x: g.tx, z: g.tz })) out.bad++; }
    return out; })()`);
  assert(way.n > 30 && way.bad === 0, `no walk between the bases sets off over a hill (${JSON.stringify(way)})`);
  const d = await h.ev(`(() => { let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5); return { guests: state.lastReport.guests, stranded: state.lastReport.complaints.stranded, over: today.skiOver || 0 }; })()`);
  assert(d.over > 100 && d.stranded < d.guests * 0.05, `over a day, guests ski home over the ridge and few are stranded (${JSON.stringify(d)}; about 1 in 12 before)`);
  eq(h.errors, [], 'no page errors');
  await h.page.close();
  return `home over the ridge in ${over.min} min; ${d.over} rides over, ${d.stranded} of ${d.guests} stranded`;
}
