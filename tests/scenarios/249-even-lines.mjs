// Two restaurants side by side, one with a 90-minute line and the other half empty (Hawk Point, Nov 30). Guests
// picking a place counted only the line already there, not everyone walking over, so a crowd deciding at once all
// chose the same one; and at closing, diners went to the nearest restaurant whatever its line. Before: a 48-minute
// line at one while the other had free seats.
// It checks the line as it stands (lineWait, the wait shown over a building), not the estimate guests choose by, which
// counts everyone walking over and jumps for a moment when a few arrive at once; and over a few days, not one: longer
// walks round the woods (4.32.3) pushed one day's brief estimate to 16 min with 2 in line.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const days = [];
  for (const SEED of [7, 3, 11, 99]) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const r = await g.ev(`(() => {
    state.cash = 5e7; state.reputation = 1.4; BTYPES.fine.seats = 14; // small, so lines form
    const R = [];
    for (const [x, z] of [[16, 60], [20, 60], [-8, 60], [-4, 60], [20, 54], [24, 54], [-10, 66], [-6, 66], [24, 64], [12, 68], [16, 68], [8, 64]]) {
      if (R.length >= 2) break;
      for (const rot of [0, Math.PI / 2]) { const b = evalBuilding('fine', x, z, rot); if (!b.problems.length) { R.push(commitBuilding(b, 'fine', x, z, rot) || world.buildings.at(-1)); computeNetwork(); break; } }
    }
    if (R.length < 2) return null;
    let seed = ${SEED}; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    demandForDay = () => 2600; state.day = 41; state.phase = 'closed'; state.time = DAY_OPEN; openDay(); state.speed = 0;
    let n = 0, worst = 0, at = 0, gap = 0, k = 0; const peak = [0, 0];
    while (state.phase === 'open' && n++ < 99999) {
      simStep(1.5);
      for (const x of guests) x.fancy = true; // everyone likes fine dining today
      const q = R.map((B) => B.q.seat.length), w = R.map((B) => estWait(B, 'finedine')), line = R.map((B) => lineWait(B, 'seat'));
      peak[0] = Math.max(peak[0], q[0]); peak[1] = Math.max(peak[1], q[1]);
      const lo = q[0] > q[1] ? 1 : 0; // a line at one while the other has room
      if (Math.max(...q) > 0 && R[lo].used.seat < poolSlots(R[lo], 'seat') * 0.7 && Math.max(...line) > worst) { worst = Math.max(...line); at = Math.round(state.time); }
      if (state.time > 660 && state.time < 900) { gap += Math.abs(w[0] - w[1]); k++; }
    }
    return { peak, worst: Math.round(worst), at, gap: Math.round(gap / Math.max(1, k)), served: R.map((B) => (B.yday || B.today || {}).visits || 0) };
  })()`);
  assert(r, 'two fine dining restaurants were built side by side');
  assert(r.worst <= 15, `no long line at one while the other has room (day ${SEED}: worst ${r.worst} min at ${r.at})`);
  assert(r.gap <= 4, `their lines stay about even over lunch (day ${SEED}: ${r.gap} min apart on average)`);
  eq(g.errors, [], 'no errors');
  await g.page.close();
  days.push(r);
  }
  return `worst ${Math.max(...days.map((r) => r.worst))} min, lunch lines ${days.map((r) => r.gap).join('/')} min apart, peak lines ${days.map((r) => r.peak.join('/')).join(', ')}`;
}
