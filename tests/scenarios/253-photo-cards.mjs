// Visiting other resorts (Phil, Nov 30: about 120 of 1,100 players visited anyone in two weeks, and 3 gave a like).
// Browse and the leaderboard's podium show each resort's own photo; the title screen has a Resort of the day, one of
// the staff picks, with a Visit button; and your own resort's card says who came to see it.
import { openGame, eq, assert } from '../harness.mjs';
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/$/, '') : '';
export default async function ({ browser, url }) {
  const h = 3600e3, now = Date.now();
  const rows = [['Old Giant', 3, 900, 9, 20, 200, 'maple'], ['Fresh Pow', 1, 300, 2, 3, 2, 'raven'], ['New Kid', 1, 120, 1, 1, 30, 'twin'], ['Quiet Hill', 2, 50, 1, 2, 24 * 20, 'lonepine'], ['Elk Pines', 4, 2400, 14, 31, 5, 'ridgeback']]
    .map(([name, season, g, lifts, trails, ago, mt], i) => ({ id: 'b' + i, owner: 'o' + i, public: true, updated_at: new Date(now - ago * h).toISOString(),
      summary: { name, season, bestGuests: g, busy: g, lifts, trails, buildings: 2, mt, guest: i === 1, creator: i === 0 ? 'Ana' : i === 4 ? 'Snowy' : '' } }));
  for (const [W, H, tag] of [[1280, 860, 'desk'], [390, 844, 'phone']]) {
    const g = await openGame(browser, url, { width: W, height: H, hasTouch: W < 500 });
    // each resort gets a real photo (the built-in mountains' pictures, as resort photos are)
    await g.ev(`(async () => {
      const pic = async (mt) => { const im = new Image(); im.src = 'img/' + mt + '.jpg'; await im.decode(); const c = document.createElement('canvas'); c.width = 640; c.height = 360; c.getContext('2d').drawImage(im, 0, 0, 640, 360); return c.toDataURL('image/jpeg', 0.6); };
      const rows = ${JSON.stringify(rows)}; for (const r of rows) r.photo = await pic(r.summary.mt);
      const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.rows.push(...rows);
      d.featured = [{ mountain_id: 'b4', picked: true, picked_at: new Date().toISOString() }];
      localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
    await g.ev('location.reload()').catch(() => {}); await g.reloaded();
    // Resort of the day on the title screen, with its photo
    await g.page.waitForFunction(() => !document.getElementById("rotdCard").hidden && document.querySelector('#rotdCard img'), null, { timeout: 15000 });
    const rd = await g.ev(`(() => { const b = $('rotdCard'), r = b.getBoundingClientRect(); return { text: b.innerText.replace(/\\s+/g, ' '), on: r.top >= 0 && r.bottom <= innerHeight + 400, w: r.width }; })()`);
    assert(/Resort of the day/i.test(rd.text) && /Elk Pines/i.test(rd.text) && /Snowy/.test(rd.text) && /14 lifts/.test(rd.text), `Resort of the day: the staff pick, by its maker (${rd.text})`);
    if (SHOTS) await g.page.screenshot({ path: `${SHOTS}/title-${tag}.png` });
    // Browse: photo cards
    await g.ev(`(async () => { CLOUD.boardAt = 0; await loadBoard(true); openCommunity('browse'); })()`);
    await g.page.waitForFunction(() => document.querySelectorAll('#cmBrowseTab .bc-pic img').length >= 3, null, { timeout: 15000 });
    const br = await g.ev(`({ cards: document.querySelectorAll('#cmBrowseTab .bcard').length, pics: document.querySelectorAll('#cmBrowseTab .bc-pic img').length, visit: [...document.querySelectorAll('#cmBrowseTab .bc-pic[data-action=visit]')].length })`);
    assert(br.pics >= 3 && br.visit === br.cards, `Browse cards have photos, and the photo visits (${JSON.stringify(br)})`);
    if (SHOTS) await g.page.screenshot({ path: `${SHOTS}/browse-${tag}.png` });
    if (W < 500) eq(await g.ev(`getComputedStyle(document.querySelector('#cmBrowseTab .bcards.peek')).display`), 'flex', 'on a phone each shelf is a row to swipe');
    // the leaderboard's podium
    await g.ev(`cmTab('board')`);
    await g.page.waitForFunction(() => document.querySelectorAll('#cmBoard .pod-pic img').length >= 3, null, { timeout: 15000 });
    if (SHOTS) await g.page.screenshot({ path: `${SHOTS}/board-${tag}.png` });
    eq(g.errors, [], 'no page errors');
    await g.page.close();
  }
  // Your own resort's card: who came to see it, and then only what's new since you last played
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(800);
  const id = await g.ev(`(async () => { CLOUD.lastUp = 0; await cloudSave(false); return slots.active; })()`);
  const add = (v, l) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.visits = [...(d.visits || []), ...Array.from({ length: ${v} }, (_, k) => ({ mountain_id: '${id}', user_id: 'u' + Math.random(), day: '2026-11-30' }))];
    d.likes = [...(d.likes || []), ...Array.from({ length: ${l} }, () => ({ mountain_id: '${id}', user_id: 'u' + Math.random() }))]; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  const line = async () => { await g.ev(`(async () => { OWN_SOCIAL.at = 0; await loadOwnSocial(); renderSlots(); })()`); return g.ev(`(document.querySelector('#titleSlots .scard.on .sc-social') || {}).textContent || ''`); };
  await add(3, 1); await g.ev(`showTitle()`); await g.wait(300);
  assert(/3 visits from other players/.test(await line()) && /1 like/.test(await line()), `the card counts visits and likes (${await line()})`);
  await g.click('#startBtn'); await g.wait(500); await g.ev(`showTitle()`); await g.wait(300);
  eq(await line(), '', 'once you have played it, nothing new to say');
  await add(2, 0);
  assert(/2 new visits since you last played/.test(await line()), `then only the new ones (${await line()})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'photo cards, podium photos, Resort of the day, visits on your card';
}
