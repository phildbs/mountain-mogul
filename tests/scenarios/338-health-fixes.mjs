// Fixes from the Health tab (Dec 20). (1) Connect a road from the Parking list, for a lot no road can reach, threw
// "Cannot read properties of null (reading 'd')" in connectLot (5 reports from 4 players, Dec 17–20, on 4.80.7 too); it
// now says why. (2) A skier who had lost their trail stopped the day every frame in countCrowd (one player, Dec 18); they
// head home instead. (3) Errors thrown by a browser add-on (chrome-extension:// in the stack) aren't sent as the game's.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7; setRouteAuto(true)`);
  await g.ev(`(() => { openRoads('parking'); const gs = roadsGestureStart({ x: -36, z: 56 }); roadsGestureMove(gs, { x: -24, z: 64 }); roadsGestureEnd(gs, { x: -24, z: 64 }); commitLot(); })()`);
  eq(await g.ev(`parkReached(1)`), false, 'Lot 2 has no road');

  // (1) no road can get there: a reason, not an error
  const r = await g.ev(`(() => { const rd = routeDraft, told = [], rt = toast; routeDraft = () => ({ why: 'No road can get to Lot 2.' }); toast = (m, bad) => told.push([m, !!bad]);
    let err = ''; try { connectLot(1); } catch (e) { err = e.message; } finally { routeDraft = rd; toast = rt; } return { err, draft: rdraft, told }; })()`);
  eq(r, { err: '', draft: null, told: [['No road can get to Lot 2.', true]] }, 'Connect a road with no way in says why');
  // a way in still makes a draft
  eq(await g.ev(`(() => { clearRDraft(); connectLot(1); const d = rdraft; clearRDraft(); return !!d; })()`), true, 'and with a way in, it still lays out a road');

  // (2) a skier without a trail heads for home
  const s = await g.ev(`(() => { demandForDay = () => 200; state.phase = 'closed'; state.time = DAY_OPEN; openDay(); state.speed = 0;
    for (let n = 0; n < 4000 && !guests.some((x) => x.st === 'ski'); n++) simStep(1);
    const k = guests.find((x) => x.st === 'ski'); if (!k) return 'no skier';
    k.T = null; let err = ''; countCrowd(); try { for (let n = 0; n < 20; n++) simStep(1); } catch (e) { err = e.message + ' @ ' + String(e.stack).split(String.fromCharCode(10)).slice(1, 4).join(' | '); }
    return { err, st: k.st === 'ski' && !k.T ? 'stuck' : 'moved', leaving: !!k.leaving }; })()`);
  eq(s, { err: '', st: 'moved', leaving: true }, 'a skier who lost their trail heads home and the day goes on');

  // (3) a browser add-on's error isn't reported; the game's own still is
  const e = await g.ev(`(() => { const n = errQueue.length;
    noteError("Cannot read properties of undefined (reading 'M_ID')", "TypeError: x\\n    at b (chrome-extension://abc/executors/200.js:1:761)");
    const addOn = errQueue.length - n; noteError('Game boom', 'TypeError: y\\n    at f (' + location.origin + '/:1:2)\\n    at chrome-extension://abc/x.js:1:1');
    return [addOn, errQueue.length - n]; })()`);
  eq(e, [0, 1], 'add-on errors are left out; a game error with an add-on frame further down still counts');
  assert(true, 'done');
}
