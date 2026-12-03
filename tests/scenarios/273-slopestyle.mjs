// Slopestyle contest (4.36): needs a terrain park; riders go big off the features with a crowd below and a winner in the
// report. Booked regional with no grandstand, the day is marked down for the missing setup.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; state.day = 14; state.passPrice = 0; refreshSnowState(todayWx()); })()`);
  assert(/terrain park/.test(await g.ev(`eventSlot('slope').why`)), 'no park, no slopestyle');
  const at = `((t, at, side = 0) => { const sp = featFrame(t, at * t.len), hw = sampleHW(t, t.samples[sp.i]) * side; return { x: sp.x - sp.dz * hw, z: sp.z + sp.dx * hw }; })`;
  const n = await g.ev(`(() => { const t = realTrails()[0], at = ${at}; setTool('trail'); renderSheet(); document.querySelector('[data-action="trailMode"][data-v="tpark"]').click();
    for (const f of [0.35, 0.6]) { const pk = document.querySelector('#sheet [data-action="parkPick"][data-v="jump"]'); if (pk) pk.click(); parkTap(at(t, f)); document.querySelector('#sheet [data-action="parkBuild"]').click(); }
    setTool('explore'); return t.fx.length; })()`);
  eq(n, 2, 'two jumps in the park');
  eq(await g.ev(`parkTrail() && parkTrail().id`), await g.ev(`realTrails()[0].id`), 'the park trail is the venue');
  await g.ev(`(() => { evPick = { sat: 18, size: 1 }; bookEvent('slope'); })()`);
  eq(await g.ev(`state.events.map((e) => [e.type, e.days])`), [['slope', [18]]], 'booked');
  await g.ev(`(() => { while (state.day < 18) waitDay(); for (let k = 0; k < NV*NV; k++) NS[k] = 50; refreshSnowState(todayWx()); refreshTimebar(true); })()`);
  assert(/Slopestyle today/.test(await g.ev(`$('tbSub').innerText`)), 'the top bar says so');
  const r0 = await g.ev(`state.reputation`);
  await g.ev(`openDay()`);
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < 700 && n < 90000) { simStep(1.5); n++; } })()`);
  const drawn = await g.ev(`(() => { const T = parkTrail(), n = drawSlope(0); let air = 0; for (let i = 0; i < n; i++) { const a = figMeshes.jacket.instanceMatrix.array, x = a[i * 16 + 12], y = a[i * 16 + 13], z = a[i * 16 + 14]; if (y > heightAt(x, z) + 0.3) air++; } return { n, air }; })()`);
  assert(drawn.n > 20, `riders and a crowd are drawn: ${JSON.stringify(drawn)}`);
  await g.ev(SETUPS.finishDay);
  const r = await g.ev(`state.lastReport`);
  assert(r.slope && r.slope.runs > 20 && r.slope.best.pts >= 62, `contest results: ${JSON.stringify(r.slope)}`);
  assert(/riders threw tricks/.test(await g.ev(`$('rpBody').innerText`)), 'the report has the contest');
  const setup = r.evGrade.checks.find((c) => c.key === 'setup');
  eq([setup.ok, setup.pen], [false, 12], 'no grandstand: marked down');
  assert(/a grandstand by the terrain park/.test(setup.text), `and says what was missing: ${setup.text}`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
