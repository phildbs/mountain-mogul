// Three bases and the base shuttle (4.36.2, Sunrise Creek on Ridgeback, Dec 3: "the guests walk over the mountain
// instead of using the lifts"). Everyone at a stop got on whichever bus came, so guests for the next base along rode
// to the base behind the ridge and walked back over the mountain to their lift. Now a bus takes on only guests for
// where it's going, goes where most of them want, and anyone left at the wrong base crosses on instead of walking.
import { openGame, assert, eq, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { mountain: 'ridgeback' });
  await g.click('#startBtn'); await g.wait(300);
  const s = await g.ev(`(() => {
    state.cash = 5e7;
    state.parks = [{ R: 3, a: Math.PI, n: 96, x: -66.5, z: 67, id: 1, ents: [{ s: 0, t: 7 }], name: 'Main lot' }, { R: 3, a: 0, n: 96, x: 66.5, z: 39, id: 2, ents: [{ s: 2, t: 0.45 }], name: 'East lot' },
      { R: 5, a: 1.5708, n: 114, x: 88.95, z: -50.39, id: 5, ents: [{ s: 1, t: 1.4 }], name: 'Back lot' }];
    state.proads = [{ id: 1, kind: 'road', name: 'Snowshoe Lane', cost: 0, pts: [[19.07,67.57],[29.49,62.27],[35.13,60.76],[44.72,57.61],[56.13,55.53],[76.12,53.4],[84.4,54.28],[91.03,53.56],[94.17,45.87],[94.12,22.85],[94.99,-1.02],[94.55,-20.99]] }];
    netChanged(); buildLot();
    // a shuttle stop by the road at each base
    for (let k = 0; k < 3; k++) {
      const c = parks()[[0, 1, 2][k]], pts = []; for (let dx = -30; dx <= 30; dx += 3) for (let dz = -30; dz <= 30; dz += 3) pts.push({ x: c.x + dx, z: c.z + dz });
      pts.sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z));
      let done = false;
      for (const p of pts) {
        if (done) break;
        const sn = snapToRoad('shuttle', p), v = evalBuilding('shuttle', sn.x, sn.z, sn.rot, false);
        // the land behind the ridge isn't bought here: only the stop's place on the road matters
        if (v.problems.some((t) => /overlaps|road/i.test(t)) || baseOf(sn) !== k || (k < 2 && (v.problems.length || !isBase(sn)))) continue;
        commitBuilding(v, 'shuttle', sn.x, sn.z, sn.rot); computeNetwork(); done = true;
      }
    }
    return { n: baseCount(), stops: [0, 1, 2].map((z) => zoneStations(z).length) };
  })()`);
  eq(s.n, 3, 'three bases');
  assert(s.stops.every((n) => n >= 1), `a shuttle stop at each base: ${JSON.stringify(s.stops)}`);
  await g.ev(SETUPS.midwinter);
  const r = await g.ev(`(() => {
    // a few guests of our own, on an open day (no lifts needed for the shuttle)
    state.phase = 'open'; state.time = 600; today = newToday();
    const G = [0, 1, 2, 3].map((i) => ({ id: 9000 + i, st: 'walk', x: 0, z: 0, tx: 0, tz: 0, then: null, sat: 80, pat: 30, onSkis: false, ab: 1 }));
    for (const q of G) { guests.push(q); gById.set(q.id, q); }
    const S = [0, 1, 2].map((z) => zoneStations(z)[0]);
    // at the main base: two for the East base, one for the back
    G.slice(0, 3).forEach((q, i) => { q.st = 'xbq'; q.stn = S[0].id; q.qSince = state.time; q.xZone = i < 2 ? 1 : 2; q.xNext = { k: 'base' }; q.x = S[0].door.x; q.z = S[0].door.z; });
    const b = { id: 999, kind: 'loop', stn: S[0].id, to: S[2].id, st: 'stop', riders: [], dwell: state.time + 2, legs: 0, path: [], len: 0, pd: 0 };
    loopArrive(b);
    const board = { to: baseOf(bldById(b.to).door), riders: b.riders.map((id) => gById.get(id).xZone), left: G.slice(0, 3).filter((q) => q.st === 'xbq').map((q) => q.xZone) };
    // a guest for the East base set down behind the ridge
    const q = G[3]; q.x = S[2].door.x; q.z = S[2].door.z; q.st = 'walk'; q.tx = q.x; q.tz = q.z; q.then = null; q.xZone = 1; q.xNext = { k: 'base' }; q.onSkis = false;
    crossDone(q);
    let t = q.then; while (t && t.k === 'bway') t = t.next; // round the base to the stop first, perhaps
    const stop = bldById(q.stn);
    return { board, wrong: { zone: q.xZone, then: t && t.k, stop: stop && baseOf(stop.door) } };
  })()`);
  eq(r.board, { to: 1, riders: [1, 1], left: [2] }, 'the bus goes where most want, and takes only them');
  eq(r.wrong, { zone: 1, then: 'xbus', stop: 2 }, 'set down at the wrong base: back to the stop there for the East base, not a walk over the ridge');

  // Nobody waits all day (Timber Valley, Dec 9: up to 11 hours in the line): past XBQ_QUIT and their patience, a guest
  // gives up and stays at this base, with no shuttle for a while; one heading for their car gets a ride there instead.
  const quit = await g.ev(`(() => {
    const S = zoneStations(0)[0], G = [9010, 9011].map((id) => ({ id, st: 'xbq', stn: S.id, x: S.door.x, z: S.door.z, tx: 0, tz: 0, then: null, sat: 80, pat: 5, onSkis: false, ab: 1, xZone: 1, runs: 1, th: [] }));
    G[0].xNext = { k: 'base' }; G[1].xNext = { k: 'car' };
    for (const q of G) { guests.push(q); gById.set(q.id, q); q.qSince = state.time - XBQ_QUIT - 10; }
    buses.length = 0; loopStep();
    return { st: G.map((q) => q.st), barred: G[0].noCross > state.time, zone: G[0].xZone, n: today.xQuit };
  })()`);
  eq([quit.st[0] !== 'xbq', quit.st[1], quit.barred, quit.zone, quit.n], [true, 'xride', true, null, 2], 'a long wait for the base shuttle: one gives up and stays, one heading home gets a ride to the car');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'boarding by destination, buses go where most want, crossing on from the wrong base';
}
