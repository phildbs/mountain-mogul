// Roads that join up (4.49, from players' resorts: 58 of 253 roads started at the end of another, 59 stopped at nothing,
// 16 of those within 3 of a lot). Drawing on from a road's end makes it longer, not a new road at a right angle; old
// roads joined end to end are drawn as one; a road ending near a lot reaches it, or says it stops short; a road right
// beside a lot with no way in gives it an entrance; a dead end gets a turnaround.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7`);

  // 1) A road, then taps on from its far end: the same road, longer, with no right angle where it was carried on.
  const x = await g.ev(`(() => { openRoads('roads'); setRouteAuto(false); const h = roadHit({ x: -45, z: 76.8 }); roadsTap(h.pt); roadsTap({ x: -44, z: 69 }); roadsTap({ x: -40, z: 66 });
    const p1 = roadCheck(rdraft).problems; commitRoad(); const R = proads()[0], len0 = pathLen(proadPath(R)), e = R.pts.at(-1), name = R.name;
    roadsTap({ x: e[0] + 0.4, z: e[1] }); const ext = rdraft && rdraft.ext, title = roadsToolSheet().includes('carried on');
    roadsTap({ x: e[0] + 6, z: e[1] + 3 }); roadsTap({ x: e[0] + 14, z: e[1] + 4 }); const p2 = roadCheck(rdraft).problems, c0 = state.cash; commitRoad();
    return { p1, p2, ext: ext === R.id, title, roads: proads().length, same: proads()[0].name === name, longer: pathLen(proadPath(proads()[0])) > len0 + 10, paid: c0 - state.cash, e }; })()`);
  eq([x.p1, x.p2, x.ext, x.title, x.roads, x.same, x.longer], [[], [], true, true, 1, true, true], 'drawn on from its end: one road, longer, named as before');
  assert(x.paid > 0 && x.paid < 14 * 2000 * 2, `only the new stretch is paid for (${x.paid})`);
  const one = await g.ev(`(() => { const R = proads()[0], P = proadPath(R), Q = proadPath({ id: 0.5, kind: 'road', pts: R.pts }); return { pts: R.pts.length, same: P.length === Q.length && P.every((p, i) => distXZ(p, Q[i]) < 1e-6) }; })()`);
  eq(one, { pts: 5, same: true }, 'the same road as one drawn in one go through all five points: no stub where it was carried on');

  // 2) An old save's road starting at another's end: drawn straight on, no square stub, no junction pad, no turnaround between.
  const o = await g.ev(`(() => { const A = proads()[0], P = proadPath(A), e = P.at(-1);
    state.proads.push({ id: 2, name: 'Old Lane', kind: 'road', pts: [[e.x, e.z], [e.x + 3, e.z + 6], [e.x + 4, e.z + 14]], cost: 1 }); netChanged();
    const B = proads()[1], Q = proadPath(B), c = contOf(B), ta = Math.atan2(e.z - P.at(-3).z, e.x - P.at(-3).x), tb = Math.atan2(Q[3].z - Q[0].z, Q[3].x - Q[0].x);
    return { cont: c && c.Q === A, starts: distXZ(Q[0], e) < 0.01, angle: Math.round(Math.abs(Math.atan2(Math.sin(tb - ta), Math.cos(tb - ta))) * 180 / Math.PI), caps: proadMeshes.filter((m) => m.renderOrder === 2.45).length, inn: !!proadIn(B) }; })()`);
  eq([o.cont, o.starts, o.inn, o.caps], [true, true, true, 1], 'an old joint end to end: carried on, cars get through, one turnaround (at the far end only)');
  assert(o.angle < 10, `it leaves the way the first road was going (${o.angle}°)`);
  const t2 = await g.ev(`(() => { const e = proads()[0].pts.at(-1); roadsTap({ x: e[0], z: e[1] }); const ext = rdraft && rdraft.ext; clearRDraft(); return ext; })()`);
  eq(t2 == null, true, 'a road another already carries on from is not carried on twice');
  await g.ev(`(() => { state.proads = state.proads.filter((R) => R.id !== 2); netChanged(); })()`);

  // 3) A lot away from the road. A road ending within 3 of its end reaches it; ending further off, the panel says it stops short.
  const l = await g.ev(`(() => { clearRDraft(); openRoads('parking'); const gs = roadsGestureStart({ x: -36, z: 56 }); roadsGestureMove(gs, { x: -24, z: 64 }); roadsGestureEnd(gs, { x: -24, z: 64 }); commitLot();
    const P = parks()[1]; openRoads('roads'); setRouteAuto(false);
    const go = (u) => { clearRDraft(); const q = parkAt(P, u, parkD(P) / 2), h = roadHit({ x: -45, z: 76.8 }); roadsTap(h.pt); roadsTap(q); const info = roadCheck(rdraft); return { door: info.door && info.door.name, html: roadDraftHtml() }; };
    const near = go(-2.6), far = go(-4.5); clearRDraft();
    return { reached: parkReached(1), near: near.door, farDoor: far.door, warn: /stops short of/i.test(far.html), name: P.name }; })()`);
  eq([l.reached, l.near, l.farDoor, l.warn], [false, l.name, null, true], 'ending 2.6 off the lot reaches its entrance; 4.5 off, it says it stops short');

  // 4) A lot right beside one of your roads, with no entrance: building it, or a road, gives it one onto that road.
  const a = await g.ev(`(() => { clearRDraft(); openRoads('parking'); const R = proads()[0], P = proadPath(R);
    for (let i = Math.floor(P.length * 0.25); i < P.length - 10; i += 4) for (const sd of [1, -1]) {
      const p = P[i], q = P[i + 2], L = distXZ(p, q), nx = -(q.z - p.z) / L * sd, nz = (q.x - p.x) / L * sd, o = { x: p.x + nx * 1.1, z: p.z + nz * 1.1 };
      const gs = roadsGestureStart(o); if (!gs) continue; roadsGestureMove(gs, { x: o.x + nx * 6 + (q.x - p.x) * 3, z: o.z + nz * 6 + (q.z - p.z) * 3 }); roadsGestureEnd(gs, { x: o.x + nx * 6 + (q.x - p.x) * 3, z: o.z + nz * 6 + (q.z - p.z) * 3 });
      if (!ldraft) continue; ldraft.ents = []; ldraft.info = null; const info = parkCheck(ldraft); if (info.problems.length) { clearRDraft(); continue; }
      const n = parks().length; commitLot(); const L2 = parks()[n], built = { reached: parkReached(n), ents: L2.ents.length };
      L2.ents = []; netChanged(); const none = parkReached(n), opened = gatesByRoads(); netChanged();
      return { built, none, opened: opened.includes(L2.name), reached: parkReached(n) };
    }
    return 'no spot'; })()`);
  eq(a, { built: { reached: true, ents: 1 }, none: false, opened: true, reached: true }, 'built beside your road: an entrance onto it; taken away, a road beside it gives it back');

  // 5) Saved and loaded back, the same.
  const s = await g.ev(`(() => { const sv = JSON.parse(JSON.stringify(saveData(false))); applySave(sv); return { roads: proads().length, reached: parks().map((P, i) => parkReached(i)) }; })()`);
  eq(s, { roads: 1, reached: [true, false, true] }, 'saved and loaded');
}
