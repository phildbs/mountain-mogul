// From a player at Sunrise (Nov 30): when night skiing started, everyone lined up at one lift (a 200-minute line) while
// a lift beside it to the same place had none. The night crowd arrives together, and guests walking to a lift through
// a guest area weren't counted in its line until they got there, so it looked empty to everyone deciding. Now they count.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7`);
  const r = await g.ev(`(() => { const i = evalLift({ x: 19, z: 56 }, { x: 17, z: -10 }, 'double'); if (i.problems.length) return i.problems.join('|');
    commitLift(i, 'double'); computeNetwork(); state.day = 41; openDay(); state.speed = 0;
    const [L, M] = world.lifts; simStep(1.5);
    const before = [Math.round(liftWait(L)), Math.round(liftWait(M))];
    // 120 guests already walking over to L through a guest area, none in its line yet
    const fake = Array.from({ length: 120 }, (_, k) => ({ id: -1 - k, st: 'walk', then: { k: 'hubWalk', path: [], next: { k: 'hubQueue', lid: L.id, aid: 0 } } }));
    guests.push(...fake); simStep(1.5); hubLineAt = -1;
    const walking = [Math.round(liftWait(L)), Math.round(liftWaitShown(L)), Math.round(liftWait(M))];
    // one more sets off this same step: counted at once, so the next guest deciding sees it too
    const x = { id: -999, st: 'walk', x: 0, z: 0, then: null }; guests.push(x);
    const n0 = hubComing(L); setMove(x, { x: 1, z: 1 }, 'walk', { k: 'hubEnter', aid: 0, x: 1, z: 1, next: { k: 'hubQueue', lid: L.id, aid: 0 } });
    const n1 = hubComing(L); setMove(x, { x: 2, z: 2 }, 'walk', { k: 'hubWalk', path: [], next: { k: 'hubQueue', lid: L.id, aid: 0 } });
    const n2 = hubComing(L);
    for (const f of [...fake, x]) guests.splice(guests.indexOf(f), 1); hubLineAt = -1;
    return { before, walking, added: [n1 - n0, n2 - n1], after: Math.round(liftWait(L)) }; })()`);
  assert(typeof r === 'object', `set up (${r})`);
  assert(r.walking[0] > r.before[0] + 10, `guests walking over count toward the lift's wait (${r.before[0]} → ${r.walking[0]} min)`);
  eq(r.walking[1], r.before[0], 'the wait shown on the map is still the line you can see');
  eq(r.walking[2], r.before[1], 'the other lift is unaffected');
  eq(r.added, [1, 0], 'a guest setting off mid-step counts once, not again at each corner of the walk');
  eq(r.after, r.before[0], 'once they are gone, so is the count');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
