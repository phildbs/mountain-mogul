// Off a two-way lift at its mid-station on the way down (Fentronomo, Cedar Notch, forum thread 85): a lift over a ridge into a
// basin has its way home at the mid-station, and guests hiked out over the ridge beside it instead of riding back.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 9e7`);
  // an upper lift with nothing to ski from either end: the only trail leaves its mid-station, for the base
  const b = await g.ev(`(() => { const why = {};
    for (const ax of [34, 40, 46, -14, -20, -28]) for (const az of [30, 22, 14]) for (const len of [55, 65]) {
      const i = evalLift({ x: ax, z: az }, { x: ax, z: az - len }, 'quad', false, undefined, true); if (i.problems.length || i.fromBase) { why[i.problems[0] || 'base'] = 1; continue; }
      commitLift(i, 'quad'); const L = world.lifts.at(-1); L.two = true; syncBack(L); if (![0.5, 0.45, 0.55].some((s) => addMid(L, s))) { why.mid = 1; removeLift(L); computeNetwork(); continue; }
      computeNetwork(); const m = L.midUp.a;
      for (const sx of [1, -1]) for (const q of [8, 12, 16]) for (const ex of [22, 8, 30, 0]) {
        const pts = [[m.x + 3 * sx, m.z + 1], [L.a.x + q * sx, L.a.z], [ex, 59]].map(([x, z]) => ({ x, z, y: heightAt(x, z) })), t = evalTrail(pts, 'medium');
        if (t.an.problems.length) { why[t.an.problems[0]] = 1; continue; }
        const T = commitTrail(t, pts, 'medium'); computeNetwork();
        if (L.midLo.departing.includes(T) && T.runHome && !L.departing.length && !L.back.departing.length && !L.fromBase && L.back.net) return { L: L.id, T: T.id };
        removeTrail(T); computeNetwork();
      }
      removeLift(L); computeNetwork();
    }
    throw new Error('no place: ' + JSON.stringify(why)); })()`);
  eq(await g.ev(`(() => { const L = liftById(${b.L}); return [L.back.skiHome, L.back.returns, L.midD > L.upLen && L.midD < L.total, Math.abs(L.total - L.midD - L.midP) < 3]; })()`), [true, true, true, true], 'the ride back counts as a way home, and chairs pass the mid-station at the same place going down');
  await g.ev(`select({ kind: 'lift', obj: liftById(${b.L}) })`);
  assert(await g.ev(`/get off at the mid-station on the way down/.test($('sheet').innerText)`), 'the lift’s card says so');

  // guests at the top with nothing to ski: heading home, and still out for the day
  const ride = (n, leaving, till) => g.ev(`(() => { const L = liftById(${b.L}), T = trailById(${b.T}), real = hikeOut; let hiked = 0; const mine = new Set();
    hikeOut = (x, why) => { if (mine.has(x)) hiked++; return real(x, why); };
    try {
      const all = guests.filter((x) => !x.hotel && !x.sight && !x.pp && !x.vip && !x.bus && x.st === 'ski' && x.ab >= trailTrue(T)).slice(0, ${n});
      for (const x of all) { mine.add(x); x.T = null; x.x = L.b.x; x.z = L.b.z; x.onSkis = true; x.leaving = ${leaving}; x.runs = Math.max(1, x.runs); if (!${leaving}) { x.leaveAt = 1100; x.fat = 0; x.sat = 80; } if (!topDecision(x, L, true)) hikeOut(x); }
      const off = new Set(), low = new Set(), skied = new Set();
      for (let k = 0; k < 6000 && skied.size < all.length && state.time < ${till}; k++) { simStep(1.5); for (const x of all) { if (x.st === 'ski' && x.T === T) skied.add(x); if (x.st !== 'ride' && x.st !== 'queue' && distXZ(x, L.midUp.a) < 2) off.add(x); if (distXZ(x, L.a) < 1) low.add(x); } }
      return { n: all.length, hiked, off: off.size, low: low.size, skied: skied.size };
    } finally { hikeOut = real; } })()`);
  await g.ev(`(() => { openDay(); let k = 0; while (state.time < 660 && k++ < 90000) simStep(1.5); })()`);
  const home = await ride(12, true, 760);
  assert(home.n >= 6 && home.hiked === 0 && home.low === 0 && home.off === home.n && home.skied === home.n, `heading home: off at the mid-station and down, nobody hikes (${JSON.stringify(home)})`);
  const out = await ride(12, false, 860);
  assert(out.n >= 6 && out.hiked === 0 && out.skied >= out.n - 1, `still out: the same way to a run (${JSON.stringify(out)})`);
  assert(await g.ev(`today.midOff[${b.L}] >= 12`), 'the mid-station counts them');

  // night skiing on other trails: at 4 pm the unlit run home shuts, but not to guests riding back to get home
  await g.ev(`(() => { for (const T of realTrails()) T.lit = T.id !== ${b.T}; runOps.night = 1200; rebuildLights(); computeNetwork(); let k = 0; while (state.time < closeTime() + 3 && k++ < 90000) simStep(1.5); })()`);
  assert(await g.ev(`nightNow() && !runnable(trailById(${b.T}))`), 'the run home is dark');
  const dusk = await ride(8, true, 1020);
  assert(dusk.n >= 4 && dusk.hiked === 0 && dusk.skied === dusk.n, `at dusk: still down that way (${JSON.stringify(dusk)})`);
  eq(g.errors, [], 'no page errors');
  return `home ${home.skied}/${home.n}, out ${out.skied}/${out.n}, dusk ${dusk.skied}/${dusk.n}`;
}
