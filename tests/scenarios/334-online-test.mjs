// Android's origin-scoped WebMessagePort and the auth service are simulated.
import {assert} from '../harness.mjs';
export default async function ({ browser, url }) {
  const page = await browser.newPage({ userAgent: 'Android MogulOnlineTest/1.7', viewport: {width:390,height:844}, hasTouch:true });
  try {
    await page.goto(url + '?mmDisplay=edge');
    await page.waitForFunction(() => window.__dbg && window.__dbg('testCloudReady') && !document.querySelector('#loading'));
    const ev = expr => page.evaluate(x => window.__dbg(x), expr);
    assert(await ev("onlineTest && !playLaunch && $('mFull').hidden"), 'native display only');
    await page.evaluate(() => {
      const ch = new MessageChannel();
      window.nativeSide=ch.port1;
      window.messages=[];
      ch.port1.onmessage=e=>messages.push(e.data);
      window.dispatchEvent(new MessageEvent('message',{data:'mogul-init', ports:[ch.port2]}));
    });
    await page.waitForFunction(() => messages[0] === 'ready');
    await ev("CLOUD.sb.auth.linkIdentity=async o=>{window.opts=o;return {error:null}}");
    assert(await page.locator('#cmGoogle').isVisible(), 'Google fallback button shown');
    await page.locator('#cmGoogle').click();
    assert(await page.evaluate(()=>opts.provider==='google' && opts.options.redirectTo==='com.mossquake.mountainmogul.test://auth/callback'), 'test-only redirect');
    await ev("CLOUD.sb.auth.exchangeCodeForSession=async code=>{window.received=code;return {data:{session:{}},error:null}}");
    await page.evaluate(()=>nativeSide.postMessage('code:mock-code-0123456789'));
    await page.waitForFunction(()=>window.received==='mock-code-0123456789');
    await page.locator('#startBtn').tap();
    await page.waitForFunction(()=>window.__dbg('state.started'));
    assert(await ev("!document.fullscreenElement"), 'no web fullscreen');
    await ev('saveNow();saveToFile(slots.active)');
    await page.waitForFunction(()=>messages.length>1);
    assert(await page.evaluate(()=>{const m=JSON.parse(messages[1]);return m.format==='json'&&m.name.endsWith('.json')&&JSON.parse(m.data).game==='Mountain Mogul'}), 'native backup handoff');
    await ev("readResortFile(new File([JSON.parse(window.messages[1]).data],'save.json'))");
  } finally {await page.close();}
}
