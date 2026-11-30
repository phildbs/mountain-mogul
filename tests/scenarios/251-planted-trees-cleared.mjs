// Planted trees are buildings, so a new trail, lift or building refused to go through them ("runs into Tree") and
// the Clear trees brush left them standing: you had to bulldoze them one by one (TMunney, Nov 30). Now they're
// cleared like the mountain's own trees, at the same price.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const r = await g.ev(`(() => {
    state.cash = 5e7;
    const plant = (x, z) => { const b = evalBuilding('tree', x, z, 0); if (b.problems.length) return null; return commitBuilding(b, 'tree', x, z, 0) || world.buildings.at(-1); };
    const planted = () => world.buildings.filter((B) => B.type === 'tree').length;
    const out = {};
    // a trail through a row of planted trees, from the top of the lift down to the base
    const L = world.lifts[0], path = [[L.b.x - 3, L.b.z + 2], [4, 15], [2, 40], [8, 58]];
    removeTrail(realTrails().find((t) => t.samples.some((q) => Math.hypot(q.x - 2, q.z - 40) < 2))); computeNetwork(); // the starter's west trail, built again below
    for (const [x, z] of [[3.5, 22], [3, 30], [2, 40]]) plant(x, z);
    out.before = planted();
    const pts = path.map(([x, z]) => ({ x, z, y: heightAt(x, z) })), t = evalTrail(pts, 'wide');
    out.trail = { runsInto: t.an.problems.filter((p) => /runs into/.test(p)), planted: [...t.treeSet].filter((k) => k < 0).length, problems: t.an.problems };
    if (!t.an.problems.length) { const c = state.cash; commitTrail(t, pts, 'wide'); out.trail.paid = Math.round(c - state.cash) === t.cost; }
    out.afterTrail = planted();
    // a lift up through another one
    let li = null, T = null;
    for (const [a, b] of [[{x:-10,z:56},{x:-14,z:14}], [{x:30,z:58},{x:32,z:16}], [{x:-16,z:54},{x:-20,z:16}], [{x:36,z:56},{x:36,z:18}], [{x:-4,z:56},{x:-8,z:14}], [{x:24,z:58},{x:26,z:16}]]) {
      const m = { x: (a.x + b.x) / 2 + 0.3, z: (a.z + b.z) / 2 }, U = plant(m.x, m.z); if (!U) { (out.tries ||= []).push('no plant'); continue; }
      const v = evalLift(a, b, 'double'); if (!v.problems.length) { li = v; T = U; break; } (out.tries ||= []).push(v.problems); removeBuilding(U);
    }
    if (!li) return { noLift: out.tries || 'no plant' };
    out.lift = { tooClose: li.problems.filter((p) => /Tree/.test(p)), has: li.treeSet.has(-T.id) };
    if (!li.problems.length) commitLift(li, 'double');
    out.liftGone = !bldById(T.id);
    // a lodge on top of one, but a new tree still keeps its room from another
    const U = plant(-20, 62), lodge = evalBuilding('cafe', -20, 62, 0), again = evalBuilding('tree', -20.3, 62.2, 0);
    out.cafe = { tooClose: lodge.problems.filter((p) => /Tree/.test(p)), has: lodge.treeSet.has(-U.id), tree: again.problems.some((p) => /Too close to Tree/.test(p)) };
    // the Clear trees brush takes planted trees too, at the tree price
    const V = [plant(-24, 48), plant(-25, 50)].filter(Boolean), c0 = state.cash;
    state.landMode = 'trees'; state.brushR = 3; stroke.active = true; clearAt(new THREE.Vector3(-24.5, heightAt(-24.5, 49), 49)); endStroke();
    out.brush = { gone: V.every((B) => !bldById(B.id)), n: V.length, paid: Math.round(c0 - state.cash) >= V.length * TREE_COST };
    return out;
  })()`);
  assert(!r.noLift, `a lift spot was found (${JSON.stringify(r.noLift)})`);
  eq(r.trail.runsInto, [], `a trail goes through planted trees (${JSON.stringify(r.trail.problems)})`);
  assert(r.trail.planted >= 2 && r.trail.paid && r.afterTrail <= r.before - 2, `it clears and charges for the planted trees in its way (${JSON.stringify(r)})`);
  eq([r.lift.tooClose, r.lift.has, r.liftGone], [[], true, true], 'a lift line clears a planted tree in its way');
  eq([r.cafe.tooClose, r.cafe.has, r.cafe.tree], [[], true, true], 'a building clears a planted tree under it; a new tree still keeps its room');
  eq([r.brush.gone, r.brush.n, r.brush.paid], [true, 2, true], 'the Clear trees brush clears planted trees too');
  eq(g.errors, [], 'no errors');
  await g.page.close();
  return `trail cleared ${r.trail.planted} planted trees`;
}
