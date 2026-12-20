import {assert} from '../harness.mjs';

export default async function ({browser, url}) {
  for (const [name, agent, query, show] of [
    ['web', '', '', true],
    ['pwa', '', '', true],
    ['standalone test', 'MogulOnlineTest/1.7', '?mmDisplay=edge', true],
    ['play-1.7', 'MountainMogulAndroid/1.7', '?mmDisplay=edge', false],
    ['play-1.6', '', '?mmDisplay=edge', false],
    ['play-1.5', '', '?mmDisplay=immersive', false],
    ['referrer', '', '', false],
    ['no-storage', '', '?mmDisplay=edge', false],
  ]) {
    const page = await browser.newPage({userAgent:'Android ' + agent, viewport:{width:390,height:844}});
    try {
      if (name==='pwa') await page.addInitScript(()=>{
        const media=matchMedia.bind(window);
        window.matchMedia=q=>q.includes('display-mode')?{matches:true}:media(q);
      });
      if (name==='referrer') await page.addInitScript(()=>Object.defineProperty(document,'referrer',{value:location.search?'android-app://com.mossquake.mountainmogul/':''}));
      if (name==='no-storage') await page.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked');}}));
      const check=async suffix=>{
        await page.goto(url+suffix);
        await page.waitForFunction(()=>window.__dbg && !document.querySelector('#loading'),null,{timeout:12000});
        const link=page.locator('a[href*="buymeacoffee.com"]');
        assert(show ? await link.isVisible() : await link.count()===0, name+' coffee card '+suffix);
        assert(await page.locator('#titleUpdates').isVisible(),name+' surrounding links');
      };
      await check(name==='referrer'?'?first=1':query);
      if (name.startsWith('play-') || name==='referrer') await check('');
    } finally {await page.close();}
  }
}
