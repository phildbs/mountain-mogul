// 4.92.0 Fences down a trail's edges (ColdBird, forum thread 54) and round the pit in front of a chairlift (2ez, thread 55).
// Looks only: saved, drawn with gaps where other runs meet, hidden in summer, and nothing in the day changes.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const seed = `(() => { let s = 7; Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const day = `(() => { state.day = 40; const w = todayWx(); w.type = 'sunny'; w.wind = w.windPm = 5; setWindHolds(5); ${seed}; openDay(); state.speed = 0; while (state.time < 620) { simStep(1.5); } const r = [guests.length, state.cash, guests.reduce((a, x) => a + x.x + x.z, 0), Math.random()]; return JSON.stringify(r); })()`;
  const save = await g.ev(`JSON.stringify(saveData(true))`), plain = await g.ev(day);
  await g.ev(`applySave(${save})`);
  await g.ev(`cam.viewH = 40; cam.viewGoal = null; syncEdges()`);
  eq(await g.ev(`edgeGroup.children.length`), 0, 'none to start with');
  // the trail's card
  await g.ev(`select({ kind: 'trail', obj: world.trails[0] })`); await g.click('#sheet [data-action=edgeStyle][data-v=mesh]');
  eq(await g.ev(`cam.viewH = 40; cam.viewGoal = null; syncEdges(); [world.trails[0].edge, edgeGroup.children.length]`), [{ style: 'mesh', where: 'all' }, 2], 'netting along it');
  const far = await g.ev(`(() => { const t = world.trails[0], runs = trailRuns(t, surfaceIndex()); let bad = 0, n = 0; for (const r of runs) for (const p of r) { n++; const d = Math.min(...t.samples.map((s) => Math.hypot(s.x - p.x, s.z - p.z) - s.hw)); if (d < -0.35 || world.lifts.some((L) => distXZ(L.a, p) < 4 || distXZ(L.b, p) < 4)) bad++; } return { n, bad, runs: runs.length }; })()`);
  assert(far.n > 20 && far.bad === 0, `posts stand at the edge, clear of the stations (${JSON.stringify(far)})`);
  await g.click('#sheet [data-action=edgeWhere][data-v=steep]');
  const steep = await g.ev(`(() => { const t = world.trails[0], gr = t.gr; t.gr = gr.map(() => 0); const none = [trailRuns(t, surfaceIndex()).length, /steep enough/.test(edgeSection(t))]; t.gr = gr.map((_, i) => (i > 30 && i < 50 ? 0.5 : 0)); const some = trailRuns(t, surfaceIndex()).flat().length; t.gr = gr; return { none, some }; })()`);
  eq(steep.none, [0, true], 'nothing on a gentle trail, and the card says so'); assert(steep.some > 5 && steep.some < far.n, `only the steep part (${JSON.stringify(steep)})`);
  await g.click('#sheet [data-action=edgeStyle][data-v=rope]'); await g.click('#sheet [data-action=edgeWhere][data-v=all]');
  // a trail that meets it opens a gap
  eq(await g.ev(`(() => { const t = world.trails[0], a = trailRuns(t, surfaceIndex()).flat(), i = t.samples.length >> 1, s = t.samples[i], q = { x: s.x + 9, z: s.z + 1 }, pts = [{ x: s.x, z: s.z, y: s.y }, { ...q, y: heightAt(q.x, q.z) }]; const o = trailShell({ id: world.nextId++, name: 'Spur', pts, width: 'narrow', open: true, sign: null }); addTrail(o); const b = trailRuns(t, surfaceIndex()).flat(); removeTrail(o); return b.length < a.length && !b.some((p) => o.samples.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.hw)); })()`), true, 'a gap where another run leaves');
  // split and joined, both halves keep it
  eq(await g.ev(`(() => { const t = world.trails[0], lo = splitTrail(t, t.samples.length >> 1); computeNetwork(); const two = partsOf(t).map((q) => q.edge && q.edge.style), i = trailRuns(t, surfaceIndex()).length; joinTrail(t); computeNetwork(); return [two, i > 0, t.edge.style]; })()`), [['rope', 'rope'], true, 'rope'], 'splitting keeps the fence');
  // the lift's card
  await g.ev(`(() => { const L = world.lifts[0]; if (!seatLift(L.type)) { L.type = 'quad'; rebuildLift(L); } })()`);
  await g.ev(`select({ kind: 'lift', obj: world.lifts[0] })`); await g.click('#sheet [data-action=pitFence]');
  const pit = await g.ev(`(() => { drawEdges(); const P = pits[0], runs = pitRuns(P).flat(); return { n: runs.length, len: P.o1 - P.o0, up: runs.every((p) => (p.x - P.x) * P.f.x + (p.z - P.z) * P.f.z > 1.5), meshes: edgeGroup.children.length }; })()`);
  assert(pit.n > 6 && pit.up && pit.len >= 2 && pit.len <= 6, `round the ground up the line from the station (${JSON.stringify(pit)})`); eq(pit.meshes, 4, 'drawn with the rope');
  // a skier heading straight through it is drawn going round, without a jump
  const way = await g.ev(`(() => { const P = pits[0], w = {}, out = []; for (let o = P.o1 + 5; o > 0; o -= 0.05) { const x = P.x + P.f.x * o + P.n.x * 0.1, z = P.z + P.f.z * o + P.n.z * 0.1, q = pitAround(w, x, z) || { x, z }; out.push([o, (q.x - P.x) * P.n.x + (q.z - P.z) * P.n.z]); }
    let jump = 0; for (let i = 1; i < out.length; i++) jump = Math.max(jump, Math.abs(out[i][1] - out[i - 1][1])); return { jump, inside: out.filter(([o, a]) => o > P.o0 + 0.3 && o < P.o1 && Math.abs(a) < P.w).length }; })()`);
  assert(way.inside === 0 && way.jump < 0.35, `round the pit (${JSON.stringify(way)})`);
  // other lifts don't offer it; a surface lift's old setting is ignored
  eq(await g.ev(`(() => { const L = world.lifts[0], was = L.type; L.type = 'tbar'; const a = pitSection(L); drawEdges(); const n = pits.length; L.type = was; edgeRev++; return [a, n]; })()`), ['', 0], 'chairlifts only');
  // summer and zoomed out: put away
  eq(await g.ev(`(() => { cam.viewH = 40; const s = state.summer, v = cam.viewH, w = winterView; winterView = false; const r = []; syncEdges(); r.push(edgeGroup.visible); state.summer = true; syncEdges(); r.push(edgeGroup.visible); state.summer = s; cam.viewH = 200; syncEdges(); r.push(edgeGroup.visible); cam.viewH = v; winterView = w; return r; })()`), [true, false, false], 'winter, up close');
  // saved; old and odd values are cleaned; and the day plays the very same
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(true)))); return [(world.trails.find((t) => t.edge) || {}).edge, world.lifts[0].pit, cleanEdge({ style: 'x' }), cleanEdge(null), cleanEdge({ style: 'rope', where: 'x' })]; })()`), [{ style: 'rope', where: 'all' }, true, undefined, undefined, { style: 'rope', where: 'all' }].map((v) => v ?? null), 'kept in the save');
  await g.ev(`(() => { applySave(${save}); world.trails[0].edge = { style: 'mesh', where: 'all' }; world.lifts[0].pit = true; edgeRev++; })()`);
  eq(await g.ev(day), plain, 'a day with fences is the same day');
  eq(g.errors, [], 'no errors');
}
