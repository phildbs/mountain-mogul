// Land of a mountain's own (4.39): the maker paints 16-unit squares in the editor (yours at start, for sale, lease only,
// never), the outer ring included. A resort on it starts with only its own squares; squares touching your land can be
// taken (lease-only ones only leased), each half a usual parcel's price step; land further out has no tag until then.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const a = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh' });
  await a.click('#edMaps'); await a.ev(`document.getElementById('edFrom').value = 'juniper'`); await a.click('#crisis [data-ed-new=shape]'); await a.reloaded();
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; ED.unnamed = false; })()`);
  const id0 = await a.ev(`mapIdOf(edDoc())`);
  eq(await a.ev(`[edDoc().land === undefined, edLandWords()]`), [true, 'The usual land: 632 acres to start, 278 acres for sale'], 'before painting: the usual land, and no land in the document');
  // the land tile shows its four choices; painting snaps to squares
  await a.click('#edPanel [data-tool=land]');
  assert(await a.ev(`!$('edLandRow').hidden && $('edSizeRow').hidden && !!edLandMesh`), 'Land shows what to paint, no brush size, and the squares in colour');
  const paint = (cells, code) => a.ev(`(() => { ED.landPaint = ${code}; ED.tool = 'land'; ED.paint = true; for (const [a, b] of ${JSON.stringify(cells)}) { edStrokeStart({ x: a * LSQ + 5 - HALF, z: b * LSQ + 11 - HALF }); edStrokeEnd(); } edSync(); })()`);
  const [ea, eb] = await a.ev(`[Math.floor((roadEnd().x + HALF) / LSQ), Math.floor((roadEnd().z + HALF) / LSQ)]`);
  const all = []; for (let b = 0; b < 14; b++) for (let x = 0; x < 14; x++) all.push([x, b]);
  await paint(all, 4); // nothing for sale
  await paint([[ea, eb], [ea - 1, eb], [ea, eb - 1]], 1); // a small start round the base
  await paint([[ea + 1, eb], [ea + 2, eb], [0, 0]], 2); // two for sale beside it (one past it), and a corner of the outer ring
  await paint([[ea, eb - 2]], 3); // lease only, beside the start's top
  eq(await a.ev(`[ED.land.reduce((n, c) => n + (c === 1), 0), ED.land.reduce((n, c) => n + (c === 2), 0), ED.land.reduce((n, c) => n + (c === 3), 0), ED.land[0]]`), [3, 3, 1, 2], 'squares painted, the outer ring too');
  eq(await a.ev(`[inProperty(roadEnd().x, roadEnd().z), inProperty(roadEnd().x + 2 * LSQ, roadEnd().z), PARCELS.length]`), [true, false, 4], 'the editor follows: the start is yours, the rest isn’t, and each square for sale or lease is a parcel');
  assert(await a.ev(`edCheck().every((c) => c.ok)`), 'ready to play, with the base on the start');
  // undo takes back the last stroke; the base off the start is caught
  await a.ev(`edUndo(false)`); eq(await a.ev(`ED.land[(${eb} - 2) * LN + ${ea}]`), 4, 'Undo takes back painting');
  await a.ev(`edUndo(true)`); eq(await a.ev(`ED.land[(${eb} - 2) * LN + ${ea}]`), 3, 'and Redo puts it back');
  await paint([[ea, eb]], 4);
  assert(await a.ev(`edCheck().some((c) => !c.ok && /isn’t on land a resort starts with/.test(c.html))`), 'a base off the starting land is caught before Play');
  await paint([[ea, eb]], 1);
  const doc = await a.ev(`edDoc()`), id = await a.ev(`mapIdOf(edDoc())`);
  assert(typeof doc.land === 'string' && doc.land.length === 196 && id !== id0, 'the land goes in the document, so it’s another mountain');
  // the draft keeps it over a reload
  await a.ev(`ED.saved = false; edSave()`); await a.page.reload(); await a.reloaded();
  eq(await a.ev(`ED.land && ED.land.join('')`), doc.land, 'the draft keeps its land');
  // Reset goes back to the usual land
  await a.ev(`edPush(); ED.land = null; setLandMap(null); edSync()`);
  eq(await a.ev(`[edDoc().land === undefined, inProperty(roadEnd().x + 2 * LSQ, roadEnd().z), PARCELS.length]`), [true, true, 24], 'Reset: the usual property and its 24 parcels again');
  await a.ev(`edUndo(false)`);
  eq(await a.ev(`edDoc().land`), doc.land, 'and Undo brings the painted land back');
  // play it (normal game): the resort starts with three squares
  await a.ev(`(() => { setSandboxNext(false); ED.saved = false; edSave(); const id = keepMapDoc(edDoc()); sessionStorage.setItem(BOOT_KEY, JSON.stringify({ then: 'newMap', mt: id })); location.href = location.pathname; })()`).catch(() => {});
  await a.reloaded();
  eq(await a.ev(`[MOUNTAIN.id, !!LANDMAP, ownedAcres(), PARCELS.length]`), [id, true, Math.round(3 * 256 * 0.0247), 4], 'a resort on it starts with only its own squares');
  // what's off your land: no building, no clearing
  eq(await a.ev(`[inProperty(roadEnd().x, roadEnd().z), inProperty(roadEnd().x + 2 * LSQ, roadEnd().z), inProperty(-HALF + 5, -HALF + 5)]`), [true, false, false], 'only the start is yours');
  // land: once open, the squares touching the start have tags; the one past them and the outer ring don't
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; state.seasonStats = { ...(state.seasonStats || {}), days: 7 }; state.phase = 'closed'; state.cash = 5e6; })()`);
  const P = (dx, dy) => `Q${ea + dx}_${eb + dy}`;
  eq(await a.ev(`PARCELS.filter((p) => !landFar(p)).map((p) => p.id).sort()`), [P(1, 0), P(0, -2)].sort(), 'only squares touching your land can be taken');
  await a.ev(`openManage('land')`); await a.wait(400);
  const panel = await a.ev(`document.getElementById('sheet').textContent.replace(/\\s+/g, ' ')`);
  assert(/2 more parcels lie further out/.test(panel), `the panel says how many lie further out (${panel.slice(0, 300)})`);
  eq(await a.ev(`landTagEls.size`), 2, 'two price tags on the map');
  // lease only: no Buy
  await a.ev(`landSel = '${P(0, -2)}'; renderSheet()`);
  eq(await a.ev(`[!!document.querySelector('#sheet [data-action=landBuy]'), !!document.querySelector('#sheet [data-action=landLease]')]`), [false, true], 'a lease-only square can only be leased');
  await a.ev(`landTake('${P(0, -2)}', 'buy')`); eq(await a.ev(`state.land.length`), 0, 'and buying it is refused');
  // buy the one beside the base: half a step dearer for the next
  const p1 = await a.ev(`landPrice(PARCELS.find((p) => p.id === '${P(2, 0)}'))`);
  await a.ev(`landTake('${P(1, 0)}', 'buy')`);
  const p2 = await a.ev(`landPrice(PARCELS.find((p) => p.id === '${P(2, 0)}'))`);
  eq(p2 === Math.round(p1 * 1.075 / 10000) * 10000, true, `each square makes the next 7.5% dearer, to the nearest $10k (${p1} → ${p2})`);
  // permits through: it's yours, and the one past it can be taken now
  await a.ev(`(() => { for (let i = 0; i < 3; i++) landOvernight(); })()`);
  eq(await a.ev(`[inProperty(roadEnd().x + LSQ, roadEnd().z), landReachable(PARCELS.find((p) => p.id === '${P(2, 0)}')), ownedAcres()]`), [true, true, Math.round(4 * 256 * 0.0247)], 'bought: yours, and the next square along opens up');
  // saved and loaded: the land comes back
  await a.ev(`saveNow()`); await a.page.reload(); await a.reloaded();
  eq(await a.ev(`[state.land.length, inProperty(roadEnd().x + LSQ, roadEnd().z), ownedAcres()]`), [1, true, Math.round(4 * 256 * 0.0247)], 'kept over a reload');
  eq(a.errors, [], 'no page errors');
}
