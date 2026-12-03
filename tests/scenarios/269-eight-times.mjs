// Players asked for faster days: an 8× button. A busy resort that can't keep up runs as fast as the computer allows
// (each frame simulates for SIM_BUDGET ms at most, so the picture stays smooth) and says so once a session.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(200);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.welcomed = true; select(null); openDay(); })()`);
  await g.click('#tbSpeed button[data-s="8"]');
  eq(await g.ev(`[state.speed, document.querySelector('#tbSpeed button[data-s="8"]').getAttribute('aria-pressed')]`), [8, 'true'], 'the 8× button sets 8×');
  const t0 = await g.ev('state.time'); await g.wait(3000); const t1 = await g.ev('state.time');
  assert(t1 - t0 > 3 * 4, `a small resort really runs faster than 4× (${(t1 - t0).toFixed(1)} game minutes in 3 seconds)`);
  eq(await g.ev(`(() => { saveNow(); const sv = loadSave(); sv.clock.speed = 8; applySave(sv); const a = state.speed; sv.clock.speed = 16; applySave(sv); return [a, state.speed]; })()`), [8, 8], '8× is kept on load, and anything faster comes back as 8×');

  // The message, once, when the resort can't keep up
  const told = await g.ev(`(() => { state.speed = 0; const msgs = [], ot = toast; toast = (m) => msgs.push(m); speedSeen.want = 0; speedSeen.told = false;
    speedCheck(8, 0, 0.1); for (let i = 0; i < 60; i++) speedCheck(8, 0.3, 0.1); // 3 game minutes a second
    const one = msgs.slice(); for (let i = 0; i < 60; i++) speedCheck(8, 0.3, 0.1);
    speedSeen.told = false; speedSeen.want = 0; speedCheck(4, 0, 0.1); for (let i = 0; i < 60; i++) speedCheck(4, 0.39, 0.1); // keeping up near enough
    toast = ot; return [one, msgs.length]; })()`);
  assert(told[0].length === 1 && /8× runs at about 3×/.test(told[0][0]), 'says how fast it really runs: ' + told[0]);
  eq(told[1], 1, 'only once, and not when the speed nearly keeps up');
  eq(g.errors, [], 'no page errors');
}
