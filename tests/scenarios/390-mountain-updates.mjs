// Updating a shared mountain (supabase/shared-mountain-versions.sql): the page keeps its link, likes and resorts, new resorts
// start on the new version, and resorts already on it stay on theirs, with a note that there's a newer one.
import { openGame, eq, assert } from '../harness.mjs';
const dlg = (g) => g.ev(`document.getElementById('crisis').hidden ? '' : document.getElementById('crBody').textContent.replace(/\\s+/g, ' ')`);
const DB = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('FAKE_DB')));
const setDB = (g, f, a) => g.page.evaluate(([f, a]) => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); (new Function('d', 'a', f))(d, a); localStorage.setItem('FAKE_DB', JSON.stringify(d)); }, [f, a]);
const toastHas = (g, t) => g.page.waitForFunction((t) => document.getElementById('toast').textContent.includes(t), t, { timeout: 8000 });
const raise = (g, x) => g.ev(`(() => { const p = { x: ${x}, z: -40 }; ED.tool = 'raise'; edStrokeStart(p); for (let i = 0; i < 5; i++) edBrush(p, 0.05); edStrokeEnd(); edSave(); })()`);
const share = async (g) => { await g.ev(`document.getElementById('crisis').hidden = true`); await g.click('#edShare'); await g.page.waitForFunction(() => !document.getElementById('crisis').hidden); };
export default async function ({ browser, url }) {
  const a = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh' });
  await a.click('#edMaps'); await a.ev(`document.getElementById('edFrom').value = 'juniper'`); await a.click('#crisis [data-ed-new=shape]'); await a.reloaded();
  await a.ev(`__fakeSwitch('user-A', 'a@example.com')`); await setDB(a, `d.profiles = { 'user-A': { name: 'Moss', public: true }, 'user-B': { name: 'Sam', public: true } }`);
  await a.page.reload(); await a.reloaded();
  await a.ev(`(() => { ED.name = 'Eagle Peak'; ED.unnamed = false; ED.saved = false; edSave(); document.getElementById('crisis').hidden = true; })()`);
  await share(a); assert(!(await dlg(a)).includes('Update'), 'nothing to update the first time'); await a.click('#edShareGo'); await a.page.waitForSelector('#edCopyLink');
  const one = await a.ev('mapIdOf(edDoc())');
  eq(await a.ev(`JSON.parse(localStorage.getItem(DRAFT_KEY + ED.key)).of`), one, 'the draft remembers which mountain it is');
  // Sam starts a resort on it, and likes it
  const b = await openGame(browser, url);
  await b.page.evaluate((d) => localStorage.setItem('FAKE_DB', d), await a.page.evaluate(() => localStorage.getItem('FAKE_DB')));
  await b.ev(`__fakeSwitch('user-B', 'b@example.com')`); await b.page.goto(url + `?mountain=${one.slice(3)}`); await b.reloaded(); await b.page.waitForSelector('#smPlay');
  await b.click('#crisis [data-like]'); await b.wait(200); await b.click('#smPlay'); await b.reloaded(); eq(await b.ev(`[MOUNTAIN.id, state.started]`), [one, true], 'Sam’s resort is on the first version');
  await b.ev(`saveNow()`);
  await setDB(a, `d.sLikes = [{ mountain_id: a, user_id: 'user-B' }]; d.rows.push({ id: 'sam', owner: 'user-B', public: true, summary: { name: 'Sam’s', mt: a } })`, one);
  // Moss renames it, shapes it further, and shares that as an update
  await setDB(a, `d.shared[0].name = 'Hawk Peak'`); await raise(a, 0); await share(a);
  eq(await a.ev(`[document.querySelector('#crisis [name=shHow]:checked').value, document.getElementById('edShareGo').textContent, document.getElementById('shNew').hidden]`), ['update', 'Share the update', true], 'an update is offered first');
  assert((await dlg(a)).includes('Update Hawk Peak'), 'to the mountain by its name now');
  await a.page.fill('#shNote', 'Higher summit'); await a.click('#edShareGo'); await toastHas(a, 'Hawk Peak is updated');
  let m = (await DB(a)).shared; const two = m[0].cur;
  eq([m.length, m[0].id, m[0].vers.length, m[0].vers[0].note, m[0].vers[0].doc.name, two !== one], [1, one, 1, 'Higher summit', 'Hawk Peak', true], 'one mountain, two versions');
  assert((await dlg(a)).includes('Shared.') && await a.ev(`document.querySelector('.ed-link input').value.endsWith('?mountain=${one.slice(3)}')`), 'and the same link');
  // one a day; a new mountain is still possible
  await raise(a, 12); await share(a);
  assert(await a.ev(`document.getElementById('edShareGo').disabled`) && (await dlg(a)).includes('one update a day'), 'one update a day, and it says so');
  await a.click('#crisis [name=shHow][value=new]'); eq(await a.ev(`[document.getElementById('edShareGo').disabled, document.getElementById('shUpd').hidden]`), [false, true], 'sharing it as a new mountain is still open');
  // the link: the newest version, its likes and both versions
  const db = await a.page.evaluate(() => localStorage.getItem('FAKE_DB')), samDb = await DB(b);
  const c = await openGame(browser, url); await c.page.evaluate((d) => localStorage.setItem('FAKE_DB', d), db); await c.page.goto(url + `?mountain=${one.slice(3)}`); await c.reloaded(); await c.page.waitForSelector('#smPlay');
  const t = await dlg(c); assert(/Hawk Peak.*version 2.*Higher summit.*First shared.*❤ 1.*1 resort started/.test(t), `the page: ${t}`);
  await c.page.waitForFunction(() => document.getElementById('smCount').textContent === '(1)', null, { timeout: 8000 });
  await c.click('#smPlay'); await c.reloaded(); eq(await c.ev(`[MOUNTAIN.id, MOUNTAIN.name]`), [two, 'Hawk Peak'], 'a new resort starts on the new version');
  await c.ev(`cloudSaveNow()`); await c.page.waitForFunction((id) => JSON.parse(localStorage.getItem('FAKE_DB')).rows.some((r) => r.summary && r.summary.mt === id), two, { timeout: 15000 });
  eq(await c.ev(`(async () => (await CLOUD.sb.rpc('shared_mountain_list', {})).data.map((r) => [r.id, r.name, r.resorts, r.likes]))()`), [[one, 'Hawk Peak', 2, 1]], 'one entry in the list, counting resorts on both');
  eq(c.errors, [], 'no errors'); await c.page.close();
  // Sam's resort: as it was, with a note on its card
  await b.page.evaluate(([sh, rows]) => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.shared = sh; localStorage.setItem('FAKE_DB', JSON.stringify(d)); }, [JSON.parse(db).shared, samDb.rows]);
  await b.page.goto(url); await b.reloaded(); await b.page.waitForFunction(() => document.querySelector('.sc-newer'), null, { timeout: 10000 });
  eq(await b.ev(`[MOUNTAIN.id, MOUNTAIN.name, document.querySelector('.sc-newer').textContent]`), [one, 'Hawk Peak', 'A newer version of Hawk Peak is out ›'], 'still on its version, by the mountain’s new name, with the note');
  await b.ev(`document.querySelector('.sc-newer').click()`); await b.page.waitForSelector('#smPlay'); assert((await dlg(b)).includes('Your resort stays on the version it started on'), 'which says the resort is safe');
  eq(b.errors, [], 'no errors for Sam'); await b.page.close();
  // the owner's stats: one mountain, its version, and resorts on both versions this week
  const st = await openGame(browser, url); await st.page.evaluate(([d, one, two]) => { const D = JSON.parse(d); D.mtStats = true; D.rows = [one, two].map((mt, i) => ({ id: 's' + i, owner: 'o' + i, updated_at: new Date().toISOString(), created_at: new Date().toISOString(), summary: { mt, lifts: 1 } })); localStorage.setItem('FAKE_DB', JSON.stringify(D)); localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })); }, [db, one, two]);
  await st.page.goto(url + 'stats.html?owner#custom'); await st.page.waitForSelector('#mtCards li', { timeout: 10000 });
  const row = (await st.page.innerText('#mtCards')).replace(/\s+/g, ' '); assert(/Hawk Peak.*version 2.*2 resorts 2 this week/.test(row), `stats count both versions (${row})`); eq(st.errors, [], 'no errors on stats'); await st.page.close();
  // Edit the land from My creations: the draft here, unless the mountain was updated from another device since
  await a.ev(`document.getElementById('crisis').hidden = true`); await a.page.goto(url); await a.reloaded(); await a.click('#mineCard'); await a.page.waitForSelector('#mcList [data-mc=edit]');
  assert((await dlg(a)).includes('Your working copy of Hawk Peak'), 'the draft is listed as its working copy');
  await a.ev(`(() => { const k = Object.keys(localStorage).find((k) => k.startsWith(DRAFT_KEY)); const d = JSON.parse(localStorage.getItem(k)); d.ofv = '${one}'; localStorage.setItem(k, JSON.stringify(d)); })()`);
  await a.click('#mcList [data-mc=edit]'); await a.page.waitForSelector('#ceNew');
  await a.click('#ceNew'); await a.reloaded();
  eq(await a.ev(`[EDITOR, ED.name, ED.of, ED.ofv, draftList().length, mapIdOf(edDoc())]`), [true, 'Hawk Peak', one, two, 2, two], 'the newest version opens as a draft of its own');
  await share(a); assert((await dlg(a)).includes('Shared.'), 'and it’s recognised as shared');
  // before the database file is run: a changed mountain can only be shared as a new one
  await setDB(a, `d.noVersions = true`); await raise(a, -20); await share(a);
  assert(!(await dlg(a)).includes('Update') && await a.ev(`document.getElementById('edShareGo').textContent`) === 'Share it', 'no updates yet');
  await a.click('#edShareGo'); await a.page.waitForSelector('#edCopyLink'); eq((await DB(a)).shared.length, 2, 'shared as a new mountain, as before');
  eq(a.errors, [], 'no errors for Moss'); await a.page.close();
}
