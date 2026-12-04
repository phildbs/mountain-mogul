// Make resort files (Save resort to a file, 4.31 on) with an older version of the game, for the old-files test:
// one on Juniper Ridge, one on a builder mountain (a recipe, retired in 4.3 but still played) and one on a
// hand-shaped mountain from the editor.
// node tests/capture-files.mjs <checkout of that release> <version>   e.g. ../mm-old/v4.31 4.31
import { readFileSync, writeFileSync } from 'fs';
import { gzipSync } from 'zlib';
const [root, tag] = process.argv.slice(2);
const OUT = new URL('./fixtures/files', import.meta.url).pathname;
const { startServer, launch, openGame, SETUPS } = await import(root + '/tests/harness.mjs');
const server = await startServer(), browser = await launch();
const days = `(n) => { for (let i = 0; i < n; i++) { if (state.phase !== 'closed') break; openDay(); let k = 0; while (state.phase === 'open' && k < 90000) { simStep(1.5); k++; } if (typeof nextDay === 'function' && state.phase !== 'closed') nextDay(); else if (!$('report').hidden && $('rpNext')) $('rpNext').click(); } }`;
// Any mountain: a lodge by the road's end, a double chair up from it and the gentlest trail back down.
const ANY = `(() => {
  const e = roadEnd(), out = [];
  let lodge = null;
  for (const [dx, dz] of [[0,-6],[6,-6],[-6,-6],[0,-10],[10,-8],[-10,-8],[12,0],[-12,0],[0,-14]]) { if (lodge) break; for (const r of [0, Math.PI/2]) { const b = evalBuilding('lodge', e.x + dx, e.z + dz, r); if (!b.problems.length) { commitBuilding(b, 'lodge', e.x + dx, e.z + dz, r); lodge = b; break; } } }
  if (lodge) out.push('lodge');
  let L = null;
  for (const [dx, dz] of [[0,-16],[8,-16],[-8,-16],[14,-12],[-14,-12],[0,-22],[16,-20],[-16,-20]]) { if (L) break;
    for (const up of [60, 50, 40, 30]) for (const sx of [0, 10, -10]) { const a = { x: e.x + dx, z: e.z + dz }, b = { x: a.x + sx, z: a.z - up };
      const i = evalLift(a, b, 'double'); if (!i.problems.length) { commitLift(i, 'double'); L = world.lifts[world.lifts.length - 1]; break; } if (L) break; } }
  if (!L) return out;
  out.push('lift'); computeNetwork();
  const found = [];
  for (const sx of [-1, 1]) for (const a of [6, 10, 14, 18]) for (const m of [0.35, 0.65]) {
    const z1 = L.b.z + (L.a.z - L.b.z) * m;
    const pts = [[L.b.x + 3 * sx, L.b.z + 2], [L.b.x + a * sx, z1], [L.a.x + 4 * sx, L.a.z - 2]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
    const t = evalTrail(pts, 'wide'); if (!t.an.problems.length) found.push({ t, pts });
  }
  const best = found.sort((p, q) => p.t.an.rating - q.t.an.rating || p.t.an.maxGrade - q.t.an.maxGrade)[0];
  if (best) { commitTrail(best.t, best.pts, 'wide'); out.push('trail'); }
  computeNetwork(); syncLabels();
  return out;
})()`;
async function file(g, name) {
  await g.ev(SETUPS.midwinter);
  await g.ev(`(${days})(3)`);
  await g.ev(`(() => { if (!$('report').hidden && $('rpNext')) $('rpNext').click(); openDay(); let k = 0; while (state.time < 690 && k < 90000) { simStep(1.5); k++; } })()`); // a day in progress
  const [dl] = await Promise.all([g.page.waitForEvent('download'), g.ev(`$('mFile').onclick()`)]);
  const text = readFileSync(await dl.path(), 'utf8'), f = JSON.parse(text), sv = f.save;
  const out = `${OUT}/v${tag}-${name}.mogul.json.gz`; writeFileSync(out, gzipSync(text));
  console.log(out.split('/').pop(), Math.round(text.length / 1024) + 'KB', sv.mt, 'phase', sv.clock.phase, 'lifts', sv.world.lifts.length, 'trails', sv.world.trails.length, 'blds', sv.world.buildings.length, 'errors', g.errors);
  await g.page.close();
}
// Juniper Ridge, as the old-saves test builds it
{ const g = await openGame(browser, server.url);
  await g.click('#startBtn'); await g.wait(400); await g.ev(SETUPS.juniperStarter);
  await file(g, 'juniper'); }
// a builder mountain, from its recipe
{ const g = await openGame(browser, server.url);
  await g.ev(`(() => { CUSTOM_OFF = false; openBuilder('79631382621k3p'); })()`); await g.click('#mbStart'); await g.reloaded(); // the builder is off for players
  if (await g.ev(`!$('startBtn').hidden && !!$('startBtn').offsetParent`)) await g.click('#startBtn');
  await g.wait(400); console.log('  recipe:', await g.ev(`MOUNTAIN.id`), JSON.stringify(await g.ev(ANY)));
  await file(g, 'recipe'); }
// a hand-shaped mountain: the editor's copy of Juniper Ridge, raised in one place, then played
{ const g = await openGame(browser, server.url, { query: '?editor=1', mountain: 'fresh' });
  await g.click('#edMaps');
  await g.ev(`document.getElementById('edFrom').value = 'juniper'`); await g.click('#crisis [data-ed-new=shape]'); await g.reloaded();
  await g.page.fill('#edAskName', 'Old File Peak'); await g.click('#edAskGo');
  await g.ev(`(() => { const p = { x: -40, z: -30 }; ED.tool = 'raise'; ED.r = 8; ED.k = 5; edStrokeStart(p); for (let i = 0; i < 20; i++) edBrush(p, 0.05); edStrokeEnd(); edRegrow(); edSave(); })()`);
  await g.click('#edPlay'); await g.reloaded();
  if (await g.ev(`!$('startBtn').hidden && !!$('startBtn').offsetParent`)) await g.click('#startBtn');
  await g.wait(400); console.log('  hand:', await g.ev(`MOUNTAIN.id`), await g.ev(SETUPS.juniperStarter));
  await file(g, 'hand'); }
await browser.close(); server.close();
