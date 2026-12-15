// The mountain maker's access road on a Large map, drawn by a quick swipe (feedback, Dec 15: "Access road on custom
// large maps is lagging, can't be placed"). On a phone slow to draw a Large map, a swipe could start and end between
// two frames: the road only took a point each frame, so it had one point and nothing happened. It now follows the
// finger itself and takes the spot where it lifts; a tap says how to draw one.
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
  // a tap: no road, but a word on how
  const tap = await a.ev(`(${at})(40, 20)`);
  await swipe([tap, tap]);
  assert(/Drag the road from the edge/.test(await a.ev(`[...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' ')`)), 'a tap says how to draw the road');
  eq(await a.ev(`ED.noRoad`), true, 'and draws none');
  const [e, m, i] = await a.ev(`[(${at})(40, HALF - 3), (${at})(40, 70), (${at})(40, 20)]`);
  assert(e[1] < 453 && i[1] > 0, `the edge and the end are on screen (${e.map(Math.round)} → ${i.map(Math.round)})`);
  await swipe([e, m, i]);
  await a.reloaded();
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; })()`);
  eq(await a.ev(`[MAP_SIZE, ED.noRoad, !!ED.road]`), [1, false, true], 'a quick swipe between two frames lays the road');
  assert(await a.ev(`inProperty(roadEnd().x, roadEnd().z)`), 'the base is where the swipe ended, inside the dashed line');
  eq(a.errors, [], 'no page errors');
  return 'a tap explains, a one-frame swipe lays the road on a Large map';
}
