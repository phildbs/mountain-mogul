// Riding a gondola down (James Rothman, Dec 14) and where restrooms are missing (Liam, Dec 13).
// A gondola from the base with a quad above it and no run back to the base: guests heading home ride the gondola down
// instead of hiking out (272 stranded on 4.54.1). The restroom note names the spot and says what to build.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);
  const net = await g.ev(`(() => {
    const i = evalLift({ x: 30, z: 58 }, { x: 30, z: 0 }, 'gondola'); if (i.problems.length) return 'gondola: ' + i.problems.join('|');
    commitLift(i, 'gondola'); computeNetwork(); const G = world.lifts[0];
    const j = evalLift({ x: G.b.x + 4, z: G.b.z - 2 }, { x: 10, z: -70 }, 'quad'); if (j.problems.length) return 'quad: ' + j.problems.join('|');
    commitLift(j, 'quad'); computeNetwork(); const C = world.lifts[1];
    for (const sx of [-1, 1]) { const pts = [[C.b.x + 3 * sx, C.b.z + 2], [(C.a.x + C.b.x) / 2 + 4 * sx, (C.a.z + C.b.z) / 2], [C.a.x + 3 * sx, C.a.z - 1]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
      const t = evalTrail(pts, 'wide'); if (!t.an.problems.length) { commitTrail(t, pts, 'wide'); computeNetwork(); break; } }
    computeNetwork(); syncLabels();
    return { trails: realTrails().length, home: [G.skiHome, C.skiHome, realTrails().some((t) => t.skiHome)], returns: G.returns, down: downLift(G) };
  })()`);
  eq(net, { trails: 1, home: [false, false, false], returns: true, down: true }, 'no run skis back to the base, and the gondola can carry guests down');
  await g.ev(`state.day = 40; refreshSnowState(todayWx()); openDay()`);
  await g.ev(SETUPS.finishDay);
  const r = await g.ev(`(() => { const r = state.lastReport; return { guests: r.guests, stranded: r.complaints.stranded, downs: r.downs, note: [...document.querySelectorAll('#rpBody li, #rpBody p')].some((e) => /rode .+Gondola.* down to the base/.test(e.textContent)) }; })()`);
  assert(r.downs && r.downs[0].n > r.guests / 3, `most guests rode the gondola down (${JSON.stringify(r)})`);
  assert(r.stranded < r.guests / 20, `hardly anyone hiked out (${r.stranded} of ${r.guests}; 272 of 311 before)`);
  assert(r.note, 'the day report says so');

  // with a run back to the base, nobody needs the ride down
  eq(await g.ev(`(() => { const G = world.lifts[0]; const pts = [[G.b.x - 3, G.b.z + 2], [24, 20], [22, 40], [24, 58]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
    const t = evalTrail(pts, 'wide'); if (t.an.problems.length) return t.an.problems; commitTrail(t, pts, 'wide'); computeNetwork(); return [G.skiHome, world.lifts[1].skiHome]; })()`), [true, true], 'a trail to the base: both lifts ski home');

  // restrooms: where guests were, and what to build
  const rr = await g.ev(`(() => { const G = world.lifts[0], C = world.lifts[1]; today.rrAt = {};
    for (let k = 0; k < 3; k++) rrMissAt({ x: G.b.x + 1, z: G.b.z, st: 'walk' }); rrMissAt({ x: C.b.x, z: C.b.z, st: 'walk' });
    const a = rrReport(), t1 = rrWhere({ rrAt: a });
    const spot = [[G.b.x + 6, G.b.z + 4], [G.b.x - 6, G.b.z + 4], [G.b.x + 6, G.b.z - 6], [G.b.x - 7, G.b.z - 5], [G.b.x, G.b.z + 8]].find(([x, z]) => !evalBuilding('restroom', x, z, 0).problems.length);
    if (!spot) return 'no restroom spot';
    commitBuilding(evalBuilding('restroom', spot[0], spot[1], 0), 'restroom', spot[0], spot[1], 0); computeNetwork();
    return { names: a.map((x) => x.name), n: a.map((x) => x.n), t1, t2: rrWhere({ rrAt: rrReport() }) }; })()`);
  assert(/^the top of .+Gondola$/.test(rr.names[0]) && /^the top of .+Quad$/.test(rr.names[1]), `spots by lift top (${rr.names})`);
  eq(rr.n, [3 * await g.ev('AGENT'), await g.ev('AGENT')], 'counted per spot, most first');
  assert(/build one there/.test(rr.t1), `no restroom near: build one (${rr.t1})`);
  assert(/line was too long/.test(rr.t2), `a restroom near: its line (${rr.t2})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
