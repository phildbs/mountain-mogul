// Delete account (4.69.0, for Google Play): signed-in players only, a confirm step, refused while a season entry is
// being judged, then the account's mountains go online and on this device, another account's stay, and the game
// carries on as a new guest. ?account=delete (privacy.html's link) opens the confirm step, or tells a guest to sign in.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const db = (g) => g.ev(`JSON.parse(localStorage.getItem('FAKE_DB'))`);
const setDb = (g, f) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); (${f})(d); localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
const text = (g) => g.ev(`$('titleAcct').innerText`);
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.page.waitForFunction(() => !!document.getElementById('cmGoogle'), null, { timeout: 10000 });
  eq(await g.ev(`!!$('cmDelAcct')`), false, 'a guest has no Delete account');

  // user-B with a resort online, and another player's resort that must stay
  await g.ev(`__fakeSwitch('user-B', 'b@example.com')`);
  await g.page.waitForFunction(() => window.__dbg('!CLOUD.guest && CLOUD.uid === "user-B"'), null, { timeout: 10000 });
  await g.click('#startBtn');
  await g.ev(SETUPS.juniperStarter); await g.ev(`saveNow(); cloudSave(true)`);
  await g.page.waitForFunction(() => window.__dbg('(CLOUD.own || []).length === 1'), null, { timeout: 10000 });
  await g.ev(`$('mTitle').onclick()`);
  await setDb(g, `(d) => d.rows.push({ id: 'other-resort', owner: 'user-C', public: true, summary: { name: 'Other' }, save: {} })`);
  const slotId = await g.ev(`slots.list[0].id`);
  assert(await g.ev(`!!localStorage.getItem(slotKey(${JSON.stringify(slotId)}))`), 'the resort is on this device');
  await g.page.waitForFunction(() => !!document.getElementById('cmDelAcct'), null, { timeout: 10000 });

  // the confirm step, and Cancel
  await g.click('#cmDelAcct');
  const t1 = await text(g);
  assert(/Delete b@example\.com for good\?/.test(t1) && /your mountain saved online/.test(t1) && /can’t be undone/.test(t1), 'the confirm step says what goes: ' + t1);
  await g.click('#cmDelNo');
  eq(await g.ev(`[!!$('cmDelAcct'), !!$('cmDelYes')]`), [true, false], 'Cancel goes back to the account card');

  // refused while a season entry is being judged
  await setDb(g, `(d) => { d.rows.push({ id: 'entry', owner: 'user-B', public: true, season: 'first-tracks', summary: { name: 'Entry' }, save: {} });
    d.seasons = { 'first-tracks': { opens: new Date(Date.now() - 864e6).toISOString(), locks: new Date(Date.now() - 864e5).toISOString(), closes: new Date(Date.now() + 864e5).toISOString() } }; }`);
  await g.click('#cmDelAcct'); await g.click('#cmDelYes');
  await g.page.waitForFunction(() => /being judged/.test(document.getElementById('titleAcct').innerText), null, { timeout: 10000 });
  assert(/January 1|1 January/.test(await text(g)), 'it says when to try again');
  eq(await g.ev(`[CLOUD.guest, CLOUD.uid]`), [false, 'user-B'], 'still signed in');
  eq((await db(g)).rows.filter((r) => r.owner === 'user-B').length, 2, 'nothing deleted');
  await setDb(g, `(d) => { d.rows = d.rows.filter((r) => r.id !== 'entry'); delete d.seasons; }`);

  // deleted
  await g.click('#cmDelYes');
  await g.page.waitForFunction(() => /Your account and everything saved with it online are deleted/.test(document.getElementById('titleAcct').innerText), null, { timeout: 10000 });
  const d = await db(g);
  eq(d.rows.filter((r) => r.owner === 'user-B').length, 0, 'its resorts are gone online');
  eq(d.rows.filter((r) => r.owner === 'user-C').length, 1, "another player's resort stays");
  eq(await g.ev(`[CLOUD.guest, CLOUD.uid !== 'user-B', slots.list.length, !!localStorage.getItem(slotKey(${JSON.stringify(slotId)}))]`), [true, true, 0, false], 'a new guest, with no copies left on this device');
  eq(await g.ev(`!!$('cmGoogle')`), true, 'the guest card offers sign-in again');

  // the web page's link: a guest is told to sign in first
  await g.page.goto(url + '?account=delete'); await g.reloaded();
  await g.page.waitForFunction(() => /sign in with it first/.test(document.getElementById('titleAcct').innerText), null, { timeout: 10000 });
  eq(await g.ev(`location.search`), '', 'the link tidies itself off the address');
  // signed in, it opens the confirm step
  await g.ev(`__fakeSwitch('user-D', 'd@example.com')`);
  await g.page.waitForFunction(() => window.__dbg('CLOUD.uid === "user-D"'), null, { timeout: 10000 });
  await g.page.goto(url + '?account=delete'); await g.reloaded();
  await g.page.waitForFunction(() => !!document.getElementById('cmDelYes'), null, { timeout: 10000 });
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'Delete account: confirm, season lock, everything of theirs gone, the web link';
}
