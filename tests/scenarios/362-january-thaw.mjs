// January Thaw (Season 1): Goliath, the game's own Large mountain, and a season whose three winters each have their own
// weather with a thaw every January, the same for everyone. Until it opens, players see none of it: First Tracks stays
// the season on the title. ?seasonTry=january-thaw plays it early, saved on this device only.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const [p, g, h] = await Promise.all([openGame(browser, url), openGame(browser, url, { query: '?seasonTry=january-thaw' }), openGame(browser, url, { query: '?seasonTry=january-thaw', mountain: 'goliath' })]);
  // Without the link: nothing changes
  eq(await p.ev(`[SEASON_NOW, MAP_SIZE, BOARD_MTS().includes('goliath')]`), ['first-tracks', 0, false], 'players still see First Tracks, and no Goliath');
  // With it: the card, and joining opens the mountain on a Large page
  eq(await g.ev(`[SEASON_NOW, document.querySelector('.cmpcard h2').textContent, document.querySelector('.cmpcard .sc-badge').textContent]`), ['january-thaw', 'January Thaw', 'Season 1'], 'the title card');
  await g.ev(`joinSeason(SEASON_NOW)`).catch(() => {}); await g.reloaded();
  eq(await g.ev(`[MOUNTAIN.id, MAP_SIZE, WN, PARCELS.length, state.cmp.id, !!state.snw, starterOffered()]`), ['goliath', 1, 288, 156, 'january-thaw', true, true], 'Goliath: Large, land to buy, the new snowmaking, a starter resort on offer');
  await g.page.waitForFunction(() => !document.getElementById('cmpHi').hidden, null, { timeout: 20000 });
  const hello = await g.ev(`[$('cmpHiTag').textContent, $('cmpHiTitle').textContent, $('cmpHiBody').textContent, $('cmpFab').innerText]`);
  assert(hello[0] === 'Season 1' && /January Thaw/.test(hello[1]) && /good, then warm, then harsh/.test(hello[2]) && /January Thaw/i.test(hello[3]), `the welcome names the season and its winters (${JSON.stringify(hello)})`);
  eq(await g.ev(`[!!$('cmpFab').querySelector('svg.szn .num'), SEASON_ICONS['first-tracks'].includes('szn')]`), [true, false], 'its button has a mountain with a 1 in it; First Tracks keeps its flag');
  // It comes with a snowmaking pond on your own land, on the stream (so it refills twice as fast), with one pump to start
  const pond = await g.ev(`world.ponds.map((P) => [P.pumps, P.pumpsFree, P.cells.length > 90, P.cells.every((k) => inProperty(keyX(k), keyZ(k))), P.cells.some((k) => creekDist(keyX(k), keyZ(k)) < 1), pondFed(P), state.cash === START_CASH])`);
  eq(pond, [[1, 1, true, true, true, true, true]], 'a free pond on the stream, with one pump');
  // The water has a shore all round, and the same ground after saving and loading; filled in, the stream runs as it did
  const water = await g.ev(`(() => { const P = world.ponds[0], sill = [...P.mask].filter(([, v]) => v >= 0.06 && v < 0.12).map(([k]) => HT[k] - P.water), was = HT.slice(), d = saveData(false); applySave(JSON.parse(JSON.stringify(d)));
    const Q = world.ponds[0], same = HT.every((h, k) => Math.abs(h - was[k]) < 1e-3), one = world.ponds.length === 1 && Q.pumps === 1; removePond(Q, true); const back = HT.every((h, k) => Math.abs(h - HT0[k]) < 1e-3); applySave(JSON.parse(JSON.stringify(d))); return [Math.min(...sill) > -0.12, same, one, back, world.ponds.length]; })()`);
  eq(water, [true, true, true, true, 1], 'the pond holds its water, and comes back from a save');
  // The starter resort plays a day
  await g.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; buildStarter(); openDay(); })()`); await g.ev(SETUPS.finishDay);
  assert(await g.ev(`state.lastReport && state.lastReport.guests > 50`), 'the starter resort’s first day');
  // A green from David, the small summit, home to the base on land owned from the start; from Goliath's summit a blue down
  // the ridge, round behind David to that green (its land has to be bought)
  const runs = await g.ev(`(() => { const cut = (L) => { const P = catmull(L.pts, 1).map(([x, y]) => { const q = { x: FU0 + x - HALF, z: FV0 - y - HALF }; return { ...q, y: heightAt(q.x, q.z) }; }); const t = evalTrail(P, 'medium'); return [t.an.rating, +t.an.maxGrade.toFixed(2), P.every((q) => inProperty(q.x, q.z))]; }; return { green: cut(GOL.green), blue: cut(GOL.blue), vert: ft(MOUNTAIN.summitH) - ft(MOUNTAIN.baseH) }; })()`);
  eq([runs.green[0], runs.green[2]], [0, true], `David’s green, on your own land (${JSON.stringify(runs)})`);
  eq([runs.blue[0], runs.blue[2]], [1, false], `Goliath’s blue, on land to buy (${JSON.stringify(runs)})`);
  assert(runs.vert > 2000, `over 2,000 feet (${runs.vert})`);
  // The crest above that shoulder: higher, ringed by cloud that clears while you build or zoom in, glowing at dusk, and a lift can reach the shoulder
  const sky = await g.ev(`(() => { const top = (x, y) => heightAt(FU0 + x - HALF, FV0 - y - HALF) / VEX, C = mtScene.clouds, was = [state.tool, cam.viewH, state.cash], run = () => { for (let k = 0; k < 40; k++) driftClouds(0.05); return +C.k.toFixed(2); }, out = [top(...GOL.crest.a) - top(...GOL.sum) > 10];
    cam.viewH = 220; state.tool = 'explore'; out.push(run()); state.tool = 'trail'; out.push(run()); state.tool = 'explore'; cam.viewH = 60; out.push(run()); cam.viewH = 220; out.push(run()); lookNow = 'dusk'; out.push(glowNow()); lookNow = 'night'; out.push(glowNow()); lookNow = null; [state.tool, cam.viewH] = was; return out; })()`);
  eq(sky, [true, 1, 0, 0, 1, 1, 0], 'the crest, its clouds and its glow');
  // The winters: the same by date whatever else draws random numbers, each its own, with a thaw every January
  const winters = (stir) => `(() => { state.cmp = { id: 'january-thaw', run: 1, years: [] }; const out = []; for (const y of [1, 2, 3, 4]) { state.season = y; const wx = { pat: 'cloudy', left: 1, n: 0, days: [], mild: false }, a = []; for (let d = -16; d < 121; d++) { ${stir ? 'Math.random();' : ''} a.push(genDay(d, wx)); } out.push(a); } return out; })()`;
  const A = await g.ev(winters(false)), B = await h.ev(winters(true));
  eq(A, B, 'everyone gets the same winters');
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, at = (y, d) => A[y][d + 16];
  const S = await g.ev(`SEASONS['january-thaw'].winters.map((W) => W.thaw)`);
  S.forEach((T, y) => { for (let d = T.from; d <= T.to; d++) assert(['warm', 'rain', 'ice'].includes(at(y, d).type) && at(y, d).hi >= 35, `Year ${y + 1}, day ${d}: the thaw (${JSON.stringify(at(y, d))})`); });
  assert(at(2, S[2].to + 1).hi <= 24, 'the harsh winter’s thaw ends in a hard freeze');
  const hi = [0, 1, 2].map((y) => mean(A[y].map((w) => w.hi))), ice = [0, 1, 2].map((y) => A[y].filter((w) => w.type === 'ice').length);
  const held = [0, 1, 2].map((y) => A[y].filter((w) => w.type === 'wind').length), nights = A[0].filter((w) => w.d >= 9 && w.d <= 43 && w.lo <= 24).length;
  assert(hi[1] > hi[0] + 4 && hi[1] > hi[2] + 2, `the warm winter is the warmest (${hi.map((x) => x.toFixed(1))})`);
  assert(ice[2] >= 8 && ice[2] > 2 * Math.max(ice[0], ice[1]) && held[2] > held[0], `the harsh one has the freezing rain and the wind (${ice}; ${held})`);
  // The first is a kind one to build in: no rain or freezing rain before spring, little wind, and cold nights for the guns before the thaw
  eq(A[0].filter((w) => w.d >= 9 && w.d <= 90 && ['rain', 'ice'].includes(w.type)).length, 0, 'the first winter has no rain before March');
  assert(held[0] <= 4 && nights >= 30, `light winds and cold nights in the first winter (${held[0]}, ${nights} of 35)`);
  // First Tracks and ordinary resorts keep the mountain's own weather
  eq(await p.ev(`[wxOf() === MOUNTAIN.weather, (state.cmp = { id: 'first-tracks', run: 1 }, wxOf() === MOUNTAIN.weather), JSON.stringify(thawDay(42, { hi: 1 }))]`), [true, true, '{"hi":1}'], 'First Tracks’ weather is untouched');
  for (const x of [p, g, h]) eq(x.errors, [], 'no errors');
  return `${JSON.stringify(runs)}, highs ${hi.map((x) => x.toFixed(0)).join('/')}, ice days ${ice.join('/')}, windy ${held.join('/')}, cold nights before the first thaw ${nights} of 35`;
}
