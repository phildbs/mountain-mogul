// Guest areas and the base in every guest's look-ahead (Dec 3, Granite Ridge and Cannon): walks inside an area from a
// lift top or trail end are kept by spot until the network changes, the area a trail starts in likewise, the base's
// value once per look, and the buildings' signature once a step. Each kept answer must be the one a fresh look finds.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  // 1. Walking distance inside an area with a lodge in it: the quick read against the full route search.
  const d = await g.ev(`(() => {
    const cells = []; for (let x = -70; x <= -40; x++) for (let z = -10; z <= 10; z++) cells.push(cellKey(x, z));
    const A = { id: world.nextId++, name: 'Plaza', kind: 'hub', cells, cost: 0 }; addArea(A);
    const B = { id: -9, type: 'lodge', tier: 0, x: -55, z: 0, rot: 0, door: { x: -55, z: 4 } }; world.buildings.push(B); computeNetwork();
    const targets = [{ x: -42, z: 0 }, { x: -68, z: 8 }, { x: -50, z: -9 }, { x: -60.4, z: 2.3 }];
    for (const q of targets.slice(0, 2)) { const k = cellKey(Math.round(q.x), Math.round(q.z)); A.routes.set(k, hubFlood(A.walk, k)); }
    const full = (p, q) => { const route = hubRoute(A, q, p), k = route && hubStart(route, p); return k != null ? route.distance.get(k) : Infinity; };
    let same = 0, diff = 0, quick = 0;
    for (let x = -69.7; x < -40; x += 0.9) for (let z = -9.6; z < 10; z += 0.85) for (const q of targets) {
      const p = { x, z }, a = hubDistance(A, p, q), b = full(p, q); if (a === b) same++; else diff++;
      const r = A.routes.get(cellKey(Math.round(q.x), Math.round(q.z))); if (r && r.distance.has(cellKey(Math.round(x), Math.round(z)))) quick++;
    }
    // Kept by spot until the network changes
    const spot = { x: -66.3, z: -4.2 }, n1 = hubFrom(A, spot); n1.d.set(targets[0], 123);
    const kept = hubFrom(A, spot) === n1; computeNetwork(); const fresh = hubFrom(A, spot) !== n1 && !hubFrom(A, spot).d.size;
    world.buildings.pop(); removeArea(A); computeNetwork();
    return { same, diff, quick, kept, fresh };
  })()`);
  assert(d.same > 1000 && d.quick > 300 && d.quick < d.same, `distances checked, some read quickly (${JSON.stringify(d)})`);
  eq(d.diff, 0, 'every walking distance is the same as the full route search');
  eq([d.kept, d.fresh], [true, true], 'walks from a spot are kept, and dropped when the network changes');

  // 2. A guest area at a lift top: guests' look-ahead values with kept answers match a fresh look; base values match.
  const v = await g.ev(`(() => {
    const L = world.lifts.find((l) => l.departing.length) || world.lifts[0], cx = Math.round(L.b.x), cz = Math.round(L.b.z), cells = [];
    for (let x = cx - 5; x <= cx + 5; x++) for (let z = cz - 5; z <= cz + 5; z++) cells.push(cellKey(x, z));
    const A = { id: world.nextId++, name: 'Summit deck', kind: 'hub', cells, cost: 0 }; addArea(A); computeNetwork();
    const hubTop = L.hubTop === A;
    let starts = 0, startsOk = true; for (const T of world.trails) { if (startHub(T) !== (hubAt(T.samples[0]) || null)) startsOk = false; if (startHub(T) === A) starts++; }
    openDay(); state.speed = 0; const t0 = state.time; let n = 0; while (state.time < t0 + 60 && n++ < 9000) simStep(1.5);
    const gs = guests.filter((x) => !x.gone && x.st !== 'incar').slice(0, 40);
    let vals = 0, same = 0, keys = true, bases = 0, basesOk = 0;
    for (const x of gs) {
      const m1 = new Map(), a = vHub(A, x, 1, m1, L.b);
      for (const k of m1.keys()) if (typeof k !== 'number' && !(k && typeof k === 'object')) keys = false;
      hubNear = new WeakMap(); startHubs = new WeakMap(); const b = vHub(A, x, 1, new Map(), L.b);
      vals++; if (a === b) same++;
      for (let depth = 0; depth < 4; depth++) { bases++; const m = new Map(), k = vBase(x, depth, m, L.a), f = vBaseNow(x, depth, new Map(), baseCount() > 1 ? baseOf(L.a) : 0); if (k === f && vBase(x, depth, m, L.a) === k) basesOk++; }
    }
    const kept = !!hubNear.get(L.b);
    removeArea(A); computeNetwork();
    return { hubTop, starts, startsOk, vals, same, keys, bases, basesOk, kept, after: L.hubTop == null && startHub(world.trails[0]) === (hubAt(world.trails[0].samples[0]) || null) };
  })()`);
  eq(v.hubTop, true, 'the lift tops out in the area');
  eq(v.startsOk, true, `the area each trail starts in, kept (${v.starts} start in it)`);
  assert(v.vals >= 10, `guests to look ahead for (${JSON.stringify(v)})`);
  eq(v.same, v.vals, 'the area’s value with kept walks is the one a fresh look finds');
  eq(v.keys, true, 'look-ahead notes are numbers (spots for the base are kept by the spot itself)');
  eq(v.basesOk, v.bases, 'the base’s value, kept for the look, is the fresh one');
  eq(v.kept, true, 'walks from the lift top were kept');
  eq(v.after, true, 'the area gone, nothing kept points to it');

  // 3. The buildings' signature, once a step: a lodge built between steps is in the next step's walking map.
  const o = await g.ev(`(() => {
    simStep(1.5); const before = baseMask().obs; state.cash = 5e6; const L = world.lifts[0].a; let B = null;
    for (const [dx, dz] of [[-6,0],[6,0],[-7,3],[7,3],[-6,5],[6,5],[0,7],[-9,2],[9,2],[-8,6],[8,6],[0,9],[-10,-4],[10,-4]]) { if (B) break; for (const r of [0, 1, 2, 3]) { const b = evalBuilding('lodge', L.x + dx, L.z + dz, r, false, null, null, 2); if (!b.problems.length) { commitBuilding(b, 'lodge', L.x + dx, L.z + dz, r, 2); B = true; break; } } }
    let inStep = null; const run = simRun; simRun = (dt) => { inStep = baseMask().obs; run(dt); }; try { simStep(1.5); } finally { simRun = run; }
    return { built: !!B, changed: inStep !== before, step: inStep === obstacleSig(), now: baseMask().obs === obstacleSig() };
  })()`);
  eq([o.built, o.changed, o.step, o.now], [true, true, true, true], 'a lodge built between steps is in the base’s walking map in the very next step');

  await g.ev('(() => { select(null); })()');
  eq(await g.ev(SETUPS.finishDay), 'report', 'the day ends');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `${d.same} distances same (${d.quick} quick); ${v.same}/${v.vals} area values and ${v.basesOk}/${v.bases} base values same`;
}
