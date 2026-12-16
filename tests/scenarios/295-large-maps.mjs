// Large maps (4.47): a mountain made in the editor can be Large, a bigger world round the same starting square with
// more land to buy. The size is in the mountain's document (and its id only then, so older mountains keep theirs),
// and the page is built at that size wherever the mountain is opened: the editor, a new resort, a reload.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const a = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh' });
  eq(await a.ev(`[MAP_SIZE, WN]`), [0, 224], 'the editor opens Standard');
  // a mountain kept from before, then the editor opened from the game: it asks first, size and all (Phil, Dec 13: it
  // used to reopen the old one, and Start over kept its size)
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; ED.unnamed = false; ED.name = 'Old one'; ED.E[5000] += 3; ED.saved = false; edSave(); location.href = location.pathname + '?editor=1&start=1'; })()`).catch(() => {});
  await a.reloaded();
  eq(await a.ev(`[!$('crisis').hidden, $('crTitle').textContent, $('crNo').textContent, location.search, document.querySelectorAll('#crisis [data-mapsize]').length]`),
    [true, 'Welcome back', 'Keep shaping Old one', '?editor=1', 2], 'opened from the game: keep shaping the old one, or a new one with its size first');
  // a new Large mountain from Juniper Ridge: the page comes back at its size
  await a.click('#crisis [data-mapsize="1"]');
  eq(await a.ev(`[...document.querySelectorAll('#crisis [data-mapsize]')].map((b) => b.getAttribute('aria-pressed'))`), ['false', 'true'], 'Large picked');
  await a.ev(`$('edFrom').value = 'juniper'`);
  await a.click('#crisis [data-ed-new=shape]'); await a.reloaded();
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; ED.unnamed = false; })()`);
  eq(await a.ev(`[MAP_SIZE, WN, LN, ED.from, edDoc().size]`), [1, 288, 18, 'juniper', 1], 'a Large draft, on a Large page');
  const std = await a.ev(`MOUNTAINS.juniper.height(0.4, 0.8)`), big = await a.ev(`MOUNTAIN.height(0.4, 0.8)`);
  assert(Math.abs(big / std - 1.3) < 0.02, `Juniper's shape grows every way, so slopes stay as steep (${std.toFixed(1)} → ${big.toFixed(1)})`);
  eq(await a.ev(`[ED.land, edLandWords() === \`The usual land: \${fmtAcres(startAcres())} to start, \${fmtAcres(Math.round(156 * 256 * ACRES_PER_CELL))} for sale\`]`), [null, true], 'its usual land: the start square, and everything inside the edge to buy');
  const id = await a.ev(`mapIdOf(edDoc())`);
  eq(await a.ev(`[validMapDoc(edDoc()), mapIdOf({ ...edDoc(), size: undefined }) !== mapIdOf(edDoc()), mapDocOf(edDoc()).size]`), [true, true, 1], 'the size is part of the document, and of its id');
  eq(await a.ev(`draftList().find((d) => d.key === ED.key).size`), 1, 'the list knows its size');
  assert(await a.ev(`edCheck().every((c) => c.ok)`), `ready to play (${JSON.stringify(await a.ev(`edCheck().filter((c) => !c.ok).map((c) => c.msg || c.html)`))})`);
  // play it: a new resort, on a Large page, with the start square and 156 squares round it to buy
  await a.ev(`(() => { setSandboxNext(false); ED.saved = false; edSave(); const id = keepMapDoc(edDoc()); sessionStorage.setItem(BOOT_KEY, JSON.stringify({ then: 'newMap', mt: id })); location.href = location.pathname; })()`).catch(() => {});
  await a.reloaded();
  eq(await a.ev(`[MOUNTAIN.id, MAP_SIZE, WN, MOUNTAIN.size, MOUNTAIN.level, PARCELS.length, ownedAcres() === startAcres()]`), [id, 1, 288, 1, 'Custom', 156, true], 'a resort on it: Large, the usual start, 156 squares to buy');
  eq(await a.ev(`[inProperty(roadEnd().x, roadEnd().z), inProperty(0, -HALF + 30), inProperty(0, -HALF + 5)]`), [true, false, false], 'the start is yours; the north is to buy; the edge is never for sale');
  // buy the square north of the start and put a lift's top on it
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; state.seasonStats = { ...(state.seasonStats || {}), days: 7 }; state.phase = 'closed'; state.cash = 5e7; })()`);
  const [sa, sb] = await a.ev(`[Math.floor(HALF / LSQ), PLAY0 / LSQ - 1]`), sq = `Q${sa}_${sb}`;
  eq(await a.ev(`!landFar(PARCELS.find((p) => p.id === '${sq}'))`), true, 'the square just north of the start can be taken');
  await a.ev(`landTake('${sq}', 'buy')`);
  await a.ev(`(() => { for (let i = 0; i < 3; i++) landOvernight(); })()`);
  const top = await a.ev(`({ x: ${sa} * LSQ + 8 - HALF, z: ${sb} * LSQ + 8 - HALF })`);
  eq(await a.ev(`inProperty(${top.x}, ${top.z})`), true, 'bought: it’s yours');
  const lift = await a.ev(`(() => { const t = { x: ${top.x}, z: ${top.z} }, b = { x: t.x, z: PLAY0 + 60 - HALF }; const i = evalLift(b, t, 'double'); return i.problems.filter((p) => /property/.test(p)); })()`);
  eq(lift, [], 'a lift can top out on land you bought');
  // saved and loaded, with only the save to say what the mountain is: still Large, still yours
  await a.ev(`(() => { saveNow(); for (const k of Object.keys(localStorage)) if (k.startsWith('mm.map.')) localStorage.removeItem(k); })()`);
  await a.page.reload(); await a.reloaded();
  eq(await a.ev(`[MOUNTAIN.id, MAP_SIZE, state.land.length, inProperty(${top.x}, ${top.z})]`), [id, 1, 1, true], 'kept over a reload, the size read from the save');
  await a.ev(`$('mTitle').onclick()`); await a.wait(300);
  eq(await a.ev(`[...document.querySelectorAll('#titleHero .newtag.large')].map((e) => e.textContent)`), ['Large'], 'the title wears a Large tag');
  const doc = await a.ev(`mapDocOf(MOUNTAIN.doc)`), h = await a.ev(`MOUNTAIN.height(0.4, 0.8)`);
  eq(a.errors, [], 'no page errors');
  await a.page.close();
  // everything else stays Standard
  const b = await openGame(browser, url);
  eq(await b.ev(`[MAP_SIZE, WN, PLAY0, FN, PARCELS.length, VIEW_Z]`), [0, 224, 32, 160, 24, -6], 'a built-in mountain is the same as ever');
  // a visit or a shared mountain's link from here: its document is kept for this tab only, and the page comes back Large
  eq(await b.ev(`keepMapDoc(${JSON.stringify(doc)}, true)`), id, 'a Standard page reads a Large document');
  eq(await b.ev(`[mountainDef('${id}').size, Math.abs(mountainDef('${id}').height(0.4, 0.8) - ${h}) < 1e-3, sizeTag(1).includes('Large')]`), [1, true, true], 'and its card: the same ground, read at its own size, and the tag');
  // a pond out past a Standard map's edge (High Peaks, Dec 15: its card wouldn't open from the browser)
  eq(await b.ev(`(() => { const P = []; for (let i = 0; i < 16; i++) P.push(50 * 4096 + (-117 + (i % 4)) + (i >> 2) * 4096); return [validMapDoc({ ...${JSON.stringify(doc)}, ponds: [P] }), validMapDoc({ ...${JSON.stringify(doc)}, ponds: [P], size: undefined })]; })()`), [true, false], 'a Large document’s pond is checked against its own edge');
  // shared: the list and the mountain's page tag it
  await b.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{}'); d.shared = [{ id: '${id}', owner: 'u-other', creator: 'Moss', name: ${JSON.stringify(doc.name)}, doc: ${JSON.stringify(doc)}, vertical: 1900, allow_copy: true, created_at: new Date().toISOString() }]; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await b.ev(`openMapBrowser()`);
  await b.page.waitForFunction(() => document.querySelector('#mbList .newtag.large'), null, { timeout: 8000 });
  await b.ev(`openSharedMountain('${id}')`);
  await b.page.waitForFunction(() => document.querySelector('#crTitle .newtag.large'), null, { timeout: 8000 });
  await b.ev(`$('crisis').hidden = true`);
  await b.ev(`(() => { sessionStorage.setItem(BOOT_KEY, JSON.stringify({ mt: '${id}' })); location.reload(); })()`).catch(() => {});
  await b.reloaded();
  eq(await b.ev(`[MOUNTAIN.id, MAP_SIZE, WN]`), [id, 1, 288], 'and opens it on a Large page');
  eq(b.errors, [], 'no page errors');
  await b.page.close();
}
