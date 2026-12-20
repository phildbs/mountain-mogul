// Faster big resorts (Dec 20, Großer Arber: 166 lifts, 147 of them carpets): route looks weigh a lift's learning-area
// lines together, keep transfer walks, which base a spot is at and the night lights for the step, score depth 5 as
// depth 4, and find a guest area's best way on without making a list. Map labels step aside the same way, checked
// against the old all-pairs check. Each fast way is compared here with the old way of working it out.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?schoolDemo=1' });
  await g.wait(500);
  // More carpets in the learning area, so lines from one top end at different carpets; and a guest area at the base.
  const setup = await g.ev(`(() => {
    const A = world.areas.find((o) => o.kind === 'learn'), C = world.lifts.find((M) => M.type === 'carpet');
    let added = 0;
    // Side by side, as players pack them (the demo's area is busy with decor, so its spacing warnings are passed over).
    for (const dx of [3, -3, 6]) {
      const i = evalLift({ x: C.a.x + dx, z: C.a.z }, { x: C.b.x + dx, z: C.b.z }, 'carpet');
      if (i && i.lay) { commitLift(i, 'carpet'); computeNetwork(); added++; }
    }
    const L = world.lifts.find((M) => M.type !== 'carpet'), cells = [];
    for (let x = Math.round(L.a.x) - 7; x <= Math.round(L.a.x) + 7; x++) for (let z = Math.round(L.a.z) - 7; z <= Math.round(L.a.z) + 7; z++) if (inProperty(x, z)) cells.push(cellKey(x, z));
    addArea({ id: world.nextId++, name: 'Test plaza', kind: 'hub', cells, cost: 0 }); computeNetwork();
    let n = 0; while (state.phase === 'open' && state.time < DAY_OPEN + 150 && n++ < 9000) simStep(1.5);
    const groups = world.lifts.map((M) => departSplit(M).lines).flat();
    return { added, carpets: world.lifts.filter((M) => M.type === 'carpet').length, groups: groups.length, multi: groups.filter((ls) => ls.length > 1).length,
      hubs: world.areas.filter(isHub).length, guests: guests.filter((q) => !q.gone && q.st !== 'incar').length };
  })()`);
  assert(setup.carpets >= 3 && setup.groups >= 4 && setup.multi >= 2, `carpets with grouped lines: ${JSON.stringify(setup)}`);
  assert(setup.hubs === 1 && setup.guests > 20, `a guest area and guests out: ${JSON.stringify(setup)}`);

  // 1. Each look's values against the old way, for real guests at every ability, every lift and depth.
  const look = await g.ev(`(() => {
    function oldExitsV(L, x, depth, memo) {
      let b = -30;
      if (L.hubTop) b = Math.max(b, vHub(L.hubTop, x, depth, memo, L.b));
      for (const D of L.departing) if (runnable(D) && !(L.hubTop && startHub(D) === L.hubTop)) b = Math.max(b, vTrail(D, 0, x, depth, memo));
      for (const M of L.transfers || []) if (canRide(M, x) && !(L.hubTop && M.hubBottom === L.hubTop)) b = Math.max(b, vLift(M, x, depth, memo) - liftTransferCostNow(L, M));
      return b;
    }
    const oldHub = (A, x, depth, memo, here) => { let v = -40; for (const c of hubChoices(A, x, depth, memo, here)) v = Math.max(v, c.v); return v; };
    let n = 0, diff = [], hubN = 0, floor = 0, floorDiff = 0;
    const gs = guests.filter((q) => !q.gone && q.st !== 'incar').slice(0, 30), A = world.areas.find(isHub);
    for (const q of gs) for (const ab of [0, 1, 2, 3]) {
      const keep = q.ab; q.ab = ab;
      for (const L of world.lifts) for (const d of [0, 1, 2, 3]) {
        xStep = true; simTick++; okEpoch++; // as inside a step, where the kept answers apply
        const a = exitsV(L, q, d, new Map()), b = oldExitsV(L, q, d, new Map());
        xStep = false; n++; if (a !== b) diff.push([L.name, ab, d, a, b]);
      }
      for (const L of world.lifts) { floor++; if (vLiftNow(L, q, 5, new Map()) !== vLiftNow(L, q, 4, new Map())) floorDiff++; }
      for (const d of [0, 1, 2, 3]) { hubN++; const h = A.cells[(q.id + d) % A.cells.length], here = { x: keyX(h), z: keyZ(h) };
        const a = hubBest(A, q, d, new Map(), here), b = oldHub(A, q, d, new Map(), here); if (a !== b) diff.push(['hub', ab, d, a, b]); }
      q.ab = keep;
    }
    return { n, hubN, floor, floorDiff, diff: diff.slice(0, 5) };
  })()`);
  assert(look.n > 400 && look.hubN > 100, `enough looks compared: ${JSON.stringify(look)}`);
  eq(look.diff, [], 'lines weighed together, kept transfer walks and the guest area\'s best way give the old values exactly');
  eq(look.floorDiff, 0, 'a lift is worth the same at depth 5 as at depth 4');

  // 2. Kept answers: transfer walks start again when the ground changes; which base a spot is at follows the spot.
  const kept = await g.ev(`(() => {
    const L = world.lifts.find((M) => (M.transfers || []).length), M = L && L.transfers[0];
    const pairs = world.lifts.flatMap((P) => (P.transfers || []).map((Q) => liftTransferCost(P, Q) === liftTransferCostNow(P, Q))).every(Boolean);
    const before = M ? liftTransferCost(L, M) : 0;
    terrainRev++; const after = M ? liftTransferCost(L, M) : 0;
    const spot = { x: 10, z: 20 }, b0 = baseOfSpot(spot) === baseOf(spot); spot.x = -60; const b1 = baseOfSpot(spot) === baseOf(spot);
    return { transfer: !!M, pairs, same: before === after, b0, b1, lights: nightLightsOn() === (nightNowCalc() || nightClearout()) };
  })()`);
  eq(kept, { transfer: kept.transfer, pairs: true, same: true, b0: true, b1: true, lights: true }, 'kept transfer walks, bases and lights match a fresh answer');

  // 3. Night skiing: the lights inside a step agree with asking afresh, through the evening and the clear-out.
  const night = await g.ev(`(() => {
    runOps = runOps || {}; const keep = runOps.night; runOps.night = 1260;
    let n = 0, bad = 0; for (const t of [900, 961, 1100, 1259, 1260, 1300]) {
      state.time = t; xStep = true; simTick++; const a = nightLightsOn(), a2 = nightLightsOn(); xStep = false;
      const b = nightNowCalc() || nightClearout(); n++; if (a !== b || a2 !== b) bad++;
    }
    runOps.night = keep; return { n, bad };
  })()`);
  eq(night.bad, 0, 'night lights kept for a step agree with a fresh answer at every hour');

  // 4. Labels: the 64-pixel squares step labels aside exactly as checking every label against every other did.
  const labels = await g.ev(`(() => {
    cam.viewH = 60; updateCamera(); labelsDirty = true; updateLabels();
    const els = [...labelLayer.children].filter((el) => el._on).sort((a, b) => (b._sel - a._sel) || ((b._prio || 0) - (a._prio || 0)));
    const placed = [], want = new Map();
    for (const el of els) { const w = el._w, h = el._h; let y = el._y, ok = false;
      for (let k = 0; k < 4 && !ok; k++) { const r = { x0: el._x - w / 2, x1: el._x + w / 2, y0: y - h, y1: y };
        ok = !placed.some((q) => r.x0 < q.x1 + 3 && r.x1 > q.x0 - 3 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2); if (ok) placed.push(r); else y -= h + 3; }
      want.set(el, { hidden: !(ok || el._sel), y: Math.round(ok ? y : el._y) }); }
    let bad = 0; for (const [el, w] of want) if (el.hidden !== w.hidden || (!w.hidden && !el._tf.includes(w.y + 'px)'))) bad++;
    return { on: els.length, shown: [...want.values()].filter((w) => !w.hidden).length, bad };
  })()`);
  assert(labels.on >= 5 && labels.shown >= 3, `labels on screen: ${JSON.stringify(labels)}`);
  eq(labels.bad, 0, 'labels shown and moved exactly as before');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
