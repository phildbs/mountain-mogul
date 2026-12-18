// The aerial tram (4.45.0, Phil, Dec 10): two 100-person cabins shuttling on their own ropes, stopping together at the
// stations to load; a high line on few towers that crosses other lifts and needs trees cleared only at its stations and
// towers; its timetable on the lift card; wind it rides out; lights at dusk; and a mid-day reload while a cabin waits.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(400);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);

  // a tram from beside the base to the highest flat spot, crossing the double if a line can
  const built = await g.ev(`(() => {
    const tops = []; for (let x = -70; x <= 70; x += 3) for (let z = -80; z <= 30; z += 3) if (inProperty(x, z) && sampleGrid(GR, x + HALF, z + HALF) < 0.4) tops.push({ x, z, h: heightAt(x, z) });
    tops.sort((p, q) => q.h - p.h);
    const D = world.lifts[0], cross = (i) => linesCross({ a: i.a, b: i.b }, D);
    let best = null;
    for (const b of tops.slice(0, 30)) for (const a of [{ x: 34, z: 58 }, { x: -8, z: 60 }, { x: 28, z: 62 }, { x: -12, z: 54 }]) {
      const i = evalLift(a, b, 'tram'); if (i.problems.length || !i.fromBase) continue;
      if (!best || (cross(i) && !cross(best))) best = i;
    }
    if (!best) return null;
    const dbl = liftTreeSet(best.a, best.b).size, crossed = cross(best);
    const L = commitLift(best, 'tram'); computeNetwork();
    const towers = L.lay.sup.filter((p) => !p.term && !p.belt);
    const over = crossed ? (() => { const ex = D.b.x - D.a.x, ez = D.b.z - D.a.z, dx = L.b.x - L.a.x, dz = L.b.z - L.a.z, den = dx * ez - dz * ex;
      const s = ((D.a.x - L.a.x) * ez - (D.a.z - L.a.z) * ex) / den, u = ((D.a.x - L.a.x) * dz - (D.a.z - L.a.z) * dx) / den; return cableAt(L.lay, s) - cableAt(D.lay, u); })() : null;
    return { id: L.id, cost: L.cost, cap: L.stats.cap, towers: towers.length, cabins: L.chairCount, trees: best.treeSet.size, dbl, crossed, over, vert: L.lay.vertM };
  })()`);
  assert(built, 'a tram fits from the base to a summit');
  console.log('    tram', JSON.stringify(built));
  eq(built.cabins, 2, 'two cabins');
  assert(built.towers <= 3, `very few towers (${built.towers})`);
  assert(built.cost > 7e6 && built.cost < 15e6, `priced as a big lift (${built.cost})`);
  assert(built.cap >= 1000 && built.cap <= 2500, `capacity from its trip time (${built.cap})`);
  assert(built.trees < built.dbl / 3, `trees cleared only at stations and towers (${built.trees} vs ${built.dbl} for a chairlift's line)`);
  if (built.crossed) assert(built.over > 2.4, `the tram's ropes pass well over the double's (${built.over})`);
  eq(await g.ev(`windHoldAt(liftById(${built.id}), 55)`), false, 'the tram runs in wind of 55 (a gondola up high stops at 40)');
  eq(await g.ev(`windHoldAt(liftById(${built.id}), 75)`), true, 'but stops in a gale');

  // a morning: the cabins stop together, one at each station, and only there; they fill and get guests to the top
  const day = await g.ev(`(() => { const L = liftById(${built.id}); openDay(); let n = 0, stops = 0, wrong = 0, most = 0, load = null;
    while (state.phase === 'open' && state.time < DAY_OPEN + 150 && n++ < 90000) { simStep(1.5);
      if (L.dwell > 0) { if (L.phase === 0 || L.phase === L.upLen) stops++; else wrong++; }
      most = Math.max(most, ...L.riders.map((r) => r.length));
      if (!load && L.dwell > 0 && L.phase === 0) load = { wait: lineAhead(L, 0), dwell: L.dwell / 60 }; }
    return { stops, wrong, most, load, rode: today.liftRiders[L.id] || 0, up: guests.filter((q) => q.trammed).length }; })()`);
  console.log('    morning', JSON.stringify(day));
  assert(day.stops > 0, 'the cabins wait at the stations');
  eq(day.wrong, 0, 'and never stop out on the line');
  assert(day.most > 0 && day.most <= 100, `a cabin carries up to 100 (${day.most})`);
  assert(day.rode > 0 && day.up > 0, `guests ride the tram to the top (${day.rode} boarded, ${day.up} got off up there)`);
  assert(day.load && Math.abs(day.load.wait - day.load.dwell) < 0.01, 'while a cabin loads, the wait is the time until it leaves');

  // the lift card shows cabins and the timetable
  const card = await g.ev(`(() => { select({ kind: 'lift', obj: liftById(${built.id}) }); renderSheet(); return $('sheet').textContent; })()`);
  assert(card.includes('Cabins') && card.includes('2 × 100'), 'the card counts cabins of 100');
  assert(/A cabin leaves each station about every \d+ minutes/.test(card), 'the card gives the timetable');

  // mid-day reload while a cabin waits at a station: the cabins and the wait come back as they were
  const before = await g.ev(`(() => { const L = liftById(${built.id}); let n = 0; while (!(L.dwell > 60) && n++ < 5000) simStep(1.5);
    state.speed = 0; saveNow(); return { phase: L.phase, dwell: Math.round(L.dwell), riders: L.riders.map((r) => r.length) }; })()`);
  await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click(); state.speed = 0`); // paused in the same moment: a guest boarding the waiting cabin would change the count
  const after = await g.ev(`(() => { const L = world.lifts.find(isTram); return L ? { phase: L.phase, dwell: Math.round(L.dwell), riders: L.riders.map((r) => r.length) } : null; })()`);
  eq([after.phase, after.riders], [before.phase, before.riders], 'a reload keeps the cabins where they were');
  assert(after.dwell > 0 && before.dwell - after.dwell < 60, `and the cabin still waits its time at the station (${before.dwell} → ${after.dwell})`);

  // dusk: the running tram's windows light up; by day they don't
  const lights = await g.ev(`(() => { const L = world.lifts.find(isTram), out = [];
    for (const t of [700, 955]) { while (state.phase === 'open' && state.time < t) simStep(1.5); updateChairs(); out.push(L.cabinGlow.visible); }
    return out; })()`);
  eq(lights, [false, true], 'the cabins light up as dusk falls');

  // a gondola crossing the line just past the bottom station (Phil, Dec 18): the ropes can't rise inside the station,
  // and chasing the crossing raised the next tower 16 times over, a steel frame 36 units tall beside the station
  const tall = await g.ev(`(() => { const T = world.lifts.find(isTram), L = T.lay, ux = L.dx / L.hlen, uz = L.dz / L.hlen, out = [];
    for (const d of [2.5, 3.5, 5, 7]) for (const ang of [Math.PI / 2, 0.6]) {
      const c = { x: T.a.x + ux * d, z: T.a.z + uz * d }, vx = ux * Math.cos(ang) - uz * Math.sin(ang), vz = uz * Math.cos(ang) + ux * Math.sin(ang);
      const G = { id: 1e6, type: 'gondola', a: { x: c.x - vx * 25, z: c.z - vz * 25 }, b: { x: c.x + vx * 25, z: c.z + vz * 25 } };
      G.lay = liftLayout(G.a, G.b, 'gondola'); world.lifts.push(G);
      const lay = layOf(T); world.lifts.pop();
      const crossed = liftCrossings(T.a, T.b, 'tram', T).length > 0;
      out.push({ d, crossed, tallest: Math.max(0, ...lay.sup.filter((p) => !p.term && !p.belt).map((p) => p.y - heightAt(T.a.x + lay.dx * p.s, T.a.z + lay.dz * p.s))) });
    }
    return out; })()`);
  console.log('    crossing by the station', JSON.stringify(tall.map((t) => [t.d, t.crossed, +t.tallest.toFixed(1)])));
  assert(tall.some((t) => t.crossed), 'the test gondola crosses the tram line');
  for (const t of tall) assert(t.tallest < 11, `no giant tower with a lift crossing ${t.d} units from the station (${t.tallest.toFixed(1)})`);
}
