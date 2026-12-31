// The little pictures in the lift menu: photos of each lift running, taken in the game itself, side by side in one strip.
// Run it after changing how a lift looks:  node tools/lift-pics.mjs   (writes the strip into index.html's .lp rule)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer, launch, openGame, SETUPS } from '../tests/harness.mjs';
const FILE = fileURLToPath(new URL('../index.html', import.meta.url)), W = 480, H = 400, S = 96, V = 80; // taken big, kept at twice their size on screen
// how much of the mountain each shows, and how far under the cable its middle is
const SHOT = { carpet: [1.5, -0.2], rope: [0.95, -0.02], platter: [1.05, 0.4], tbar: [1.15, 0.46], single: [0.86, 0.32], double: [0.88, 0.33], triple: [0.92, 0.33], quad: [0.96, 0.33], hsq: [0.98, 0.33], six: [1.14, 0.33], eight: [1.38, 0.33], gondola: [1.08, 0.44], gon12: [1.26, 0.46], tri: [1.95, 0.68], tram: [2.9, 0.92], village: [1.08, 0.44] };
const COLOR = { surface: 0xe0a21b, chairs: 0xd94f2a, express: 0x2565d4, cabins: 0xd8502a };
const s = await startServer(), b = await launch(), g = await openGame(b, s.url, { width: W, height: H, render: true });
await g.click('#startBtn'); await g.wait(200); await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
const types = await g.ev('LIFT_PICS');
await g.ev(`(() => { state.cash = 9e7; const only = document.createElement('style'); only.textContent = 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }'; document.head.append(only);
  const L = world.lifts[0], set = new Set(); for (let k = 0; k <= 20; k++) treesInBrush(midAt(L.a, L.b, k / 20), 9, (t) => set.add(t)); clearTreeSet(set); openDay(); while (state.time < DAY_OPEN + 60) simStep(1.5); state.speed = 0; })()`);
const shots = [];
for (const t of types) {
  const [size, drop] = SHOT[t];
  await g.ev(`(() => { const L = world.lifts[0], T = LIFT_TYPES['${t}']; for (const o of guests) if (o.st === 'ride' && o.L === L) { o.st = 'walk'; o.chair = -1; o.L = null; }
    L.type = '${t}'; L.color = ${JSON.stringify(COLOR)}[liftTabOf('${t}')]; rebuildLift(L); L.riders = Array.from({ length: L.chairCount }, () => []); L.queue = []; L.phase = 0;
    window.__pose = window.__pose || carrierPose; window.__only = -1; carrierPose = (M, i, p, out) => { if (window.__only < 0) return window.__pose(M, i, p, out); if (i !== window.__only) { out.set(0, -9e3, 0); return 0; } if (M.type === 'tram') { liftPoint(M, M.upLen / 2, out); return Math.atan2(M.lay.dx, M.lay.dz); } return window.__pose(M, i, p, out); }; // just the one
    const q = new THREE.Vector3(), want = L.upLen * (T.tram ? 0.45 : ${t === 'carpet' ? 0.12 : 0.45}); let best = 0, near = 1e9;
    for (let i = 0; i < L.chairCount; i++) { const f = (L.phase + i * L.total / L.chairCount) % L.total; if (Math.abs(f - want) < near) { near = Math.abs(f - want); best = i; } }
    if (!T.tram) L.phase = (L.phase + want - (L.phase + best * L.total / L.chairCount) % L.total + L.total) % L.total;
    const folk = guests.slice(0, T.village ? 0 : T.tram ? 40 : Math.min(T.seats, 12)); folk.forEach((o, k) => { o.st = 'ride'; o.L = L; o.chair = best; o.seat = k; L.riders[best].push(o); });
    window.__only = '${t}' === 'carpet' ? -1 : best; carrierPose(L, best, (L.phase + best * L.total / L.chairCount) % L.total, q);
    const h = Math.atan2(L.lay.dx, L.lay.dz); camTween = null; glide = null; cam.az = cam.azGoal = ${/carpet|rope|platter|tbar/.test(t) ? 0.9 : 0.6};
    cam.target.set(q.x, q.y - ${drop}, q.z); cam.viewH = ${size}; cam.viewGoal = null; updateCamera(); updateChairs(); })()`);
  await g.wait(250); shots.push((await g.page.screenshot({ type: 'png' })).toString('base64'));
}
const strip = await g.page.evaluate(async ([list, S, V]) => { // shrink in halves, so thin arms don't break up
  const out = document.createElement('canvas'); out.width = S * list.length; out.height = V; const c = out.getContext('2d'); c.imageSmoothingQuality = 'high'; c.filter = 'brightness(1.07) saturate(1.1)';
  for (let i = 0; i < list.length; i++) { const im = new Image(); im.src = 'data:image/png;base64,' + list[i]; await im.decode(); c.drawImage(im, i * S, 0, S, V); }
  return out.toDataURL('image/webp', 0.82); }, [shots, S, V]);
if (g.errors.length) { console.error(g.errors); process.exit(1); }
const src = fs.readFileSync(FILE, 'utf8'), re = /url\(\/\*LIFTPICS\*\/data:[^)]*\)|(?<=\.bpick i\.lp \{ background-image: )url\([^)]*\)/;
if (!re.test(src)) throw new Error('no .lp picture rule in index.html');
fs.writeFileSync(FILE, src.replace(re, `url(${strip})`)); console.log(`${types.length} pictures, ${Math.round(strip.length / 1024)} KB`);
if (process.env.PICS) { fs.writeFileSync(process.env.PICS, Buffer.from(strip.split(',')[1], 'base64')); shots.forEach((q, i) => fs.writeFileSync(process.env.PICS.replace(/\.\w+$/, `-${types[i]}.png`), Buffer.from(q, 'base64'))); }
await b.close(); s.close(); process.exit(0);
