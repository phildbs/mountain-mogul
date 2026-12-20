// Simulate the Play referrer. Use actual touchscreen input and Chromium fullscreen.
import { assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  for (const mode of ['web', 'legacy', 'immersive', 'edge']) {
    const app = mode !== 'web';
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    try {
      if (app) await page.addInitScript(() => Object.defineProperty(document, 'referrer',
        { value: 'android-app://com.mossquake.mountainmogul/' }));
      await page.goto(['edge', 'immersive'].includes(mode) ? url + '?mmDisplay=' + mode : url);
      await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'));
      await page.locator('#startBtn').tap();
      await page.waitForFunction(() => window.__dbg('state.started'));
      if (mode === 'edge') {
        assert(await page.evaluate(() => !document.fullscreenElement), 'no HTML fullscreen at launch');
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.touchscreen.tap(170, 400);
        assert(await page.evaluate(() => !document.fullscreenElement), 'no fullscreen request after resume');
        await page.goto(url);
        await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'));
        await page.locator('#startBtn').tap();
        assert(await page.evaluate(() => !document.fullscreenElement && sessionStorage.getItem('mm.playLaunch') === 'edge'), 'edge mode survives resort reload');
        await page.evaluate(() => document.getElementById('mFull').click());
        await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
        await page.evaluate(() => document.exitFullscreen());
      }
      if (mode === 'immersive') {
        // The first tap after a Play launch fills the notch strip too; a resort reload keeps that.
        await page.touchscreen.tap(170, 400);
        await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
        await page.evaluate(() => document.exitFullscreen());
        await page.evaluate(() => sessionStorage.setItem('mm.playLaunch', 'immersive')); // left by 4.79.2
        await page.goto(url);
        await page.waitForFunction(() => window.__dbg && !document.getElementById('loading'));
        assert(await page.evaluate(() => window.__dbg('playLaunch')), 'resort reload keeps the Play launch');
        await page.locator('#startBtn').tap();
        await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
        await page.evaluate(() => document.getElementById('mFull').click()); // manual exit stays out
        await page.waitForFunction(() => !document.fullscreenElement);
        await page.touchscreen.tap(170, 400);
      }
      if (mode === 'legacy') {
        await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
        const background = () => page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.evaluate(() => document.exitFullscreen());
        await background();
        await page.touchscreen.tap(170, 400);
        await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
        await page.evaluate(() => document.getElementById('mFull').click());
        await page.waitForFunction(() => !document.fullscreenElement);
        await background();
        await page.touchscreen.tap(170, 400);
      }
      await page.waitForTimeout(250);
      assert(await page.evaluate(() => !document.fullscreenElement), 'ordinary tabs and manual exit stay windowed');
    } finally { await page.close(); }
  }
}
