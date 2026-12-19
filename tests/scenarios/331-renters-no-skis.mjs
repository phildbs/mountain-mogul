// Renters walk to the rental shop in boots (forum, Dec 19: "when skiers go to the Ski Rental, they already have skis
// on"): no skis are drawn while g.needsRental, and no guest skis, queues or rides still waiting to rent.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const shop = await g.ev(`(() => {
    state.cash = 1e8;
    if (world.buildings.some((b) => b.type === 'rental')) return true;
    const L = world.buildings.find((b) => b.type === 'lodge');
    for (let r = 4; r < 30; r += 0.5) for (let a = 0; a < 24; a++) {
      const x = L.door.x + Math.cos(a / 24 * 6.283) * r, z = L.door.z + Math.sin(a / 24 * 6.283) * r, i = evalBuilding('rental', x, z, 0);
      if (i && !(i.problems || []).length) { commitBuilding(i, 'rental', x, z, 0); computeNetwork(); return true; }
    }
    return false;
  })()`);
  assert(shop, 'a rental shop by the lodge');
  const r = await g.ev(`(() => {
    let seed = 11; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    demandForDay = () => 1500; state.reputation = 1.3; state.day = 41; state.phase = 'closed'; state.time = DAY_OPEN; openDay(); state.speed = 0;
    const seen = new Set(), bad = new Set(), drawnBad = new Set(), m = new THREE.Matrix4();
    let n = 0, fitted = 0;
    while (state.phase === 'open' && state.time < closeTime() && n++ < 99999) {
      simStep(1.5);
      if (n % 20) continue;
      for (const x of guests) {
        if (x.needsRental) { seen.add(x.id); if (['ski', 'queue', 'ride', 'chair'].includes(x.st)) bad.add(x.id + ':' + x.st); }
        else if (seen.has(x.id)) fitted++;
      }
      // what is drawn: the guest's skis are scaled to nothing while they still need to rent
      const R = guests.find((x) => x.needsRental && x.st === 'walk');
      if (R) { writeFig(0, R.x, 1, R.z, 0, 1, R); m.fromArray(figMeshes.skis.instanceMatrix.array, 0); if (!m.equals(NO_SKIS)) drawnBad.add(R.id); }
    }
    return { renters: seen.size, fitted: fitted > 0, bad: [...bad].slice(0, 5), drawnBad: drawnBad.size };
  })()`);
  assert(r.renters > 20 && r.fitted, `renters came and got fitted (${JSON.stringify(r)})`);
  eq([r.bad, r.drawnBad], [[], 0], 'nobody skis or rides before renting, and renters walk without skis');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `${r.renters} renters`;
}
