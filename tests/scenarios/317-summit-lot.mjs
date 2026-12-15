// A lot up by the summit (Phil, Dec 15, a player's resort: "this user put a lot on the summit of this mountain, but no one
// parks there"; "it would be nice if the lots got filled independently of each other"). Cars weighed each lot by the lifts
// whose bottoms were near it, so a summit lot scored nothing and took cars only once the main lot was full. Its lot also
// made everything below the summit base ground, and its guests glided straight down the mountain off the trails.
// Now its guests ski off from the lift top beside it and ride that lift back up to their cars, and both lots fill together.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const s = await g.ev(`(() => {
    const count = () => { let n = 0; for (let j = 0; j <= WN; j += 2) for (let i = 0; i <= WN; i += 2) if (isBase({ x: i - HALF, z: j - HALF })) n++; return n; };
    const before = count(); state.cash = 1e8;
    // A lot beside the double's top, and a road up to its entrance
    state.parks.push({ id: 2, name: 'Summit lot', x: 22, z: -12, a: 0, n: 16, R: 2, ents: [{ s: 2, t: PK.lane / 2 }] });
    const d = gateDoor(state.parks[1], state.parks[1].ents[0]), p0 = ROAD_WORLD[Math.floor(ROAD_WORLD.length * 0.8)];
    state.proads = [{ id: 1, kind: 'road', name: 'Summit Road', cost: 0, pts: [[p0.x, p0.z], [-20, 40], [-15, 10], [5, -17], [d.x, d.z - 3], [d.x, d.z]] }];
    netChanged(); buildLot(); computeNetwork();
    const L = world.lifts[0];
    return { reached: parkReached(1), bases: baseCount(), extra: count() - before, mid: isBase({ x: 18, z: 20 }), carUp: L.carUp, top: baseOf(L.b), sc: [1, 2, 3].map((a) => lotScores(a)) };
  })()`);
  eq([s.reached, s.bases, s.carUp, s.top], [true, 2, 1, 1], 'a road reaches the summit lot, a base of its own, and the double tops out at it');
  assert(!s.mid && s.extra < 600, `only the ground near the summit lot is base ground, not the mountain below it (${s.extra} more squares)`);
  assert(s.sc.every(([a, b]) => b > 0.5 && Math.abs(a - b) < 0.01), `the summit lot weighs the same runs as the main lot (${JSON.stringify(s.sc)})`);

  // After a reload too (Phil, Dec 15: Grosser Arber's summit lot stayed empty all day on a visit). The world was laid out
  // before the save's lots and roads were back, so no lift went up to the lot and it weighed only the lifts near it.
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  if (await g.ev(`!!$('startBtn').offsetParent`)) await g.click('#startBtn');
  const r = await g.ev(`({ lots: parks().length, bases: baseCount(), carUp: world.lifts[0].carUp, sc: lotScores(2) })`);
  eq([r.lots, r.bases, r.carUp], [2, 2, 1], 'after a reload the double still tops out at the summit lot');
  assert(Math.abs(r.sc[0] - r.sc[1]) < 0.01, `and the summit lot still weighs the same as the main lot (${r.sc})`);
  await g.ev(SETUPS.midwinter);

  await g.ev(`openDay()`);
  const d = await g.ev(`(() => {
    let n = 0, early = null; const lotOf = new Map(), first = new Map(), rodeUp = new Set(), ot = thought;
    thought = (q, m) => { if (/back up to the car/.test(m)) rodeUp.add(q.id); return ot(q, m); };
    while (state.phase === 'open' && n < 90000) { simStep(1.5); n++;
      const used = [0, 1].map((i) => stalls.filter((x) => x.lot === i && x.car).length);
      if (early == null && used[1] >= 10) early = used[0];
      if (n % 4) continue;
      for (const q of guests) {
        if (!lotOf.has(q.id)) { const c = cars.find((c) => c.id === q.car); if (c) lotOf.set(q.id, stalls[c.stall].lot); }
        if (lotOf.get(q.id) === 1 && !first.has(q.id) && (q.st === 'ski' || q.st === 'queue' || q.st === 'ride')) first.set(q.id, q.st);
      }
    }
    thought = ot;
    const top = [...first.values()], up = [...lotOf].filter(([, l]) => l === 1).length;
    return { early, lots: state.lastReport.bases.lots, stranded: state.lastReport.bases.stranded, skiFirst: top.filter((x) => x === 'ski').length, n: top.length, up, rodeUp: rodeUp.size, left: guests.filter((q) => !q.gone && q.st !== 'incar').length };
  })()`);
  assert(d.early != null && d.early < 90, `the summit lot takes cars while the main lot still has room (main lot at ${d.early} of 96 when the summit lot had 10)`);
  assert(d.lots[1] > 60, `plenty park at the summit (${d.lots})`);
  assert(d.n > 30 && d.skiFirst / d.n > 0.9, `guests parked up top ski down first, rather than heading for a lift line (${d.skiFirst} of ${d.n})`);
  assert(d.rodeUp > 30, `and ride the double back up to their cars (${d.rodeUp} of ${d.up})`);
  eq([d.stranded, d.left], [0, 0], 'nobody stranded, everyone home');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // Two lifts up (Phil, Dec 15: "Can we make guests ride a second lift up to the lot if needed"): a lot by the top of an
  // upper lift that loads beside the double's top. Guests ride the double, glide over, then the upper lift, to their cars.
  const h = await openGame(browser, url);
  await h.click('#startBtn'); await h.wait(300);
  await h.ev(SETUPS.juniperStarter); await h.ev(SETUPS.midwinter);
  const u = await h.ev(`(() => {
    state.cash = 1e8;
    const L = world.lifts[0], M = (() => { const i = evalLift({ x: 14, z: -16 }, { x: 6, z: -60 }, 'double'); if (i.problems.length) throw new Error('upper lift: ' + i.problems); commitLift(i, 'double'); computeNetwork(); return world.lifts.at(-1); })();
    const pts = [[M.b.x + 3, M.b.z + 3], [22, -35], [24, 0], [24, 40], [22, 58]].map(([x, z]) => ({ x, z, y: heightAt(x, z) })), t = evalTrail(pts, 'wide');
    if (t.an.problems.length) throw new Error('trail: ' + t.an.problems); commitTrail(t, pts, 'wide');
    state.parks.push({ id: 2, name: 'Summit lot', x: M.b.x + 12, z: M.b.z - 2, a: 0, n: 16, R: 2, ents: [{ s: 2, t: PK.lane / 2 }] });
    const d = gateDoor(state.parks[1], state.parks[1].ents[0]), p0 = ROAD_WORLD[Math.floor(ROAD_WORLD.length * 0.8)];
    state.proads = [{ id: 1, kind: 'road', name: 'Summit Road', cost: 0, pts: [[p0.x, p0.z], [-20, 40], [-15, 10], [-12, -30], [0, -50], [d.x, d.z - 3], [d.x, d.z]] }];
    netChanged(); buildLot(); computeNetwork();
    return { reached: parkReached(1), fromBase: M.fromBase, hop: L.transfers.includes(M), carUp: [L.carUp, M.carUp], ups: [L.ups, M.ups], ids: [L.id, M.id] };
  })()`);
  eq([u.reached, u.fromBase, u.hop, u.carUp], [true, false, true, [undefined, 1]], 'the upper lift loads by the double’s top and tops out at the lot');
  eq(u.ups, [{ 1: 2 }, { 1: 1 }], 'the double is two rides from the lot, the upper lift one');
  await h.ev(`openDay()`);
  const e = await h.ev(`(() => {
    let n = 0; const lotOf = new Map(), rodeUp = new Set(), ot = thought;
    thought = (q, m) => { if (/back up to the car/.test(m)) rodeUp.add(q.id); return ot(q, m); };
    while (state.phase === 'open' && n < 90000) { simStep(1.5); n++; if (n % 4) continue;
      for (const q of guests) if (!lotOf.has(q.id)) { const c = cars.find((c) => c.id === q.car); if (c) lotOf.set(q.id, stalls[c.stall].lot); } }
    thought = ot;
    return { up: [...lotOf].filter(([, l]) => l === 1).length, rodeUp: rodeUp.size, stranded: state.lastReport.bases.stranded, rides: [${u.ids}].map((id) => state.lastReport.liftRides[id] || 0), left: guests.filter((q) => !q.gone && q.st !== 'incar').length };
  })()`);
  assert(e.up > 60 && e.rodeUp > e.up * 0.8, `guests parked two lifts up ride back up to their cars (${e.rodeUp} of ${e.up})`);
  assert(e.rides[1] > 100, `the upper lift is ridden (${e.rides})`);
  eq([e.stranded, e.left], [0, 0], 'nobody stranded two lifts up, everyone home');

  // The upper lift stops at noon (outside audit, Dec 15: leaving guests rode the lower lift up to six times, finding the
  // way on broken each time). Now the way up is worked out again with it stopped: they take the ride back to their car once.
  const w = await h.ev(`(() => {
    nextDay(); openDay(); const L = liftById(${u.ids[0]}), M = liftById(${u.ids[1]});
    const lotOf = (q) => { const c = cars.find((c) => c.id === q.car); return c ? stalls[c.stall].lot : -1; };
    const rides = new Map(), ob = boardLine; let n = 0, stopped = false;
    boardLine = (q, X, U) => { if (q.leaving && X === L && lotOf(q) === 1) rides.set(q.id, (rides.get(q.id) || 0) + 1); return ob(q, X, U); };
    while (state.phase === 'open' && n < 90000) { simStep(1.5); n++; if (!stopped && state.time >= 720) { M.open = false; stopped = true; } }
    boardLine = ob; M.open = true;
    return { most: Math.max(0, ...rides.values()), riders: rides.size, left: guests.filter((q) => !q.gone && q.st !== 'incar').length, phase: state.phase };
  })()`);
  assert(w.most <= 1, `nobody rides the lower lift round and round while the upper one is stopped (most rides by one guest: ${w.most}, ${w.riders} guests)`);
  eq(w.left, 0, 'everyone gets back to their car with the upper lift stopped');

  // The upper lift Off in the day's plan: the summit lot takes no cars, rather than guests who can't ski from it.
  const o = await h.ev(`(() => {
    nextDay(); for (const P of Object.values(opsState().plans)) P.lifts[${u.ids[1]}] = 'off'; openDay();
    let n = 0, peak = 0; while (state.phase === 'open' && n < 90000) { simStep(1.5); n++; if (n % 20 === 0) peak = Math.max(peak, stalls.filter((x) => x.lot === 1 && x.car).length); }
    return { peak, off: liftById(${u.ids[1]}).planOff, guests: state.lastReport.guests };
  })()`);
  eq(o.peak, 0, `with the upper lift Off for the day, nobody parks at the summit lot (${o.guests} guests came)`);
  eq(h.errors, [], 'no page errors, two lifts up');
}
