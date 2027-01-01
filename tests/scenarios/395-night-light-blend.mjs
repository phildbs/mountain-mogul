// Lit trails are lit by one soft band with a gentle glow under each pole, not by a row of separate circles (Phil, Jan 1).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  // How bright the map is down the middle of a lit trail, away from its ends and the lift stations.
  const read = `(t) => withLook('night', () => { drawLightMap(); const d = lmCtx.getImageData(0, 0, lmCanvas.width, lmCanvas.height).data, out = [];
    for (let i = 30; i < t.samples.length - 30; i++) { const q = t.samples[i]; if (world.lifts.some((L) => [L.a, L.b].some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 8))) continue;
      out.push({ i, v: d[(Math.round((q.z + LM_Z) * LM_K) * lmCanvas.width + Math.round((q.x + LM_X) * LM_K)) * 4] }); } return out; })`;
  const a = await g.ev(`(() => { const t = realTrails()[0]; t.lit = true; rebuildLights(); computeNetwork(); updateNightLights(); const poles = lampsOn.map((p) => p.i).sort((x, y) => x - y);
    const gap = Math.max(...poles.slice(1).map((p, i) => p - poles[i])) / 2, v = (${read})(t).map((p) => p.v); return { gap, lo: Math.min(...v), hi: Math.max(...v), n: v.length }; })()`);
  assert(a.n > 20 && a.gap < 9, `a trail with poles all the way down (${JSON.stringify(a)})`);
  assert(a.lo > 20 && a.lo > a.hi * 0.5, `no dark gaps between poles (${a.lo} to ${a.hi})`);

  // Poles taken away leave a dark stretch, and a trail light put there fills it.
  const b = await g.ev(`(() => { const t = realTrails()[0], m = t.samples.length >> 1, q = t.samples[m], at = (i) => (${read})(t).find((p) => p.i === i).v, full = at(m);
    world.noPoles = autoPoles.filter((p) => Math.hypot(p.x - q.x, p.z - q.z) < 20).map((p) => [p.x, p.z]); rebuildLights(); updateNightLights(); const dark = at(m);
    const B = { id: 99999, type: 'tlight', x: q.x, z: q.z, lightAt: { x: q.x, z: q.z } }; world.buildings.push(B); const filled = at(m); world.buildings.pop();
    world.noPoles = []; rebuildLights(); updateNightLights(); const back = at(m); setOpen('trail', t, false); updateNightLights(); const closed = at(m); return { full, dark, filled, back, closed }; })()`);
  assert(b.full > 20 && b.dark < 5 && b.filled > 20, `bulldozed poles leave it dark and a trail light fills it (${JSON.stringify(b)})`);
  eq([b.back, b.closed < 5], [b.full, true], 'poles put back light it again; a closed trail is dark');
  // A very wide trail is lit evenly across, with no dark stripe down its middle (Phil, Jan 1), and a floodlight brightens it.
  const w = await g.ev(`(() => { const t = realTrails()[0]; setOpen('trail', t, true); for (const q of t.samples) q.hw = 6; rebuildLights(); updateNightLights();
    const m = t.samples.length >> 1, q = t.samples[m], n = t.samples[m + 1], L = Math.hypot(n.x - q.x, n.z - q.z), nx = -(n.z - q.z) / L, nz = (n.x - q.x) / L;
    const at = (o) => withLook('night', () => { drawLightMap(); return lmCtx.getImageData(Math.round((q.x + nx * o + LM_X) * LM_K), Math.round((q.z + nz * o + LM_Z) * LM_K), 1, 1).data[0]; });
    const mid = at(0), side = Math.min(at(3.6), at(-3.6)); world.buildings.push({ id: 99998, type: 'flood', x: q.x, z: q.z, lightAt: { x: q.x, z: q.z }, floodAt: { x: q.x, z: q.z }, floodR: 8.5 }); const flood = at(0); world.buildings.pop(); return { mid, side, flood }; })()`);
  assert(w.mid > 20 && Math.abs(w.mid - w.side) < w.side * 0.12 && w.flood > w.mid * 1.3, `a very wide trail is lit evenly, and a floodlight brightens it (${JSON.stringify(w)})`);

  // The base glows softly between its buildings, not up the mountain; and the sky under the map darkens, then clears by day.
  const v = await g.ev(`(() => { for (const t of realTrails()) t.lit = false; rebuildLights(); const D = world.buildings.find((b) => b.type === 'lodge'), T = world.lifts[0].b, sky = () => document.documentElement.style.getPropertyValue('--sky-3');
    const r = withLook('night', () => { drawLightMap(); const at = (x, z) => lmCtx.getImageData(Math.round((x + LM_X) * LM_K), Math.round((z + LM_Z) * LM_K), 1, 1).data[0]; return { base: [0, 1, 2, 3].map((i) => at(D.x + Math.cos(i * 1.57) * 10, D.z + Math.sin(i * 1.57) * 10)), up: at(T.x + 20, T.z), spots: baseGlowSpots().length, sky: sky() }; }); return { ...r, day: sky() }; })()`);
  assert(v.spots > 0 && Math.min(...v.base) > 8 && v.up === 0, `the base glows between its buildings (${JSON.stringify(v)})`);
  eq([/^#[0-6]/.test(v.sky), v.day], [true, ''], 'the sky below the map is dark at night and as it was by day');
  eq(g.errors, [], 'no page errors');

  // Things that run up a hill are lit at any height: a path's snow and its crossings like the ground, and its gates and posts
  // (joined into the buildings' batch) with no floor to measure from. They went dark above where the path started.
  const p = await g.ev(`(() => { const M = pathMat(), low = (m) => /mmlitb$/.test(m.customProgramCacheKey()), C = [[8, 54], [36, 47], [46, 30]].map(([x, z]) => ({ x, z })); let v = evalPath(C, 'pathw'); if (v.problems.length) v = gentlerPath(C, 'pathw').v;
    const B = commitBuilding(v, 'pathw', v.x, v.z, 0); computeNetwork(); bldBatchTick(true); const fl = new Set(); for (const m of BLD_BATCH.children) for (const y of m.geometry.attributes.mmb.array) fl.add(Math.round(y));
    const lodge = world.buildings.find((b) => b.type === 'lodge'); return { paths: ['tracks', 'trod', 'gravel', 'dirt', 'cross'].map((k) => low(M[k])), bike: low(BIKE_MAT), fence: low(fenceMat(0)), posts: fl.has(1e4), lodge: fl.has(Math.round(lodge.group.position.y)), walls: low(BM.wood) }; })()`);
  eq(p, { paths: [false, false, false, false, false], bike: false, fence: false, posts: true, lodge: true, walls: true }, 'paths, bike trails and fences are lit at any height; buildings only near their floor');

  // the ?nightDemo=1 preview: after dark, lit and being skied
  const d = await openGame(browser, url, { query: '?nightDemo=1' });
  eq(await d.ev(`(updateDusk(), updateNightLights(), [NO_SAVE, state.phase, duskK, nightLightsOn(), lampsOn.length > 5])`), [true, 'open', 1, true, true], 'the preview opens at night with the lights on');
  for (const v of ['near', 'path', 'follow', 'all']) await d.click(`#nightDemo [data-d=${v}]`);
  eq(d.errors, [], 'no page errors in the preview');
}
