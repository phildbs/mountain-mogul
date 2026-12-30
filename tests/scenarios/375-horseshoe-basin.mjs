// Horseshoe Basin: January Thaw's other mountain, for the season's map vote. Season-only like Goliath: players don't see
// it. ?seasonTry=january-thaw&seasonMt=horseshoe plays the season on it, saved on this device only.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const [p, g] = await Promise.all([openGame(browser, url), openGame(browser, url, { query: '?seasonTry=january-thaw&seasonMt=horseshoe' })]);
  eq(await p.ev(`[SEASONS['january-thaw'].mt, BOARD_MTS().includes('horseshoe'), !!mtScene]`), ['goliath', false, false], 'without the link, nothing changes');
  await g.ev(`joinSeason(SEASON_NOW)`).catch(() => {}); await g.reloaded();
  eq(await g.ev(`[MOUNTAIN.id, MAP_SIZE, PARCELS.length, state.cmp.id, starterOffered(), !!SEASONS['january-thaw'].winters[0].part]`), ['horseshoe', 1, 156, 'january-thaw', true, true], 'the season on Horseshoe Basin, on a Large map');
  eq(await g.ev(`[!!MOUNTAIN.branch, mapBaseCount()]`), [false, 1], 'one road in: any others are for players to build');
  await g.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; winterView = false; })()`);
  // The lake: on your land, on the stream, one pump to start, with a wooded island, and it can't be filled in
  eq(await g.ev(`(() => { const P = world.ponds[0], [x, y] = HOR.island, X = FU0 + x - HALF, Z = FV0 - y - HALF; select({ kind: 'pond', obj: P });
    return [world.ponds.length, P.name, P.pumps, P.cells.length > 800, P.cells.every((k) => inProperty(keyX(k), keyZ(k))), pondFed(P), pondAt(X, Z) ? 1 : 0, heightAt(X, Z) > P.water * VEX + 1, trees.x.some((q, k) => Math.hypot(q - X, trees.z[k] - Z) < 4), !!document.querySelector('[data-action="remove"]')]; })()`),
  [1, 'Horseshoe Lake', 1, true, true, true, 0, true, true, false], 'the lake');
  const same = await g.ev(`(() => { select(null); const was = HT.slice(), d = saveData(false); applySave(JSON.parse(JSON.stringify(d))); return [HT.every((h, k) => Math.abs(h - was[k]) < 1e-3), world.ponds.length]; })()`);
  eq(same, [true, 1], 'the same ground and lake from a save');
  // The falls stand on a cliff, frozen in the cold, thinner in a thaw and running in summer
  const falls = await g.ev(`(() => { const [x, y] = HOR.falls, at = (k) => heightAt(FU0 + x - 0.28 * k - HALF, FV0 - y + 0.96 * k - HALF) / VEX, w = todayWx(), hi = w.hi, day = state.day, look = () => mtScene.ice.map((m) => m.visible); const out = [at(-2) - at(5) > 8];
    state.day = 40; w.hi = 20; styleScenery(); out.push(look()); w.hi = 42; styleScenery(); out.push(look()); state.summer = true; styleScenery(); out.push(look()); state.summer = false; w.hi = hi; state.day = day; styleScenery(); return out; })()`);
  eq(falls, [true, [true, true], [true, false], [false, false]], 'the falls freeze, thin and run');
  // The long green: round the west rim from land you own, and from the summit once its land is bought; steeper runs inside
  const runs = await g.ev(`(() => { const at = ([x, y]) => { const q = { x: FU0 + x - HALF, z: FV0 - y - HALF }; return { ...q, y: heightAt(q.x, q.z) }; };
    const cut = (P) => { const t = evalTrail(P.map(at), 'medium'), a = at(P[0]), b = at(P[P.length - 1]); return [t.an.rating, t.an.problems.some((m) => /outside/.test(m)), Math.round((a.y - b.y) / VEX * FT_PER_UNIT), Math.round(t.an.len)]; };
    const rim = HOR.rim.slice(0, 11).reverse(), end = [70, 13]; return { green: cut([...rim.slice(4), end]), summit: cut([...rim, end]), bowl: cut([[46, 140], [56, 122], [64, 104], [74, 88]]), anvil: cut([[166, 152], [172, 136], [180, 122], [172, 104], [160, 88], [146, 70], [138, 62]]) }; })()`);
  eq([runs.green[0], runs.green[1]], [0, false], `the long green, on your own land (${JSON.stringify(runs)})`);
  eq([runs.summit[0], runs.summit[1]], [0, true], `green from the summit, on land to buy (${JSON.stringify(runs)})`);
  assert(runs.green[2] > 800 && runs.summit[2] > 1300 && runs.bowl[0] === 2 && runs.anvil[0] === 3, `a long green, a black and a double black (${JSON.stringify(runs)})`);
  // The starter resort plays a day
  await g.ev(`(() => { buildStarter(); openDay(); })()`); await g.ev(SETUPS.finishDay);
  assert(await g.ev(`state.lastReport && state.lastReport.guests > 50`), 'the starter resort’s first day');
  eq([...p.errors, ...g.errors], [], 'no errors');
  await Promise.all([p.page.close(), g.page.close()]);
}
