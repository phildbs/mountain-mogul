// The mountain maker's access road on a Large map, drawn by a quick swipe (feedback, Dec 15: "Access road on custom
// large maps is lagging, can't be placed"). On a phone slow to draw a Large map, a swipe could start and end between
// two frames: the road only took a point each frame, so it had one point and nothing happened. It now follows the
// finger itself and takes the spot where it lifts. Since 4.75 a road is a preview first: a tap puts the base there with
// a road in from the nearest edge, a short stroke counts as a tap, one ending outside the dashed line stays to be
// moved, and only Use road lays it.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const a = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh', width: 1080, height: 453, hasTouch: true });
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; ED.unnamed = false; ED.name = 'Old'; ED.E[5000] += 3; ED.saved = false; edSave(); location.href = location.pathname + '?editor=1&start=1'; })()`).catch(() => {});
  await a.reloaded();
  await a.click('#crisis [data-mapsize="1"]');
  await a.click('#crisis [data-ed-new=blank]'); await a.reloaded();
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; ED.unnamed = false; })()`);
  eq(await a.ev(`[MAP_SIZE, ED.noRoad]`), [1, true], 'a blank Large mountain, no road yet');
  await a.click('#edReady [data-pick=road]');
  for (let i = 0; i < 3; i++) { await a.click('#cOut'); await a.wait(300); } // a sideways phone: zoom out to see the edge
  const at = `(x, z) => { const v = new THREE.Vector3(x, heightAt(x, z), z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }`;
  // all in one go, with no frame between: down at the map's edge, one move, up inside the dashed line
  const swipe = (pts) => a.page.evaluate(({ pts }) => {
    const c = document.getElementById('view'); c.setPointerCapture = () => {}; // a made-up finger has nothing to capture
    const ev = (type, [x, y]) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true }));
    ev('pointerdown', pts[0]); for (const p of pts.slice(1, -1)) ev('pointermove', p); ev('pointerup', pts[pts.length - 1]);
  }, { pts });
  const base = `(() => { const r = edRoadOf(ED.prev).at(-1); return [Math.round(FU0 + r[0] * FN - HALF), Math.round(FV0 - r[1] * FN - HALF)]; })()`;
  // a tap: the base there, a road in from the nearest edge, nothing laid yet
  const tap = await a.ev(`(${at})(40, 20)`);
  await swipe([tap, tap]);
  eq(await a.ev(`[ED.noRoad, !!ED.prev, !$('edRoadCard').hidden, $('edPrevUse').disabled]`), [true, true, true, false], 'a tap shows a road to a base there, and lays none');
  const b0 = await a.ev(base); assert(Math.abs(b0[0] - 40) < 2 && Math.abs(b0[1] - 20) < 2, `the base where the tap was (${b0})`);
  // a short stroke (five units) counts as a tap: the base moves to where it ended
  const [s0, s1] = await a.ev(`[(${at})(10, 10), (${at})(10, 15)]`);
  await swipe([s0, s1]);
  const b1 = await a.ev(base); assert(Math.abs(b1[0] - 10) < 2 && Math.abs(b1[1] - 15) < 2, `a short stroke moves the base (${b1})`);
  // a stroke wholly outside the starting land: kept, to be moved, with Use road off
  const [o0, o1] = await a.ev(`[(${at})(HALF - 3, -60), (${at})(HALF - 3, -30)]`);
  await swipe([o0, o1]);
  eq(await a.ev(`[!!ED.prev, $('edPrevUse').disabled, /Move the base inside the dashed line/.test($('edRoadCard').textContent), ED.noRoad]`), [true, true, true, true], 'a base outside the dashed line is shown, and can’t be used');
  await a.click('#edPrevNo');
  eq(await a.ev(`[ED.prev, ED.noRoad]`), [null, true], 'Cancel drops it');
  const [e, m, i] = await a.ev(`[(${at})(40, HALF - 3), (${at})(40, 70), (${at})(40, 20)]`);
  assert(e[1] < 453 && i[1] > 0, `the edge and the end are on screen (${e.map(Math.round)} → ${i.map(Math.round)})`);
  await swipe([e, m, i]);
  eq(await a.ev(`[ED.noRoad, !!ED.prev]`), [true, true], 'the swipe shows the road');
  await a.click('#edPrevUse');
  await a.reloaded();
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; })()`);
  eq(await a.ev(`[MAP_SIZE, ED.noRoad, !!ED.road]`), [1, false, true], 'a quick swipe between two frames lays the road');
  assert(await a.ev(`inProperty(roadEnd().x, roadEnd().z)`), 'the base is where the swipe ended, inside the dashed line');
  eq(a.errors, [], 'no page errors');
  return 'a tap places the base, a one-frame swipe draws the road, Use road lays it on a Large map';
}
