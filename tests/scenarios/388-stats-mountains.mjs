// The stats page's Mountains tab (Phil, Dec 31: "can we improve the mountains tab"): how every mountain does side by side,
// and the shared ones as cards with their picture, sorted and searched, with new reports first. Works before
// supabase/mountain-stats.sql is run. SHOTS=1 also saves pictures of it.
import { eq, assert } from '../harness.mjs';
const H = 36e5, iso = (h) => new Date(Date.now() - h * H).toISOString();
const PIC = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=';
const id = (i) => `c:m${String(i).padStart(14, 'a')}`;
export default async function ({ browser, url }) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const row = (i, mt, x = {}) => ({ id: 'r' + i, owner: 'u' + i, public: true, created_at: iso(x.made ?? 1000), updated_at: iso(x.h ?? 500), summary: { name: 'R' + i, mt, lifts: x.lifts ?? 2, season: x.season || 1, bestGuests: 10, sandbox: x.sandbox } });
  let k = 0; const many = (n, mt, x) => Array.from({ length: n }, () => row(k++, mt, x));
  const rows = [...many(30, 'maple', { h: 5, made: 20 }), ...many(20, 'maple', { made: 200, season: 2 }), ...many(50, 'maple', { lifts: 0 }), ...many(48, 'ridgeback', { h: 5 }), ...many(12, 'ridgeback', { lifts: 0 }), ...many(5, id(3), { h: 5 }), ...many(2, id(14)), ...many(1, 'relais'), ...many(1, 'halo', { lifts: 0 }), ...many(9, 'birch', { h: 5, sandbox: true })];
  const shared = Array.from({ length: 15 }, (_, i) => ({ id: id(i), owner: 'm' + i, creator: i === 4 ? 'Marlow' : 'Maker ' + i, name: i === 5 ? 'A <b>bold</b> name' : 'Peak ' + i, vertical: 1000 + i, allow_copy: true, created_at: iso(10 + i * 30), photo: i === 1 ? PIC : null }));
  const D = { users: {}, rows, shared, sLikes: [{ mountain_id: id(14), user_id: 'a' }, { mountain_id: id(14), user_id: 'b' }, { mountain_id: id(3), user_id: 'a' }], sRatings: [{ mountain_id: id(3), user_id: 'a', stars: 4 }], sReports: [{ mountain_id: id(14), user_id: 'c', reason: 'Rude <i>name</i>' }] };
  const marks = { statsTabs: { errorTotals: { last_24h: 0, last_7d: 0, players_7d: 0, groups: [] }, errors: { days: 14, list: [], per_day: [] }, forum: { threads: 0, posts_7d: 0, posts_prev: 0, people_7d: 0, reports: 0, waiting: [] }, week: { since: '2026-10-29', new: [1, 1], players: [1, 1], started: [1, 1], back: [1, 1], errors: [0, 0] }, speed: null } };
  const open = async (over) => { await page.goto(url + 'stats.html?owner'); await page.evaluate((s) => { localStorage.setItem('FAKE_DB', JSON.stringify(s)); for (const x of Object.keys(localStorage)) if (/^mm/.test(x)) localStorage.removeItem(x);
    localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })); }, { ...D, ...over }); await page.goto('about:blank'); await page.goto(url + 'stats.html?owner#custom'); await page.waitForSelector('#mtCards li', { timeout: 15000 }); };
  const text = (s) => page.innerText(s), names = () => page.$$eval('#mtCards .ttl', (l) => l.map((x) => x.textContent)), shot = (n) => (process.env.SHOTS ? page.screenshot({ path: `out/stats-mountains-${n}.png`, fullPage: true }) : null);

  await open({ mtStats: true, ...marks });
  eq(await page.$$eval('#mtEvery tbody tr', (l) => l.map((r) => [...r.children].map((c) => c.textContent.trim().replace(/\s+/g, ' ')))),
    [['Ridgeback', '48', '0', '60', '80%', '0%'], ['Maple Notch', '30', '30 +50%', '100', '50%', '40%'], ['Custom mountains', '5', '0', '7', '100%', '0%'], ['Other', '0', '0', '2', '50%', '0%']], 'every mountain: this week, new, all, built, second winter; made-up ids are one row, sandboxes none');
  assert(/most often on Ridgeback \(80% add a lift\) and least on Maple Notch \(50%\)/.test(await text('#mtEvery')), 'the finding in words');
  assert(/On custom mountains\s+6%\s+5 of this week/i.test(await text('#custom .grid')), await text('#custom .grid'));
  // new reports first, then newest; pictures; other people's words stay text
  let n = await names(); eq([n.length, n[0], n[1], n[2]], [8, 'Peak 14', 'Peak 0', 'Peak 1'], 'the reported one, then the newest, 8 at first');
  assert(n.includes('A <b>bold</b> name') && /Rude <i>name<\/i>/.test(await text('#mtCards li >> nth=0')), 'names and reasons are only text');
  await page.waitForSelector('#mtCards .pic img'); eq(await page.$$eval('#mtCards .pic img', (l) => l.map((x) => x.closest('.pic').dataset.pic)), [id(1)], 'its picture, where there is one'); await shot('desktop');
  await page.click('[data-mtall]'); eq((await names()).length, 15, 'Show all');
  await page.click('[data-mtshow="played"]'); eq((await names()).slice(0, 2), ['Peak 14', 'Peak 3'], 'most played, a new report still first');
  await page.click('[data-mtshow="week"]'); eq(await names(), ['Peak 3'], 'played this week');
  assert(/5 resorts 5 this week/.test(await text('#mtCards')), 'with how many');
  await page.click('[data-mtshow="liked"]'); await page.fill('#mtFind', 'marlow'); eq(await names(), [], 'the search is in what’s shown'); await page.click('[data-mtshow="new"]'); eq(await names(), ['Peak 4'], 'found by maker');
  eq(await page.inputValue('#mtFind'), 'marlow', 'the box keeps its words'); await page.fill('#mtFind', '');
  // Mark reviewed, kept with the account; another report brings it back
  eq(await text('#cBadge'), '1', 'the badge'); await page.click('[data-tab="overview"]'); await page.click('#todo [data-go="custom:reported"]'); await page.waitForSelector('#mtCards li'); eq(await names(), ['Peak 14'], 'Needs you opens the reported ones');
  await page.click(`[data-cseen="${id(14)}"]`); await page.waitForFunction(() => document.getElementById('cBadge').hidden);
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('FAKE_DB')).statsTabs.marks.map((m) => [m.kind, m.ver])), [['mountain', '1']], 'marked on every device');
  await page.evaluate((x) => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.sReports.push({ mountain_id: x, user_id: 'd' }); localStorage.setItem('FAKE_DB', JSON.stringify(d)); }, id(14)); await page.click('[data-tab="custom"]'); await page.waitForFunction(() => !document.getElementById('cBadge').hidden);
  // on a phone
  await page.setViewportSize({ width: 390, height: 844 }); await page.click('[data-mtshow="new"]'); eq(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth + 1, [...document.querySelectorAll('#mtEvery tr, #mtCards li')].every((x) => x.scrollWidth <= x.clientWidth + 1)]), [true, true], 'fits a phone'); await shot('phone');
  // before the SQL
  await open({}); assert(/Maple Notch/.test(await text('#mtEvery')) || /mountain-stats\.sql/.test(await text('#mtEvery')), 'the old chart, and what to run'); assert(/mountain-stats\.sql/.test(await text('#mtEvery')), 'what to run');
  eq(await page.$('[data-mtshow="week"]'), null, 'nothing by week'); await page.click(`[data-cseen="${id(14)}"]`); await page.waitForFunction(() => document.getElementById('cBadge').hidden);
  eq(errors, [], 'no page errors'); await page.close();
  return 'every mountain, shared cards sorted and searched, reports marked reviewed; with and without the SQL';
}
