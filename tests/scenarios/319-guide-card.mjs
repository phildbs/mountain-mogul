// The player's guide, easier to find (4.63.0, Phil, Dec 15: "keep the guide on the title screen but within settings have
// the option to hide that card"; "maybe we can get a stat for the guide?"). A card on the title for everyone, a switch in
// Settings that hides it (the footer link stands in), a menu link in a new tab, and each open counted for the stats page.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split("\n")[0]}`); });
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const seen = () => g.ev(`[$('guideTile').checkVisibility(), $('guideCard').checkVisibility()]`);
  eq(await seen(), [true, false], 'a first visit: the guide card, no footer link');
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(`saveNow(); $('mTitle').onclick()`); await g.wait(300);
  eq(await g.ev(`$('title').classList.contains('returning')`), true, 'now a returning player');
  eq(await seen(), [true, false], 'the card stays for a returning player');

  // the Settings switch
  await g.click('#startBtn'); await g.wait(300);
  await g.click('#badge'); await g.click('#mSet');
  eq(await g.ev(`[$('mGuideCardV').textContent, $('mGuideCard').getAttribute('aria-checked')]`), ['Shown', 'true'], 'Settings: the guide card is shown');
  await g.click('#mGuideCard');
  eq(await g.ev(`[$('mGuideCardV').textContent, $('mGuideCard').getAttribute('aria-checked'), $('menuSet').hidden, localStorage.getItem('mm.guideCard')]`), ['Hidden', 'false', false, 'off'], 'hidden, remembered, and the card stays open');
  await g.click('#badge');
  await g.ev(`$('mTitle').onclick()`); await g.wait(300);
  eq(await seen(), [false, true], 'hidden: the footer link instead');
  await g.page.reload(); await g.reloaded().catch(() => {});
  await until(g, `!$('title').hidden`);
  eq(await seen(), [false, true], 'still hidden after a reload');
  await g.ev(`setGuideCard(true)`);
  eq(await seen(), [true, false], 'shown again');

  // counting opens: the menu link (a new tab, this page stays) and the title card (the same tab, noted first)
  await until(g, 'CLOUD.ready && CLOUD.uid');
  const opens = () => g.page.evaluate(() => (JSON.parse(localStorage.getItem('FAKE_DB')).guideOpens || []).map((r) => r.src).sort()); // works on guide.html too
  await g.click('#startBtn'); await g.wait(300);
  await g.click('#badge');
  eq(await g.ev(`[$('mGuide').getAttribute('href'), $('mGuide').target]`), ['guide.html', '_blank'], 'the menu link opens the guide in a new tab');
  const [tab] = await Promise.all([g.page.context().waitForEvent('page'), g.click('#mGuide')]);
  await tab.close();
  await until(g, `(JSON.parse(localStorage.getItem('FAKE_DB')).guideOpens || []).length === 1`);
  eq(await opens(), ['menu'], 'the menu open is counted');
  await g.ev(`$('guideTile').click()`); // once a day per place: a second menu open isn't sent again
  await g.page.waitForURL(/guide\.html/, { timeout: 10000 });
  eq(await opens(), ['menu', 'title'], 'the title card open is counted before the page leaves');
  eq(g.errors, [], 'no page errors');

  // the owner's stats page
  await g.page.evaluate(() => localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })));
  await g.page.goto(url + 'stats.html?owner'); await g.page.waitForSelector('#guideOpens table', { timeout: 15000, state: 'attached' });
  const txt = await g.page.evaluate(() => document.querySelector('#guideOpens').textContent);
  assert(/Title card/.test(txt) && /Menu/.test(txt) && /Footer/.test(txt) && /Last 14 days/.test(txt), `the stats page has a guide card: ${txt.slice(0, 300)}`);
  eq(await g.page.evaluate(() => [...document.querySelectorAll('#guideOpens tbody tr:first-child td')].map((td) => td.textContent.trim().split(' ')[0])), ['Last', '0', '1', '1', '1', '0'], 'one player, from the card and the menu');
  await g.page.close();
  return 'guide card for everyone, hidden from Settings with the footer link instead; menu link; opens counted; stats card';
}
