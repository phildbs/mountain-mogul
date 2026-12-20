// Android beta card (4.80.0): on the title screen in Android browsers, never inside the Play app or on desktop;
// opens three steps to join the Google Play closed test; Hide this card keeps it hidden.
import { assert, eq } from '../harness.mjs';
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
  let o = await open({});
  eq(await o.shown(), false, 'no card on desktop');
  await o.ctx.close();
  o = await open({}, '?betaCard=1');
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
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.getElementById('betaBox').hidden);
  await page.locator('#betaCard').tap();
  await page.locator('#betaHide').tap();
  eq([await o.shown(), await page.evaluate(() => document.getElementById('betaBox').hidden)], [false, true], 'Hide this card closes and hides it');
  await page.reload();
  await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'));
  eq(await o.shown(), false, 'and it stays hidden');
  await o.ctx.close();
}
