// Feedback Dec 21 (Adum888, Großer Arber). (1) Last call: guests don't join a lift line that won't reach the lift before
// it stops loading at closing, so they aren't sent off across the mountain from it; lifts that keep loading after
// closing take them as before. (2) A tram cabin waiting at the top station is drawn in it, not beside it, both trips.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(400);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);

  // a busy day to closing: lines left at the lifts when they stop loading (sent away across the mountain before)
  const day = await g.ev(`(() => {
    openDay(); state.ticket = 30;
    const close = closeTime(); let n = 0, left = 0, most = 0, s0 = null;
    while (state.time < close + 30 && state.phase === 'open' && n++ < 90000) {
      if (state.time < close) { left = 0; for (const L of world.lifts) if (!isVillage(L) && L.fromBase) left += L.queue.length; } // the last look before closing
      if (s0 === null && state.time >= close - 20) { // a late crowd at the base, as on a huge resort at that hour
        s0 = today.complaints.stranded;
        const mv = maybeVisit, sm = seekMeal; maybeVisit = () => false; seekMeal = () => false; // straight to the lifts
        const L = world.lifts.find((L) => L.fromBase && !isVillage(L));
        for (let i = 0; i < 300; i++) { const p = makeGuest({ id: null }, L.a.x + Math.random() * 4 - 2, L.a.z + 3); Object.assign(p, { needsRental: false, wantsLesson: false, leaveAt: close + 60 }); guests.push(p); gById.set(p.id, p); baseDecision(p); }
        maybeVisit = mv; seekMeal = sm;
      }
      for (const L of world.lifts) most = Math.max(most, L.queue.length);
      simStep(1.5);
    }
    return { guests: today.guests, most, left, stranded: today.complaints.stranded - (s0 || 0) };
  })()`);
  console.log('    to closing', JSON.stringify(day));
  assert(day.most > 5, `the lifts had lines (${day.most})`);
  assert(day.left <= 15, `hardly anyone left in a base lift line at closing (${day.left})`);

  const call = await g.ev(`(() => {
    openDay(); schedule = []; guests = []; for (const M of world.lifts) M.queue.length = 0;
    const L = world.lifts.find((L) => L.fromBase && !isVillage(L)), close = closeTime();
    const p = makeGuest({ id: null }, L.a.x, L.a.z); Object.assign(p, { needsRental: false, wantsLesson: false, runs: 2 });
    state.time = close - 60; okEpoch++;
    const early = canRide(L, p);
    state.time = close - 3; okEpoch++;
    const emptyLine = canRide(L, p);
    // a short line, about 8 minutes: too short to put anyone off, but past closing
    while (liftWait(L) < 8) { const q = makeGuest({ id: null }, L.a.x, L.a.z); q.st = 'queue'; q.L = L; L.queue.push(q); }
    const wait = liftWait(L), late = canRide(L, p);
    // the guest at the base doesn't head for that line now
    // a lift that runs on for night skiing still takes the line
    for (const T of realTrails()) T.lit = true;
    runOps.night = close + 120; okEpoch++;
    const night = liftLit(L) ? canRide(L, p) : null;
    runOps.night = 0; okEpoch++;
    L.queue.length = 0;
    return { early, emptyLine, wait: Math.round(wait), late, night };
  })()`);
  console.log('    last call', JSON.stringify(call));
  eq(call.early, true, 'an hour before closing the lift takes guests');
  eq(call.emptyLine, true, 'with no line, it takes them up to the last minutes');
  assert(call.wait > 3, `the long line runs past closing (${call.wait} min)`);
  eq(call.late, false, 'a line that runs past closing takes no one new');
  if (call.night !== null) eq(call.night, true, 'a lift open for night skiing still takes the line');

  // the tram: each cabin sits in its station at both stops, and doesn't jump as it pulls in at the top
  const tram = await g.ev(`(() => {
    const tops = []; for (let x = -70; x <= 70; x += 3) for (let z = -80; z <= 30; z += 3) if (inProperty(x, z) && sampleGrid(GR, x + HALF, z + HALF) < 0.4) tops.push({ x, z, h: heightAt(x, z) });
    tops.sort((p, q) => q.h - p.h);
    let best = null;
    for (const b of tops.slice(0, 30)) { for (const a of [{ x: 34, z: 58 }, { x: -8, z: 60 }, { x: 28, z: 62 }, { x: -12, z: 54 }]) { const i = evalLift(a, b, 'tram'); if (!i.problems.length && i.fromBase) { best = i; break; } } if (best) break; }
    if (!best) return null;
    const L = commitLift(best, 'tram'); computeNetwork();
    // The two ropes are the same length; whether the sum down came out a hair longer than the sum up decided, by rounding,
    // whether the cabin at the top was drawn on the wrong ropes. Take the case where they're equal.
    L.total = 2 * L.upLen;
    const out = [];
    for (const ph of [0, L.upLen]) for (let i = 0; i < 2; i++) {
      const p = (ph + i * L.total / L.chairCount) % L.total, at = carrierPoint(L, i, p, new THREE.Vector3()).clone();
      const near = carrierPoint(L, i, p - 0.05, new THREE.Vector3()).clone();
      out.push({ ph: ph ? 'up' : 0, i, st: Math.round(Math.min(distXZ(at, L.a), distXZ(at, L.b)) * 100) / 100, jump: Math.round(at.distanceTo(near) * 100) / 100 });
    }
    return out;
  })()`);
  assert(tram, 'a tram fits');
  console.log('    tram stops', JSON.stringify(tram));
  for (const c of tram) {
    assert(c.st < 2.2, `cabin ${c.i} waits in its station (${c.st} from it, phase ${c.ph})`);
    assert(c.jump < 0.3, `cabin ${c.i} pulls in without jumping sideways (${c.jump}, phase ${c.ph})`);
  }
  eq(g.errors, [], 'no page errors'); await g.page.close();
}
