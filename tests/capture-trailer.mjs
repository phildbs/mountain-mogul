// Trailer, reel and marketing stills from a real resort, frame by frame (opt-in, never part of the test run).
//   node tests/capture-trailer.mjs <resort save .json> <out dir> wide|tall|stills [preview] [shot names…]
// wide = 1920×1080 trailer shots, tall = 1080×1920 reel shots, stills = 4K and 9:16 pictures. preview renders three
// frames a shot at half size, for checking framing. Each shot's frames go to <out>/<format>/<shot>/00000.jpg…;
// tools/trailer.sh joins them into videos.
// The game's own frame loop is stopped and stepped once per video frame (1/30 s), so the video is smooth however slowly
// this machine draws. The building shots rebuild the resort in stages from the save: lifts, trails and buildings in the
// order they were built, each tree cleared only once the trail, lift or building that cleared it is there.
import { readFileSync, mkdirSync } from 'node:fs';
import { startServer, launch, openGame } from './harness.mjs';

const [savePath, OUT, FORMAT = 'wide', ...rest] = process.argv.slice(2);
const PREVIEW = rest.includes('preview'), ONLY = rest.filter((a) => a !== 'preview');
const SV = JSON.parse(readFileSync(savePath, 'utf8'));
const FPS = 30, TALL = FORMAT === 'tall';
const SIZE = { wide: [1920, 1080], tall: [1080, 1920], stills: [1920, 1080] }[FORMAT];

// ---------- In-game snippets ----------
// Midwinter on a bluebird day: deep snow, no flakes falling, a mix of fresh powder and corduroy.
const WINTER = `(() => { $('report').hidden = true; if (state.summer) newSeason(); $('crisis').hidden = true;
  state.day = 60; state.wx = initWeather(state.day); Object.assign(state.wx.days[0], { type: 'sunny', snow: 0, wind: 3, windPm: 3, hi: 26, lo: 10 });
  for (let k = 0; k < NV * NV; k++) NS[k] = 60; state.treeSnow = 1;
  world.trails.filter((t) => !t.virtual).forEach((t, i) => { t.machine = 0; t.surface = i % 2 ? 'powder' : 'groomed'; t.bumps = 0; t.icy = false; });
  refreshSnowState(todayWx()); for (const t of world.trails) updateTrailSnow(t, todayWx()); styleSnowVisuals(); applyWeatherLook(); syncTrailLooks(); refreshTimebar(true); })()`;
const SUMMER = `(() => { $('crisis').hidden = true; if (state.sum) { state.sum.wx = { ...state.sum.wx, type: 'sumsun' }; } applyWeatherLook(); })()`;
// A torchlight parade and fireworks tonight.
const TORCH_NIGHT = `(() => { evList().push({ type: 'torch', days: [state.day], size: 1, id: 9999 }); })()`;
const runTo = (mins) => `(() => { if (state.phase === 'closed') openDay(); let k = 0; while (state.phase === 'open' && state.time < ${mins} && k < 90000) { simStep(1.5); k++; } $('report').hidden = true; return [state.phase, Math.round(state.time), guests.length]; })()`;
// For each stage f, the cleared-trees string that goes with stage(SV, f).
const stageTrees = (fs) => `(() => { const fs = ${JSON.stringify(fs)};
  const nL = world.lifts.length, real = world.trails.filter((t) => !t.virtual), nT = real.length, nB = world.buildings.length;
  const at = (i, len, m) => (i + 0.5) / (len * m);
  const segD = (px, pz, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1; let u = ((px - a.x) * dx + (pz - a.z) * dz) / L2; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - a.x - u * dx, pz - a.z - u * dz); };
  const when = new Float32Array(trees.n), dead = [];
  for (let k = 0; k < trees.n; k++) if (!trees.alive[k]) { dead.push(k); when[k] = 1; }
  real.forEach((t, i) => { const w = at(i, nT, 1.4), S = t.samples;
    for (let s = 0; s + 1 < S.length; s++) { const a = S[s], b = S[s + 1], r = sampleHW(t, a) + 1.2;
      const x0 = Math.min(a.x, b.x) - r, x1 = Math.max(a.x, b.x) + r, z0 = Math.min(a.z, b.z) - r, z1 = Math.max(a.z, b.z) + r;
      for (const k of dead) if (when[k] > w && trees.x[k] >= x0 && trees.x[k] <= x1 && trees.z[k] >= z0 && trees.z[k] <= z1 && segD(trees.x[k], trees.z[k], a, b) < r) when[k] = w; } });
  world.lifts.forEach((l, i) => { const w = at(i, nL, 1.6); for (const k of dead) if (when[k] > w && segD(trees.x[k], trees.z[k], l.a, l.b) < 3.2) when[k] = w; });
  world.buildings.forEach((B, i) => { const w = at(i, nB, 1); for (const k of dead) if (when[k] > w && Math.hypot(trees.x[k] - B.x, trees.z[k] - B.z) < 5) when[k] = w; });
  const out = [];
  for (const f of fs) { for (const k of dead) trees.alive[k] = when[k] <= f ? 0 : 1; out.push(encodeCleared()); }
  for (const k of dead) trees.alive[k] = 0;
  return out; })()`;
// The save with only part of the resort: f from 0 (the bare mountain) to 1 (all of it). Lifts come first, then trails, then buildings.
function stage(sv, f, treesB64) {
  const w = sv.world, out = JSON.parse(JSON.stringify(sv)), n = (a, k) => a.slice(0, Math.round(a.length * Math.min(1, Math.max(0, k))));
  out.world.lifts = n(w.lifts, f * 1.6); out.world.trails = n(w.trails, f * 1.4); out.world.areas = n(w.areas || [], f * 1.2); out.world.buildings = n(w.buildings, f);
  if (treesB64 != null) out.trees = treesB64;
  return out;
}

// "Build" in the building shots: load the stage again with the new trail or lift in it and the trees it clears gone,
// with the game's puffs where they fell. (Committing it in the stopped game left the picture as it was.)
async function buildInto(g, base, kind, item, evalCode, tool) {
  const res = await g.ev(`(() => { const info = ${evalCode}, ks = [...info.treeSet].filter((k) => k >= 0 && trees.alive[k]);
    for (const k of ks) trees.alive[k] = 0; const b64 = encodeCleared(); for (const k of ks) trees.alive[k] = 1;
    return { b64, puffs: ks.filter((k, i) => i % 3 === 0).slice(0, 240).map((k) => [trees.x[k], trees.y[k] + trees.s[k], trees.z[k]]) }; })()`);
  const sv = JSON.parse(JSON.stringify(base)); sv.trees = res.b64; sv.world[kind] = [...sv.world[kind], item];
  await load(g, sv); await g.ev(WINTER);
  await g.ev(`(() => { for (const [x, y, z] of ${JSON.stringify(res.puffs)}) spawnPuff(x, y, z); resetDraft(); setTool('${tool}'); renderSheet(); })()`);
}

// ---------- Page helpers ----------
const server = await startServer(), browser = await launch();
async function open(sv, { ui = false } = {}) {
  const [w, h] = SIZE; // previews too: the menus only look right at full size
  const g = await openGame(browser, server.url, { mountain: sv.mt, render: true, width: w, height: h });
  if (FORMAT === 'stills' && !PREVIEW) { await g.page.close(); return openStill(sv, { ui }); }
  return ready(g, sv, ui);
}
async function openStill(sv, { ui }) { // stills: same view, twice the pixels
  const page = await browser.newPage({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 2 });
  await page.goto(server.url + 'blank');
  await page.evaluate((mt) => { localStorage.clear(); sessionStorage.setItem('skiTycoon.juniperRidge.v1.boot', JSON.stringify({ mt })); }, sv.mt);
  await page.goto(server.url + '?render');
  await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const g = { page, errors: [], ev: (c) => page.evaluate((x) => window.__dbg(x), c), click: (s) => page.evaluate((x) => document.querySelector(x).click(), s), wait: (ms) => page.waitForTimeout(ms) };
  page.on('pageerror', (e) => g.errors.push(e.message));
  return ready(g, sv, ui);
}
async function ready(g, sv, ui) {
  await g.click('#startBtn'); await g.wait(300);
  await load(g, sv);
  // Only the 3D view, or the game as players see it with pop-ups and messages out of the way.
  await g.page.addStyleTag({ content: ui ? '#crisis,#report,#toasts,.toast,#updateBar,#hint,#labels{display:none!important}'
    : 'body *{visibility:hidden!important} #app,#view{visibility:visible!important} #toasts,.toast{display:none!important}' });
  await g.ev(`(() => { window.requestAnimationFrame = () => 0; follow = null; glide = null; camTween = null; window.__T = lastT; })()`);
  await g.wait(150);
  return g;
}
async function load(g, sv) { await g.page.evaluate((x) => { window.__fx = x; }, sv); await g.ev(`(() => { applySave(__fx); $('crisis').hidden = true; $('report').hidden = true; })()`); }
// One frame: c = camera { x, z, viewH, az, el } (target on the ground at x, z); sim = game seconds to play (default real time ×1).
async function step(g, c, { sim = 1 / FPS * 60 } = {}) {
  await g.ev(`(() => { const c = ${JSON.stringify(c)}; state.speed = 0;
    let s = ${sim}; while (s > 1e-6 && state.phase === 'open') { const d = Math.min(1.5, s); simStep(d); s -= d; }
    const sx = (c.sx || 0) * c.viewH * W / H; // sx: put the subject left of centre (a fraction of the width), clear of the side panel
    cam.target.set(c.x + Math.cos(c.az) * sx, c.y ?? heightAt(c.x, c.z), c.z - Math.sin(c.az) * sx); cam.az = cam.azGoal = c.az; cam.viewH = c.viewH; cam.viewGoal = null; EL = c.el;
    updateCamera(); hover.dirty = true; __T += ${1000 / FPS}; drawnT = -1e9; frame(__T); })()`);
}
let shotDir = '', shotN = 0;
async function snap(g) { await g.page.screenshot({ path: `${shotDir}/${String(shotN++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); }

// ---------- Cameras ----------
const ease = (u) => u * u * (3 - 2 * u);
const mix = (a, b, u) => { const o = {}; for (const k of Object.keys(a)) o[k] = a[k] + (b[k] - a[k]) * u; return o; };
const EL0 = 0.5;
// A tall frame is narrower: see more height so the subject still fits across.
const fit = (c) => (TALL ? { ...c, viewH: c.viewH * (c.tallK || 1.75) } : c);
const cam = (c) => { const o = fit({ az: 0.35, el: EL0, ...c }); delete o.tallK; return o; };
const move = (a, b, curve = ease) => (u) => mix(cam(a), cam(b), curve(u));

// ---------- Shots ----------
// Each: dur (seconds), setup(g) → state for frames, frame(g, u, i, st) draws frame i (u from 0 to 1).
const SH = {};
const defShot = (name, dur, setup, frame) => { SH[name] = { dur, setup, frame }; };

// The bare mountain, slowly closing in.
defShot('empty', 4, async () => {
  const g = await open(SV);
  const [t0] = await g.ev(stageTrees([0])); await load(g, stage(SV, 0, t0)); await g.ev(WINTER);
  return { g, c: move({ x: 2, z: -4, viewH: 215, az: 0.15 }, { x: 2, z: -4, viewH: 180, az: 0.3 }, (u) => u) };
}, async (g, u, i, st) => step(g, st.c(u)));

// Drawing a trail with the Trail tool, then building it: the trees fall as it's cut.
const DRAW_STAGE = 0.12;
defShot('draw', 5, async () => {
  const g = await open(SV, { ui: true });
  const [t0] = await g.ev(stageTrees([DRAW_STAGE])), base = stage(SV, DRAW_STAGE, t0); await load(g, base); await g.ev(WINTER);
  // the first trail of the finished resort that this stage hasn't got yet
  const k0 = Math.round(SV.world.trails.length * DRAW_STAGE * 1.4), len = (t) => t.pts.reduce((s, p, i) => s + (i ? Math.hypot(p.x - t.pts[i - 1].x, p.z - t.pts[i - 1].z) : 0), 0);
  const T = SV.world.trails.slice(k0).reduce((a, b) => (len(b) > len(a) ? b : a)); // the longest trail this stage hasn't got yet
  await g.ev(`(() => { setTool('trail'); draft.kind = 'trail'; draft.width = ${JSON.stringify(T.width || 'medium')}; })()`);
  const P = T.pts, mid = P[Math.floor(P.length / 2)];
  return { g, T, P, base, c: move({ x: mid.x, z: mid.z, viewH: 1.15 * len(T) * 0.62, az: 0.3, sx: TALL ? 0 : 0.14, tallK: 1.3 }, { x: mid.x, z: mid.z, viewH: 1.05 * len(T) * 0.62, az: 0.38, sx: TALL ? 0 : 0.14, tallK: 1.3 }, (u) => u) };
}, async (g, u, i, st) => {
  // 0–70%: the trail is drawn point by point; 75%: Build
  const P = st.P, d = Math.min(1, u / 0.7) * (P.length - 1), j = Math.floor(d), f = d - j;
  const pts = P.slice(0, j + 1).concat(j + 1 < P.length ? [{ x: P[j].x + (P[j + 1].x - P[j].x) * f, z: P[j].z + (P[j + 1].z - P[j].z) * f }] : []);
  const far = Math.hypot(pts.at(-1).x - P[0].x, pts.at(-1).z - P[0].z) > 3;
  if (u < 0.75 && far) await g.ev(`(() => { draft.pts = ${JSON.stringify(pts)}.map((p) => ({ ...p, y: heightAt(p.x, p.z) })); draft.dirty = true; })()`);
  else if (u >= 0.75 && !st.built) { st.built = true; await buildInto(g, st.base, 'trails', st.T, `evalTrail(${JSON.stringify(P)}.map((p) => ({ ...p, y: heightAt(p.x, p.z) })), ${JSON.stringify(st.T.width || 'medium')})`, 'trail'); }
  return step(g, st.c(u));
});

// Placing a lift: the cable stretches up the hill, then it's built.
defShot('lift', 4, async () => {
  const g = await open(SV, { ui: true });
  const f = 0.2, [t0] = await g.ev(stageTrees([f])), base = stage(SV, f, t0); await load(g, base); await g.ev(WINTER);
  // the longest lift still to come that fits this stage with no warnings
  const todo = SV.world.lifts.slice(Math.round(SV.world.lifts.length * f * 1.6)).sort((a, b) => Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) - Math.hypot(a.b.x - a.a.x, a.b.z - a.a.z));
  let L = todo[0];
  for (const x of todo) if (!(await g.ev(`evalLift(${JSON.stringify(x.a)}, ${JSON.stringify(x.b)}, ${JSON.stringify(x.type)}).problems.length`))) { L = x; break; }
  await g.ev(`(() => { setTool('lift'); draft.kind = 'lift'; draft.liftType = ${JSON.stringify(L.type)}; })()`);
  const m = { x: (L.a.x + L.b.x) / 2, z: (L.a.z + L.b.z) / 2 };
  return { g, L, base, c: move({ x: m.x, z: m.z, viewH: 105, az: 0.45, sx: TALL ? 0 : 0.14, tallK: 1.3 }, { x: m.x, z: m.z, viewH: 92, az: 0.35, sx: TALL ? 0 : 0.14, tallK: 1.3 }, (u) => u) };
}, async (g, u, i, st) => {
  const L = st.L, k = ease(Math.min(1, u / 0.65)), b = { x: L.a.x + (L.b.x - L.a.x) * k, z: L.a.z + (L.b.z - L.a.z) * k };
  if (u < 0.72 && k > 0.04) await g.ev(`(() => { draft.pts = [${JSON.stringify(L.a)}, ${JSON.stringify(b)}].map((p) => ({ ...p, y: heightAt(p.x, p.z) })); draft.dirty = true; })()`);
  else if (u >= 0.72 && !st.built) { st.built = true; await buildInto(g, st.base, 'lifts', L, `evalLift(${JSON.stringify(L.a)}, ${JSON.stringify(L.b)}, ${JSON.stringify(L.type)})`, 'lift'); }
  return step(g, st.c(u));
});

// The whole resort growing, stage by stage, as the view turns.
const GROW_STEPS = 48;
defShot('grow', 8, async () => {
  const g = await open(SV);
  const fs = Array.from({ length: GROW_STEPS + 1 }, (_, k) => 0.08 + 0.92 * ease(k / GROW_STEPS));
  const tr = await g.ev(stageTrees(fs));
  return { g, fs, tr, shown: -1, c: move({ x: 2, z: -2, viewH: 178, az: -0.05 }, { x: 2, z: 2, viewH: 168, az: 0.55 }, (u) => u) };
}, async (g, u, i, st) => {
  const k = Math.min(GROW_STEPS, Math.floor(u / 0.85 * GROW_STEPS)); // the last 15% holds on the finished resort
  if (k !== st.shown) { st.shown = k; await load(g, stage(SV, st.fs[k], st.tr[k])); await g.ev(WINTER); }
  return step(g, st.c(u), { sim: 0 });
});

// Busy midday close-ups.
const midday = (c0, c1, at = 11 * 60 + 30) => async () => {
  const g = await open(SV); await g.ev(WINTER); await g.ev(runTo(at));
  return { g, c: move(c0, c1, (u) => u) };
};
const play = async (g, u, i, st) => step(g, st.c(u));
defShot('gondolas', 3.5, midday({ x: 6, z: 34, viewH: 30, az: 0.2, el: 0.55 }, { x: 10, z: 30, viewH: 24, az: 0.32, el: 0.55 }), play);
defShot('village', 3.5, midday({ x: 30, z: 50, viewH: 34, az: 0.55, el: 0.6 }, { x: 24, z: 48, viewH: 30, az: 0.45, el: 0.6 }), play);
defShot('skiers', 3.5, midday({ x: 24, z: -14, viewH: 22, az: 0.3, el: 0.62, tallK: 1.4 }, { x: 18, z: -2, viewH: 22, az: 0.3, el: 0.62, tallK: 1.4 }), play);
defShot('summit', 3.5, midday({ x: 2, z: -58, viewH: 48, az: 0.1, el: 0.5 }, { x: 4, z: -58, viewH: 44, az: 0.3, el: 0.5 }), play);
defShot('express', 3.5, midday({ x: 52, z: 22, viewH: 32, az: 0.6, el: 0.55 }, { x: 58, z: 4, viewH: 32, az: 0.6, el: 0.55 }), play);
defShot('westside', 3.5, midday({ x: -58, z: 56, viewH: 52, az: 0.25, el: 0.55 }, { x: -50, z: 58, viewH: 46, az: 0.4, el: 0.55 }), play);

// A little summer: the save is from June. Wide enough that the green mountain and the village carry it (Pine Pines has
// no summer rides, so few guests).
defShot('summer', 4, async () => {
  const g = await open(SV); await g.ev(SUMMER); await g.ev(runTo(13 * 60));
  return { g, c: move({ x: 10, z: 24, viewH: 105, az: 0.1, el: 0.52 }, { x: 8, z: 18, viewH: 92, az: 0.38, el: 0.52 }, (u) => u) };
}, play);

// Dusk to night over the mountain: the trail lights come on.
defShot('dusk', 6, async () => {
  const g = await open(SV); await g.ev(WINTER); await g.ev(TORCH_NIGHT); await g.ev(runTo(15 * 60 + 20));
  return { g, c: move({ x: 4, z: 0, viewH: 150, az: 0.5 }, { x: 6, z: 20, viewH: 115, az: 0.3 }, (u) => u) };
}, async (g, u, i, st) => step(g, st.c(u), { sim: 75 * 60 / (6 * FPS) })); // 75 game minutes in 6 seconds

// The torchlight parade and fireworks over the base.
defShot('fireworks', 5, async () => {
  const g = await open(SV); await g.ev(WINTER); await g.ev(TORCH_NIGHT); await g.ev(runTo(TORCH_FW_AT));
  const s = await g.ev(`(() => { const s = fireworksSpot(); return { x: s.x, z: s.z, y: heightAt(s.x, s.z) + 26 }; })()`); // aim into the sky where they burst
  return { g, c: move({ ...s, viewH: 62, az: 0.25, el: 0.36, tallK: 1.3 }, { ...s, viewH: 56, az: 0.4, el: 0.34, tallK: 1.3 }, (u) => u) };
}, play);
const TORCH_FW_AT = 999;

// The whole resort lit up, pulling back as the fireworks go on, for the title.
defShot('finale', 7, async () => {
  const g = await open(SV); await g.ev(WINTER); await g.ev(TORCH_NIGHT); await g.ev(runTo(TORCH_FW_AT + 4));
  const s = await g.ev(`(() => { const s = fireworksSpot(); return { x: s.x, z: s.z, y: heightAt(s.x, s.z) + 20 }; })()`);
  return { g, c: move({ ...s, viewH: 80, az: 0.4, el: 0.36 }, { x: 2, z: 0, y: s.y, viewH: 175, az: 0.3, el: 0.47 }) };
}, play);

// ---------- Stills ----------
// name: [setup snippets, camera]. One picture each.
const STILLS = {
  overview: [[WINTER, runTo(11 * 60)], { x: 2, z: 0, viewH: 160, az: 0.35, el: 0.5 }],
  base: [[WINTER, runTo(11 * 60 + 30)], { x: 10, z: 34, viewH: 40, az: 0.3, el: 0.55 }],
  gondolas: [[WINTER, runTo(11 * 60 + 30)], { x: 8, z: 32, viewH: 22, az: 0.25, el: 0.58 }],
  village: [[WINTER, runTo(12 * 60)], { x: 28, z: 48, viewH: 32, az: 0.5, el: 0.6 }],
  summit: [[WINTER, runTo(12 * 60)], { x: 2, z: -58, viewH: 46, az: 0.2, el: 0.5 }],
  golden: [[WINTER, runTo(16 * 60 + 6)], { x: 4, z: 8, viewH: 120, az: 0.5, el: 0.5 }],
  night: [[WINTER, TORCH_NIGHT, runTo(1000)], { x: 6, z: 20, viewH: 110, az: 0.35, el: 0.45 }],
  summer: [[SUMMER, runTo(13 * 60)], { x: 8, z: 16, viewH: 100, az: 0.3, el: 0.52 }],
};

// ---------- Run ----------
const names = (FORMAT === 'stills' ? Object.keys(STILLS) : Object.keys(SH)).filter((n) => !ONLY.length || ONLY.includes(n));
for (const name of names) {
  const t0 = Date.now();
  shotDir = `${OUT}/${PREVIEW ? 'preview-' : ''}${FORMAT}/${name}`; shotN = 0; mkdirSync(shotDir, { recursive: true });
  if (FORMAT === 'stills') {
    const [setup, c] = STILLS[name];
    const g = await open(SV);
    for (const s of setup) await g.ev(s);
    for (let i = 0; i < 4; i++) await step(g, cam(c), { sim: i < 3 ? 2 : 0 }); // let lifts and guests move a little
    await snap(g); if (g.errors.length) console.log('  errors', g.errors);
    await g.page.close();
  } else {
    const S = SH[name], n = Math.round(S.dur * FPS), st = await S.setup();
    const g = st.g, which = PREVIEW ? [0, Math.floor(n / 2), Math.floor(n * 0.8), n - 1] : null;
    for (let i = 0; i < n; i++) {
      await S.frame(g, i / (n - 1), i, st);
      if (!which || which.includes(i)) await snap(g);
    }
    if (g.errors.length) console.log('  errors', g.errors.slice(0, 3));
    await g.page.close();
  }
  console.log(`${FORMAT} ${name}: ${shotN} frames in ${Math.round((Date.now() - t0) / 1000)}s`);
}
await browser.close(); server.close();
