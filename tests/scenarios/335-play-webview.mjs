import {assert} from '../harness.mjs';
export default async function ({browser,url}) {
  const page=await browser.newPage({userAgent:'Android MountainMogulAndroid/1.7',viewport:{width:360,height:800},hasTouch:true});
  try {
    const ready=()=>page.waitForFunction(()=>window.__dbg && window.__dbg('testCloudReady') && !document.querySelector('#loading'));
    await page.goto(url+'?mmDisplay=edge');
    await ready();
    assert(await page.locator('#playRestore').isVisible(),'first launch migration note');
    assert(await page.evaluate(()=>__dbg("playWebView && onlineTest && !playLaunch && $('mFull').hidden")), 'native fullscreen only');
    await page.locator('#restoreFiles').tap();
    assert(await page.locator('[data-slot=fileNew]').isVisible(),'fresh game can load a resort without creating one');
    await page.locator('#mtsClose').tap();
    await page.locator('#restoreSignIn').tap();
    await page.evaluate(()=>__dbg("CLOUD.sb.auth.signInWithOAuth=async o=>{window.opts=o;return {error:null}}"));
    await page.locator('#cmGoogle').tap();
    assert(await page.evaluate(()=>opts.options.redirectTo==='https://mtmogul.com/android-return.html'),'Play sign-in returns to verified HTTPS link');
    await page.reload(); await ready();
    assert(!await page.locator('#playRestore').isVisible(),'dismissal survives restarts');
    assert(await page.locator('#titleHero [data-slot=mine]').isVisible(),'import still available');
    await page.goto(url+'android-return.html?code=fake-code-1234567890&redirect=example.invalid');
    assert(await page.evaluate(()=>!location.search && document.querySelector('#back').getAttribute('href')==='intent://auth/callback?code=fake-code-1234567890#Intent;scheme=com.mossquake.mountainmogul;package=com.mossquake.mountainmogul;end'),'browser fallback is package specific');
    await page.goto(url+'android-return.html#access_token=mock');
    await page.waitForFunction(()=>!location.hash, null, {timeout:2000});
    assert(await page.evaluate(()=>!location.hash && document.querySelector('#back').hidden),'no token forwarding');
  } finally {await page.close();}
}
