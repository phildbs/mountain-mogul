// Resort of the day (4.29, Phil, Nov 30): picked by the database from good resorts played this week, not only staff
// picks; its owner sees it on their card and gets $500,000 once for the day; before supabase/rotd.sql, staff picks in turn.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 });
export default async function ({ browser, url }) {
  const now = Date.now(), h = 3600e3;
  const rows = [['Big Fit', 'o1', 8, 20, 'Ana', 2], ['Too Small', 'o2', 2, 3, 'Bo', 1], ['Old Pick', 'o3', 1, 1, 'Cy', 24 * 40]]
    .map(([name, owner, lifts, trails, creator, ago], i) => ({ id: 'r' + i, owner, public: true, photo: 'data:image/jpeg;base64,AAAA', updated_at: new Date(now - ago * h).toISOString(), summary: { name, lifts, trails, creator, mt: 'maple', bestGuests: 500 } }));
  const seed = (extra) => `(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.rows.push(...${JSON.stringify(rows)});
    d.featured = [{ mountain_id: 'r2', picked: true, picked_at: new Date().toISOString() }]; ${extra || ''} localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`;
  const card = (g) => g.ev(`$('rotdCard').hidden ? '' : $('rotdCard').innerText.replace(/\\s+/g, ' ')`);

  // a good resort played this week, not the staff pick
  const g = await openGame(browser, url);
  await g.ev(seed()); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `!$('rotdCard').hidden`);
  assert(/Resort of the day/i.test(await card(g)) && /Big Fit/i.test(await card(g)) && /by Ana/.test(await card(g)), `a player's resort, not only staff picks (${await card(g)})`);
  // (4.66) the creator's name opens their card; the rest of the card still visits
  eq(await g.ev(`[$('rotdCard').tagName, !!$('rotdCard').querySelector('.rd-hit'), $('rotdCard').querySelector('.who-link[data-who=o1]') && $('rotdCard').querySelector('.who-link').textContent]`), ['DIV', true, 'Ana'], 'the name is a button of its own');
  await g.ev(`(() => { window.__visits = []; const was = visitResort; visitResort = (id) => { window.__visits.push(id); }; window.__unvisit = () => { visitResort = was; }; })()`);
  await g.ev(`$('rotdCard').querySelector('.who-link').click()`);
  await until(g, `!$('plBox').hidden`);
  eq(await g.ev(`window.__visits`), [], 'tapping the name opens the card, not a visit');
  await g.ev(`closeCreator()`);
  const at = await g.ev(`(() => { $('rotdCard').scrollIntoView({ block: 'center' }); const r = $('rotdCard').querySelector('.rpic').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  await g.page.mouse.click(at[0], at[1]); // on the picture
  await until(g, `window.__visits.length`);
  eq(await g.ev(`window.__visits`), ['r0'], 'the rest of the card visits');
  await g.ev(`window.__unvisit()`);
  const d1 = await g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).rotd`);
  eq(d1.map((r) => [r.mountain_id, r.skipped]), [['r0', false]], 'picked once, and kept');

  // your own resort is today's: it says so, and pays $500k once
  await g.click('#startBtn'); await g.wait(800);
  const id = await g.ev(`(async () => { CLOUD.lastUp = 0; await cloudSave(false); return slots.active; })()`);
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.rotd = [{ id: 1, day: new Date().toISOString().slice(0, 10), mountain_id: '${id}', owner: CLOUD.uid, name: 'Mine', staff: false, skipped: false }]; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.ev(`(async () => { ROTD.at = 0; showTitle(); await loadRotd(); })()`); await g.wait(300);
  assert(/yours!/.test(await card(g)) && /\$500,000 for you when you next play it/.test(await card(g)), `the card says it's yours (${await card(g)})`);
  assert(/Today’s Resort of the day!/.test(await g.ev(`[...document.querySelectorAll('#title .sc-rotd')].map((x) => x.textContent).join(' ')`)), 'and your resort’s card says so');
  await g.click('#rotdCard .rd-hit'); await g.wait(200);
  eq(await g.ev(`!!visiting`), false, 'tapping it doesn’t try to visit your own');
  await g.click('#startBtn'); await g.wait(600);
  const cash = await g.ev(`state.cash`);
  await g.ev(`(async () => { socialAt = 0; await socialBonus(); })()`);
  eq(await g.ev(`state.cash`) - cash, 500000, 'the owner gets $500,000');
  assert(/Resort of the day! \+\$500,000/.test(await g.ev(`$('toast').textContent`)), `and is told (${await g.ev(`$('toast').textContent`)})`);
  await g.ev(`(async () => { socialAt = 0; await socialBonus(); })()`);
  eq(await g.ev(`state.cash`) - cash, 500000, 'only once for the day');
  eq(g.errors, [], 'no page errors');

  // the owner's stats page: today's, and Skip
  await g.page.evaluate(() => localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })));
  await g.page.goto(url + 'stats.html?owner#resorts'); await g.page.waitForSelector('#rotdBox [data-rotdskip]', { timeout: 10000 });
  assert(/Today: Mine/.test(await g.page.innerText('#rotdBox')), `stats: today's pick (${await g.page.innerText('#rotdBox')})`);
  await g.click('[data-rotdskip]'); await g.click('[data-rotdskip]'); await g.wait(500);
  const after = await g.page.evaluate(() => JSON.parse(localStorage.getItem('FAKE_DB')).rotd.map((r) => [r.mountain_id, r.skipped]));
  eq(after[0][1], true, 'Skip today marks it skipped');
  assert(after.length === 2 && !after[1][1] && after[1][0] !== after[0][0], `and another is picked (${JSON.stringify(after)})`);
  eq(g.errors, [], 'no page errors (stats)');
  await g.page.close();

  // before supabase/rotd.sql: the staff pick, as before
  const o = await openGame(browser, url);
  await o.ev(seed('d.noRotd = true;')); await o.ev('location.reload()').catch(() => {}); await o.reloaded();
  await until(o, `!$('rotdCard').hidden`);
  assert(/Old Pick/i.test(await card(o)), `without the new database part, the staff pick (${await card(o)})`);
  eq(o.errors, [], 'no page errors (old)');
  await o.page.close();
  return 'picked from good resorts, owner note and $500k once, stats Skip, staff-pick fallback';
}
