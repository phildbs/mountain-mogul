// Seasons (beta), looking around: other entries can be visited while the season is open, from the title card's Look
// around list or the standings. A season visit shows off the mountain: no cash, prices, money panels or day reports,
// and Watch a day plays one day after another. It also works from a title on another mountain (the page reloads).
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
const fake=(f)=>`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));(${f})(d);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`;
const RIVAL='00000000-0000-4000-8000-000000000002';
export default async function({browser,url}) {
  const g=await openGame(browser,url,{render:true});
  await g.page.evaluate(() => { localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'me1', is_anonymous: false, email: 'me1@example.com' } })); const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.users = d.users || {}; d.users.me1 = { anon: false }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await g.page.reload();await g.reloaded();
  const away=await g.ev(`MOUNTAIN.id!=='birch'`);
  await g.click('#seasonCard [data-slot=seasonJoin]');if(away)await g.reloaded();
  await g.page.waitForFunction(() => !document.getElementById('cmpHi').hidden, null, { timeout: 5000 });await g.ev(`cmpBye()`);
  await g.ev(`buildStarter(true)`);
  await g.ev(`(() => {for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;})()`);await g.ev(SETUPS.finishDay);await g.ev(`nextDay()`);
  await g.ev(`(async () => {saveNow();CLOUD.lastUp=0;await cloudSave(true);})()`);
  const sid=await g.ev(`slots.active`);
  // a rival entry: a copy of this resort, someone else's
  await g.ev(fake(`(d)=>{const me=d.rows.find((r)=>r.id===${JSON.stringify(sid)});d.rows.push({...JSON.parse(JSON.stringify(me)),id:'${RIVAL}',owner:'u2',summary:{...me.summary,name:'Rival Peak',creator:'Player 2'}});}`));
  // the title card: Look around
  await g.ev(`showTitle()`);await g.ev(`loadStandings(true)`);await g.ev(`renderSlots()`);
  await g.click('#seasonCard [data-slot=cmpLook]');
  const look=await g.ev(`({open:!$('cmpLook').hidden,txt:$('cmpLookBody').textContent,visit:$('cmpLookBody').querySelectorAll('[data-action=cmpVisit]').length})`);
  eq([look.open,look.visit],[true,1],'Look around lists the entries, Visit on the others');
  assert(/Rival Peak/.test(look.txt),'the rival is listed');
  await g.click('#cmpLookBody [data-action=cmpVisit]');
  await g.page.waitForFunction(() => window.__dbg('!!visiting && visiting.id==="'+'00000000-0000-4000-8000-000000000002'+'"'), null, { timeout: 10000 });
  const v=await g.ev(`({show:visiting.show,cls:document.body.classList.contains('showoff'),cash:getComputedStyle($('cashBox')).display,name:visiting.name,txt:$('visitText').textContent,slot:slots.active})`);
  eq([v.show,v.cls,v.cash,v.name,v.slot],[true,true,'none','Rival Peak',sid],'a show-off visit: no cash showing, still your own slot');
  assert(/First Tracks entry/.test(v.txt),`the visit bar says so: ${v.txt}`);
  // money panels turn into the season panel
  await g.ev(`openManage('money')`);eq(await g.ev(`selected&&selected.obj`),'season','Money shows the season panel instead');
  assert(!/Profit/.test(await g.ev(`$('sheet').textContent`)),'no winter profits in the panel');
  await g.ev(`select(null)`);
  // Watch a day: no report, then another day
  await g.click('#tbGo');eq(await g.ev(`state.phase`),'open','Watch a day opens it');
  await g.ev(SETUPS.finishDay);await g.wait(200);
  eq(await g.ev(`[state.phase,getComputedStyle($('report')).display]`),['report','none'],'the day ends without a report');
  eq(await g.ev(`getComputedStyle($('tbGo')).display!=='none'`),true,'Watch a day stays once the day is over (it hid on a visit: Phil, Dec 15)');
  // on a phone: no dock to build with, the time bar across the top, and the name and the eye in a row under it (Phil, Dec 15)
  await g.page.setViewportSize({width:412,height:915});
  await g.page.waitForFunction(() => window.__dbg(`(()=>{const b=$('badge').getBoundingClientRect(),t=$('timebar').getBoundingClientRect();return b.top>=t.bottom&&$('mpFab').getBoundingClientRect().top>=t.bottom;})()`), null, { timeout: 5000 });
  const ph=await g.ev(`(()=>{const b=$('badge').getBoundingClientRect(),t=$('timebar').getBoundingClientRect(),e=$('mpFab').getBoundingClientRect();return {dock:getComputedStyle($('dock')).display,inside:t.right<=innerWidth,eye:e.top>=t.bottom&&e.left>b.right,go:getComputedStyle($('tbGo')).display!=='none'};})()`);
  eq(ph,{dock:'none',inside:true,eye:true,go:true},'a phone visit: no dock, the time bar on top and on screen, the eye beside the name under it');
  await g.page.setViewportSize({width:1280,height:900});
  const d0=await g.ev(`state.day`);
  await g.click('#tbGo');eq(await g.ev(`[state.phase,state.day]`),['open',d0+1],'Watch a day again plays the next day');
  // home again: an ordinary title, nothing of theirs kept
  await g.ev(`state.speed=0`);await g.ev(`returnHome()`);await g.wait(300);
  eq(await g.ev(`[!!visiting,document.body.classList.contains('showoff')]`),[false,false],'back home, show-off is off');
  // from a title on another mountain: the page reloads into the visit, with the resort's name
  await g.ev(`(() => {const o=slots.list.find((s)=>!s.season);if(o){useSlot(o.id);}else{newMountain('juniper');}})()`);await g.reloaded();
  await g.ev(`showTitle()`);await g.ev(`loadStandings(true)`);await g.ev(`renderSlots()`);
  if(await g.ev(`MOUNTAIN.id!=='birch'`)){
    await g.click('#seasonCard [data-slot=cmpLook]');await g.click('#cmpLookBody [data-action=cmpVisit]');await g.reloaded();
    await g.page.waitForFunction(() => window.__dbg('!!visiting'), null, { timeout: 10000 });
    eq(await g.ev(`[MOUNTAIN.id,visiting.name,visiting.show]`),['birch','Rival Peak',true],'from another mountain: the visit, named, show-off');
  }
  // the owner's stats page: a Seasons tab with every entry
  await g.page.evaluate(() => { const x = JSON.parse(localStorage.getItem('FAKE_SESSION')); x.user.email = 'phildbs@gmail.com'; localStorage.setItem('FAKE_SESSION', JSON.stringify(x)); }); // the owner
  await g.page.goto(url + 'stats.html?owner#seasons'); await g.page.waitForSelector('#sznEntries table', { timeout: 10000 });
  const st = await g.page.innerText('#seasons');
  assert(/Entries\s*2/i.test(st) && /Rival Peak/.test(st) && /How far entries get/i.test(st) && /Finished a winter/i.test(st), `the Seasons tab: ${st.slice(0, 300).replace(/\n/g, ' / ')}`);
  // Once January Thaw has opened the tab follows it, with First Tracks a button away
  await g.page.evaluate(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')), t = (n) => new Date(Date.now() + n * 864e5).toISOString(); d.seasons = { 'first-tracks': { opens: t(-30), locks: t(-12), closes: t(-9) }, 'january-thaw': { opens: t(-1), locks: t(29), closes: t(34) } }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await g.page.reload(); await g.page.waitForSelector('#seasons [data-szn]', { timeout: 10000 });
  const jt = await g.page.innerText('#seasons'); assert(/January Thaw/.test(jt) && /No entries yet/.test(jt), 'the newest season first');
  await g.page.click('#seasons [data-szn=first-tracks]'); await g.page.waitForFunction(() => /Rival Peak/.test(document.getElementById('seasons').innerText), null, { timeout: 10000 });
  eq(g.errors,[],'no errors');
  return 'looked around from the title, visited without money or reports, watched two days';
}
