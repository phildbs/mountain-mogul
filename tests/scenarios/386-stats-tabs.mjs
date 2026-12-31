// The owner's stats page, tab by tab (supabase/stats-tabs.sql, Dec 31, 2026): what needs the owner and this week against
// last on Overview, one row for each error, the forum's waiting list, every resort sorted and searched on the server, the
// week's saves read a part at a time, and what players build. Before the SQL is run each tab works as it did.
import { eq, assert } from '../harness.mjs';
const H = 36e5, iso = (ms) => new Date(Date.now() - ms).toISOString();
export function seedTabs(live, { rows = 40 } = {}) {
  const day = (i) => iso((13 - i) * 24 * H).slice(0, 10), flat = (n) => Array.from({ length: 14 }, (_, i) => (i > 3 ? n : 0));
  const err = (message, players, n, oldest, newest, h, x = {}) => ({ message, players, n, n_24h: 2, versions: oldest === newest ? 1 : 9, oldest, newest, first_seen: iso(200 * H), last_seen: iso(h * H), source: 'at simStep (index.html:1)', device: 'Chrome on Windows', last_version: newest, by_day: flat(2), ...x });
  const th = (id, cat, title, never, status, h, name = 'Zac') => ({ id, cat, title, status, never, votes: 3, replies: never ? 0 : 2, at: iso(h * H), name, body: 'Could you look at this one, please?' });
  return { rows: Array.from({ length: rows }, (_, i) => ({ id: 'r' + i, owner: 'u' + i, public: true, updated_at: iso((i < 20 ? 1 : 200) * H), summary: { name: { 1: 'Birch Ridge', 2: 'Powder Bowl', 3: 'Echo Notch', 33: 'Hidden Giant' }[i] || `Resort ${i}`, creator: i === 7 ? 'Marlow' : 'Player ' + i, mt: 'maple', when: 'Season 2 · Tue, Feb 22', lifts: 3, trails: i, bestGuests: i === 33 ? 30000 : i * 10, cash: 1000 },
      save: { clock: { eventsHeld: { types: i % 2 ? ['race'] : [] }, events: i % 4 ? [] : [{ type: 'torch', size: 0 }] }, world: { lifts: [{ type: 'quad' }, { type: 'quad' }, ...(i % 4 ? [] : [{ type: 'tram' }])], buildings: [{ type: 'lodge' }, ...(i % 2 ? [{ type: 'bench' }] : [])] } } })),
    comments: [['r1', 'Kim', 'Love the glades on the back side!', 3], ['r2', 'Zac', 'This is rubbish', 30], ['r3', 'Marlow', 'How did you get so many guests on day one? I can never get past 400.', 60]].map(([target, name, body, h], i) => ({ id: i + 1, kind: 'resort', target, user_id: 'u' + i, name, body, hidden: false, created_at: iso(h * H) })), commentReports: [{ comment_id: 2, reason: 'Rude' }],
    statsTabs: { errorTotals: { last_24h: 6, last_7d: 40, players_7d: 30, groups: [] },
      errors: { days: 14, list: [err('The last launch didn’t finish loading', 106, 197, '4.45.2', live, 2), err('Cannot read properties of null (reading "pts")', 9, 14, live, live, 1), err('An old one', 4, 9, '4.60.0', '5.1.0', 90, { n_24h: 0 })], per_day: Array.from({ length: 14 }, (_, i) => ({ day: day(i), hit: 20 + i, active: 200 })) },
      forum: { threads: 56, posts_7d: 49, posts_prev: 51, people_7d: 13, reports: 0, waiting: [th(78, 'bugs', 'Tubing hill', true, null, 10), th(80, 'ideas', 'Editing Mountains', true, 'exploring', 5), th(72, 'ideas', 'Cross country skiing', false, 'released', 3, 'Kim')] },
      week: { since: '2026-10-29', new: [505, 782], players: [495, 829], started: [505, 884], back: [95, 121], errors: [105, 174] },
      speed: { bytes: 1719 * 1048576, since: '2026-11-04T00:06:09Z', tables: [{ name: 'mountains', bytes: 1620 * 1048576 }, { name: 'match_days', bytes: 19 * 1048576 }], calls: [{ name: 'admin_event_saves', kind: 'call', calls: 14, mean: 5200, worst: 7806, total: 73 }, { name: 'social_counts', kind: 'call', calls: 366393, mean: 61, worst: 1878, total: 22490 }, { name: 'mountains', kind: 'save', calls: 216068, mean: 44, worst: 2744, total: 9467 }] } } };
}
export default async function ({ browser, url }) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const src = await (await fetch(url + 'index.html')).text(), live = src.match(/\{ v: '([\d.]+)',/)[1];
  const open = async (over, hash = '') => { await page.goto(url + 'stats.html?owner'); await page.evaluate(([s, o]) => { const D = JSON.parse(localStorage.getItem('FAKE_DB') || '{}'); Object.assign(D, s, o); localStorage.setItem('FAKE_DB', JSON.stringify(D)); for (const k of Object.keys(localStorage)) if (/^mm/.test(k)) localStorage.removeItem(k);
    localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })); }, [seedTabs(live), over]); await page.goto('about:blank'); await page.goto(url + 'stats.html?owner' + hash); await page.waitForSelector('#tabs:not([hidden])', { timeout: 15000 }); };
  const text = (s) => page.innerText(s), db = () => page.evaluate(() => JSON.parse(localStorage.getItem('FAKE_DB')));
  // Overview
  await open({}); await page.waitForSelector('#week .tile'); await page.waitForSelector('#todo [data-go="feedback:forum"]');
  // Where players come from, the last 24 hours too: no Came back column there, and the choice is kept
  const gr = (rows) => rows.map(([host, players]) => ({ src: '', host, players, lift: Math.round(players * 0.6), opened: Math.round(players * 0.5), season2: 2, returned: 1, old_enough: 0 }));
  await open({ srcStats: { 1: gr([['google.com', 32], ['', 16], ['bing.com', 8]]), 30: gr([['google.com', 700], ['', 300]]) } }); await page.waitForSelector('#sources tbody b');
  assert(/700/.test(await text('#sources')) && /Came back/i.test(await text('#sources thead')), '30 days to start with');
  await page.click('#sources [data-sdays="1"]'); await page.waitForFunction(() => /32/.test(document.querySelector('#sources tbody').innerText));
  eq(await page.evaluate(() => [document.querySelector('#sources [aria-pressed=true]').textContent, document.querySelectorAll('#sources thead th').length, /Came back/.test(document.querySelector('#sources thead').textContent), localStorage.getItem('mm.stats.sourceDays')]), ['24 hours', 5, false, '1'], 'the last 24 hours');
  if (process.env.SHOTS) { await page.setViewportSize({ width: 390, height: 844 }); await page.locator('#sources').screenshot({ path: 'out/stats-sources-phone.png' }); await page.setViewportSize({ width: 1200, height: 900 }); }
  await open({}); await page.waitForSelector('#week .tile'); await page.waitForSelector('#todo [data-go="feedback:forum"]');
  const wk = await text('#week');
  assert(/New players\s+505\s+782 the week before -35%/i.test(wk) && /Came back next day\s+19%\s+95 of 505 new players · 14% before \+5/i.test(wk), `this week against last (${wk})`);
  eq(await page.evaluate(() => [...document.querySelectorAll('#week .delta')].map((x) => x.className)), ['delta down', 'delta down', 'delta up', 'delta up'], 'fewer errors counts as good');
  const td = await text('#todo');
  assert(/3\s+forum threads waiting\s+1 with no answer at all/.test(td) && new RegExp(`1\\s+new error in v${live.replace(/\./g, '\\.')}`).test(td), `what needs you (${td})`);
  eq(await page.evaluate(() => ['boardOpens', 'guideOpens', 'betaTaps'].map((k) => !!document.getElementById(k))), [true, true, true], 'the three small tables are still on the page');
  // Health: one row each, most players first
  await page.click('#todo [data-go="health:new"]'); eq(await page.locator('#errs details').count(), 1, 'straight to the new error');
  await page.click('[data-errshow="most"]');
  eq(await page.$$eval('#errs details .big', (l) => l.map((x) => x.firstChild.textContent)), ['106', '9', '4'], 'one row for each error, most players first');
  assert(/v4\.45\.2 to v/.test(await text('#errs')), 'with the versions it was on');
  eq(await text('#errBadge'), '4', 'the badge counts the last day');
  await page.click('#errs details >> nth=0'); await page.click('[data-errfix="0"]'); await page.waitForSelector('[data-errshow="fixed"]');
  eq(await page.$$eval('#errs details .big', (l) => l.map((x) => x.firstChild.textContent)), ['9', '4'], 'a fixed one leaves the list');
  const m = (await db()).statsTabs.marks[0]; eq([m.kind, m.ver], ['error', live], 'marked with the live version'); eq(await text('#errBadge'), '2', 'and the badge');
  await page.waitForSelector('#speed table'); assert(/1\.7 GB/.test(await text('#speed')) && /1 has come close/.test(await text('#speed')) && /social_counts/.test(await text('#speed dl')), 'speed and space');
  // Feedback: the forum first; marking a thread takes it off
  await page.click('[data-tab="feedback"]'); await page.waitForSelector('#forumBox li');
  eq(await page.$$eval('#forumBox .ttl', (l) => l.map((x) => x.textContent)), ['Tubing hill', 'Cross country skiing', 'Editing Mountains'], 'no answer, then wrote again, then a status but no reply');
  eq(await page.getAttribute('#forumBox .ttl >> nth=0', 'href'), './?thread=78', 'opens the thread');
  await page.click('[data-fmdone="78"]'); await page.waitForFunction(() => document.querySelectorAll('#forumBox li').length === 2);
  eq(await text('#fbBadge'), '3', 'the badge follows: two threads and a reported comment');
  await page.click('[data-fbview="comments"]'); eq(await page.evaluate(() => [location.hash, document.getElementById('forumBox').hidden]), ['#comments', true], 'comments live here now, and #comments still opens them');
  // a reported comment comes first until it's kept (or taken down), and comes back with another report
  await page.waitForSelector('#comments li'); assert(/^Powder Bowl/.test(await text('#comments li >> nth=0')) && /Reported for: Rude/.test(await text('#comments li >> nth=0')), 'the reported one first, with why');
  await page.click('[data-cmkeep="2"]'); await page.waitForFunction(() => document.getElementById('cmBadge').hidden); assert(/^Birch Ridge/.test(await text('#comments li >> nth=0')), 'kept: back in its place, newest first');
  await page.evaluate(() => { const D = JSON.parse(localStorage.getItem('FAKE_DB')); D.commentReports.push({ comment_id: 2 }); localStorage.setItem('FAKE_DB', JSON.stringify(D)); }); await page.click('[data-fbview="comments"]');
  await page.waitForFunction(() => document.getElementById('cmBadge').textContent === '1' && !document.getElementById('cmBadge').hidden); await page.click('[data-cmshow="reported"]'); eq(await page.locator('#comments li').count(), 1, 'reported again: back on the list');
  // Resorts: every one, sorted and found on the server
  await page.click('[data-tab="resorts"]'); await page.waitForSelector('#resorts tbody tr');
  eq([await text('#resRecent'), await text('#resAll')], ['20', '40'], 'both counts');
  await page.click('.range [data-range="all"]'); await page.waitForFunction(() => /Hidden Giant/.test(document.querySelector('#resorts tbody tr').textContent)); // not played for a week, and the biggest
  eq(await page.locator('#resorts tbody tr').count(), 15, 'the first 15'); await page.click('[data-resmore="1"]'); await page.waitForFunction(() => document.querySelectorAll('#resorts tbody tr').length === 40);
  await page.click('.sortb[data-k="trails"]'); await page.waitForFunction(() => /Resort 39/.test(document.querySelector('#resorts tbody tr').textContent));
  await page.fill('#resFind', 'marlow'); await page.waitForFunction(() => document.querySelectorAll('#resorts tbody tr').length === 1); assert(/Resort 7/.test(await text('#resorts')), 'found by player name');
  // The Events tab went (Phil, Dec 31: "I don't think the events tab is needed anymore"): its old address opens Overview
  await open({}, '#events'); eq(await page.evaluate(() => [location.hash, !!document.querySelector('[data-tab=events]')]), ['#overview', false], 'no Events tab');
  // The week's saves: in parts, one of them failing once
  await open({ statsTabs: { ...seedTabs(live).statsTabs, failPart: 3 } }, '#resorts'); await page.waitForSelector('#builds:not([hidden])'); eq((await db()).statsTabs.partCalls, undefined, 'saves aren’t read until What players build is opened');
  await page.click('#buildsFold > summary'); await page.waitForSelector('#buildsIn .bars', { timeout: 15000 }); const b = await text('#buildsIn');
  eq((await db()).statsTabs.partCalls, 9, 'a part that failed was asked for again');
  assert(/Quad\s+40 · 100%/.test(b) && /Tram\s+10 · 25%/.test(b) && /Ski lodge\s+40/.test(b) && /Gondola\s+0/.test(b) && !/undefined|NaN/.test(b), `what players build, by the game's names, with the ones nobody has (${b.slice(0, 500)})`);
  // Before the SQL is run
  await open({ statsTabs: null }, '#feedback'); await page.waitForSelector('#forumBox .card'); assert(/stats-tabs\.sql/.test(await text('#forumBox')), 'the forum part says what to run');
  await page.click('[data-tab="resorts"]'); await page.waitForSelector('#resorts *'); eq(await page.evaluate(() => [document.getElementById('resFindBox').hidden, document.getElementById('builds').hidden, document.getElementById('week').hidden]), [true, true, true], 'no search, builds or week yet');
  await page.click('[data-tab="health"]'); await page.waitForTimeout(200); eq(await page.evaluate(() => document.getElementById('speed').hidden), true, 'nor speed');
  // On a phone nothing sticks out sideways
  await page.setViewportSize({ width: 390, height: 844 }); await open({}, '#resorts'); await page.waitForSelector('#resSort'); await page.selectOption('#resSort', 'trails'); await page.waitForFunction(() => /Resort 19/.test(document.querySelector('#resorts tbody tr').textContent));
  assert(await page.evaluate(() => { const t = document.getElementById('resorts'); return t.scrollWidth <= t.clientWidth + 1; }), 'resorts need no sideways scrolling');
  for (const t of ['overview', 'feedback', 'resorts', 'health', 'custom', 'seasons']) { await page.click(`[data-tab="${t}"]`); await page.waitForTimeout(150); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${t} fits a phone`); }
  eq(errors, [], 'no page errors'); await page.close();
  return 'overview, errors, forum, resorts, saves in parts and builds, with and without the new database part';
}
