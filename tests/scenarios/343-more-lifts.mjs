// 4.84.0 More lifts (forum thread 44 and feedback): rope tow, platter, eight-pack express and bubble covers on express
// chairs. Limits, capacities, riders really ride, the upgrade ladder, covers paid for, drawn, saved, undone and carried
// over, and what they do for guests on a cold day.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);
  // capacities, in the order that makes each one worth having
  const cap = await g.ev(`Object.fromEntries(['rope','platter','tbar','carpet','six','eight'].map((k) => [k, liftCapacity(LIFT_TYPES[k])]))`);
  assert(cap.rope < cap.platter && cap.platter < cap.tbar && cap.six < cap.eight, `capacities ${JSON.stringify(cap)}`);
  // the lift tool lists them
  await g.ev(`setTool('lift')`); await g.wait(50);
  const list = await g.ev(`[...document.querySelectorAll('#sheet [data-action=liftType]')].map((b) => b.dataset.v)`);
  for (const k of ['rope', 'platter', 'eight']) assert(list.includes(k), `${k} is in the lift tool`);
  for (const k of ['rope', 'platter', 'eight']) { await g.click(`#sheet [data-action=liftType][data-v=${k}]`); await g.wait(30); }
  assert(/bubble covers/.test(await g.ev(`$('sheet').innerText`)), 'the eight-pack says covers can be fitted');
  await g.ev(`setTool('explore')`);
  assert(/Too long|Too steep/.test(await g.ev(`evalLift({ x: -6, z: 56 }, { x: -7, z: 10 }, 'rope').problems.join(' ')`)), 'a rope tow can’t run far up the hill');

  // a learning area with a rope tow and a platter: first-timers ride both
  const made = await g.ev(`(() => { setTool('clear'); state.landMode = 'area'; state.brushR = 3.6;
    for (let z = 56; z >= 40; z -= 2) for (const x of [-14, -11, -8, -4, -1]) areaPaintAt({ x, z });
    commitArea();
    const out = [];
    for (const [type, x] of [['rope', -11], ['platter', -5]]) { const i = evalLift({ x, z: 54 }, { x, z: 44 }, type); if (i.problems.length) return i.problems.join('|'); commitLift(i, type); out.push(type); }
    computeNetwork(); syncLabels(); setTool('explore');
    return world.lifts.slice(1).map((L) => [L.type, servesArea(world.areas[0], L), L.stats.towers, L.reachable]); })()`);
  eq(made.map((m) => [m[0], m[1], m[3]]), [['rope', true, true], ['platter', true, true]], 'both serve the learning area');
  eq(made[0][2], 0, 'a rope tow has no towers');
  const day = await g.ev(`(() => { state.day = 40; openDay(); let n = 0; const bad = [], seen = {};
    while (state.phase === 'open' && state.time < 780 && n++ < 90000) { simStep(1.5);
      if (n % 40 === 0) for (const g of guests) if (g.st === 'ride' && (g.L.type === 'rope' || g.L.type === 'platter')) { const p = guestPos(g); seen[g.L.type] = 1; if (![p.x, p.y, p.z].every(Number.isFinite) || Math.abs(p.y - heightAt(p.x, p.z) - 0.14) > 0.2) bad.push([g.L.type, p.y - heightAt(p.x, p.z)]); } }
    return { rides: world.lifts.map((L) => [L.type, today.liftRiders[L.id] || 0]), bad: bad.slice(0, 4), seen: Object.keys(seen).sort() }; })()`);
  console.log('    rides', JSON.stringify(day.rides));
  for (const k of ['rope', 'platter']) assert(day.rides.find((r) => r[0] === k)[1] > 0, `guests rode the ${k}`);
  eq([day.bad, day.seen], [[], ['platter', 'rope']], 'their riders stand on the snow');
  eq(await g.ev(`world.lifts.slice(1).map((L) => [windHoldAt(L, 60), windHoldAt(L, 80)])`), [[false, true], [false, true]], 'surface lifts run in wind that stops chairs');
  await g.ev(SETUPS.finishDay); await g.ev(`$('report').hidden = true; state.phase = 'closed'`);

  // upgrades: a platter goes up the ladder and keeps beginners only as a T-bar; as a chair it's for everyone again
  eq(await g.ev(`[liftUpgrades(world.lifts[2])[0].type, liftUpgrades(world.lifts[1]).length]`), ['tbar', 0], 'a platter upgrades to a T-bar, a rope tow doesn’t upgrade');
  eq(await g.ev(`(() => { const L = world.lifts[2]; L.lessons = true; upgradeLift(L, 'tbar'); return [L.type, L.lessons]; })()`), ['tbar', true], 'Lessons only stays on a T-bar');
  eq(await g.ev(`(() => { const L = world.lifts[0]; L.lessons = true; upgradeLift(L, 'hsq'); return [L.type, L.lessons ?? null]; })()`), ['hsq', null], 'and goes on a chairlift');

  // bubble covers: paid once, drawn, on the card, taken back by undo
  await g.ev(`select({ kind: 'lift', obj: world.lifts[0] })`); await g.wait(50);
  const b0 = await g.ev(`({ cash: state.cash, cost: bubbleCost('hsq'), op: liftOpHour(world.lifts[0]) })`);
  await g.click('#sheet [data-action=bubbleFit]'); await g.wait(50);
  const b1 = await g.ev(`({ cash: state.cash, on: world.lifts[0].bubble, cover: world.lifts[0].cover.count === world.lifts[0].chairCount, op: liftOpHour(world.lifts[0]), text: $('sheet').innerText })`);
  eq([b1.cash, b1.on, b1.cover], [b0.cash - b0.cost, true, true], 'fitted for its price, a cover on every chair');
  assert(b1.op > b0.op && /Bubble covers fitted/.test(b1.text), 'costs a bit more to run, and the card says so');
  await g.ev(`undoLast()`);
  eq(await g.ev(`[state.cash, world.lifts[0].bubble ?? null, world.lifts[0].cover]`), [b0.cash, null, null], 'undo takes them off');
  await g.ev(`bubbleFit(world.lifts[0])`);
  const up = await g.ev(`(() => { const L = world.lifts[0], u = liftUpgrades(L).find((u) => u.type === 'eight'), plain = Math.max(0, liftBuildCost('eight', L.lay) - liftBuildCost('hsq', L.lay)) + liftMoveFee(L) + u.treeSet.size * TREE_COST;
    const extra = u.cost - plain, want = bubbleCost('eight') - bubbleCost('hsq'); upgradeLift(L, 'eight'); return [extra === want, L.type, L.bubble]; })()`);
  eq(up, [true, 'eight', true], 'they carry over to an eight-pack for the difference');
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(false)))); return world.lifts.map((L) => [L.type, !!L.bubble, !!L.cover]); })()`), [['eight', true, true], ['rope', false, false], ['tbar', false, false]], 'all saved');
  eq(await g.ev(`(() => { const L = world.lifts[1]; bubbleFit(L); return [canBubble('quad'), canBubble('gondola'), L.bubble ?? null]; })()`), [false, false, null], 'only express chairs take covers');

  // nothing clips: each chair, cover included, clears the ones coming the other way, the tower and the operator's hut
  const clear = await g.ev(`Object.keys(LIFT_TYPES).filter((k) => k !== 'carpet').map((k) => {
    const L = { type: k, a: world.lifts[0].a, b: world.lifts[0].b, color: 0xd94f2a, bubble: true }, lay = L.lay = liftLayout(L.a, L.b, k); L.phase = 0; buildLiftVisual(L, lay, true);
    let half = 0; for (const M of [L.chairs, L.cover]) if (M) { M.geometry.computeBoundingBox(); half = Math.max(half, M.geometry.boundingBox.max.x); }
    const across = (p) => ((p.x - L.a.x) * -lay.dz + (p.z - L.a.z) * lay.dx) / lay.hlen, off = Math.abs(across(L.upPath[1]));
    return { k, cover: !!L.cover, between: off - half, hut: k === 'tram' || LIFT_TYPES[k].cabin || LIFT_TYPES[k].surface ? 1 : 0.775 * stationWide(k) - off - half };
  })`);
  console.log('    room to pass', clear.map((c) => `${c.k} ${c.between.toFixed(2)}`).join(', '));
  eq(clear.filter((c) => c.cover).map((c) => c.k), ['hsq', 'six', 'eight'], 'express chairs measured with their covers on');
  for (const c of clear) assert(c.between > (c.k === 'rope' ? 0 : 0.055) && c.hut > 0, `${c.k} chairs clear the tower, the other side and the hut (${c.between.toFixed(3)}, ${c.hut.toFixed(3)})`);

  // the rope is one loop: round both wheels, with no gap or jump for the handles
  const loop = await g.ev(`(() => { const L = world.lifts[1], end = (P) => P[P.length - 1]; let jump = 0; const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i <= 2000; i++) { liftPoint(L, i / 2000 * L.total % L.total, p); if (i) jump = Math.max(jump, p.distanceTo(q)); q.copy(p); }
    return { top: end(L.upPath).distanceTo(L.downPath[0]), bottom: end(L.downPath).distanceTo(L.upPath[0]), jump, step: L.total / 2000 }; })()`);
  assert(loop.top < 1e-6 && loop.bottom < 1e-6 && loop.jump < loop.step * 1.5, `the rope tow's rope is one loop (${JSON.stringify(loop)})`);

  // cold or windy days: guests prefer the covered lift; on a mild, still day it makes no difference
  const v = await g.ev(`(() => { state.day = 41; openDay(); const L = world.lifts[0], w = todayWx(), p = makeGuest({ id: null }, L.a.x, L.a.z), look = () => { okEpoch++; return vLift(L, p, 4, new Map()); };
    L.windHold = false; const diff = (hi, wind) => { Object.assign(w, { hi, wind, windPm: wind }); L.bubble = true; const a = look(); L.bubble = undefined; const b = look(); L.bubble = true; return Math.round((a - b) * 100) / 100; };
    return [diff(10, 5), diff(30, 35), diff(30, 5)]; })()`);
  eq(v, [1.5, 1.5, 0], 'liked better when it’s cold or windy');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
