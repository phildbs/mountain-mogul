// New chairs and cabins (5.0): every type has a detailed and a plain model with real numbers, a seat for each rider and no
// wider than its station leaves room for; close up only those on the screen are drawn; colours, bubbles and night lights.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(200);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);
  const m = await g.ev(`Object.keys(LIFT_TYPES).filter((t) => !isDrag(t)).map((type) => { const out = { type };
    for (const near of [true, false]) { const q = carrierGeo({ type, color: 0xdf562c, bubble: true }, near); q.computeBoundingBox(); const b = q.boundingBox, a = q.attributes; out[near ? 'n' : 'f'] = { tri: a.position.count / 3, ok: ['position', 'normal', 'color'].every((k) => a[k].count === a.position.count && a[k].array.every(Number.isFinite)), w: b.max.x - b.min.x, lo: b.min.y, hi: b.max.y }; }
    const T = LIFT_TYPES[type]; out.want = T.cabin ? 0 : T.seats * SEAT_W; out.drop = T.tram ? 1.66 : type === 'tri' ? 1.42 : T.cabin ? CABIN_DROP : CHAIR_DROP; return out; })`);
  for (const t of m) {
    assert(t.n.ok && t.f.ok && t.n.tri < 3200 && (['tram', 'tri'].includes(t.type) || t.f.tri < 220), `${t.type}: sound models of a sensible size: ${JSON.stringify(t)}`);
    assert(t.n.hi < 0.2 && t.n.lo > -t.drop - 0.12 && t.n.w >= t.want && (!t.want || t.n.w < t.want + 0.13), `${t.type}: hangs and fits as before: ${JSON.stringify(t)}`);
  }
  eq(await g.ev(`carrierGeo({ type: 'quad', color: 1 }, true) === carrierGeo({ type: 'quad', color: 1 }, true) && carrierGeo({ type: 'quad', color: 1 }, true) !== carrierGeo({ type: 'quad', color: 2 }, true)`), true, 'lifts of a kind and colour share a model');
  // zoomed in, only what's on the screen is drawn, where it should be; zoomed out, all of them, plainly
  const d = await g.ev(`(() => { const L = world.lifts[0], M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3(), at = (v) => { camTween = null; glide = null; const m = midAt(L.a, L.b, 0.4); cam.target.set(m.x, heightAt(m.x, m.z), m.z); cam.viewH = v; cam.viewGoal = null; updateCamera(); updateChairs(); };
    const full = () => { let bad = 0; for (let i = 0; i < L.chairCount; i++) { carrierPose(L, i, ((L.phase + i * L.total / L.chairCount) % L.total + L.total) % L.total, q); const A = L.chairs.userData.at; if (Math.hypot(A[i * 16 + 12] - q.x, A[i * 16 + 14] - q.z) > 0.01) bad++; } return bad; };
    at(12); const near = L.chairs.count, g1 = L.chairs.geometry; L.phase += 0.4; updateChairs(); const bad = full(); let off = 0; for (let i = 0; i < L.chairs.count; i++) { L.chairs.getMatrixAt(i, M); p.setFromMatrixPosition(M); if (!onScreen(p.x, p.y - 0.4, p.z, 1.5)) off++; }
    at(60); return { near, all: L.chairs.count, of: L.chairCount, swap: g1 !== L.chairs.geometry, bad: bad + full(), off }; })()`);
  assert(d.near > 0 && d.near < d.of && d.all === d.of && d.swap && !d.bad && !d.off, `close up, only chairs in view are drawn: ${JSON.stringify(d)}`);
  // recoloured while it's off the screen, then looked at: the model still suits the view
  eq(await g.ev(`(() => { const L = world.lifts[0], was = L.color, m = midAt(L.a, L.b, 0.4), at = (x, v) => { camTween = null; glide = null; cam.target.set(x, 0, m.z); cam.viewH = v; cam.viewGoal = null; updateCamera(); updateChairs(); };
    at(m.x, 12); at(m.x, 60); L.chairs.visible = false; cam.viewH = 12; setLiftColor(L, LIFT_COLORS.find((c) => c !== was)); at(m.x, 60); const far = L.chairs.geometry === carrierGeo(L, false); at(m.x, 12); const near = L.chairs.geometry === carrierGeo(L, true); setLiftColor(L, was); return [far, near]; })()`), [true, true], 'a recoloured lift keeps to the right model');
  // a new colour, a bubble, a gondola's lights, and leaving one lift alone when another with the same model is changed
  const c = await g.ev(`(() => { const L = world.lifts[0], was = L.chairs.geometry; setLiftColor(L, LIFT_COLORS.find((c) => c !== L.color)); const recolored = L.chairs.geometry !== was;
    L.type = 'eight'; L.bubble = true; rebuildLift(L); updateChairs(); const cover = !!L.cover; L.type = 'gondola'; L.bubble = undefined; rebuildLift(L); computeNetwork(); openDay(); while (state.time < 600) simStep(1.5); updateChairs(); const day = L.cabinGlow.visible;
    L.chairs.visible = true; state.time = EVENING[0] + 40; cabinLights(L); const dusk = L.cabinGlow.visible; L.type = 'quad'; rebuildLift(L); return { recolored, cover, day, dusk, gone: !L.cabinGlow, shared: SHARED_GEOS().includes(L.chairs.geometry) }; })()`);
  eq(c, { recolored: true, cover: true, day: false, dusk: true, gone: true, shared: true }, 'colours, bubbles and lights');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `${m.map((t) => `${t.type} ${t.n.tri}/${t.f.tri}`).join(', ')}; ${d.near} of ${d.of} chairs drawn close up`;
}
