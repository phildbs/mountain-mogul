// Load a public save into the local debug build, run a full day and time it (or measure frames with render).
import { readFileSync } from 'fs';
// Not a scenario. Reads a public save fetched from the mountains table (a JSON array with one { save } row),
// keeps it out of the repo, and never writes to the database. node save-probe.mjs <file> [render] [--profile]
const REPO = './harness.mjs';
const { startServer, launch, openGame } = await import(REPO);
const args = process.argv.slice(2), file = args[0], mode = args.includes('render') ? 'render' : '', prof = args.includes('--profile');
const sv = JSON.parse(readFileSync(file))[0].save;
const name = file.split('/').pop().replace('.json', '');
const server = await startServer(), browser = await launch();
const g = await openGame(browser, server.url, { render: mode === 'render', width: 1280, height: 800 });
const out = { name };
// Mountain first: a hand-shaped one comes inside the save.
let t0 = Date.now();
await g.ev(`(() => { const mt = ${JSON.stringify(sv.mt)}; ${sv.map ? `keepMapDoc(${JSON.stringify(sv.map)}, true);` : ''} sessionStorage.setItem(BOOT_KEY, JSON.stringify({ mt })); location.reload(); })()`).catch(() => {});
await g.reloaded();
out.boot = Date.now() - t0;
await g.page.evaluate((s) => { window.__sv = s; }, sv);
out.load = await g.ev(`(() => { const t = performance.now(); visiting = { id: 'probe', name: 'probe', fromTitle: false }; document.body.classList.add('visiting'); applySave(window.__sv); if (!state.started) startGame(null); afterLoad(); const a = performance.now() - t;
  const t2 = performance.now(); const js = JSON.stringify(saveData(true)); return { applyMs: Math.round(a), saveMs: Math.round(performance.now() - t2), saveKB: Math.round(js.length / 1024), mt: MOUNTAIN.id, phase: state.phase }; })()`);
out.counts = await g.ev(`({ lifts: world.lifts.length, trails: world.trails.length, real: realTrails().length, blds: world.buildings.length, areas: (world.areas||[]).length, stalls: stalls.length, heap: Math.round(performance.memory.usedJSHeapSize/1e6) })`);
if (mode === 'render') {
  await g.ev(`(() => { if (state.phase !== 'closed') { if (typeof nextDay === 'function') nextDay(); } openDay(); state.speed = 0; let n = 0; while (state.phase === 'open' && state.time < 660 && n++ < 90000) simStep(1.5); })()`);
  await g.ev(`(() => {
  window.__pt = {}; const names = ['updateSnow','updatePuffs','updateFireworks','updateDusk','updateNightLights','updateEveningGlow','syncRaceCourse','syncPond','updateSplash','updateChairs','updatePlumes','drawPeople','processHover','updateLabels','placeGuestTag','updateChips','updateLandMarks','updateLotMarks','updateRoadMarks','updateHandles','treeLod','refreshTimebar','simStep','updateCash','fitTopBar','syncShowSpeed','updateCats','drawCars','updateCars'];
  for (const n of names) { let f; try { f = eval(n); } catch (e) { continue; } if (typeof f !== 'function') continue; eval(n + ' = function(...a){ const s = performance.now(); try { return f.apply(this, a); } finally { __pt[n] = (__pt[n]||0) + performance.now() - s; } }'); }
  const r = renderer.render.bind(renderer); const gl = renderer.getContext();
  renderer.render = (s, c) => { const t = performance.now(); r(s, c); gl.finish(); __pt.RENDER = (__pt.RENDER||0) + performance.now() - t; __pt.frames = (__pt.frames||0) + 1; };
  })()`);
  out.frames = {};
  for (const [label, setup] of [['paused', 'state.speed = 0'], ['x1', 'state.speed = 1'], ['x4', 'state.speed = 4'], ['x1 close', 'state.speed = 1; cam.viewH = 30; updateCamera()']]) {
    await g.ev(setup + '; for (const k in __pt) delete __pt[k];');
    await g.wait(6000);
    const r = await g.ev(`(() => { const i = renderer.info; return { pt: __pt, calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, programs: i.programs.length, dom: document.getElementsByTagName('*').length, labels: document.querySelectorAll('#labels > *').length }; })()`);
    const f = r.pt.frames || 1, per = {}; for (const [k, v] of Object.entries(r.pt)) if (k !== 'frames' && v / f > 0.1) per[k] = +(v / f).toFixed(1);
    delete r.pt; out.frames[label] = { fps: +(f / 6).toFixed(1), msPerFrame: Object.fromEntries(Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 8)), ...r };
  }
} else {
  // Full day, timed by game hour, with a CPU profile.
  const cdp = await g.page.context().newCDPSession(g.page);
  if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  out.day = await g.ev(`(() => { if (state.phase !== 'closed') { if (typeof nextDay === 'function') nextDay(); } const t0 = performance.now(); openDay(); const openMs = performance.now() - t0; state.speed = 0;
    const hours = {}; let n = 0, worst = 0; const slow = []; const T0 = performance.now();
    while (state.phase === 'open' && n++ < 200000) { const s = performance.now(); simStep(1.5); const d = performance.now() - s; if (d > worst) worst = d; if (d > 40) slow.push([+(state.time/60).toFixed(2), Math.round(d)]); const h = Math.floor(state.time / 60); const H = hours[h] || (hours[h] = { ms: 0, n: 0, on: 0 }); H.ms += d; H.n++; H.on = Math.max(H.on, guests.length); }
    const total = performance.now() - T0;
    const r = state.lastReport || {};
    return { openMs: Math.round(openMs), steps: n, totalMs: Math.round(total), worstStepMs: +worst.toFixed(1), slow: slow.sort((a,b)=>b[1]-a[1]).slice(0,12), slowN: slow.length, hours: Object.fromEntries(Object.entries(hours).map(([h, H]) => [h, { msPerStep: +(H.ms / H.n).toFixed(2), maxGuests: H.on }])),
      guests: r.guests, sat: r.sat, profit: r.profit, phase: state.phase, wait: r.avgWait, left: r.leftLines, complaints: r.complaints }; })()`);
  const { profile } = prof ? await cdp.send('Profiler.stop') : { profile: { nodes: [], samples: [], timeDeltas: [] } };
  const byId = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const self = new Map(), incl = new Map(); let total = 0; const key = (n) => `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`;
  profile.samples.forEach((id, i) => { const dt = profile.timeDeltas[i]; total += dt; const n = byId.get(id); self.set(key(n), (self.get(key(n)) || 0) + dt);
    const seen = new Set(); for (let x = id; x != null; x = parent.get(x)) { const k = key(byId.get(x)); if (seen.has(k)) continue; seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } });
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, +(v / total * 100).toFixed(1)]);
  out.self = top(self, 25); out.incl = top(incl, 45);
}
out.errors = g.errors.slice(0, 5);

console.log(JSON.stringify(out, null, 1));
await browser.close(); server.close();
