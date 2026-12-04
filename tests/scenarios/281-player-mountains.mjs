// Player mountains in the new-mountain list (4.39): shared mountains that 10 or more other players have built on, in
// a list of their own under the official mountains, most players first, with a Scenario tag; reported ones stay off;
// Start here starts a resort on one; a few days in, players are asked once to rate it.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  // Moss shares three mountains from the editor
  const a = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh' });
  await a.click('#edMaps'); await a.ev(`document.getElementById('edFrom').value = 'juniper'`); await a.click('#crisis [data-ed-new=shape]'); await a.reloaded();
  await a.ev(`__fakeSwitch('user-A', 'a@example.com')`);
  await a.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.profiles = { 'user-A': { name: 'Moss', public: true }, 'user-B': { name: 'Sam', public: true } }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await a.page.reload(); await a.reloaded();
  const share = async (name, raise, scn = null) => {
    await a.ev(`ED.scn = ${JSON.stringify(scn)}`);
    if (raise) await a.ev(`(() => { const p = { x: ${raise}, z: -40 }; ED.tool = 'raise'; edStrokeStart(p); for (let i = 0; i < 5; i++) edBrush(p, 0.05); edStrokeEnd(); })()`);
    return a.ev(`(async () => { ED.name = ${JSON.stringify(name)}; const doc = edDoc(), id = mapIdOf(doc); const r = await CLOUD.sb.rpc('share_mountain', { pid: id, pdoc: doc, pvertical: 1480, pallow: true }); return r.error ? r.error.message : id; })()`);
  };
  const A = await share('Alder Peak'), B = await share('Birch Bowl', 0, { goals: [{ k: 'guests', n: 500 }] }), C = await share('Cedar Knob', 30);
  // resorts on them: A by 11 other players, B (a scenario) by 12 (and Moss twice: the maker doesn't count), C by 3
  await a.page.evaluate(([A, B, C]) => {
    const d = JSON.parse(localStorage.getItem('FAKE_DB'));
    const add = (mt, n, tag) => { for (let i = 0; i < n; i++) d.rows.push({ id: tag + i, owner: tag + 'o' + i, public: true, summary: { name: tag + i, mt } }); };
    add(A, 11, 'a'); add(B, 12, 'b'); add(C, 3, 'c');
    for (const i of [1, 2]) d.rows.push({ id: 'm' + i, owner: 'user-A', public: true, summary: { name: 'Mine' + i, mt: B } });
    localStorage.setItem('FAKE_DB', JSON.stringify(d));
  }, [A, B, C]);
  const db = await a.page.evaluate(() => localStorage.getItem('FAKE_DB'));
  // Sam, signed in, picks a new mountain
  const b = await openGame(browser, url);
  await b.page.evaluate((d) => localStorage.setItem('FAKE_DB', d), db);
  await b.ev(`__fakeSwitch('user-B', 'b@example.com')`); await b.page.reload(); await b.reloaded();
  const list = async () => { await b.page.waitForFunction(() => !document.querySelector('#pickList .pm-none') || !/Loading/.test(document.querySelector('#pickList').textContent), null, { timeout: 8000 });
    return b.ev(`[...document.querySelectorAll('#pickList .pm-row')].map((r) => [r.querySelector('.pm-name b').textContent, !!r.querySelector('.scn'), r.querySelector('small').textContent])`); };
  await b.click('[data-slot=new]');
  eq(await b.ev(`[...document.querySelectorAll('#titleSlots .pick-sec')].map((h) => h.textContent)`), ['Official mountains', 'Player mountains'], 'official mountains, then player mountains in a list of their own');
  eq(await list(), [['Birch Bowl', true, 'by Moss · 12 players'], ['Alder Peak', false, 'by Moss · 11 players']], 'player mountains with 10+ other players, most players first, the scenario tagged');
  await b.page.waitForFunction(() => document.querySelectorAll('#pickList .mb-pic img').length === 2, null, { timeout: 8000 });
  // a mountain's card opens over the list, which stays open behind it
  await b.click(`#pickList [data-slot=pmOpen][data-id="${B}"]`);
  await b.page.waitForFunction(() => !document.getElementById('crisis').hidden, null, { timeout: 8000 });
  assert(await b.ev(`!$('mtsBox').hidden && (() => { const r = $('crisis').querySelector('.modal').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + 20).closest('#crisis'); })() !== null`), 'the card is on top of the list');
  await b.click('#crNo'); await b.wait(200);
  // reported three times: off the list
  await b.page.evaluate((B) => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.sReports = [1, 2, 3].map((i) => ({ mountain_id: B, user_id: 'u' + i })); localStorage.setItem('FAKE_DB', JSON.stringify(d)); }, B);
  await b.ev(`PICKS.rows = null; renderPicks(); loadPicks()`);
  eq((await list()).map((r) => r[0]), ['Alder Peak'], 'a mountain reported three times stays off the list');
  // before the SQL is run: the browser's list stands in (all resorts count there)
  await b.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.noPicks = true; d.sReports = []; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await b.ev(`PICKS.rows = null; renderPicks(); loadPicks()`);
  eq((await list()).map((r) => r[0]), ['Birch Bowl', 'Alder Peak'], 'without the new database function, the most played shared mountains stand in');
  // Start here: a resort on Alder Peak
  await b.click(`#pickList [data-slot=pmPlay][data-id="${A}"]`); await b.reloaded();
  eq(await b.ev(`[MOUNTAIN.id, state.started, !!MOUNTAIN.hand, state.sandbox]`), [A, true, true, false], 'Start here starts a resort on it');
  // a few days in, overnight: asked once to rate it
  await b.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; $('title').hidden = true; $('menu').hidden = true; state.phase = 'closed'; state.seasonStats = { ...(state.seasonStats || {}), days: 2 }; })()`);
  await b.ev(`maybeRatePrompt()`); await b.wait(400);
  assert(await b.ev(`$('crisis').hidden`), 'not asked in the first days');
  await b.ev(`state.seasonStats.days = 5`); await b.ev(`maybeRatePrompt()`);
  await b.page.waitForFunction(() => !document.getElementById('crisis').hidden, null, { timeout: 8000 });
  assert((await b.ev(`$('crTitle').textContent`)).includes('How do you like Alder Peak?'), 'asked how they like it');
  await b.click('#crisis [data-star="4"]'); await b.wait(300);
  eq(await b.page.evaluate((A) => (JSON.parse(localStorage.getItem('FAKE_DB')).sRatings || []).filter((r) => r.mountain_id === A).map((r) => r.stars), A), [4], 'rated four stars');
  await b.click('#crNo'); await b.wait(200);
  await b.ev(`maybeRatePrompt()`); await b.wait(400);
  assert(await b.ev(`$('crisis').hidden`), 'only asked once');
  eq([...a.errors, ...b.errors], [], 'no page errors');
}
