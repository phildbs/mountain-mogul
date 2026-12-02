// Grooming fleet, step 5 (hidden behind ?groom=1): groomers are seen. Parked in front of the doors until the lifts close,
// then each drives its jobs from tonight's plan: out to the nearer end of a trail and up and down it in passes, inside the
// trail; the trails look like their snow (corduroy, powder, moguls), and a trail a groomer has finished shows corduroy.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?groom=1' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 1);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); for (let i = 0; i < 3; i++) buyGroomer(B, 1); return; } } } })()`);

  // parked: one in front of each door until the lifts close
  eq(await g.ev(`(() => { drawGroomers(); return catGroup.children.map((m) => m.visible); })()`), [true, true, true], 'three groomers parked in front of the doors');
  const plan = await g.ev(`(() => { const P = planGrooming(0); return P.cats.map((c) => c.jobs.map((j) => ({ leave: j.leave, arrive: j.arrive, end: j.end, passes: j.passes, e: j.e,
    endOk: j.to === j.t.samples[(j.passes % 2 ? 1 - j.e : j.e) ? j.t.samples.length - 1 : 0] }))); })()`);
  eq(plan.map((js) => js.length), [1, 1, 0], 'two trails, one groomer each; the third has nothing to do');
  assert(plan[0][0].leave === 960 && plan[0][0].arrive > 960 && plan[0][0].end > plan[0][0].arrive, 'it leaves at 4 pm, drives there, then grooms');
  assert(plan.flat().every((j) => j.endOk), 'it finishes at the end its passes take it to');

  // its path: still parked before it leaves, on the way between, inside the trail while grooming, idle at the end after
  const path = await g.ev(`(() => { const P = planGrooming(0), c = P.cats[0], j = c.jobs[0], t = j.t;
    const inTrail = (p) => t.samples.some((s) => Math.hypot(s.x - p.x, s.z - p.z) <= sampleHW(t, s) + 0.05);
    const ok = []; for (let k = 1; k < 40; k++) { const T = j.arrive + (j.end - j.arrive) * k / 40; ok.push(inTrail(catAt(c, T))); }
    const mid = catAt(c, (j.leave + j.arrive) / 2), after = catAt(c, j.end + 30);
    return { before: catAt(c, 950), mid: !!mid && !mid.idle, inside: ok.every(Boolean), after: after && after.idle && Math.hypot(after.x - j.to.x, after.z - j.to.z) < 1e-6 }; })()`);
  eq(path, { before: null, mid: true, inside: true, after: true }, 'parked, driving, grooming inside the trail, then done');

  // every drive follows the trails: never more than a hop between trails from snow, never through the trees
  const roads = await g.ev(`(() => { const P = planGrooming(0), out = [];
    const onSnow = (p) => realTrails().some((t) => t.samples.some((s) => Math.hypot(s.x - p.x, s.z - p.z) <= sampleHW(t, s) + GROOM_ENDS / 2))
      || world.lifts.some((L) => [L.a, L.b].some((s) => Math.hypot(s.x - p.x, s.z - p.z) <= GROOM_STATION)) || world.buildings.some((B) => B.type === 'garage' && Math.hypot(garageExit(B).x - p.x, garageExit(B).z - p.z) <= GARAGE_REACH);
    for (const c of P.cats) for (const j of c.jobs) { const pts = jobRoute(j); for (let f = 0; f <= 1; f += 0.02) out.push(onSnow(alongRoute(pts, f))); }
    const j = P.jobs.find((x) => x.e === 1) || P.jobs[0], straight = Math.hypot(j.src.at.x - j.t.samples[j.e ? j.t.samples.length - 1 : 0].x, j.src.at.z - j.t.samples[j.e ? j.t.samples.length - 1 : 0].z);
    return { n: out.length, all: out.every(Boolean), longer: routeLen(jobRoute(j)) >= straight - 1e-6, timed: Math.abs((j.arrive - j.leave) - routeLen(jobRoute(j)) / GROOM_SPEED * 60) < 0.5 }; })()`);
  assert(roads.n > 0 && roads.all, 'every drive stays on or beside the trails');
  eq([roads.longer, roads.timed], [true, true], 'the way round, and its time is the route’s length');

  // the trails look like their snow, and turn to corduroy as soon as a groomer has finished one
  const looks = await g.ev(`(() => { const [a, b] = realTrails(); a.surface = 'moguls'; b.surface = 'powder'; syncTrailLooks();
    const before = [a.mesh.material.map === BUMPS_TEX, b.mesh.material.map === POWDER_TEX];
    openDay(); state.speed = 0; a.surface = 'moguls'; while (state.time < 965 && state.phase === 'open') simStep(1.5); drawGroomers();
    const out = catGroup.children.filter((m) => m.visible).length;
    const j = today.gplan.cats[0].jobs[0]; state.time = j.end + 1; drawGroomers(); syncTrailLooks();
    return { before, out, done: today.gplan.done.has(j.t.id), cord: j.t.mesh.material.map === CORD }; })()`);
  eq(looks, { before: [true, true], out: 3, done: true, cord: true }, 'bumps and powder look like it; a finished trail shows corduroy straight away');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
