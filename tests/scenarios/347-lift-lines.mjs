// 4.88.0 Lift lines (Phil, Dec 23): place where guests wait for a lift, in one lane or back and forth, behind a rope,
// a mesh fence or nothing. A looks-only choice that saves with the lift; lifts without one keep the line they had.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);
  eq(await g.ev(`(() => { const L = world.lifts[0]; return [L.pen, L.lineG, 'line' in JSON.parse(JSON.stringify(serializeWorld())).lifts[0], distXZ(queueSlot(L, 0), L.a) < 1.5]; })()`), [null, null, false, true], 'nothing changes until it is asked for');

  // every kind of lift, every way round: the strip clears the station, nobody shares a spot, and the line starts near the lift
  const bad = await g.ev(`(() => { const L = world.lifts[0], was = L.type, out = [];
    for (const type of Object.keys(LIFT_TYPES)) { L.type = type; if (type === 'village') { if (canLine(L)) out.push('village'); continue; } rebuildLift(L);
      const [a, b] = lineArc(type);
      for (const shape of ['straight', 'lanes']) for (let i = 0; i <= 8; i++) { L.line = { ang: a + (b - a) * i / 8, shape, fence: i % 2 ? 'mesh' : 'rope', col: LIFT_COLORS[i % 8] }; dressLine(L);
        const s = Array.from({ length: 200 }, (_, k) => queueSlot(L, k)); let near = 9; for (let p = 0; p < 200; p++) for (let q = p + 1; q < 200; q++) near = Math.min(near, distXZ(s[p], s[q]));
        const step = Math.max(...s.slice(L.pen.w).map((q, k) => distXZ(q, s[k])));
        const first = distXZ(s[0], L.a); if (near < 0.2 || step > 1.6 || first > (type === 'tram' ? 6 : 5) || first < 0.7 || !L.lineG || !L.lineG.children.length || s.some((q) => !Number.isFinite(q.x))) out.push([type, shape, i, near, step, first].join(' ')); } }
    L.line = undefined; L.type = was; rebuildLift(L); return out; })()`);
  eq(bad, [], 'every line is laid out properly');

  // through the card: open it, turn it, pick a fence and a colour, and drag it on the map
  await g.ev(`select({ kind: 'lift', obj: world.lifts[0] })`); await g.click('[data-action=lineOpen]');
  assert(await g.ev(`state.tool === 'liftline' && !!lineGhost`), 'the tool shows where the line goes');
  await g.ev(`(() => { stopFollow(); camTween = null; const a = world.lifts[0].a; cam.target.set(a.x, heightAt(a.x, a.z), a.z); cam.viewH = 20; cam.viewGoal = null; updateCamera(); })()`);
  const [p, q] = await g.ev(`(() => { const L = world.lifts[0], P = lineDraft.info.P, h = L.lay.hlen, at = (x, z) => { const s = project(x, heightAt(x, z), z); return [s.x, s.y]; };
    return [at(P.x + P.f.x * 2, P.z + P.f.z * 2), at(L.a.x - L.lay.dx / h * 4, L.a.z - L.lay.dz / h * 4)]; })()`);
  const cam0 = await g.ev(`[cam.target.x, cam.target.z]`);
  await g.page.mouse.move(...p); await g.page.mouse.down(); await g.page.mouse.move((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); await g.page.mouse.move(...q); await g.page.mouse.up();
  const ang = await g.ev(`lineDraft.line.ang`);
  assert(Math.abs(ang - Math.PI / 2) < 0.15, `dragged round behind the lift (${ang})`);
  eq(await g.ev(`[cam.target.x, cam.target.z]`), cam0, 'and the map stayed put');
  await g.click('[data-action=lineShape][data-v=lanes]'); await g.click('[data-action=lineFence][data-v=mesh]'); await g.click('[data-action=lineCol]:nth-child(4)');
  // something in the way
  eq(await g.ev(`(() => { const d = lineDraft, P = d.info.P, B = { ...world.buildings[0], x: P.x + P.f.x * 2, z: P.z + P.f.z * 2 }; world.buildings.push(B); const n = lineInfo(d.L, d.line).problems.length; world.buildings.pop(); return n > 0; })()`), true, 'a building in the way stops it');
  await g.ev(`(() => { const s = lineInfo(lineDraft.L, lineDraft.line).treeSet; if (s.size) clearTreeSet(s); showLineGhost(); renderSheet(); })()`);
  eq(await g.ev(`lineDraft.info.problems`), [], 'this spot is free');
  await g.click('[data-action=lineSave]');
  const L1 = await g.ev(`(() => { const L = world.lifts[0]; return [L.line.shape, L.line.fence, L.line.col === LIFT_COLORS[3], !!L.lineG, lineGhost, state.tool, state.cash]; })()`);
  eq(L1, ['lanes', 'mesh', true, true, null, 'explore', 5e7], 'set up, for free');

  await g.ev(`undoLast()`); eq(await g.ev(`[!!world.lifts[0].line, !!world.lifts[0].lineG]`), [false, false], 'undo takes it away');
  await g.ev(`(() => { const L = world.lifts[0]; L.line = { ang: Math.PI / 2, shape: 'lanes', fence: 'mesh', col: LIFT_COLORS[3] }; dressLine(L); })()`);

  // saved, and a damaged one still loads
  eq(await g.ev(`serializeWorld().lifts[0].line`), await g.ev(`world.lifts[0].line`), 'it saves with the lift');
  eq(await g.ev(`(() => { const L = world.lifts[0], keep = L.line, out = [{ ang: 'x', shape: '__proto__', fence: 'toString', col: 'red' }, 7, { ang: 99 }].map((l) => { L.line = l; dressLine(L); return L.line ? [L.line.shape, L.line.fence, L.line.ang <= Math.PI + 0.86] : null; }); L.line = keep; dressLine(L); return out; })()`),
    [['straight', 'rope', true], null, ['straight', 'rope', true]], 'nonsense falls back to a plain rope');

  // a day: guests stand inside it and ride; changing it mid-day leaves riders alone; upgrading keeps it
  const day = await g.ev(`(() => { openDay(); let inside = 0, all = 0; const L = world.lifts[0];
    for (let n = 0; n < 60000 && state.time < 11 * 60; n++) { simStep(1.5); if (n % 50) continue; for (const q of L.queue) { all++; const P = L.pen, x = q.x - P.x, z = q.z - P.z; if (Math.abs(x * P.n.x + z * P.n.z) < P.hw && x * P.f.x + z * P.f.z > 0) inside++; } }
    const on = liftRiding(L), rides = today.liftRiders[L.id]; L.line = { ...L.line, fence: 'rope' }; dressLine(L); return { inside: inside / all, all, on, still: liftRiding(L), rides }; })()`);
  console.log('    day', JSON.stringify(day));
  assert(day.all > 50 && day.inside > 0.8 && day.rides > 100 && day.on > 0 && day.still === day.on, `guests wait inside it (${JSON.stringify(day)})`);
  await g.ev(`(() => { const L = world.lifts[0]; L.type = 'gondola'; rebuildLift(L); })()`);
  assert(await g.ev(`Math.abs(world.lifts[0].line.ang) <= 0.7 && !!world.lifts[0].lineG`), 'as a gondola, its line moves onto the snow ramp');
  eq(g.errors, [], 'no errors');
  await g.page.close();
}
