// Double-click (or double-tap) a middle point of a trail or road to remove it (a player asked how, Dec 11). Ends stay, and a
// drag between two clicks is a drag, not a removal.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.ev(SETUPS.juniperStarter);
  const settle = () => g.page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));

  // a trail's route: add a point, then double-click it away
  const n0 = await g.ev(`(() => { const t = realTrails()[0]; startTrailMove(t); insertTrailPoint(0); return draft.pts.length; })()`);
  await settle();
  const firstHandles = await g.ev(`[...document.querySelectorAll('#handles .handle:not(.insert)')].length`);
  eq(firstHandles, n0, 'a handle for each point');
  const p = await g.ev(`(() => { const el = draft.pts[1].el || [...document.querySelectorAll('#handles .handle:not(.insert)')][1], r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await g.page.mouse.dblclick(p.x, p.y); await settle();
  eq(await g.ev(`draft.pts.length`), n0 - 1, 'double-clicking a middle point removes it');
  // the first point stays
  const e0 = await g.ev(`(() => { const el = [...document.querySelectorAll('#handles .handle:not(.insert)')][0], r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await g.page.mouse.dblclick(e0.x, e0.y); await settle();
  eq(await g.ev(`draft.pts.length`), n0 - 1, 'an end point stays');
  await g.ev(`cancelTrailMove()`);

  // a road: double-click a bend away
  const r0 = await g.ev(`(() => { setTool('roads'); startRoadEdit(MAIN_ROAD); const i = rdraft.pts.findIndex((q, k) => k > 0 && k < rdraft.pts.length - 1 && !isFixed(q)); window.__ri = i; return { n: rdraft.pts.length, i }; })()`);
  assert(r0.i > 0, 'the access road has a bend to remove');
  {
    await settle(); await settle();
    const q = await g.ev(`(() => { const s = roadHandleEls.find((x) => x.h.k === 'pt' && x.h.i === window.__ri); if (!s) return { vis: false, n: roadHandleEls.length, tool: state.tool }; const p = rdraft.pts[window.__ri]; const r = s.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, vis: !s.el.hidden }; })()`);
    assert(q.vis, 'the road point is on screen: ' + JSON.stringify(q));
    await g.page.mouse.dblclick(q.x, q.y); await settle();
    eq(await g.ev(`rdraft.pts.length`), r0.n - 1, 'double-clicking a road bend removes it');
  }
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
