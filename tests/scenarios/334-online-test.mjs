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
    await ev("CLOUD.sb.auth.linkIdentity=()=>{throw Error('unexpected guest link')}; CLOUD.sb.auth.signInWithOAuth=async o=>{window.opts=o;return {error:null}}");
    assert(await page.locator('#cmGoogle').isVisible(), 'Google fallback button shown');
    await page.locator('#cmGoogle').click();
    assert(await page.evaluate(()=>opts.provider==='google' && opts.options.redirectTo==='com.mossquake.mountainmogul.test://auth/callback'), 'test-only redirect');
    await ev("newMountain(); saveNow(); window.guestSlot = activeSlot().id; window.before = localStorage.getItem(slotKey(guestSlot))");
    await ev("CLOUD.sb.auth.exchangeCodeForSession=async code=>{window.received=code; __fakeSwitch('existing','a@example.com');return {data:{session:{}},error:null}}");
    await page.evaluate(()=>nativeSide.postMessage('code:mock-code-0123456789'));
    await page.waitForFunction(()=>window.received==='mock-code-0123456789');
    await page.waitForFunction(()=>document.querySelector('#titleHero [data-slot=guestCopy]'),null,{timeout:5000});
    assert(await ev("guestBackup(activeSlot()) && usedSlots()===0 && !document.fullscreenElement"), 'guest stays local until chosen');
    const guestId = await ev('guestSlot');
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#titleHero [data-slot=guestCopy]') && !document.querySelector('#loading'),null,{timeout:8000});
    await page.evaluate(id=>{window.guestSlot=id;window.before=window.__dbg('localStorage.getItem(slotKey(guestSlot))');
      const ch=new MessageChannel(); window.messages=[]; window.nativeSide=ch.port1;
      ch.port1.onmessage=e=>messages.push(e.data);
      window.dispatchEvent(new MessageEvent('message',{data:'mogul-init',ports:[ch.port2]}));
    }, guestId);
    await page.waitForFunction(()=>messages[0]==='ready');
    await ev("window.backup=()=>saveGuestCopy(guestSlot); window.inserted=[]");
    await ev(`{ const from=CLOUD.sb.from.bind(CLOUD.sb); CLOUD.sb.from=table=>{
      const q=from(table);
      if(table==='mountains') q.insert=async row=>{ inserted.push(row); return {error:window.rejectSave?{message:'offline'}:null} };
      return q;
    }; }`);
    assert(await ev("guestBackup(slotById(guestSlot)) && usedSlots()===0"), 'guest options survive restart');
    await ev("CLOUD.own=Array.from({length:5},(_,i)=>({id:'full'+i,mt:'juniper',name:'Occupied'})); renderSlots(); backup()");
    assert(await ev("!inserted.length && !document.querySelector('#titleHero [data-slot=guestCopy]')"), 'no upload when full');
    await page.locator('#titleHero [data-slot=fileSave]').click();
    await page.waitForFunction(()=>messages.length>1);
    assert(await page.evaluate(()=>{const m=JSON.parse(messages[1]);return m.format==='json'&&m.name.endsWith('.json')&&JSON.parse(m.data).game==='Mountain Mogul'}), 'native backup handoff');
    await ev("readResortFile(new File([JSON.parse(window.messages[1]).data],'save.json'))");
    await ev("CLOUD.own.pop(); window.rejectSave=true; renderSlots()");
    await page.locator('#titleHero [data-slot=guestCopy]').click({timeout:5000});
    assert(await ev("inserted.length===1 && usedSlots()===4 && localStorage.getItem(slotKey(guestSlot))===before"), 'failed upload keeps guest save');
    await ev("window.rejectSave=false; Promise.all([backup(),backup()])");
    assert(await ev("inserted.length===2 && inserted[0].id===inserted[1].id && inserted[1].id!==guestSlot && inserted[1].owner==='existing' && inserted[1].public===false && usedSlots()===5"), 'one private copy in last slot');
    assert(await ev("localStorage.getItem(slotKey(guestSlot))===before && !guestBackup({owner:'other'})"), 'original retained and unrelated slots excluded');
  } finally {await page.close();}
}
