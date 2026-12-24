// 4.90.0 A lighter view of big resorts: less is drawn and worked out, and nothing looks or plays differently.
// Each shortcut is checked against the long way round.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter);

  // chairs: hidden from afar (also on a lift just built there), hidden off the screen, and in the right place once back on it
  const ch = await g.ev(`(() => { requestAnimationFrame = () => 0; camTween = null; cam.viewGoal = null; const L = world.lifts[0], mid = { x: (L.a.x + L.b.x) / 2, z: (L.a.z + L.b.z) / 2 };
    const look = (x, z, h) => { cam.target.x = x; cam.target.z = z; cam.viewH = h; updateCamera(); updateChairs(); };
    look(mid.x, mid.z, 200); rebuildLift(L); const farNew = L.chairs.visible;
    look(mid.x, mid.z, 60); const near = L.chairs.visible, was = L.chairs.instanceMatrix.array.slice();
    look(mid.x + 90, mid.z, 20); const off = L.chairs.visible; L.phase += 0.37; updateChairs(); const still = L.chairs.instanceMatrix.array.every((v, i) => v === was[i]);
    look(mid.x, mid.z, 60); const M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3(); let gap = 0;
    for (let i = 0; i < L.chairs.count; i++) { L.chairs.getMatrixAt(i, M); carrierPose(L, i, (L.phase + i * L.total / L.chairs.count) % L.total, q); p.setFromMatrixPosition(M); gap = Math.max(gap, p.distanceTo(q)); }
    look(mid.x + 90, mid.z, 20); figAll = true; updateChairs(); const photo = L.chairs.visible; figAll = false; updateChairs();
    return { farNew, near, off, still, back: L.chairs.visible, gap, photo }; })()`);
  eq([ch.farNew, ch.near, ch.off, ch.still, ch.photo], [false, true, false, true, true], 'chairs: far, near, off the screen, left alone there, in a photo');
  assert(ch.gap < 0.001, `chairs are where the lift has got to once it's back in view (${ch.gap})`);

  // an object that hasn't moved isn't worked out again; one that has moves at once, and so does what hangs on it
  const mv = await g.ev(`(() => { const a = new THREE.Group(), b = new THREE.Group(); a.add(b); scene.add(a); b.position.x = 1; scene.updateMatrixWorld(); a.position.x = 5; scene.updateMatrixWorld(); const one = b.matrixWorld.elements[12];
    a.rotation.y = Math.PI; scene.updateMatrixWorld(); const two = b.matrixWorld.elements[12]; b.scale.x = 2; scene.updateMatrixWorld(); const three = b.matrixWorld.elements[0];
    const c = new THREE.Group(); c.position.x = 3; c.updateMatrix(); const d = new THREE.Group(); d.position.x = 10; scene.add(d); scene.updateMatrixWorld(); d.add(c); scene.updateMatrixWorld(); const four = c.matrixWorld.elements[12]; scene.remove(a, d);
    return [one, two, three, four].map((v) => Math.round(v * 1000) / 1000); })()`);
  eq(mv, [6, 4, -2, 13], 'moving, turning, stretching and joining all show');

  // building shapes, land distances and the snow under trails come out exactly as the long way
  const same = await g.ev(`(() => { const M = new THREE.Matrix4().makeRotationY(0.7).setPosition(3, 1, -2), out = {};
    const long = (geo) => { const c = geo.clone().applyMatrix4(M); return c.index ? c.toNonIndexed() : c; };
    out.geo = [bx(1.3, 0.4, 2.2), new THREE.CylinderGeometry(0.3, 0.5, 2, 9), gablePrism(2, 1, 3)].every((geo) => { const p = placedGeo(geo, M), q = long(geo); return ['position', 'normal', 'uv'].every((k) => p.attributes[k].array.length === q.attributes[k].array.length && p.attributes[k].array.every((v, i) => v === q.attributes[k].array[i])); });
    const box = new THREE.BoxGeometry(1.3, 0.4, 2.2).attributes, mine = bx(1.3, 0.4, 2.2).attributes; out.box = box.position.array.every((v, i) => v === mine.position.array[i]) && box.normal.array.every((v, i) => v === mine.normal.array[i]);
    const want = new Set(); for (const T of realTrails()) for (const p of T.samples) { const r = sampleHW(T, p) + 1.5; for (let z = Math.floor(p.z - r); z <= Math.ceil(p.z + r); z++) for (let x = Math.floor(p.x - r); x <= Math.ceil(p.x + r); x++) if ((x - p.x) ** 2 + (z - p.z) ** 2 <= r * r) want.add(cellKey(x, z)); }
    out.cells = [...fenceTrailCells()].join() === [...want].join();
    out.len = realTrails().every((t) => { const L = world.lifts[0], run = [[t.id, 0]]; return runLen(run, L) === runPts(run, L).len; });
    const line = [[0, 0], [0.3, 0.2], [0.35, 0.6], [0.9, 0.9]]; out.poly = true;
    for (let i = 0; i < 400; i++) { const u = (i % 20) / 19, v = Math.floor(i / 20) / 19; let b = Infinity; for (let k = 0; k < 3; k++) { const [ax, ay] = line[k], dx = line[k + 1][0] - ax, dy = line[k + 1][1] - ay, t = Math.min(1, Math.max(0, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy))); b = Math.min(b, Math.hypot(u - (ax + dx * t), v - (ay + dy * t))); } if (distPoly(u, v, line)[0] !== b) out.poly = false; }
    return out; })()`);
  eq(same, { geo: true, box: true, cells: true, len: true, poly: true }, 'every shortcut gives the same answer');

  // opening a save draws the trails, their lights and the map board once, at the end, and all of it is there
  const ld = await g.ev(`(() => { for (const t of realTrails()) t.lit = true; computeNetwork(); const see = () => ({ v: realTrails().map((t) => t.mesh.geometry.attributes.position.count).join(), c: realTrails().map((t) => t.mesh.geometry.attributes.color.array.reduce((a, b) => a + b, 0).toFixed(3)).join(), lamps: lampSpots.length, pools: litPools.children.length });
    const a = see(); applySave(JSON.parse(JSON.stringify(saveData(true)))); afterLoad(); return { a, b: see(), off: layingOut }; })()`);
  eq(ld.b, ld.a, 'trails and lights after a load are as they were');
  assert(ld.a.lamps > 5 && !ld.off, `lit trails have their lamps (${ld.a.lamps})`);

  // a building's joined parts are left out only while a frame is drawn: straight after, everything is back in the scene
  const bt = await g.ev(`(() => { cam.target.x = 10; cam.target.z = 20; cam.viewH = 60; updateCamera(); for (let i = 0; i < 12; i++) batchesTick(); const kids = () => [bldGroup, ...world.buildings.map((B) => B.group), ...world.lifts.map((L) => L.group)].map((o) => o.children.length).join();
    const a = kids(), real = renderer.render; let during = ''; renderer.render = function (...v) { during = kids(); return real.apply(this, v); }; drawScene(camera); renderer.render = real; return { a, during, b: kids() }; })()`);
  eq(bt.b, bt.a, 'everything is back in the scene after a frame');
  assert(bt.during !== bt.a, 'joined parts are left out while it is drawn');
  eq(g.errors, [], 'page errors');
  return `${ld.a.lamps} lamps, chairs within ${ch.gap.toFixed(5)}`;
}
