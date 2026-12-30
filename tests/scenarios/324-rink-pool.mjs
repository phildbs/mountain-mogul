// The skating rink and the indoor pool (4.70): a rink placed at the base with its starting ice, reshaped, and both
// busy on a day out.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const placed = await g.ev(`(() => { const out = [], L = world.buildings[0];
    const put = (type, cx, cz, spots, tier = 0) => { for (const [dx, dz] of spots) for (const r of [0, 1, 2, 3]) {
      const b = evalBuilding(type, cx + dx, cz + dz, r, false, null, null, tier);
      if (!b.problems.length) { commitBuilding(b, type, cx + dx, cz + dz, r); computeNetwork(); syncLabels(); out.push(type); return; } } };
    const near = [[8,0],[-8,0],[0,8],[12,0],[-12,0],[8,8],[-8,8],[16,2],[-16,2],[0,12],[10,10],[-10,10],[0,-10],[14,-6],[-14,-6]];
    put('rink', L.x, L.z, near); put('pool', L.x, L.z, near);
    return out; })()`);
  eq(placed, ['rink', 'pool'], 'a rink and a pool placed at the base');
  const R = await g.ev(`(() => { const B = world.buildings.find((B) => B.type === 'rink'); return { cells: B.ice.length, sk: bspec(B).skaters, loops: B.iceLoops.length, w: bspec(B).w }; })()`);
  eq([R.cells, R.sk, R.loops], [48, 60, 1], 'the starting ice: 48 squares, 60 skaters, one outline');
  // the ice sits on top of its stone slab, not under it (4.70 to 4.76 drew the slab over the ice)
  const Y = await g.ev(`(() => { const B = world.buildings.find((B) => B.type === 'rink'), ys = (m) => { const out = [];
    B.group.traverse((o) => { if (o.isMesh && o.material === m) { const a = o.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) out.push(a[i]); } }); return out; };
    return { stone: Math.max(...ys(BM.stone).filter((y) => y < 0.2)), ice: Math.min(...ys(VM.ice)) }; })()`); // ground-level stone only: the hut's chimney is stone too
  assert(Y.ice > Y.stone + 0.01, `ice (${Y.ice}) above the stone (${Y.stone})`);
  // reshape: an oval dragged out, then applied
  const S = await g.ev(`(() => { const B = world.buildings.find((B) => B.type === 'rink'); select({ kind: 'bld', obj: B }); renderSheet();
    const card = $('sheet').textContent.includes('Shape the ice');
    editIce(B); areaDraft.shape = 'oval';
    const H = hutAt(B), w = (lx, lz) => toWorld({ x: H.x, z: H.z, rot: B.rot }, lx, lz);
    stroke.iceFrom = null; stroke.active = true; areaPaintAt(w(-3, 1.6)); areaPaintAt(w(3, 5.6)); stroke.active = false; stroke.iceFrom = null;
    const info = areaDraftInfo(), sheet = $('sheet').textContent; renderSheet();
    const before = state.cash, x0 = H.x, z0 = H.z; commitArea();
    const H2 = hutAt(B);
    return { card, n: info.n, problems: info.problems, cost: info.cost, paid: before - state.cash, cells: B.ice.length, sk: bspec(B).skaters, hut: Math.hypot(H2.x - x0, H2.z - z0), tool: state.tool, mode: state.landMode, vis: B.group.visible }; })()`);
  assert(S.card, 'the rink card offers Shape the ice');
  eq(S.problems, [], 'the oval fits');
  assert(S.n > 60 && S.n <= 100, `a bigger oval (${S.n} squares)`);
  eq([S.cells, S.paid], [S.n, S.cost], 'applied and paid for');
  assert(S.hut < 1e-6, 'the hut stays where it was');
  eq([S.tool, S.mode, S.vis], ['explore', 'trees', true], 'back to exploring, rink shown');
  // too little ice, or ice away from the hut, is refused
  const T = await g.ev(`(() => { const B = world.buildings.find((B) => B.type === 'rink'); editIce(B);
    areaDraft.cells = new Set([cellKey(0, 3), cellKey(1, 3)]); const a = areaDraftInfo().problems;
    areaDraft.cells = new Set(); for (let i = 0; i < 6; i++) for (let j = 12; j < 16; j++) areaDraft.cells.add(cellKey(i, j)); const b = areaDraftInfo().problems;
    $('sheet').querySelector('[data-action=areaClear]').click();
    return { a, b, mode: state.landMode, cells: B.ice.length }; })()`);
  assert(T.a.some((p) => /more ice/.test(p)), 'too small: ' + T.a);
  assert(T.b.some((p) => /in front of the skate hut/.test(p)), 'away from the hut: ' + T.b);
  eq(T.cells, S.cells, 'cancel keeps the ice');
  // a day out: skaters after the lifts, swimmers, their own takings and prices
  await g.ev(`openDay()`); await g.ev(SETUPS.finishDay);
  const D = await g.ev(`(() => { const by = (t) => world.buildings.find((B) => B.type === t).yday; return { rink: by('rink'), pool: by('pool'), rev: state.lastReport.rev, prices: [svcPrice('skate'), svcPrice('swim')] }; })()`);
  assert(D.rink.visits > 0, `skaters at the rink (${D.rink.visits})`);
  assert(D.pool.visits > 0, `swimmers at the pool (${D.pool.visits})`);
  assert(D.rev.skating > 0 && D.rev.swims > 0, `skating ${D.rev.skating} and swims ${D.rev.swims} counted on their own`);
  eq(D.prices, [15, 20], 'skating $15, swims $20');
  // skaters are drawn without skis or a snowboard (train guy, forum thread 75); walking off with them again after
  const K = await g.ev(`(() => { const e = figMeshes.skis.instanceMatrix.array, B = world.buildings.find((B) => B.type === 'rink'), draw = (o) => { boardN = 0; writeFig(0, 1, 2, 3, 0, 1, { st: 'inside', svc: 'skate', bid: B.id, jc: 0, ...o }); return [Math.hypot(...e.slice(0, 11)) > 0.01, boardN]; };
    const id = (b) => { for (let i = 1; ; i++) if (onBoard({ id: i }) === b) return i; }, s = id(false), b = id(true);
    return [draw({ id: s }), draw({ id: b }), draw({ id: s, st: 'walk', onSkis: true }), draw({ id: b, st: 'walk', onSkis: true })]; })()`);
  eq(K, [[false, 0], [false, 0], [true, 0], [false, 1]], 'no skis or boards on the ice');
  // the ice melts for the summer: hidden while the season lasts, back with the next winter
  eq(await g.ev(`VM.ice.visible`), true, 'ice shows in winter');
  eq(await g.ev(`(() => { state.summer = true; styleSnowVisuals(); const a = VM.ice.visible; state.summer = false; styleSnowVisuals(); return [a, VM.ice.visible]; })()`), [false, true], 'ice hidden in summer, back in winter');
  // the ice survives a save and reload
  const n0 = await g.ev(`world.buildings.find((B) => B.type === 'rink').ice.length`);
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  eq(await g.ev(`(() => { const B = world.buildings.find((B) => B.type === 'rink'); return [B.ice.length, B.iceLoops.length]; })()`), [n0, 1], 'the ice is saved');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
