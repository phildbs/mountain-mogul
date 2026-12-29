// Five mountains per account, wherever a new one starts. The mountain editor and Look around keep no list of mountains, and
// nothing counted until the sign-in finished, so Play there started a sixth that could never save online (Dec 28, 2026).
import { openGame, eq, assert } from '../harness.mjs';
const toastOf = (g) => g.ev(`document.getElementById('toast').textContent`);
const rowId = (n) => `00000000-0000-4000-8000-00000000000${n}`;
// n mountains online (and a season entry, which has a slot of its own), the first `here` of them on this device too
const own = (g, n, here) => g.page.evaluate(({ ids, here, sid }) => {
  const d = JSON.parse(localStorage.getItem('FAKE_DB')), at = new Date(Date.now() - 9e6).toISOString();
  d.rows = ids.map((id, i) => ({ id, owner: 'user-A', public: true, updated_at: at, summary: { name: 'R' + i, mt: 'juniper' }, save: { mt: 'juniper' } }));
  d.rows.push({ id: sid, owner: 'user-A', public: true, season: 'first-tracks', updated_at: at, summary: { name: 'S', mt: 'birch', cmp: { id: 'first-tracks' } }, save: { mt: 'birch' } });
  localStorage.setItem('FAKE_DB', JSON.stringify(d));
  const list = ids.slice(0, here).map((id, i) => ({ id, owner: 'user-A', mountain: 'juniper', name: 'R' + i, savedAt: Date.now(), localAt: Date.now(), baseAt: Date.now(), seenAt: Date.now() }));
  list.push({ id: 'other', owner: 'user-B', mountain: 'juniper', name: 'Not mine', savedAt: 1 }); // another account's never counts
  localStorage.setItem(window.__dbg('SLOTS_KEY'), JSON.stringify({ active: ids[0], list }));
}, { ids: Array.from({ length: n }, (_, i) => rowId(i + 1)), here, sid: rowId(9) });
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh' });
  await g.click('#edMaps'); await g.ev(`document.getElementById('edFrom').value = 'juniper'`); await g.click('#crisis [data-ed-new=shape]'); await g.reloaded();
  await g.ev(`__fakeSwitch('user-A', 'a@example.com')`);
  await g.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.profiles = { 'user-A': { name: 'Moss', public: true } }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await g.page.reload(); await g.reloaded();
  await g.click('#edShare'); await g.page.waitForSelector('#edShareGo'); await g.click('#edShareGo');
  await g.page.waitForFunction(() => (JSON.parse(localStorage.getItem('FAKE_DB')).shared || []).length);
  const id = await g.ev('mapIdOf(edDoc())');
  await g.ev(`document.getElementById('crisis').hidden = true`);
  const refused = async (what) => { // says so, stays put, and nothing new on the list
    await g.page.waitForFunction(() => document.getElementById('toast').textContent.includes('You can keep 5 mountains'), null, { timeout: 8000 }).catch(() => {});
    assert((await toastOf(g)).includes('You can keep 5 mountains'), `${what}: refused, and says why`);
    eq(await g.page.evaluate(() => sessionStorage.getItem('skiTycoon.juniperRidge.v1.boot')), null, `${what}: no new resort on its way`);
  };
  // the editor's Play, with all five on this device, then with four of them only online
  for (const here of [5, 1]) {
    await own(g, 5, here); await g.ev(`document.getElementById('toast').textContent = ''`);
    await g.click('#edPlay'); await refused(`editor, ${here} here`); assert(await g.ev('EDITOR'), 'still in the editor');
  }
  // Look around, from the shared mountain's card
  const look = async () => { await g.page.goto(`${url}?mountain=${id.slice(3)}`); await g.reloaded(); await g.page.waitForSelector('#smLook'); await g.click('#smLook'); await g.reloaded(); await g.page.waitForSelector('#lkPlay'); };
  await look();
  await g.click('#lkPlay'); await refused('Look around'); assert(await g.ev('!!LOOK'), 'still looking around');
  // the new page counts too, before it has signed in: with the ids it was brought, and by itself with all five on this device
  for (const [here, ids] of [[1, [1, 2, 3, 4, 5].map(rowId)], [5, undefined]]) {
    await own(g, 5, here);
    await g.page.evaluate((b) => sessionStorage.setItem('skiTycoon.juniperRidge.v1.boot', JSON.stringify(b)), { then: 'newMap', mt: id, ids });
    await g.page.goto(url); await g.reloaded();
    eq(await g.ev(`[state.started, slots.list.filter((s) => s.owner !== 'user-B' && !s.season && !/^0000/.test(s.id)).length]`), [false, 0], `the page that starts it refuses a sixth (${here} here)`);
  }
  eq(await g.ev(`(() => { const u = CLOUD.uid, o = CLOUD.own; CLOUD.uid = null; CLOUD.own = null; const n = usedSlots(); CLOUD.uid = u; CLOUD.own = o; return n; })()`), 5, 'the title counts them before the sign-in finishes');
  // with four (the season entry and another account's don't count), Look around starts the fifth, and it saves online
  await own(g, 4, 2); await look(); await g.click('#lkPlay'); await g.reloaded();
  await g.page.waitForFunction(() => window.__dbg('state.started && CLOUD.own && activeSlot() && activeSlot().owner === "user-A"'));
  eq(await g.ev('[MOUNTAIN.id, usedSlots()]'), [id, 5], 'the fifth starts');
  await g.ev(`(() => { saveNow(); CLOUD.lastUp = 0; return cloudSave(false); })()`);
  await g.page.waitForFunction(() => JSON.parse(localStorage.getItem('FAKE_DB')).rows.length === 6, null, { timeout: 8000 });
  eq(await g.ev('[CLOUD.error, !!activeSlot().full]'), ['', false], 'and saves online');
  eq(g.errors, [], 'no errors');
}
