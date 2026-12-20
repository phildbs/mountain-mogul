// Players per day (stats page): different players who saved each UTC day, at the top of Overview, with yesterday
// against the same weekday a week before and the last 7 days against the 7 before. Weekends are drawn lighter.
import { eq } from '../harness.mjs';
export default async function ({ browser, url }) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(url + 'stats.html?owner');
  // 30 days ending today: the first 22 full days at 200 a day, the last 7 at 100, today 7
  const daily = Array.from({ length: 30 }, (_, i) => { const t = new Date(Date.now() - (29 - i) * 864e5); const n = i === 29 ? 7 : i < 22 ? 200 : 100;
    return { day: t.toISOString().slice(0, 10), active: n, new: n / 4 | 0, returning: n - (n / 4 | 0) }; });
  await page.evaluate((daily) => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{}'); d.retention = { since: daily[0].day, timezone: 'UTC', rates: [], daily }; localStorage.setItem('FAKE_DB', JSON.stringify(d));
    localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })); }, daily);
  await page.reload(); await page.waitForSelector('#dailyPlayers .cols', { timeout: 15000 });
  const r = await page.evaluate(() => { const c = document.getElementById('dailyPlayers');
    return { tiles: [...c.querySelectorAll('.tile dd')].map((x) => x.textContent), deltas: [...c.querySelectorAll('.delta')].map((x) => x.textContent),
      cols: c.querySelectorAll('.col').length, we: c.querySelectorAll('.col.we').length, first: document.querySelector('#out .panel[data-panel="overview"] section.card').id }; });
  eq(r.tiles, ['100', '100'], 'yesterday and the 7-day average');
  eq(r.deltas, ['-50%', '-50%'], 'yesterday and the week are both down by half');
  eq([r.cols, r.we >= 8 && r.we <= 10, r.first], [30, true, 'dailyPlayers'], 'a column a day, weekends marked, first card on Overview');
  if (process.env.SHOTS) await page.locator('#dailyPlayers').screenshot({ path: 'shots/337-players-per-day.png' });
}
