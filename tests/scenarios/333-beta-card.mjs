// Android beta card (4.80.0): on the title screen in Android browsers and on computers, never on iPhones or inside the
// Play app; opens three steps to join the Google Play closed test; Hide this card keeps it hidden; taps reach the stats page.
import { assert, eq } from '../harness.mjs';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
export default async function ({ browser, url }) {
  const open = async (opts, q = '', play = false) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...opts });
    const page = await ctx.newPage();
    if (play) await page.addInitScript(() => Object.defineProperty(document, 'referrer', { value: 'android-app://com.mossquake.mountainmogul/' }));
    await page.goto(url + q);
    await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'));
    return { ctx, page, shown: () => page.evaluate(() => !document.getElementById('betaCard').hidden) };
  };
  let o = await open({ viewport: { width: 1280, height: 800 }, hasTouch: false });
  eq(await o.shown(), true, 'card on a computer');
  eq(await o.page.evaluate(() => document.querySelector('#betaCard .gc-short').textContent), 'Android phone? Try the app early', 'asking for an Android phone');
  await o.ctx.close();
  o = await open({ userAgent: IPHONE });
  eq(await o.shown(), false, 'no card on an iPhone');
  await o.ctx.close();
  o = await open({ userAgent: IPHONE }, '?betaCard=1');
  eq(await o.shown(), true, '?betaCard=1 shows it anywhere for a preview');
  await o.ctx.close();
  o = await open({ userAgent: ANDROID }, '?mmDisplay=immersive', true);
  eq(await o.shown(), false, 'no card inside the Play app');
  await o.ctx.close();

  o = await open({ userAgent: ANDROID });
  const { page } = o;
  eq(await o.shown(), true, 'card in an Android browser');
  if (process.env.SHOTS) { await page.evaluate(() => document.getElementById('betaCard').scrollIntoView({ block: 'center' })); await page.screenshot({ path: 'shots/333-beta-card.png' }); }
  await page.locator('#betaCard').tap();
  await page.waitForFunction(() => !document.getElementById('betaBox').hidden);
  const links = await page.evaluate(() => ['betaGroup', 'betaOptIn', 'betaInstall'].map((id) => document.getElementById(id).href));
  eq(links, ['https://groups.google.com/g/mountain-mogul-testers', 'https://play.google.com/apps/testing/com.mossquake.mountainmogul',
    'https://play.google.com/store/apps/details?id=com.mossquake.mountainmogul'], 'the three steps link to the group, the opt-in and the store');
  const fit = await page.evaluate(() => document.getElementById('betaHide').getBoundingClientRect().bottom);
  assert(fit <= 844, `the whole dialog fits a phone (${Math.round(fit)})`);
  if (process.env.SHOTS) await page.screenshot({ path: 'shots/333-beta-dialog.png' });
  await page.evaluate(() => { for (const a of document.querySelectorAll('#betaBox a')) a.addEventListener('click', (e) => e.preventDefault()); });
  await page.locator('#betaOptIn').tap();
  const taps = () => page.evaluate(() => (JSON.parse(localStorage.getItem('FAKE_DB')).betaTaps || []).map((r) => r.step + ':' + r.device).sort());
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem('FAKE_DB')).betaTaps || []).length === 3);
  eq(await taps(), ['card:android', 'optin:android', 'seen:android'], 'seeing, opening and a step are counted, as Android');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.getElementById('betaBox').hidden);
  await page.locator('#betaCard').tap();
  await page.locator('#betaHide').tap();
  eq([await o.shown(), await page.evaluate(() => document.getElementById('betaBox').hidden)], [false, true], 'Hide this card closes and hides it');
  await page.reload();
  await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'));
  eq(await o.shown(), false, 'and it stays hidden');
  eq((await taps()).includes('hide:android'), true, 'hiding is counted');
  await page.evaluate(() => localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'owner', is_anonymous: false, email: 'phildbs@gmail.com' } })));
  await page.goto(url + 'stats.html?owner'); await page.waitForSelector('#betaTaps table', { timeout: 15000, state: 'attached' });
  eq(await page.evaluate(() => [...document.querySelectorAll('#betaTaps tbody tr:first-child td')].map((td) => td.textContent.trim().split(' ')[0])),
    ['Last', '1', '1', '0', '1', '0', '1'], 'the stats page shows it, Android first');
  await o.ctx.close();
}
