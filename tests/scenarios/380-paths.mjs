// Paths (Dec 30): wide and narrow ways for cross-country skis, snowshoes and hikers, drawn point by point under Trails.
// They climb and drop, close into loops, join each other, go over ski trails and (on footbridges) the creek, and need a
// way in: base ground, a lift's top or another path. Only drawing, changing, selling and saving them so far.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const HELP = `window.__P = { ev: (pts, type, self) => evalPath(pts.map(([x, z]) => ({ x, z })), type, self), has: (v, re) => v.problems.some((p) => re.test(p)),
  lay: (pts, type) => { let C = pts.map(([x, z]) => ({ x, z })), v = evalPath(C, type); if (v.problems.length) { const r = gentlerPath(C, type); if (r) v = r.v; } if (v.problems.length) throw new Error('path: ' + v.problems); const b = commitBuilding(v, type, v.x, v.z, 0); state.cash -= v.cost; computeNetwork(); syncLabels(); return b; },
  sum: () => { let a = 0; for (let k = 0; k < NV * NV; k++) a += HT[k] * (k % 97 + 1); return a; } }; 0`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(HELP);
  await g.ev(`state.cash = 2e7`);

  // under Trails, a point at a time, and the last tap on the first point closes the loop
  const drawn = await g.ev(`(() => { setTool('trail'); renderSheet(); $('sheet').querySelector('[data-action=transitPick][data-v=pathw]').click(); const t0 = $('sheet').innerText;
    for (const [x, z] of [[-40, 62], [-52, 58], [-50, 68]]) pathTap({ x, z }); const n = draft.chain.length; pathTap({ x: -40.4, z: 62.3 });
    const loop = isLoop(draft.chain), info = draft.info, t1 = $('sheet').innerText; pathTap({ x: -30, z: 60 }); const same = draft.chain.length;
    draftUndo(); const open = !isLoop(draft.chain) && draft.chain.length; $('sheet').querySelector('[data-action=pathKind][data-v=pathn]').click(); const kind = [draft.btype, draft.chain.length, draft.info.type];
    leaveDraft(() => setTool('explore')); const asks = !$('crisis').hidden && /Build this path/i.test($('crisis').innerText); $('crNo').click(); 
    return { start: /where it starts: on base ground/.test(t0), n, loop, ok: info.problems, closed: /The loop is closed/.test(t1), same, open, kind, asks, left: state.tool }; })()`);
  eq(drawn, { start: true, n: 3, loop: true, ok: [], closed: true, same: 4, open: 3, kind: ['pathn', 3, 'pathn'], asks: true, left: 'explore' }, 'Trails › Path: drawn point by point, closed into a loop, width changed on the way, and it asks before throwing it away');

  // the rules
  const rules = await g.ev(`(() => { const P = __P, L = world.lifts[0], t = world.trails[0], mid = t.samples[60], q = t.samples[100], lot = lotRects()[0], B = world.buildings[0], M = { x: L.b.x, z: L.b.z };
    let deep = null; for (let z = 4; z > -40 && !deep; z -= 2) for (let x = -60; x < -20 && !deep; x += 2) if (!isBase({ x, z }) && !skiAt(x, z, 4) && inProperty(x, z)) deep = [x, z];
    return { cut: P.has(P.ev([deep, [deep[0] + 6, deep[1]]], 'pathn'), /can’t get to it/), steep: P.has(P.ev([[-20, 50], [-20, 30], [-20, 12]], 'pathw'), /wide path can climb up to 12%/),
      along: P.has(P.ev(t.samples.filter((s, i) => i > 20 && i < 130 && i % 18 === 0).map((s) => [s.x, s.z]), 'pathn'), new RegExp('runs along ' + t.name)),
      hit: P.has(P.ev([[B.x - 8, B.z], [B.x + 8, B.z]], 'pathn'), /runs into /), lot: P.has(P.ev([[lot.cx - 14, lot.cz], [lot.cx + 14, lot.cz]], 'pathw'), /parking lot/), stn: P.has(P.ev([[L.a.x - 6, L.a.z], [L.a.x + 6, L.a.z]], 'pathn'), /station of/),
      short: P.has(P.ev([[-40, 62], [-44, 62]], 'pathw'), /Too short/), out: P.has(P.ev([[-90, 60], [-110, 60]], 'pathn'), /outside your property/) }; })()`);
  eq(rules, { cut: true, steep: true, along: true, hit: true, lot: true, stn: true, short: true, out: true }, 'it needs a way in, a gentle climb, and room');

  // a wide loop over the creek: footbridges by themselves, a leveled bed, judged before as it turns out after
  const loop = await g.ev(`(() => { const P = __P, h0 = P.sum(), cash = state.cash; undoStack.length = 0;
    const C = [[8, 54], [36, 47], [46, 30], [66, 24], [68, 44], [42, 60], [8, 54]].map(([x, z]) => ({ x, z })), r = gentlerPath(C, 'pathw'), same = P.sum() === h0;
    setTool('bld'); draft.btype = 'pathw'; draft.chain = r.C; draft.bpos = { ...r.C[0] }; const v = evalPath(r.C, 'pathw'); buildDraft(); const B = allPaths()[0]; if (!B) throw new Error('not built: ' + JSON.stringify([v.problems, draft.info && draft.info.problems, r.C.length, v.cost, state.cash])); const T = pathTrack(B), spans = bridgeSpans(T.S);
    const worst = Math.max(...spans.map(([a, b]) => Math.max(...T.S.slice(a, b + 1).map((s) => distToSeg(s, T.S[a], T.S[b])))));
    return { same, loop: T.loop, bridges: spans.length, bridgeCost: v.bridgeCost, straight: worst < 0.05, paid: cash - state.cash === v.cost && B.spent === v.cost, grading: v.grading > 0 && P.sum() !== h0, steep: T.an.bad.size, asJudged: Math.abs(T.an.max - v.an.max) < 0.002, reach: pathNet().get(B.id).reach, box: boxOf(B).x0 > 1000 }; })()`);
  eq(loop, { same: true, loop: true, bridges: 2, bridgeCost: 24000, straight: true, paid: true, grading: true, steep: 0, asJudged: true, reach: true, box: true }, 'a loop over the creek and back, with two straight footbridges');
  const undone = await g.ev(`(() => { setTool('explore'); const c1 = state.cash, n = allPaths().length; undoLast(); return { n, after: allPaths().length, back: state.cash > c1 }; })()`);
  eq(undone, { n: 1, after: 0, back: true }, 'undo takes it back, and the money');

  // crossing a ski trail: allowed, and the trail's own ground stays as it was
  const cross = await g.ev(`(() => { const P = __P, t = world.trails[0], ys = () => t.samples.map((s) => trueY(s.x, s.z)), y0 = ys(); window.__W = P.lay([[32, 38], [22, 34], [13, 34]], 'pathn').id; let W = null;
    const B = world.buildings.find((b) => b.id === __W), X = pathCrossings(pathTrack(B).S); return { X: X.length > 0 && !X.some((x) => x.along), names: /Crosses /.test(pathSheet(B)), y: ys().every((y, i) => Math.abs(y - y0[i]) < 1e-6) }; })()`);
  eq(cross, { X: true, names: true, y: true }, 'it may cross a ski trail, which keeps its snow and shape');

  // no SLOW banners come with a crossing: they're decor, which can stand on a ski trail, faces up it and is skied around
  const slow = await g.ev(`(() => { const t = world.trails[0], q = t.samples[70], u = t.samples[66], d = t.samples[74], L = distXZ(u, d); state.phase = 'closed'; pickBuilding('slow'); const tile = DECOR_SECS.some((s) => s[1].includes('slow')); draftTap({ x: q.x, z: q.z, y: q.y }); recomputeBldDraft(); const v = draft.info.problems, a = draft.rot * Math.PI / 2, up = (Math.sin(a) * (u.x - d.x) + Math.cos(a) * (u.z - d.z)) / L; buildDraft(); setTool('explore');
    const B = world.buildings.find((b) => b.type === 'slow'), sg = slowSigns().get(t.id)[0], hw = trailHW(t); let near = 9, jump = 0;
    for (let k = 0; k < 60; k++) { const g0 = { lane: k / 30 - 1, ta: 0.1, tf: 0.4, ph: k }; let last = null; for (let s = sg.s - 6; s <= sg.s + 6; s += 0.1) { g0.s = s; const off = aroundSlow([sg], g0, clamp(g0.lane + Math.sin(s * g0.tf + g0.ph) * g0.ta * 2.2, -0.8, 0.8) * hw, hw); if (Math.abs(s - sg.s) < 0.3) near = Math.min(near, Math.abs(off - sg.lat)); if (last != null) jump = Math.max(jump, Math.abs(off - last)); last = off; } }
    const tr = evalTrail(t.pts, t.width).an.problems.some((p) => /Slow sign/.test(p)); removeBuilding(B); computeNetwork();
    return { auto: typeof modelSlow === 'function' && !/SLOW/.test(pathVisual.toString()), tile, v, up: up > 0.95, near: near > 0.6, smooth: jump < 0.25, blocks: tr, gone: slowSigns() }; })()`);
  eq(slow, { auto: true, tile: true, v: [], up: true, near: true, smooth: true, blocks: false, gone: null }, 'a Slow sign is decor to place on a ski trail');

  // joining: a branch into the woods is reached over the path it starts from, and cut off when that goes
  const joins = await g.ev(`(() => { const P = __P, A = P.lay([[-30, 50], [-50, 46], [-60, 34], [-62, 24]], 'pathw'), S = pathTrack(A).S, e = S[S.length - 1], end = pathSnap({ x: e.x + 0.8, z: e.z - 0.6 }, 2), on = distXZ(end, e) < 1;
    const C = P.lay([[end.x, end.z], [e.x - 4, e.z - 9], [e.x + 3, e.z - 18]], 'pathn'), N = pathNet().get(C.id); return { woods: !isBase(e), on, a: [N.joins.has(A), N.base, N.reach], back: pathNet().get(A.id).joins.has(C) }; })()`);
  eq(joins, { woods: true, on: true, a: [true, false, true], back: true }, 'a tap near a path lands on it, and a branch joins it');
  const list = await g.ev(`(() => { openManage('trails'); $('sheet').querySelector('[data-action=trailKind][data-v=path]').click(); const t = $('sheet').innerText, tab = /PATHS/i.test($('sheet').querySelector('h3').textContent), n = $('sheet').querySelectorAll('.lrow').length; $('sheet').querySelector('[data-action=trailKind][data-v=ski]').click(); return { tab, n, joins: /Joins /.test(t), ski: $('sheet').querySelectorAll('.lrow').length >= 2 }; })()`);
  eq(list, { tab: true, n: 3, joins: true, ski: true }, 'the Trails list has a Paths tab');

  // nothing else is built on one, and it can be picked anywhere along it
  const guard = await g.ev(`(() => { const A = allPaths().find((b) => b.type === 'pathw'), S = pathTrack(A).S, m = S[S.length >> 1], has = (l) => l.some((p) => p.includes(A.name));
    const b = evalBuilding('restroom', m.x, m.z, 0), l = evalLift({ x: m.x, z: m.z }, { x: m.x, z: m.z - 40 }, 'double'); const pick = pickFeature({ x: m.x, z: m.z, y: heightAt(m.x, m.z) }); let trees = 0; for (const s of S) treesInBrush(s, 0.6, () => trees++);
    return { bld: has(b.problems), lift: has(l.problems), pick: pick && pick.obj === A, pond: /too close to/.test(pondCellProblem(m.x, m.z) || '') || !!pondCellProblem(m.x, m.z), trees }; })()`);
  eq(guard, { bld: true, lift: true, pick: true, pond: true, trees: 0 }, 'buildings, stations and ponds keep off a path');

  // changing a route pays only for what's new; so does nothing at all when nothing moved
  const edit = await g.ev(`(() => { const A = allPaths().find((b) => b.type === 'pathw'), len0 = pathTrack(A).L; startPathEdit(A); const same = !pathMoved(A) && draft.info.cost, hid = !A.group.visible, dots = document.querySelectorAll('#handles .handle').length || handleLayer.children.length;
    const n = draft.chain.length - 1, e = { ...draft.chain[n] }; for (const [dx, dz] of [[-6, 2], [6, 2], [-6, -2], [6, -2], [-5, 5], [5, 5], [0, -5]]) { draft.chain[n] = { x: e.x + dx, z: e.z + dz }; recomputeBldDraft(); if (!draft.info.problems.length && draft.info.build) break; } const v = draft.info, full = evalPath(draft.chain, 'pathw').build, cash = state.cash; buildDraft();
    return { same, hid, dots: dots >= 5, ok: v.problems, part: v.build > 0 && v.build < full * 0.5, paid: cash - state.cash === v.cost, len: Math.abs(pathTrack(A).L - len0) > 1, shown: A.group.visible, sel: selected && selected.obj === A, tool: state.tool }; })()`);
  eq(edit, { same: 0, hid: true, dots: true, ok: [], part: true, paid: true, len: true, shown: true, sel: true, tool: 'explore' }, 'a changed route pays only for its new stretch');
  const quit = await g.ev(`(() => { const A = allPaths()[0], p = JSON.stringify([A.pts, A.type]); startPathEdit(A); draft.chain[1].x += 3; setTool('explore'); return A.group.visible && JSON.stringify([A.pts, A.type]) === p; })()`);
  eq(quit, true, 'leaving without saving keeps it as it was');

  // it looks right for the season, and follows the ground when that changes
  const looks = await g.ev(`(() => { const A = allPaths()[0], maps = () => A.group.children.map((m) => m.material.map).filter(Boolean), win = maps().includes(pathMat().tracks.map) || maps().includes(pathMat().trod.map); enterSummer(); const sum = maps().includes(pathMat().gravel.map) || maps().includes(pathMat().dirt.map);
    const S = pathTrack(A).S, s = S[S.length >> 1], g0 = A.group; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) HT[(Math.round(s.z) + HALF + j) * NV + Math.round(s.x) + HALF + i] += 0.5; terrainRev++; { const i = Math.round(s.x) + HALF, j = Math.round(s.z) + HALF; refreshOnTerrain(i - 3, j - 3, i + 3, j + 3); };
    return { win, sum, moved: A.group !== g0 && Math.abs(pathTrack(A).S[S.length >> 1].y - s.y - 0.5) < 0.05 }; })()`);
  eq(looks, { win: true, sum: true, moved: true }, 'tracks in winter, dirt or gravel in summer, always on the ground');

  // saved and loaded; costs its upkeep, needs no crew; sold for a quarter
  const saved = await g.ev(`(() => { const f = () => allPaths().map((B) => [B.id, B.type, B.name, JSON.stringify(B.pts), pathTrack(B).L, pathNet().get(B.id).reach, B.spent]); const a = JSON.stringify(f()), old = allPaths()[0]; applySave(JSON.parse(JSON.stringify(saveData(true)))); const B = allPaths()[0];
    return { fresh: B !== old, same: JSON.stringify(f()) === a, n: allPaths().length, up: bspec(B).upkeep > 0, crew: bldStaff(B, 'open') }; })()`);
  eq(saved, { fresh: true, same: true, n: 3, up: true, crew: 0 }, 'paths survive a save');
  const sold = await g.ev(`(() => { state.phase = 'closed'; const A = allPaths().find((b) => b.type === 'pathw'), c = state.cash, q = Math.round(A.spent * 0.25), C = [...pathNet().get(A.id).joins][0]; select({ kind: 'bld', obj: A }); sheetAct({ dataset: { action: 'removeYes' } }); return { cash: state.cash - c === q, left: allPaths().length, cut: C && pathNet().get(C.id).reach }; })()`);
  eq(sold, { cash: true, left: 2, cut: false }, 'sold for a quarter, and the branch it led to is cut off');

  // while the resort is open it becomes a blueprint, built overnight
  const bp = await g.ev(`(() => { state.summer = false; state.sum = null; state.day = 40; for (let k = 0; k < NV * NV; k++) NS[k] = 50; refreshSnowState(todayWx()); openDay(); setTool('bld'); draft.btype = 'pathw'; draft.chain = [{ x: -30, z: 50 }, { x: -50, z: 46 }, { x: -62, z: 50 }]; draft.bpos = { ...draft.chain[0] }; recomputeBldDraft();
    const ok = draft.info.problems; buildDraft(); setTool('explore'); const n = world.plans.length, p = world.plans[n - 1]; saveData(true); state.phase = 'closed'; const made = buildPlan(p); return { ok, n, type: p.type, made: made === true || !!made, paths: allPaths().length }; })()`);
  eq(bp, { ok: [], n: 1, type: 'pathw', made: true, paths: 3 }, 'a path drawn while open is built overnight');
  eq(g.errors, [], 'no page errors');

  // on a full resort of 26 lifts there's still a way through, and drawing stays quick
  const b = await openGame(browser, url);
  const big = JSON.parse((await import('node:fs')).readFileSync(new URL('../fixtures/big-resort.json', import.meta.url), 'utf8'));
  await b.page.evaluate((s) => { window.__s = s; }, big);
  const full = await b.ev(`(() => { applySave(window.__s); afterLoad(); state.phase = 'closed'; state.cash = 5e7; let made = 0, x = 0, slow = 0, tried = 0; const t0 = performance.now();
    for (let z = 74; z > 20 && made < 6; z -= 6) for (let x0 = -80; x0 < 80 && made < 6; x0 += 16) { const a = { x: x0, z }, c = { x: x0 + 13, z: z - 9 }; if (!isBase(a) || !inProperty(c.x, c.z)) continue; tried++;
      const t = performance.now(); let C = [a, c], v = evalPath(C, 'pathw'); slow = Math.max(slow, performance.now() - t); if (v.problems.length) { const r = gentlerPath(C, 'pathw'); if (r) v = r.v; } if (!v.problems.length) { commitBuilding(v, 'pathw', v.x, v.z, 0); computeNetwork(); made++; x += v.X.length; } }
    return { made, x, tried, slow: Math.round(slow), ms: Math.round(performance.now() - t0), lifts: world.lifts.length }; })()`);
  console.log(`    26-lift resort: ${JSON.stringify(full)}`);
  assert(full.made >= 6 && full.lifts >= 26 && full.slow < 400, `paths fit on a full resort (${JSON.stringify(full)})`);
  eq(b.errors, [], 'no page errors on the full resort');
}
