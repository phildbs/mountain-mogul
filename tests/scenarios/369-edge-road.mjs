// Fixes from the error log (Dec 28). (1) An access road moved wholly along the map's edge had no points in play: roadPath
// threw "undefined (reading 'x')" while its draft was checked, the draft was left in the resort, and once saved the
// resort wouldn't load (4 players since Dec 5; one resort saved that way). (2) A road or lot handle still held when its draft closed threw
// in handleDrag (12 players in 45 days). (3) Errors from the scripts Chrome and the Google app run in the page on an
// iPhone or iPad aren't sent as the game's.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(`state.cash = 2e7`);

  // (1) the saved resort's own road: it opens, back on the map's route, and saves and loads again
  const old = await g.ev(`(() => { const sv = JSON.parse(JSON.stringify(saveData(false))), n = ROAD_WORLD.length, cash = state.cash;
    sv.clock.mainRoad = [[-137.6, 73.12], [-111.65, 110.26], [-95.18, 111.57], [-81.08, 110.98], [-55.87, 111.7]];
    let err = ''; try { applySave(sv); } catch (e) { err = e.message; }
    if (err) return { err };
    const again = JSON.parse(JSON.stringify(saveData(false))); applySave(again);
    return { err, main: state.mainRoad, same: ROAD_WORLD.length === n, reached: parkReached(0), cash: state.cash === cash, saved: again.clock.mainRoad }; })()`);
  eq(old, { err: '', main: null, same: true, reached: true, cash: true, saved: null }, 'a resort saved with its road on the edge opens with the road back on the map’s route');

  // a road like that is turned down, and says why
  const no = await g.ev(`(() => { openRoads('roads'); startRoadEdit(MAIN_ROAD);
    rdraft.pts = [[-137.6, 73.12], [-111.65, 110.26], [-95.18, 111.57], [-81.08, 110.98], [-55.87, 111.7]]; rdraft.info = null; const why = roadCheck(rdraft).problems, c0 = state.cash; let err = '';
    try { renderSheet(); commitRoad(); } catch (e) { err = e.message; } clearRDraft();
    return { err, edge: why.some((p) => /too close to the edge of the map/.test(p)), main: state.mainRoad, paid: c0 - state.cash }; })()`);
  eq(no, { err: '', edge: true, main: null, paid: 0 }, 'a road along the edge can’t be built, and says why');
  // the map's own route, picked up and left as it was, isn't called too close
  eq(await g.ev(`(() => { startRoadEdit(MAIN_ROAD); const p = roadCheck(rdraft).problems; clearRDraft(); return p.filter((m) => /edge of the map/.test(m)); })()`), [], 'the map’s own route is fine');

  // trying a change never leaves it behind, even when something goes wrong on the way
  const kept = await g.ev(`(() => { const was = state.mainRoad, n = ROAD_WORLD.length; let err = '';
    try { cutOff(() => { state.mainRoad = [[0, 0], [5, 5]]; throw new Error('boom'); }); } catch (e) { err = e.message; }
    return { err, back: state.mainRoad === was, road: ROAD_WORLD.length === n }; })()`);
  eq(kept, { err: 'boom', back: true, road: true }, 'a change being tried is put back');

  // (2) a handle still held after its draft closed does nothing
  const drag = await g.ev(`(() => { clearRDraft(); let err = ''; const p = { x: 0, z: 0 };
    try { for (const h of [{ k: 'pt', i: 1 }, { k: 'mid', i: 0 }, { k: 'move' }, { k: 'turn' }, { k: 'size', s: 1 }]) handleDrag(h, p);
      startRoadEdit(MAIN_ROAD); const n = rdraft.pts.length; handleDrag({ k: 'pt', i: n + 3 }, p); if (rdraft.pts.length !== n) err = 'grew'; } catch (e) { err = e.message; }
    const k = rdraft.pts.findIndex((q, i) => i && !isFixed(q)), q = rdraft.pts[k]; handleDrag({ k: 'pt', i: k }, { x: q[0] + 1, z: q[1] });
    const moved = Math.abs(rdraft.pts[k][0] - q[0] - 1) < 0.02; clearRDraft(); setTool('explore'); return { err, moved }; })()`);
  eq(drag, { err: '', moved: true }, 'a handle whose draft has gone does nothing; a live one still drags');

  // (3) the two reports as they arrive, on Chrome for iPhone; the same trace elsewhere, or with the game in it, still counts
  const inj = await g.ev(`(() => { const at = location.origin + location.pathname, nl = String.fromCharCode(10), ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6_1 like Mac OS X) CriOS/160.0.8195.43 Mobile/15E148', mac = 'Mozilla/5.0 (Macintosh) Version/27.2 Safari/605.1.15';
    const ma = ['@' + at + ':511:352', 'Ei@' + at + ':203:221', '@' + at + ':204:338'].join(nl), deep = ['@' + at + ':199:68', 'Ck@' + at + ':236:377', 'Ak@' + at + ':236:70'].join(nl);
    const real = 'catmull@' + at + ':' + (GAME_LINE + 100) + ':26';
    return { line: GAME_LINE > 2000, ma: appScript(ma, ios), deep: appScript(deep, ios), query: appScript(ma.split(':511').join('?u=1:511'), ios), safari: appScript(ma, mac), mixed: appScript(ma + nl + real, ios), game: appScript('map@[native code]' + nl + real, ios), vendor: appScript('f@' + location.origin + '/vendor/three.min.js:6:10', ios), none: appScript('', ios) }; })()`);
  eq(inj, { line: true, ma: true, deep: true, query: true, safari: false, mixed: false, game: false, vendor: false, none: false }, 'only errors wholly from the browser app’s own scripts are left out');
  eq(g.errors, [], 'no page errors');
  assert(true, 'done');
}
