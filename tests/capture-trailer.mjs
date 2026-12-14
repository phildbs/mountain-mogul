// Trailer, reel and marketing stills from real player resorts, frame by frame (opt-in, never part of the test run).
//   node tests/capture-trailer.mjs <folder of resort saves> <out dir> wide|tall|stills [preview] [shot names…]
// The folder holds public resorts' saves as <name>.json (pine-pines.json for the building shots, the others as CAST
// below names them). wide = 1920×1080 trailer shots, tall = 1080×1920 reel shots, stills = 4K pictures. preview snaps
// four frames a shot, for checking framing. Each shot's frames go to <out>/<format>/<shot>/00000.jpg… with a meta.json
// naming its resort; trailer-cut.mjs joins them into videos.
// The game's own frame loop is stopped and stepped once per video frame (1/30 s), so the video is smooth however slowly
// this machine draws. The building shots rebuild a resort in stages from its save: lifts, trails and buildings in the
// order they were built, each tree cleared only once the trail, lift or building that cleared it is there. The other
// shots find their own framing in each resort: its busiest spot, its tram, its highest lift, its village, its rides.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { startServer, launch } from './harness.mjs';

const [DIR, OUT, FORMAT = 'wide', ...rest] = process.argv.slice(2);
const PREVIEW = rest.includes('preview'), ONLY = rest.filter((a) => a !== 'preview');
const saves = {}, RES = (name) => (saves[name] ??= JSON.parse(readFileSync(`${DIR}/${name}.json`, 'utf8')));
const nameOf = (sv) => (sv.clock && sv.clock.resortName) || '';
const SV = RES('pine-pines');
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
// Any resort, custom mountains included (their map goes in storage before the game starts). Stills get twice the pixels.
async function open(sv, { ui = false } = {}) {
  const page = await browser.newPage({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: FORMAT === 'stills' && !PREVIEW ? 2 : 1 });
  page.setDefaultNavigationTimeout(120000);
  await page.route('https://accounts.google.com/**', (r) => r.abort());
  const g = { page, errors: [], ev: (c) => page.evaluate((x) => window.__dbg(x), c), click: (s) => page.evaluate((x) => document.querySelector(x).click(), s), wait: (ms) => page.waitForTimeout(ms) };
  page.on('pageerror', (e) => g.errors.push(e.message));
  await page.goto(server.url + 'blank');
  await page.evaluate(({ mt, map }) => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('skiTycoon.juniperRidge.v1.boot', JSON.stringify({ mt })); if (map) localStorage.setItem('mm.map.' + mt.slice(3), JSON.stringify(map)); }, { mt: sv.mt, map: sv.map || null });
  await page.goto(server.url + '?render');
  await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'), null, { timeout: 120000 });
  await page.waitForTimeout(1000);
  await g.click('#startBtn'); await g.wait(300);
  await load(g, sv);
  // Only the 3D view, or the game as players see it with pop-ups and messages out of the way.
  await page.addStyleTag({ content: ui ? '#crisis,#report,#toasts,.toast,#updateBar,#hint,#labels{display:none!important}'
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

// Where to look in a resort: the middle and size of all it has built, the busiest spot, its densest village, its summer
// rides, its tram (or longest gondola) and the top of its highest lift.
const POI = `(() => { const real = world.trails.filter((t) => !t.virtual), P = [];
  for (const t of real) for (const s of t.samples) P.push(s); for (const l of world.lifts) P.push(l.a, l.b); for (const B of world.buildings) P.push(B);
  const hs = P.map((p) => heightAt(p.x, p.z)), h0 = Math.min(...hs), h1 = Math.max(...hs), xs = P.map((p) => p.x), zs = P.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const hot = (list, cell) => { const m = new Map(); let best = null; for (const p of list) { const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell), n = (m.get(k) || 0) + 1; m.set(k, n); if (!best || n > best.n) best = { n, k }; }
    if (!best) return null; const [i, j] = best.k.split(',').map(Number), inC = list.filter((p) => Math.floor(p.x / cell) === i && Math.floor(p.z / cell) === j);
    return { x: inC.reduce((s, p) => s + p.x, 0) / inC.length, z: inC.reduce((s, p) => s + p.z, 0) / inC.length, n: best.n }; };
  const gp = guests.filter((G) => Number.isFinite(G.x));
  const len = (l) => Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z);
  const big = world.lifts.filter((l) => l.type === 'tram').sort((a, b) => len(b) - len(a))[0] || world.lifts.filter((l) => l.type === 'gondola').sort((a, b) => len(b) - len(a))[0];
  const top = world.lifts.slice().sort((a, b) => heightAt(b.b.x, b.b.z) - heightAt(a.b.x, a.b.z))[0];
  const homes = world.buildings.filter((B) => ['lodge', 'restaurant', 'cafe', 'bar', 'fine', 'store', 'gift', 'rental', 'school', 'pizza', 'firepit', 'picnic', 'hotel'].includes(B.type));
  const rides = world.buildings.filter((B) => ['zip', 'bike'].includes(B.type));
  return { box: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: (h0 + h1) / 2, size: Math.max(x1 - x0, z1 - z0) }, crowd: hot(gp, 14), village: hot(homes, 30), rides: hot(rides, 30),
    big: big && { a: big.a, b: big.b, len: len(big) }, top: top && { x: top.b.x, z: top.b.z } }; })()`;

// Which resort each shot comes from (beyond the building shots on Pine Pines). Every shot shows a different one.
const CAST = { ov1: 'spruce-valley', ov2: 'powder-pass', ov3: 'elk-hollow', ov4: 'echo-hollow', crowd1: 'cannon', village: 'glacier-hollow',
  crowd2: 'whistle-hills', tram: 'glacier-crest', summit: 'granite-ridge', crowd3: 'crystal-notch', summer: 'elk-basin', dusk: 'storm-lake' };
// The fireworks and the finale go back to Pine Pines, where the story started (and whose few lit trails read well at night:
// a mountain lit end to end turns into one glare).
const shotSave = (name) => (CAST[name] ? RES(CAST[name]) : SV);
// Open a shot's resort, set the day up, play to a time and return the places to look.
const scene = async (name, setup, at) => { const g = await open(shotSave(name)); for (const s of setup) await g.ev(s); if (at) await g.ev(runTo(at)); return { g, p: await g.ev(POI) }; };
const play = async (g, u, i, st) => step(g, st.c(u));

// The montage: four player resorts, each whole, turning slowly.
for (const k of ['ov1', 'ov2', 'ov3', 'ov4']) defShot(k, 2.6, async () => {
  const { g, p } = await scene(k, [WINTER], 11 * 60);
  const b = p.box, v = b.size * 0.9;
  return { g, c: move({ x: b.x, z: b.z, y: b.y, viewH: v * 1.04, az: 0.2 }, { x: b.x, z: b.z, y: b.y, viewH: v, az: 0.42 }, (u) => u) };
}, play);

// Busy midday close-ups, drifting across the spot.
const close = (name, pick, viewH, el = 0.58, at = 11 * 60 + 30) => defShot(name, 3.5, async () => {
  const { g, p } = await scene(name, [WINTER], at), s = pick(p) || p.crowd || p.box;
  return { g, c: move({ x: s.x - 3, z: s.z + 2, viewH: viewH * 1.08, az: 0.22, el }, { x: s.x + 3, z: s.z - 2, viewH, az: 0.38, el }, (u) => u) };
}, play);
close('crowd1', (p) => p.crowd, 30);
close('village', (p) => p.village, 36, 0.6);
close('crowd2', (p) => p.crowd, 26, 0.62);
close('summit', (p) => p.top, 38, 0.5, 12 * 60);
close('crowd3', (p) => p.crowd, 30);
// A tram crossing the mountain: the whole line in view, closing in.
defShot('tram', 4, async () => {
  const { g, p } = await scene('tram', [WINTER], 11 * 60 + 30), t = p.big, m = { x: (t.a.x + t.b.x) / 2, z: (t.a.z + t.b.z) / 2 };
  m.y = await g.ev(`(heightAt(${t.a.x}, ${t.a.z}) + heightAt(${t.b.x}, ${t.b.z})) / 2`);
  return { g, c: move({ ...m, viewH: t.len * 0.55, az: 0.25, el: 0.42, tallK: 1.3 }, { ...m, viewH: t.len * 0.46, az: 0.4, el: 0.42, tallK: 1.3 }, (u) => u) };
}, play);

// A little summer: a resort with bike trails and zip lines, guests out on them.
const SUMMER_DAY = `(() => { if (!state.summer) enterSummer(); $('crisis').hidden = true; $('report').hidden = true; })()`;
defShot('summer', 4, async () => {
  const { g, p } = await scene('summer', [SUMMER_DAY, SUMMER], 13 * 60), s = p.rides || p.crowd || p.box;
  return { g, c: move({ x: s.x, z: s.z, viewH: 54, az: 0.15, el: 0.55 }, { x: s.x, z: s.z, viewH: 45, az: 0.38, el: 0.52 }, (u) => u) };
}, play);

// Dusk to night over a whole mountain: the trail lights come on.
defShot('dusk', 6, async () => {
  const { g, p } = await scene('dusk', [WINTER, TORCH_NIGHT], 15 * 60 + 20), b = p.box;
  return { g, c: move({ x: b.x, y: b.y, z: b.z, viewH: b.size * 0.78, az: 0.5 }, { x: b.x, y: b.y, z: b.z + b.size * 0.08, viewH: b.size * 0.6, az: 0.3 }, (u) => u) };
}, async (g, u, i, st) => step(g, st.c(u), { sim: 75 * 60 / (6 * FPS) })); // 75 game minutes in 6 seconds

// The torchlight parade and fireworks over the base.
const TORCH_FW_AT = 999;
defShot('fireworks', 5, async () => {
  const { g } = await scene('fireworks', [WINTER, TORCH_NIGHT], TORCH_FW_AT);
  const s = await g.ev(`(() => { const s = fireworksSpot(); return { x: s.x, z: s.z, y: heightAt(s.x, s.z) + 26 }; })()`); // aim into the sky where they burst
  return { g, c: move({ ...s, viewH: 62, az: 0.25, el: 0.36, tallK: 1.3 }, { ...s, viewH: 56, az: 0.4, el: 0.34, tallK: 1.3 }, (u) => u) };
}, play);

// The whole resort lit up, pulling back as the fireworks go on, for the title.
defShot('finale', 7, async () => {
  const { g } = await scene('finale', [WINTER, TORCH_NIGHT], TORCH_FW_AT + 4);
  const s = await g.ev(`(() => { const s = fireworksSpot(); return { x: s.x, z: s.z, y: heightAt(s.x, s.z) + 20 }; })()`);
  return { g, c: move({ ...s, viewH: 80, az: 0.4, el: 0.36 }, { x: 2, z: 0, y: s.y, viewH: 175, az: 0.3, el: 0.47 }) };
}, play);

// ---------- Stills ----------
// name: [resort, setup snippets, time, camera from the resort's places]. One picture each, no text.
const STILLS = {
  overview: ['glacier-crest', [WINTER], 11 * 60, (p) => ({ x: p.box.x, y: p.box.y, z: p.box.z, viewH: p.box.size * 0.78, az: 0.35, el: 0.5 })],
  custom: ['powder-pass', [WINTER], 11 * 60, (p) => ({ x: p.box.x, y: p.box.y, z: p.box.z, viewH: p.box.size * 0.78, az: 0.3, el: 0.5 })],
  base: ['cannon', [WINTER], 11 * 60 + 30, (p) => ({ ...p.crowd, viewH: 40, az: 0.3, el: 0.55 })],
  crowd: ['storm-lake', [WINTER], 11 * 60 + 30, (p) => ({ ...p.crowd, viewH: 24, az: 0.25, el: 0.6 })],
  village: ['glacier-hollow', [WINTER], 12 * 60, (p) => ({ ...p.village, viewH: 34, az: 0.5, el: 0.6 })],
  tram: ['wolf-pines', [WINTER], 12 * 60, (p) => ({ x: (p.big.a.x + p.big.b.x) / 2, z: (p.big.a.z + p.big.b.z) / 2, viewH: p.big.len * 0.65, az: 0.3, el: 0.5 })],
  summit: ['granite-ridge', [WINTER], 12 * 60, (p) => ({ ...p.top, viewH: 46, az: 0.2, el: 0.5 })],
  golden: ['spruce-valley', [WINTER], 16 * 60 + 6, (p) => ({ x: p.box.x, y: p.box.y, z: p.box.z, viewH: p.box.size * 0.62, az: 0.5, el: 0.5 })],
  night: ['pine-pines', [WINTER, TORCH_NIGHT], 1000, () => ({ x: 6, z: 20, viewH: 110, az: 0.35, el: 0.45 })],
  summer: ['elk-basin', [SUMMER_DAY, SUMMER], 13 * 60, (p) => ({ ...(p.rides || p.crowd), viewH: 60, az: 0.3, el: 0.52 })],
};

// ---------- Run ----------
const names = (FORMAT === 'stills' ? Object.keys(STILLS) : Object.keys(SH)).filter((n) => !ONLY.length || ONLY.includes(n));
for (const name of names) {
  const t0 = Date.now();
  shotDir = `${OUT}/${PREVIEW ? 'preview-' : ''}${FORMAT}/${name}`; shotN = 0; mkdirSync(shotDir, { recursive: true });
  if (FORMAT === 'stills') {
    const [res, setup, at, pick] = STILLS[name], g = await open(RES(res));
    for (const s of setup) await g.ev(s);
    await g.ev(runTo(at)); const c = pick(await g.ev(POI));
    writeFileSync(`${shotDir}/meta.json`, JSON.stringify({ resort: nameOf(RES(res)) }));
    for (let i = 0; i < 4; i++) await step(g, cam(c), { sim: i < 3 ? 2 : 0 }); // let lifts and guests move a little
    await snap(g); if (g.errors.length) console.log('  errors', g.errors);
    await g.page.close();
  } else {
    const S = SH[name], n = Math.round(S.dur * FPS), st = await S.setup();
    writeFileSync(`${shotDir}/meta.json`, JSON.stringify({ resort: nameOf(shotSave(name)) }));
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
