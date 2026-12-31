// 5.12.0 Three new lifts (forum threads 77 and 81, and feedback): a single chair, a 12-person gondola and a 3S. What each
// carries and costs beside the others, guests riding them to the top in their seats, wind, what each can and can't do,
// crossing over trees and lifts, upgrades, and saving.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(200);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 9e7`);
  // each has its place: the single is the cheapest chair and carries the least, nothing moves more than the Gondola 12
  const c = await g.ev(`(() => { const L = world.lifts[0], out = {}; for (const k of Object.keys(LIFT_TYPES).filter((k) => k !== 'village')) out[k] = [liftCapacity(LIFT_TYPES[k]), liftBuildCost(k, L.lay)]; return out; })()`);
  const most = Object.keys(c).sort((a, b) => c[b][0] - c[a][0])[0], chairs = ['single', 'double', 'triple', 'quad', 'hsq', 'six', 'eight'];
  eq(most, 'gon12', 'the Gondola 12 moves the most');
  for (let i = 1; i < chairs.length; i++) assert(c[chairs[i]][0] > c[chairs[i - 1]][0] && c[chairs[i]][1] > c[chairs[i - 1]][1], `${chairs[i]} carries and costs more than a ${chairs[i - 1]}`);
  assert(c.single[1] > c.tbar[1] && c.gon12[1] > c.gondola[1] && c.tri[1] > c.gon12[1] && c.tri[0] > c.tram[0], `prices and capacities ${JSON.stringify(c)}`);
  // guests ride each one up, in a seat inside the cabin or on the chair, and ski off at the top
  const rode = await g.ev(`(() => { const L = world.lifts[0], out = {}; state.day = 40; openDay();
    for (const type of ['single', 'gon12', 'tri']) { for (const o of guests) if (o.st === 'ride' && o.L === L) { o.st = 'queue'; o.chair = -1; } const q = guests.filter((o) => o.L === L && o.st === 'queue');
      L.type = type; rebuildLift(L); L.riders = Array.from({ length: L.chairCount }, () => []); L.queue = q; computeNetwork();
      let n = 0, seen = 0, most = 0, far = 0; const p = new THREE.Vector3(), before = (today.liftRiders || {})[L.id] || 0, end = state.time + 110;
      while (state.time < end && state.phase === 'open' && n++ < 4000) { simStep(1.5); if (n % 10) continue; most = Math.max(most, ...L.riders.map((r) => r.length));
        for (const o of guests) if (o.st === 'ride' && o.L === L) { seen++; const a = guestPos(o); carrierPose(L, o.chair, ((L.phase + o.chair * L.total / L.chairCount) % L.total + L.total) % L.total, p); const d = Math.hypot(a.x - p.x, a.z - p.z); if (!Number.isFinite(d + a.y) || a.y > p.y || a.y < p.y - 1.7) far = 99; else far = Math.max(far, d); } }
      out[type] = { seen, most, far: +far.toFixed(2), up: ((today.liftRiders || {})[L.id] || 0) - before }; }
    return out; })()`);
  console.log('    rode', JSON.stringify(rode));
  for (const [k, room] of [['single', 0.2], ['gon12', 0.45], ['tri', 0.78]]) assert(rode[k].up > 0 && rode[k].seen > 5 && rode[k].far <= room, `guests rode the ${k} in their places: ${JSON.stringify(rode[k])}`);
  assert(rode.single.most === 1, 'one to a chair');
  await g.ev(SETUPS.finishDay); await g.ev(`$('report').hidden = true; state.phase = 'closed'`);
  // wind: the 3S holds on as a tram does, the Gondola 12 a little longer than the small one, the single as a fixed chair
  const w = await g.ev(`(() => { const L = world.lifts[0], out = {}; for (const k of Object.keys(LIFT_TYPES)) out[k] = windLimit({ ...L, type: k, bubble: undefined }); return out; })()`);
  assert(w.tri === w.tram && w.tri > w.hsq && w.gon12 > w.gondola && w.gon12 < w.hsq && w.single === w.double, `wind ${JSON.stringify(w)}`);
  // what each can do
  eq(await g.ev(`['single', 'gon12', 'tri'].map((k) => [canMid(k), canTwo(k), canBubble(k), cabinLift({ type: k })])`), [[true, true, false, false], [true, true, false, true], [false, true, false, true]], 'mid-stations, two-way travel, bubbles and sightseers');
  // a 3S needs few towers and leaves the trees between them; a Gondola 12 clears its line (on one half as long again, up through the woods)
  const t = await g.ev(`(() => { const L = world.lifts[0], off = (p) => ({ x: p.x + 22, z: p.z }), q = (type) => { const a = off(L.a), e = off(L.b), b = { x: a.x + (e.x - a.x) * 1.5, z: a.z + (e.z - a.z) * 1.5 }, l = liftLayout(a, b, type); return [liftStats({ type }, l).towers, liftTreeSet(a, b, type, l).size]; }; return { tri: q('tri'), gon12: q('gon12') }; })()`);
  assert(t.tri[0] * 2 <= t.gon12[0] && t.tri[1] < t.gon12[1] * 0.7, `towers and trees ${JSON.stringify(t)}`);
  // a 3S built across the chairlift goes over it, with room to spare
  const x = await g.ev(`(() => { const E = world.lifts[0]; E.type = 'quad'; rebuildLift(E); const m = midAt(E.a, E.b, 0.5), h = E.lay.hlen, px = -E.lay.dz / h, pz = E.lay.dx / h, fx = E.lay.dx / h, fz = E.lay.dz / h;
    for (let r = 44; r >= 16; r -= 2) for (const k of [r, -r]) for (const s of [0, 6, 12, 18, 24]) { const i = evalLift({ x: m.x - fx * s + px * k, z: m.z - fz * s + pz * k }, { x: m.x + fx * s - px * k, z: m.z + fz * s - pz * k }, 'tri'); if (i.problems.length || !lineMeets(i, E).length) continue;
      const T = commitLift(i, 'tri'), [{ s: c, u: d }] = lineMeets(T, E); return { gap: cableAt({ sup: T.lay.line }, c) - 1.4 - cableAt({ sup: E.lay.line }, d), cap: T.stats.cap, n: T.chairCount, id: T.id }; } return null; })()`);
  console.log('    crossing', JSON.stringify(x));
  assert(x && x.gap > 0.2 && x.n >= 2, `the 3S's cabins pass over the chairlift: ${JSON.stringify(x)}`);
  // the ladder: a single can become any bigger chair but never a T-bar; a gondola can become a Gondola 12; a 3S is its own thing
  eq(await g.ev(`(() => { const L = world.lifts[0], up = (k) => { L.type = k; rebuildLift(L); return liftUpgrades(L).map((u) => u.type); }; const out = [up('single'), up('gondola'), up('gon12'), liftUpgrades(liftById(${x.id})).length]; return out; })()`),
    [['double', 'triple', 'quad', 'hsq', 'six', 'eight', 'gondola', 'gon12'], ['gon12'], [], 0], 'upgrades');
  // saved and loaded as they were
  eq(await g.ev(`(() => { const L = world.lifts[0]; L.type = 'gon12'; rebuildLift(L); computeNetwork(); const was = world.lifts.map((o) => [o.type, o.stats.cap, o.chairCount]); applySave(JSON.parse(JSON.stringify(saveData(false)))); return JSON.stringify(was) === JSON.stringify(world.lifts.map((o) => [o.type, o.stats.cap, o.chairCount])) || [was, world.lifts.map((o) => [o.type, o.stats.cap, o.chairCount])]; })()`), true, 'saved and loaded');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `single ${c.single[0]}/hr, Gondola 12 ${c.gon12[0]}/hr, 3S ${x.cap}/hr built`;
}
