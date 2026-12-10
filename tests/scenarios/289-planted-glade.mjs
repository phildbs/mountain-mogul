// An artificial glade (pleh, Dec 9: "When you plant trees and then try and create a glade it says that buildings are in
// the way"). Planted trees count as forest for a glade: they don't block it, they're thinned and cleared off its ski lines
// like the mountain's own, and a learning area still clears them.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter);
  const r = await g.ev(`(() => { state.cash = 1e8; const L = world.lifts[0];
    const dx = L.b.x - L.a.x, dz = L.b.z - L.a.z, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    const spots = []; for (let f = 0.98; f > 0.02; f -= 0.04) spots.push({ x: L.a.x + dx * f + nx * 12, z: L.a.z + dz * f + nz * 12 });
    // open ground: clear the forest there, then plant trees of your own, one a square
    const gone = new Set(); for (const p of spots) treesInBrush(p, 5, (t) => gone.add(t)); clearTreeSet(gone);
    const cells = new Set(); for (const p of spots) for (let z = Math.floor(p.z - 4); z <= Math.ceil(p.z + 4); z++) for (let x = Math.floor(p.x - 4); x <= Math.ceil(p.x + 4); x++) if ((x - p.x) ** 2 + (z - p.z) ** 2 <= 16) cells.add(cellKey(x, z));
    for (const k of cells) { const b = bldShell({ id: world.nextId++, type: 'tree', tier: 0, x: keyX(k) + 0.2, z: keyZ(k) + 0.1, rot: 0, spent: 0, yday: null, padY: null }); b.name = 'Tree'; addBuilding(b); }
    const planted = world.buildings.filter((B) => B.type === 'tree').length;
    state.gladeThin = 'classic'; openGladeTool(); clearAreaDraft(); state.brushR = 4;
    for (const p of spots) areaPaintAt(p);
    const i = areaDraftInfo(), painted = areaDraft.cells.size;
    if (i.problems.length) return { problems: i.problems, painted, planted };
    const thin = [...i.treeSet].filter((k) => k < 0).length;
    commitArea(); const A = world.areas.find(isGlade), lines = world.trails.filter((t) => t.glade === A.id);
    const left = world.buildings.filter((B) => B.type === 'tree');
    const onLine = left.filter((B) => lines.some((t) => t.samples.some((s) => Math.hypot(s.x - B.x, s.z - B.z) < 0.45))).length;
    return { problems: [], painted, planted, trees0: A.trees0, thin, left: left.length, lines: lines.length, onLine, lvl: gladeLevel(A) };
  })()`);
  eq(r.problems, [], `the glade can be cut over planted trees (${JSON.stringify(r)})`);
  assert(r.painted > 100 && r.trees0 >= r.painted * 0.35, `planted trees count as forest (${r.trees0} trees on ${r.painted} squares)`);
  assert(r.thin > 0 && r.left < r.planted && r.left > r.planted * 0.3, `some planted trees are thinned, most stay (${r.planted} → ${r.left})`);
  assert(r.lines > 0 && r.onLine === 0, `ski lines run through it, with no planted tree on them (${r.lines} lines)`);
  eq(r.lvl, 'classic', 'a classic glade');
  // a learning area still clears planted trees in its way
  const learn = await g.ev(`(() => { const B = world.buildings.find((o) => o.type === 'tree'), blocks = areaBlocks(null); return blocks.get(cellKey(Math.round(B.x), Math.round(B.z))) || ''; })()`);
  assert(learn !== 'too close to a building', `planted trees don't block a learning area either (${learn})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `${r.planted} planted trees, ${r.left} left in a ${r.lvl} glade with ${r.lines} lines`;
}
