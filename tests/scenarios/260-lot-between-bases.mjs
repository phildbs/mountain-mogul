// A lot you build between a two-base map's bases joins one of them, and lifts by it count as that base's. On Ridgeback
// a guest's lot sat midway; its lifts were matched to the East base by the map's lot sites alone, so every carload
// drove in, found no lift it could reach and drove home (Aspen Peak, Dec 1).
import { openGame, assert, eq, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { mountain: 'ridgeback' });
  await g.click('#startBtn'); await g.wait(300);
  const s = await g.ev(`(() => {
    state.cash = 5e7;
    state.parks = [{ R: 3, a: 3.1416, n: 16, x: 1.28, z: 67.39, id: 1, ents: [{ s: 0, t: 7 }], name: 'Main lot' }];
    state.proads = [{ id: 1, pts: [[13.64, 60.82], [6.18, 64.59]], cost: 0, kind: 'drive', name: 'Fox Run Road' }];
    netChanged(); buildLot();
    const lift = (a, b, t) => { const i = evalLift(a, b, t); if (i.problems.length) throw new Error(t + ': ' + i.problems); commitLift(i, t); computeNetwork(); return world.lifts[world.lifts.length - 1]; };
    const trail = (w) => { const pts = w.map(([x, z]) => ({ x, z, y: heightAt(x, z) })), t = evalTrail(pts, 'medium'); if (t.an.problems.length) throw new Error('trail: ' + t.an.problems); commitTrail(t, pts, 'medium'); computeNetwork(); };
    const A = lift({ x: 3.3, z: 45.08 }, { x: -34.46, z: -11.27 }, 'double'), B = lift({ x: 8.76, z: 43.08 }, { x: 29.6, z: -24.26 }, 'double');
    trail([[-32.74, -9.95], [-10.8, 6.79], [4.99, 42.6]]); trail([[30.4, -22.44], [36.11, -3.33], [34.81, 7.8], [11.57, 43.8]]);
    return { n: baseCount(), lot: baseOfLot(0), lifts: [A, B].map((L) => baseOf(L.a)), ids: [A.id, B.id] };
  })()`);
  eq([s.n, s.lot, s.lifts], [2, 0, [0, 0]], 'the lot joins the Main base and its lifts are at that base too');
  await g.ev(SETUPS.midwinter);
  await g.ev(`openDay()`);
  const d = await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < 720 && n < 90000) { simStep(1.5); n++; }
    return { parked: cars.filter((c) => c.st === 'parked').length, skiing: guests.filter((x) => x.runs > 0).length, rides: ${JSON.stringify(s.ids)}.map((id) => (today.liftRides || {})[id] || 0), refunded: today.refunded || 0 }; })()`);
  assert(d.parked > 0 && d.skiing > 0, `cars stay parked and their guests ski (${JSON.stringify(d)})`);
  eq(d.refunded, 0, 'nobody is refunded for having no lift to ride');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `lot between the bases: ${d.parked} cars parked, ${d.skiing} guests skiing by noon`;
}
