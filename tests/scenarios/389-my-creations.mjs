// My creations (supabase/shared-mountain-versions.sql): a maker renames, describes, hides and pictures the mountains they
// share, all kept on the same page and link. Before that file is run, the page still links to them and stops sharing.
import { openGame, eq, assert } from '../harness.mjs';
const dlg = (g) => g.ev(`document.getElementById('crisis').hidden ? '' : document.getElementById('crBody').textContent.replace(/\\s+/g, ' ')`);
const DB = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('FAKE_DB')));
const setDB = (g, f, a) => g.page.evaluate(([f, a]) => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); (new Function('d', 'a', f))(d, a); localStorage.setItem('FAKE_DB', JSON.stringify(d)); }, [f, a]);
const toastHas = (g, t) => g.page.waitForFunction((t) => document.getElementById('toast').textContent.includes(t), t, { timeout: 8000 });
export default async function ({ browser, url }) {
  const a = await openGame(browser, url);
  assert(await a.ev(`document.getElementById('mineCard').hidden`), 'no My creations card for someone who has made nothing');
  await a.ev(`__fakeSwitch('user-A', 'a@example.com')`);
  await setDB(a, `d.profiles = { 'user-A': { name: 'Moss', public: true }, 'user-B': { name: 'Sam', public: true } }`);
  await a.page.reload(); await a.reloaded(); await a.page.waitForFunction(() => window.__fakeSwitch && !document.getElementById('titleAcct').hidden);
  const id = await a.ev(`(async () => { const doc = { v: 1, name: 'Eagle Peak', from: 'juniper', h: encodeHeights(gridOf(MOUNTAINS.juniper)) }, id = mapIdOf(doc); const r = await CLOUD.sb.rpc('share_mountain', { pid: id, pdoc: doc, pvertical: 1480, pallow: true }); return r.error ? r.error.message : id; })()`);
  await setDB(a, `d.rows.push({ id: 'r1', owner: 'user-B', public: true, summary: { name: 'R1', mt: a } }); d.sLikes = [{ mountain_id: a, user_id: 'user-B' }]`, id);
  // the list, from Custom mountains
  await a.click('#mapsCard'); await a.click('#mbMine'); await a.page.waitForSelector('#mcList .pm-row');
  assert(/Eagle Peak.*1 resort · 1 other player · ❤ 1/.test(await dlg(a)), `its totals (${await dlg(a)})`);
  await a.click('#mcList .btn[data-mc=manage]'); await a.page.waitForSelector('#mcForm');
  assert(await a.ev(`document.getElementById('mcSave').disabled`), 'nothing to save yet');
  // a word the filter blocks: nothing changes, and what was typed stays
  await a.page.fill('#mcName', 'Shit Hill'); await a.page.fill('#mcDescr', 'Steep off the top.'); await a.click('#mcSave'); await toastHas(a, 'name isn’t allowed');
  eq([(await DB(a)).shared[0].name, (await DB(a)).shared[0].descr || null, await a.ev(`document.getElementById('mcDescr').value`)], ['Eagle Peak', null, 'Steep off the top.'], 'refused whole, still typed in');
  // leaving with changes asks once
  await a.click('#crNo'); eq(await a.ev(`document.getElementById('crNo').textContent`), 'Leave without saving?', 'asks before leaving');
  await a.page.fill('#mcName', 'Hawk Peak'); await a.click('#mcSave'); await toastHas(a, 'It’s called Hawk Peak now');
  let m = (await DB(a)).shared[0];
  eq([m.id, m.name, m.descr, m.doc.name, (await DB(a)).sLikes.length], [id, 'Hawk Peak', 'Steep off the top.', 'Eagle Peak', 1], 'renamed and described: the same page, ground and likes');
  await a.page.waitForFunction(() => document.getElementById('mcName') && document.getElementById('mcName').disabled);
  assert((await dlg(a)).includes('You can rename it again on'), 'one new name a week, and it says when');
  // hidden: off the lists and the player page, still open by its link
  await a.click('#mcHide'); await a.click('#mcSave'); await toastHas(a, 'Saved.');
  eq((await DB(a)).shared[0].hidden, true, 'hidden');
  const db = await a.page.evaluate(() => localStorage.getItem('FAKE_DB'));
  const b = await openGame(browser, url);
  await b.page.evaluate((d) => localStorage.setItem('FAKE_DB', d), db); await b.page.goto(url + `?mountain=${id.slice(3)}`); await b.reloaded(); await b.page.waitForSelector('#smPlay');
  let t = await dlg(b);
  assert(t.includes('Hawk Peak') && t.includes('Steep off the top.') && !t.includes('Eagle'), `its link opens it, by its new name (${t.slice(0, 120)})`);
  eq(await b.ev(`(async () => [(await CLOUD.sb.rpc('shared_mountain_list', {})).data.length, await (openCreator('user-A'), new Promise((r) => { const w = () => (CR.st === 'ok' ? r(CR.mtns.length) : setTimeout(w, 50)); w(); }))])()`), [0, 0], 'off the list and its maker’s player page');
  await b.ev(`closeCreator()`); await b.click('#smPlay'); await b.reloaded();
  eq(await b.ev(`[MOUNTAIN.id, MOUNTAIN.name, MOUNTAIN.doc.name]`), [id, 'Hawk Peak', 'Eagle Peak'], 'a resort on it knows the new name; its ground is the same document');
  eq(b.errors, [], 'no errors for a visitor'); await b.page.close();
  // before the database file is run: links, copying and stopping still work
  await setDB(a, `d.noVersions = true; d.shared[0].hidden = false`); await a.ev(`openCreations()`); await a.page.waitForSelector('#mcList .pm-row'); await a.click('#mcList .btn[data-mc=manage]'); await a.page.waitForSelector('#mcForm');
  assert(await a.ev(`!document.getElementById('mcName') && !document.getElementById('mcHide')`), 'no renaming yet');
  await a.click('#mcCopy'); await a.click('#mcSave'); await toastHas(a, 'Saved.'); eq((await DB(a)).shared[0].allow_copy, false, 'copying off');
  await a.ev(`openSharedMountain('${id}')`); await a.page.waitForSelector('#smPlay'); assert((await dlg(a)).includes('Hawk Peak'), 'and its page opens');
  await setDB(a, `d.noVersions = false`); await a.page.reload(); await a.reloaded();
  assert(await a.ev(`!document.getElementById('mineCard').hidden`), 'the title now has a My creations card');
  await a.click('#mineCard'); await a.page.waitForSelector('#mcList .pm-row'); await a.click('#mcList .btn[data-mc=manage]'); await a.page.waitForSelector('#mcForm');
  // its picture, from any angle
  await a.click('#mcPic'); await a.reloaded(); await a.page.waitForSelector('#lkShot', { timeout: 15000 });
  eq(await a.ev(`[LOOK, document.getElementById('resortName').textContent]`), [id, 'Hawk Peak'], 'Change picture opens it in 3D');
  await a.click('#lkShot'); await a.reloaded(); await a.page.waitForSelector('#mcList .pm-row', { timeout: 15000 });
  assert(/^data:image\/jpeg;base64,/.test((await DB(a)).shared[0].photo || ''), 'the view is its picture, and it’s back to My creations');
  await a.click('#mcList .btn[data-mc=manage]'); await a.page.waitForSelector('#mcStop'); await a.click('#mcStop');
  assert((await a.ev(`document.getElementById('mcStop').textContent`)).includes('Hiding it keeps them'), 'stopping says what goes, and what hiding does');
  await a.click('#mcStop'); await toastHas(a, 'It’s not shared any more'); eq((await DB(a)).shared.length, 0, 'gone');
  eq(a.errors, [], 'no errors for the maker'); await a.page.close();
  // the preview: nothing is asked of the server, nothing kept
  const c = await openGame(browser, url, { query: '?creationsDemo=1' }); await c.page.waitForSelector('#mcList .pm-row');
  const was = await c.page.evaluate(() => localStorage.getItem('FAKE_DB'));
  eq(await c.ev(`[NO_SAVE, document.querySelectorAll('#mcList .pm-row').length]`), [true, 3], 'three sample mountains');
  await c.click('#mcList .btn[data-mc=manage]'); await c.page.fill('#mcName', 'Preview Peak'); await c.click('#mcSave'); await toastHas(c, 'Preview Peak');
  await c.page.reload(); await c.reloaded(); await c.page.waitForSelector('#mcList .pm-row'); assert((await dlg(c)).includes('Preview Peak'), 'kept for this tab');
  await c.click('#mcAgain'); await c.reloaded(); await c.page.waitForSelector('#mcList .pm-row'); assert((await dlg(c)).includes('Eagle Peak'), 'Start again puts them back');
  eq(await c.page.evaluate(() => localStorage.getItem('FAKE_DB')), was, 'the database never heard about it');
  eq(c.errors, [], 'no errors in the preview'); await c.page.close();
}
