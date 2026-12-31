// 5.12.0 Station styles, and level ground for stations (Coldbird's forum thread 84: steepness). Every style on every lift,
// with mid-stations and turns, saved and copied to new lifts; a station on a slope gets a level bench, priced beforehand
// and undone with the lift; neighbours keep their ground; a cable can't climb a cliff; old lifts can be leveled later.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(200);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 9e7`);
  // every style draws every lift, straight, with a mid-station and turning at one; none leaves a NaN or strays far from the station
  const drew = await g.ev(`(() => { const L = world.lifts[0], was = L.type, out = { n: 0, bad: [] }, h = L.lay.hlen, p = midAt(L.a, L.b, 0.5), turn = midFit(L.a, L.b, { s: 0.5, x: p.x + L.lay.dz / h * 7, z: p.z - L.lay.dx / h * 7 });
    for (const type of Object.keys(LIFT_TYPES)) for (const look of Object.keys(LIFT_LOOKS)) for (const mid of canMid(type) ? [undefined, { s: 0.5 }, turn] : [undefined]) {
      const o = { a: L.a, b: L.b, type, mid, look, color: 0x2a6fd9 }, g = buildLiftVisual(o, liftLayout(L.a, L.b, type, mid), false); out.n++;
      const box = new THREE.Box3().setFromObject(g); if (![box.min.x, box.max.y, box.max.z].every(Number.isFinite) || box.min.x < Math.min(L.a.x, L.b.x, turn.x) - 9 || box.max.x > Math.max(L.a.x, L.b.x, turn.x) + 9) out.bad.push([type, look, !!mid]); disposeGroup(g); }
    return out; })()`);
  eq(drew.bad, [], 'every station draws where it should'); assert(drew.n > 90, `drew ${drew.n}`);
  // the card: pick one, while guests are riding, then use it everywhere; a color change leaves the style's own materials alone
  await g.ev(`(() => { const L = world.lifts[0]; L.type = 'hsq'; rebuildLift(L); computeNetwork(); openDay(); while (state.time < DAY_OPEN + 60) simStep(1.5); select({ kind: 'lift', obj: L }); })()`);
  const on = await g.ev(`(() => { const L = world.lifts[0], n = L.riders.flat().length, c = L.chairs, q = L.queue.length; document.querySelector('[data-action="liftLook"][data-v="scandi"]').click(); return { n, same: L.chairs === c && L.riders.flat().length === n && L.queue.length === q, look: L.look, pressed: document.querySelector('[data-action="liftLook"][aria-pressed="true"]').dataset.v, kids: L.group.children.filter((o) => o.isLineSegments).length }; })()`);
  assert(on.n > 0 && on.same && on.look === 'scandi' && on.pressed === 'scandi' && on.kids === 1, `restyled with guests aboard: ${JSON.stringify(on)}`);
  await g.ev(`setLiftColor(world.lifts[0], LIFT_COLORS[3])`);
  assert(await g.ev(`world.lifts[0].group.children.some((o) => o.material === accentMat(LIFT_COLORS[3])) && world.lifts[0].group.children.some((o) => o.material === LK.white)`), 'painted walls follow the lift color');
  await g.ev(SETUPS.finishDay); await g.ev(`$('report').hidden = true; state.phase = 'closed'`);
  // a new lift with both stations on a hillside: benches, priced up front, flat once built, and gone again with Undo
  const st = await g.ev(`(() => { const r = mulberry32(5), gr = (p) => sampleGrid(GR, p.x + HALF, p.z + HALF), hill = (p) => gr(p) > 0.36 && gr(p) < 0.5; state.cash = 9e7;
    const tilt = (p) => { let lo = 1e9, hi = -1e9; for (let k = 0; k < 8; k++) { const y = trueY(p.x + Math.cos(k * 0.785) * 0.9, p.z + Math.sin(k * 0.785) * 0.9); lo = Math.min(lo, y); hi = Math.max(hi, y); } return +(hi - lo).toFixed(2); };
    for (let i = 0; i < 9000; i++) { const a = { x: r() * 140 - 70, z: r() * 120 - 60 }, t = 6.283 * r(), b = { x: a.x + Math.cos(t) * 44, z: a.z + Math.sin(t) * 44 }; if (!inProperty(a.x, a.z) || !inProperty(b.x, b.z) || !hill(a) || !hill(b)) continue;
      const ht = HT.slice(), v = evalLift(a, b, 'hsq'); if (v.problems.length || v.pads.filter((p) => p.level === 1).length < 2) continue;
      const same = HT.every((y, k) => y === ht[k]), was = [tilt(v.a), tilt(v.b)], cash = state.cash;
      pushUndo('the new lift'); const L = commitLift(v, 'hsq'); computeNetwork(); window.__v = [v.a, v.b, ht];
      return { same, earth: v.earth, adds: v.cost === v.build + v.earth + v.treeSet.size * TREE_COST, paid: cash - state.cash === v.cost, was, now: [tilt(L.a), tilt(L.b)], y: Math.abs(L.lay.ya - v.lay.ya) + Math.abs(L.lay.yb - v.lay.yb), look: L.look, again: padsCost(stationPads('hsq', L.a, L.b, null, L)), n: world.lifts.length }; }
    return null; })()`);
  console.log('    bench', JSON.stringify(st));
  assert(st && st.same && st.earth > 5000 && st.adds && st.paid, `priced before it's built, with nothing dug yet: ${JSON.stringify(st)}`);
  assert(st.was.every((x) => x > 0.5) && st.now.every((x) => x < 0.12) && st.y < 0.02 && st.again === 0, `level at both ends, as shown: ${JSON.stringify(st)}`);
  eq(st.look, 'scandi', 'a new lift takes the style they all have');
  // the same line on ground nobody leveled (an older save): its card offers it, once
  const old = await g.ev(`(() => { const [a, b, ht] = window.__v, L = world.lifts[world.lifts.length - 1]; HT.set(ht); recomputeGrades(0, 0, WN, WN); rebuildLift(L); const drop = evalLift(a, b, 'hsq', false, L).problems; select({ kind: 'lift', obj: L }); const btn = document.querySelector('[data-action="liftLevel"]'), before = state.cash, had = !!btn; if (btn) btn.click(); return { had, drop, paid: before - state.cash, left: !!document.querySelector('[data-action="liftLevel"]') }; })()`);
  assert(old.had && old.paid > 5000 && !old.left && !old.drop.length, `leveled from its card: ${JSON.stringify(old)}`);
  // ground beside it that something stands on is left alone
  const keep = await g.ev(`(() => { const L = world.lifts[world.lifts.length - 1], P = { r: null }, bb = { x0: L.a.x - 2, x1: L.a.x + 2, z0: L.a.z - 2, z1: L.a.z + 2 }; return [padKeep(bb, L)(L.b.x, L.b.z), padKeep(bb, null)(L.a.x, L.a.z)]; })()`);
  eq(keep, [1, 0], 'other lifts’ stations keep their ground');
  // nearly every steep station gets a bench, and its bank is never too steep for a trail that could start there before
  const bank = await g.ev(`(() => { const r = mulberry32(7), o = { steep: 0, dug: 0, starts: 0, blocked: 0 }, slope = (n) => Math.hypot(HT[n + 1] - HT[n - 1], HT[n + NV] - HT[n - NV]) / 2;
    const runs = (p) => Array.from({ length: 12 }, (_, k) => { const pts = Array.from({ length: 24 }, (_, n) => { const x = p.x + Math.sin(k * 0.5236) * (1.5 + n * 0.5), z = p.z + Math.cos(k * 0.5236) * (1.5 + n * 0.5); return { x, z, y: trueY(x, z) }; });
      return pts.every((q, i) => { const a = Math.max(0, i - 6), e = Math.min(23, i + 6); return (pts[a].y - pts[e].y) / ((e - a) * 0.5) <= 1 && slope((Math.round(q.z) + HALF) * NV + Math.round(q.x) + HALF) <= 1.05; }); });
    for (let i = 0; i < 60000 && o.steep < 80; i++) { const a = { x: r() * 160 - 80, z: r() * 160 - 80 }, t = 6.283 * r(), b = { x: a.x + Math.cos(t) * 30, z: a.z + Math.sin(t) * 30 }, k = sampleGrid(GR, a.x + HALF, a.z + HALF); if (!inProperty(a.x, a.z) || !inProperty(b.x, b.z) || k < 0.34 || k > 0.5) continue;
      o.steep++; const P = stationPads('quad', a, b, null, null, 'bottom'); if (!P.length) continue; o.dug++; const was = runs(a), now = onPads(P, () => runs(a)); was.forEach((ok, j) => { if (ok) { o.starts++; if (!now[j]) o.blocked++; } }); }
    return o; })()`);
  console.log('    banks', JSON.stringify(bank));
  assert(bank.steep === 80 && bank.dug > 68 && bank.starts > 200 && bank.blocked === 0, `benches leave every way down open: ${JSON.stringify(bank)}`);
  // gentle ground costs nothing, and a carpet never needs it
  eq(await g.ev(`(() => { const L = world.lifts[0]; return [stationPads('carpet', L.a, L.b, null, L).length, BENCH_GRADE > 0.25]; })()`), [0, true], 'no benches for a carpet');
  // a cable that climbs a cliff: no for a chair, a gondola or a 3S, and a lift that's there already may stay
  const cl = await g.ev(`(() => { const L = world.lifts[0], ht = HT.slice(), m = midAt(L.a, L.b, 0.5), ux = L.lay.dx / L.lay.hlen, uz = L.lay.dz / L.lay.hlen, out = {}, top = trueY(L.a.x, L.a.z) + 1;
    for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const d = (i - HALF - m.x) * ux + (j - HALF - m.z) * uz; HT[j * NV + i] = top + sstep(-5, 5, d) * 24; } recomputeGrades(0, 0, WN, WN);
    for (const type of ['quad', 'gondola', 'tri', 'tram']) out[type] = [evalLift({ x: L.a.x + 6, z: L.a.z }, { x: L.b.x + 6, z: L.b.z }, type).problems.filter((p) => /^Too steep/.test(p)), evalLift(L.a, L.b, type, false, L).problems.filter((p) => /^Too steep/.test(p)).length];
    HT.set(ht); recomputeGrades(0, 0, WN, WN); return out; })()`);
  console.log('    cliff', JSON.stringify(cl));
  assert(/45° is the limit/.test(cl.quad[0][0]) && /tram/.test(cl.quad[0][0]) && cl.gondola[0].length === 1 && Object.values(cl).every((c) => c[1] === 0), `cliffs ${JSON.stringify(cl)}`);
  // saved, loaded, and tidied when a save names a style that isn't there
  eq(await g.ev(`(() => { setLiftLook([world.lifts[0]], 'retro'); const D = JSON.parse(JSON.stringify(saveData(false))); applySave(D); const a = world.lifts.map((L) => L.look); const w = D.world || D; const Ls = (D.world && D.world.lifts) || D.lifts; if (Ls) { Ls[0].look = 'lava'; delete Ls[1].look; applySave(D); } return [a, world.lifts.map((L) => L.look || null)]; })()`), [['retro', 'scandi'], [null, null]], 'styles are saved');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `${drew.n} stations drawn, benches $${st.earth.toLocaleString('en-US')} for a pair on a hillside`;
}
