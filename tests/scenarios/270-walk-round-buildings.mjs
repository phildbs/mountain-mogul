// Guests walked straight through lodges and across ponds, single file (Phil, Dec 3). Across the base a building or a
// pond is now in the way: the walk goes round it, and only where there's no way round does it go straight through as
// before, so nobody is stuck. In a guest area a guest standing by a wall steps out from it rather than taking the
// route over all painted ground. Each walker keeps a lane of their own in the picture.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const r = await g.ev(`(() => {
    const walk = (from, to) => { const q = { id: -3, x: from.x, z: from.z }; setMove(q, to, 'walk', { k: 'test' }); return q; };
    const pts = (from, q) => q.then.k === 'bway' ? [from, { x: q.tx, z: q.tz }, ...q.then.path.map(([x, z]) => ({ x, z }))] : [from, { x: q.tx, z: q.tz }];
    const hits = (P, bad) => { let n = 0; for (let i = 1; i < P.length; i++) { const d = distXZ(P[i - 1], P[i]), s = Math.ceil(d / 0.2);
      for (let k = 1; k < s; k++) { const f = k / s; if (bad(P[i - 1].x + (P[i].x - P[i - 1].x) * f, P[i - 1].z + (P[i].z - P[i - 1].z) * f)) n++; } } return n; };
    // A straight 20-square walk over open base ground, with room on both sides.
    let M = baseMask(), a = null;
    for (let z = -HALF + 10; z < HALF - 10 && !a; z++) for (let x = -HALF + 10; x < HALF - 30 && !a; x++) {
      let ok = true; for (let dz = -7; dz <= 7 && ok; dz++) for (let dx = -2; dx <= 22 && ok; dx++) if (M.m[(z + dz + HALF) * NV + x + dx + HALF] !== 1) ok = false;
      if (ok) a = { x, z }; }
    const b = { x: a.x + 20, z: a.z }, mid = { x: a.x + 10, z: a.z };
    const open = walk(a, b).then.k;
    // A lodge in the way
    const L = { id: -9, type: 'lodge', tier: 0, x: mid.x, z: mid.z, rot: 0, door: { x: mid.x, z: mid.z + 3 } };
    world.buildings.push(L); M = baseMask();
    const box = boxOf(L), q1 = walk(a, b), p1 = pts(a, q1), inLodge = hits(p1, (x, z) => !boxDist({ x, z }, box));
    world.buildings.pop();
    // A pond in the way
    const cells = []; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) cells.push(cellKey(mid.x + dx, mid.z + dz));
    const P = { cells, set: new Set(cells) }; world.ponds.push(P); M = baseMask();
    const q2 = walk(a, b), p2 = pts(a, q2), inPond = hits(p2, (x, z) => P.set.has(cellKey(Math.round(x), Math.round(z))));
    world.ponds.pop(); M = baseMask();
    // No way round (a wall of buildings right across the base, drawn straight into the mask): straight through, as before.
    const real = M.m.slice(); for (let j = 0; j < NV; j++) if (M.m[j * NV + mid.x + HALF]) M.m[j * NV + mid.x + HALF] = BASE_BLOCK;
    M.floods.clear(); const wall = walk(a, b).then.k; M.m.set(real); M.floods.clear();
    return { open, round: q1.then.k, next: q1.then.next && q1.then.next.k, inLodge, end: [p1.at(-1).x - b.x, p1.at(-1).z - b.z], pond: q2.then.k, inPond, wall, back: baseMask() === M };
  })()`);
  eq(r.open, 'test', 'over open ground a walk goes straight');
  eq([r.round, r.next, r.inLodge, r.end], ['bway', 'test', 0, [0, 0]], 'a lodge in the way: round it, not through it, then on as planned');
  eq([r.pond, r.inPond], ['bway', 0], 'a pond in the way: round it');
  eq(r.wall, 'test', 'no way round: straight through, so nobody is stuck');

  // A guest area with a lodge in the middle
  const h = await g.ev(`(() => {
    const cells = []; for (let x = -70; x <= -40; x++) for (let z = -10; z <= 10; z++) cells.push(cellKey(x, z));
    const A = { id: world.nextId++, name: 'Plaza', kind: 'hub', cells, cost: 0 }; addArea(A);
    const L = { id: -9, type: 'lodge', tier: 0, x: -55, z: 0, rot: 0, door: { x: -55, z: 4 } }; world.buildings.push(L); computeNetwork();
    const box = boxOf(L), inL = (p) => !boxDist(p, box);
    const go = (from, to) => { const q = { id: -3, x: from.x, z: from.z, then: null }; if (!walkHub(q, A, to, { k: 'test' })) return null;
      const P = [from, { x: q.tx, z: q.tz }, ...q.then.path.map(([x, z]) => ({ x, z }))]; let n = 0;
      for (let i = 1; i < P.length; i++) for (let k = 1; k < 20; k++) { const f = k / 20; if (inL({ x: P[i - 1].x + (P[i].x - P[i - 1].x) * f, z: P[i - 1].z + (P[i].z - P[i - 1].z) * f })) n++; }
      return n; };
    const to = { x: -42, z: 0 }; A.routes.set(cellKey(-42, 0), hubFlood(A.walk, cellKey(-42, 0)));
    const across = go({ x: -68, z: 0 }, to);
    // Right against the west wall, on a square kept clear of the walls: steps out, doesn't cut through
    const wx = Math.floor(box.x0), byWall = !A.walk.has(cellKey(wx, 0)) ? go({ x: box.x0 - 0.05, z: 0 }, to) : 'not by the wall';
    // A gap the clear route can't use: the tight one; closed altogether: over all painted ground
    const routeFor = () => hubRoute(A, to, { x: -68, z: 0 }).cells;
    for (let z = -10; z <= 10; z++) A.walk.delete(cellKey(-60, z)); A.routes.clear(); A.routesTight.clear();
    const tight = routeFor() === A.walkTight;
    for (let z = -10; z <= 10; z++) A.walkTight.delete(cellKey(-60, z)); A.routesTight.clear();
    const all = routeFor() === A.set;
    world.buildings.pop(); removeArea(A); computeNetwork();
    return { across, byWall, tight, all };
  })()`);
  eq([h.across, h.byWall], [0, 0], 'across a guest area, and from right against a wall: round the lodge');
  eq([h.tight, h.all], [true, true], 'a narrow gap uses the route along the walls; closed off, the route over all painted ground');

  // The lane: drawn only, easing in as a guest sets off
  const lane = await g.ev(`(() => { const q = { id: -5, x: 0, z: 0, tx: 10, tz: 0, st: 'walk', lane: 0.5, yaw: 0, then: { k: 'test' } };
    let p; for (let i = 0; i < 60; i++) p = guestPos(q); return [Math.round(p.z * 100) / 100, q.x, q.z]; })()`);
  eq(lane, [0.55, 0, 0], 'a walker is drawn a little to one side; where they really are is unchanged');

  // A real day: nothing breaks
  await g.ev('(() => { select(null); openDay(); state.speed = 0; })()');
  eq(await g.ev(SETUPS.finishDay), 'report', 'the day ends');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
