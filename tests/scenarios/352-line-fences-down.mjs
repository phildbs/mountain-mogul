// 4.91.1 The fence round a lift's line comes down while the lift is closed (forum thread 52, James Rothman). Looks only.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const up = `(() => { updateChairs(); return world.lifts[0].lineG.visible; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { const L = world.lifts[0]; L.line = { ...lineDefault(L), shape: 'lanes', fence: 'mesh' }; dressLine(L); select(null); })()`);
  eq(await g.ev(up), false, 'down overnight');
  await g.ev(`select({ kind: 'lift', obj: world.lifts[0] })`); eq(await g.ev(up), true, 'shown for the picked lift');
  await g.click('[data-action=lineOpen]'); eq(await g.ev(up), true, 'and while placing it'); await g.ev(`closeLineTool(), select(null)`);
  eq(await g.ev(`withLook('day', () => { updateChairs(); return world.lifts[0].lineG.visible; })`), true, 'and in photos');
  await g.ev(`(() => { const w = todayWx(); w.wind = w.windPm = 5; setWindHolds(5); openDay(); state.speed = 0; while (state.time < 600) simStep(1.5); })()`);
  eq(await g.ev(up), true, 'up while it runs');
  await g.ev(`setWindHolds(90)`); eq(await g.ev(up), true, 'and in a wind hold'); await g.ev(`setWindHolds(5)`);
  // drawn on its own: a part in the lifts' shared batch would stay on screen when the fence is hidden
  eq(await g.ev(`(() => { liftBatchTick(true); const out = []; world.lifts[0].lineG.traverse((o) => { if (o.isMesh) out.push(o.layers.mask); }); return out.length > 1 && out.every((m) => m === 1); })()`), true, 'posts and all');
  // by hand
  await g.ev(`setLiftNow(world.lifts[0], 'off'), select({ kind: 'lift', obj: world.lifts[0] })`); eq(await g.ev(up), false, 'down when switched off, even with its card open');
  await g.ev(`setLiftNow(world.lifts[0], 'full')`); await g.ev(`world.lifts[0].open`); eq(await g.ev(up), true, 'back up');
  // at its closing time: the line boards first
  const d = await g.ev(`(() => { const L = world.lifts[0]; while (!(L.queue.length > 5) && state.time < 780) simStep(1.5); updateChairs(); hrsMap = { [L.id]: [0, state.time] }; updateChairs(); const first = L.lineG.visible, n = L.queue.length; let left = null, k = 0;
    while (L.lineG.visible && k++ < 9000) { simStep(1.5); updateChairs(); } left = L.queue.length + L.incoming; let back = 0; for (let i = 0; i < 1500; i++) { simStep(1.5); updateChairs(); if (L.lineG.visible) back++; } hrsMap = null; updateChairs(); return { n, first, left, back, again: L.lineG.visible }; })()`);
  assert(d.n > 5, `a line at closing (${JSON.stringify(d)})`); eq([d.first, d.left, d.back, d.again], [true, 0, 0, true], 'the line boards, it comes down once, and goes up again');
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5); select(null); })()`); eq(await g.ev(up), false, 'down after the day');
  eq(g.errors, [], 'no errors'); await g.page.close();
  // the preview's button
  const p = await openGame(browser, url, { query: '?liftDemo=1' });
  eq(await p.ev(up), true, 'the preview has a fence'); await p.click('#liftDemo [data-d=shut]'); assert(await p.ev(`hrsShut(world.lifts[0])`), 'closed'); await p.click('#liftDemo [data-d=shut]'); eq(await p.ev(`[hrsShut(world.lifts[0])]`), [false], 'and open');
  eq(p.errors, [], 'no errors in the preview'); await p.page.close();
}
