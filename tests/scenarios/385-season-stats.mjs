// The stats page's Seasons tab, ready for more than one season (Phil, Dec 31): what's coming next and the vote on its
// mountain, read from the game's own file; how far entries get, the winners, and the seasons side by side.
import { eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const DAY = 864e5, iso = (n) => new Date(Date.now() + n * DAY).toISOString(), times = (a, b, c) => ({ opens: iso(a), locks: iso(b), closes: iso(c) });
  const row = (i, season, years, x = {}) => ({ id: `r${season[0]}${i}`, owner: x.owner || `u${i}`, public: x.public !== false, season, season_joined: x.joined, season_at: iso(-20 + i / 100), updated_at: x.saved || x.joined,
    summary: { name: `${season[0].toUpperCase()} Peak ${i}`, lifts: x.lifts ?? 3, trails: 4, buildings: 5, cash: 1e6, totalVisitors: x.guests ?? 900, when: 'Year 1 · Thu, Dec 10', cmp: { id: season, run: 1, y: years.length + 1, d: 9, years, live: 0 } } });
  // First Tracks is over: 60 entries, half of them never built a lift, three finished a winter (the best is private)
  const ft = [row(1, 'first-tracks', [900, 800, 700], { joined: iso(-29.9), saved: iso(-16), public: false }), row(2, 'first-tracks', [500, 400], { joined: iso(-29.8), saved: iso(-16) }), row(3, 'first-tracks', [100], { joined: iso(-27.5) }),
    ...Array.from({ length: 57 }, (_, i) => row(i + 4, 'first-tracks', [], { joined: iso(-25.5), lifts: i < 30 ? 0 : 2, guests: 0 }))];
  const db0 = { users: { me: { anon: false }, u4: { anon: true, fresh: true } }, rows: ft, gallery: ['rf2', 'rf3', 'rf4'].map((id) => ({ mountain_id: id, season: 'first-tracks' })),
    votes: [...['rf3', 'rf4'].map((m) => ({ season: 'first-tracks', voter: 'u2', mountain_id: m })), { season: 'first-tracks', voter: 'u5', mountain_id: 'rf3' },
      ...[['u1', 1, iso(-1)], ['u4', 1, iso(-1)], ['x1', 1], ['u2', -1], ['x2', -1, iso(9)]].map(([user_id, vote, at]) => ({ idea: 's1-mountain', user_id, vote, at }))],
    seasons: { 'first-tracks': times(-30, -15, -13) }, mapVoteTimes: { opens: iso(-1), closes: iso(6) }, votePlayers: 40 };
  db0.users.x1 = { anon: true };
  const load = async (db) => { await page.evaluate((d) => { localStorage.setItem('FAKE_DB', JSON.stringify(d)); localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'me', is_anonymous: false, email: 'phildbs@gmail.com' } })); }, db); await page.goto(url + 'stats.html?owner#seasons'); await page.reload(); await page.waitForSelector('#sznEntries', { timeout: 10000 }); return (await page.innerText('#seasons')).replace(/\s+/g, ' '); };
  await page.goto(url + 'blank');
  // Before January Thaw's row is in the database: the page knows it from the game, and says what's left to do
  let t = await load(db0);
  const next = async () => (await page.innerText('#sznNext')).replace(/\s+/g, ' ');
  let nx = await next();
  assert(/Coming next: January Thaw Season 1/.test(nx) && /\(30 days\)/.test(nx), `January Thaw, read from the game's file: ${nx}`);
  assert(/Not in the database yet/.test(nx), 'and its row is missing');
  assert(/4 votes\. Open until .*\(6 days left\)\. Goliath leads by 2\. 10% of the 40 players/.test(nx) && /Goliath 3 · 75%/.test(nx) && /Horseshoe Basin 1 · 25%/.test(nx), `the vote, its lead and turnout: ${nx}`);
  assert(/Signed in 2 1 50% 1 50% Guests 2 2 100% 0 0% Season players 3 2 67% 1 33% Others 1 1 100% 0 0%/.test(nx), `who's voting: ${nx}`);
  eq(await page.evaluate(() => [...document.querySelectorAll('#voteDays .col')].map((c) => c.title.replace(/^.*?: /, ''))), ['Goliath 2, Horseshoe Basin 0', 'Goliath 1, Horseshoe Basin 1'], 'votes each day');
  assert(/1 from guests who have never saved a resort\. 1 came after voting ended/.test(nx), 'odd votes pointed out');
  // How far entries got: someone who finished a winter has done every step before it
  assert(/Joined 60 · 100% Built a lift 30 · 50% Opened for guests 3 · 5% Finished a winter 3 · 5% Finished 2 winters 2 · 3% Finished all 3 winters 1 · 2%/.test(t), `the steps: ${t.slice(0, 1500)}`);
  assert(/1 3 500 900/.test(t), 'points by winter: three finished the first, 500 in the middle, 900 the best');
  assert(/New players 1 /i.test(t), 'one new player');
  // Winners as players see them: no private resort, and photos by votes
  const win = (await page.innerText('#seasons section:has(> h2:text-matches("^Winners"))')).replace(/\s+/g, ' ');
  assert(/Winners .*one more mountain slot.*Points 1 F Peak 2.*900 points 2 F Peak 3.*100 points People’s Choice 1 F Peak 3.*2 votes 2 F Peak 4.*1 vote/.test(win) && !/F Peak 1 /.test(win), `the winners: ${win}`);
  eq(await page.evaluate(() => [...document.querySelectorAll('#seasons .cols:not(#voteDays) .col b')].map((b) => +b.textContent)), [2, 0, 1, 0, 57, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'new entries by day of the season');
  // The entries: fifty, then all of them; and the ones who finished a winter
  const n = () => page.locator('#sznEntries tbody tr').count();
  eq(await n(), 50, 'fifty at first'); await page.click('#sznEntries [data-sall]'); eq(await n(), 60, 'then all');
  await page.click('#sznEntries [data-sshow=done]'); eq(await page.evaluate(() => [...document.querySelectorAll('#sznEntries tbody tr')].map((r) => r.cells[0].textContent)), ['–', '1', '2'], 'finished a winter; a private resort has no place');
  assert(!/Season by season/.test(t), 'nothing to compare yet');
  // Before map-vote-stats.sql: totals and guests only
  await load({ ...db0, oldMapVote: true }); nx = await next(); assert(/Goliath · 2 guests 3 · 75%/.test(nx) && !/Votes each day/.test(nx), `before the newer SQL: ${nx}`);
  // Without season-stats.sql, the totals anyone can see
  t = await load({ ...db0, noMapVote: true }); nx = await next(); assert(/5 votes/.test(nx) && /Goliath 3 · 60%/.test(nx) && !/guests/.test(nx), `plain totals before the SQL: ${nx}`);
  // The row is in, but with other dates than the game's
  t = await load({ ...db0, seasons: { ...db0.seasons, 'january-thaw': times(6, 36, 41) } }); nx = await next(); assert(!/Not in the database/.test(nx) && !/same dates/.test(nx), `ready: ${nx}`);
  await page.addInitScript(() => { Object.defineProperty(window, '__seasonTimes', { get: () => ({}), set() {} }); });
  t = await load({ ...db0, seasons: { ...db0.seasons, 'january-thaw': times(6, 36, 41) } }); nx = await next(); assert(/don’t have the same dates/.test(nx), `different dates: ${nx}`);
  // January Thaw is open, two and a half days in: it leads, with First Tracks beside it at the same point
  const jt = [row(1, 'january-thaw', [], { joined: iso(-2.4) }), row(2, 'january-thaw', [], { joined: iso(-1.2), lifts: 0, guests: 0 })];
  t = await load({ ...db0, rows: [...ft, ...jt], seasons: { ...db0.seasons, 'january-thaw': times(-2.6, 27.4, 32.4) }, mapVoteTimes: { opens: iso(-9), closes: iso(-3), won: 'goliath' } });
  assert(/January Thaw Season 1 Open: 27 days left/.test(t) && /Goliath won\./.test(t) && !/Coming next/.test(t) && !/Winners/.test(t), `the open season: ${t.slice(0, 500)}`);
  const side = await page.evaluate(() => [...document.querySelectorAll('#sznSide tr')].map((r) => [...r.cells].map((c) => c.innerText.replace(/\s+/g, ' ').trim())));
  eq(side.slice(0, 4), [['', 'JANUARY THAW', 'FIRST TRACKS'], ['Joined in the first 2 days', '2', '2'], ['Entries', '2', '60'], ['Days to play', '30', '15']], 'side by side, and at the same point');
  await page.click('#seasons [data-szn=first-tracks]'); await page.waitForFunction(() => /Winners/.test(document.getElementById('seasons').innerText));
  // It fits a phone
  await page.setViewportSize({ width: 390, height: 844 }); eq(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scrolling on a phone');
  eq(errors, [], 'no errors'); await page.close();
  return 'coming next, the vote, steps, winners, joins by day, side by side';
}
