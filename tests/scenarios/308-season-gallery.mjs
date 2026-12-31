// Seasons (beta), People's Choice: framing a photo of your season resort with a note and a look, the gallery while the
// season is open (no votes), taking a photo out, voting (signed in, three votes, not your own, guests only look), the
// gallery frozen while voting, the results with places and creators, and copying the resort into an ordinary slot.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
const JPG='data:image/jpeg;base64,/9j/AAAA';
const fake=(f)=>`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));(${f})(d);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`;
const times=(locks,closes)=>fake(`(d)=>{d.seasons={'first-tracks':{opens:new Date(Date.now()-864e6).toISOString(),locks:new Date(Date.now()+(${locks})).toISOString(),closes:new Date(Date.now()+(${closes})).toISOString()}};}`);
export default async function({browser,url}) {
  const g=await openGame(browser,url,{render:true});
  // a signed-in player
  await g.page.evaluate(() => { localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'me1', is_anonymous: false, email: 'me1@example.com' } })); const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.users = d.users || {}; d.users.me1 = { anon: false }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await g.page.reload();await g.reloaded();
  eq(await g.ev(`[CLOUD.uid,CLOUD.guest]`),['me1',false],'signed in');
  const away=await g.ev(`MOUNTAIN.id!=='birch'`);
  await g.click('#seasonCard [data-slot=seasonJoin]');if(away)await g.reloaded();await g.wait(400);
  eq(await g.ev(`[MOUNTAIN.id,!!state.cmp,state.started]`),['birch',true,true],'in the season');
  await g.page.waitForFunction(() => !document.getElementById('cmpHi').hidden, null, { timeout: 5000 });await g.ev(`cmpBye()`);
  await g.ev(`buildStarter(true)`);
  await g.ev(`(() => {for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;})()`);await g.ev(SETUPS.finishDay);await g.ev(`nextDay()`);
  const sid=await g.ev(`slots.active`);
  // other entrants: four public resorts with photos
  await g.ev(fake(`(d)=>{for(const k of [2,3,4,5]){const id='00000000-0000-4000-8000-00000000000'+k;d.rows.push({id,owner:'u'+k,public:true,season:'first-tracks',season_at:new Date().toISOString(),summary:{name:'Rival '+k,creator:'Player '+k,cmp:{id:'first-tracks',run:1,rules:1,y:2,d:300,years:[k*100],score:k*100}}});(d.gallery=d.gallery||[]).push({mountain_id:id,season:'first-tracks',owner:'u'+k,photo:'${JPG}',note:'Note '+k,look:'day',updated_at:new Date(Date.now()-k*1000).toISOString()});}}`));
  // frame a photo: the box, the looks, a note
  await g.ev(`openManage('season')`);await g.wait(200);
  assert(/Frame a photo/.test(await g.ev(`$('sheet').textContent`)),'the panel offers a photo');
  await g.click('[data-action=pcFrame]');
  const fr=await g.ev(`({frame:!$('pcFrame').hidden,bar:!$('pcBar').hidden,looks:[...$('pcBar').querySelectorAll('[data-pc=look]')].map((b)=>b.dataset.v),sheet:!!selected,lookNow})`);
  eq([fr.frame,fr.bar,fr.sheet,fr.lookNow],[true,true,false,'day'],'framing: the box and the bar, the panel closed');
  eq(fr.looks,['day','dusk'],'no Night without lights');
  await g.click('#pcBar [data-v=dusk]');
  eq(await g.ev(`[lookNow,PC.look]`),['dusk','dusk'],'Dusk shows live');
  await g.page.fill('#pcNote','Grooming every night, cocoa at the top');
  await g.click('#pcBar [data-pc=take]');
  await g.page.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); return (d.gallery || []).some((r) => r.owner === 'me1'); }, null, { timeout: 15000 });
  const mine=await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));const r=d.gallery.find((x)=>x.owner==='me1');return {id:r.mountain_id,note:r.note,look:r.look,ok:validResortPhoto(r.photo),len:r.photo.length,sent:activeSlot().pc.sent,lookNow,frame:$('pcFrame').hidden};})()`);
  eq([mine.id,mine.note,mine.look,mine.ok,mine.sent,mine.lookNow,mine.frame],[sid,'Grooming every night, cocoa at the top','dusk',true,true,null,true],'the photo is in the gallery, the view back as it was');
  assert(mine.len>5000,`a real photo (${mine.len} characters)`);
  await g.page.waitForFunction(() => /Take a new photo/.test(document.getElementById('sheet').textContent), null, { timeout: 5000 });
  assert(await g.ev(`!!$('sheet').querySelector('.pc-mine img')`),'the panel shows your photo');
  // the gallery while open: everyone's photos, no votes yet
  await g.ev(`openGallery()`);await g.page.waitForFunction(() => document.querySelectorAll('#galBody .gal-card').length === 5, null, { timeout: 5000 });
  const op=await g.ev(`({vote:$('galBody').querySelectorAll('[data-gal=vote]').length,txt:$('galBody').textContent,imgs:[...$('galBody').querySelectorAll('img')].filter((i)=>i.src.startsWith('data:')).length})`);
  eq(op.vote,0,'no voting before the close');assert(/Voting opens/.test(op.txt),'it says when voting opens');
  assert(!/Player 2/.test(op.txt),'no creator names');eq(op.imgs,5,'every photo loads');
  await g.ev(`closeGallery()`);
  // take it out, then put it back
  await g.ev(`openManage('season')`);await g.click('[data-action=pcOut]');
  await g.page.waitForFunction(() => !(JSON.parse(localStorage.getItem('FAKE_DB')).gallery || []).some((r) => r.owner === 'me1'), null, { timeout: 5000 });
  eq(await g.ev(`!!activeSlot().pc`),false,'taken out');
  await g.ev(`(async () => {pcStart();await pcTake();})()`);
  await g.page.waitForFunction(() => (JSON.parse(localStorage.getItem('FAKE_DB')).gallery || []).some((r) => r.owner === 'me1'), null, { timeout: 15000 });
  // 4.63.1 (outside audit): an empty gallery list on this device still takes it out; offline or still going in, it stays and says so
  const inDb=()=>g.ev(`(JSON.parse(localStorage.getItem('FAKE_DB')).gallery||[]).some((r)=>r.owner==='me1')`);
  await g.ev(`(async () => {GAL.rows=[];await pcWithdraw();})()`);
  eq([await inDb(),await g.ev(`!!activeSlot().pc`)],[false,false],'an empty list on this device: taken out of the gallery all the same');
  await g.ev(`(async () => {pcStart();await pcTake();})()`);eq(await inDb(),true,'back in');
  const toasts=()=>g.ev(`[...document.querySelectorAll('.toast')].map((t)=>t.textContent).join(' | ')`);
  await g.ev(`(async () => {const r=CLOUD.ready;CLOUD.ready=false;await pcWithdraw();CLOUD.ready=r;})()`);
  eq([await inDb(),await g.ev(`!!activeSlot().pc`)],[true,true],'offline: the photo stays, here and in the gallery');
  assert(/offline/.test(await toasts()),`and it says why (${await toasts()})`);
  await g.ev(`(async () => {pcSend.busy=true;await pcWithdraw();pcSend.busy=false;})()`);
  eq([await inDb(),await g.ev(`!!activeSlot().pc`)],[true,true],'still going in: it waits');
  // a private resort's photo: only its owner can read it
  const rv='00000000-0000-4000-8000-000000000002';
  const peek=()=>g.ev(`(async () => (await CLOUD.sb.from('season_gallery').select('mountain_id,note').eq('mountain_id','${rv}')).data.length)()`);
  eq(await peek(),1,'a public resort’s photo can be read');
  await g.ev(fake(`(d)=>{d.rows.find((r)=>r.id==='${rv}').public=false;}`));eq(await peek(),0,'made private: its photo and note can’t');
  await g.ev(fake(`(d)=>{d.rows.find((r)=>r.id==='${rv}').public=true;}`));
  eq(await g.ev(`(async () => (await CLOUD.sb.from('season_gallery').select('mountain_id').eq('mountain_id','${sid}')).data.length)()`),1,'your own you can always read');
  await g.ev(`(async () => {select(null);saveNow();CLOUD.lastUp=0;await cloudSave(true);})()`);
  // voting: the card says so, three votes, not your own
  await g.ev(times(-1000,864e5));
  await g.page.reload();await g.reloaded();
  eq(await g.ev(`!!$('seasonCard').querySelector('[data-slot=galOpen]') && /Vote by/.test($('seasonCard').textContent) && /People’s Choice:.*you have 3 votes/.test($('seasonCard').textContent)`),true,'the title card asks for votes');
  await g.click('#seasonCard [data-slot=galOpen]');
  await g.page.waitForFunction(() => document.querySelectorAll('#galBody .gal-card').length === 5, null, { timeout: 5000 });
  eq(await g.ev(`$('galBody').querySelectorAll('[data-gal=vote]').length`),4,'a vote button on every resort but yours');
  assert(/Your photo/.test(await g.ev(`$('galBody').textContent`)),'yours is marked');
  const ids=['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005'];
  for(const id of ids.slice(0,3)){await g.click(`#galBody [data-gal=vote][data-id="${id}"]`);await g.page.waitForFunction((i) => /Voted/.test(document.querySelector(`#galBody [data-gal=vote][data-id="${i}"]`)?.textContent || ''), id, { timeout: 5000 });}
  const v=await g.ev(`({left:/<b>0<\\/b> of 3/.test($('galBody').innerHTML),fourth:$('galBody').querySelector('[data-gal=vote][data-id="${ids[3]}"]').disabled,db:JSON.parse(localStorage.getItem('FAKE_DB')).votes.length})`);
  eq([v.left,v.fourth,v.db],[true,true,3],'three votes, then no more');
  await g.click(`#galBody [data-gal=vote][data-id="${ids[0]}"]`);
  await g.page.waitForFunction((i) => !document.querySelector(`#galBody [data-gal=vote][data-id="${i}"]`).disabled, ids[3], { timeout: 5000 });
  eq(await g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).votes.length`),2,'a vote taken back');
  await g.click(`#galBody [data-gal=vote][data-id="${ids[3]}"]`);
  await g.page.waitForFunction(() => JSON.parse(localStorage.getItem('FAKE_DB')).votes.length === 3, null, { timeout: 5000 });
  eq(await g.ev(`(async () => {const r=await CLOUD.sb.rpc('season_vote',{pid:'first-tracks',mid:'${sid}',pon:true});return r.error&&r.error.message;})()`),'season_vote_own','not your own');
  // the gallery is frozen while voting
  eq(await g.ev(`(async () => {const r=await CLOUD.sb.from('season_gallery').delete().eq('mountain_id','${sid}');return r.error&&r.error.message;})()`),'season_locked','no taking it out while voting');
  // other voters (the fake database's own rows), then the results
  await g.ev(fake(`(d)=>{for(const u of ['x1','x2','x3'])d.votes.push({season:'first-tracks',voter:u,mountain_id:'${sid}'});d.votes.push({season:'first-tracks',voter:'x1',mountain_id:'${ids[1]}'});
    d.votes.push({season:'first-tracks',voter:'x2',mountain_id:'${ids[2]}'});d.rows.find((r)=>r.id==='${ids[2]}').summary.creator='';}`)); // Rival 4: two votes (yours and x2's), no creator name
  await g.ev(`closeGallery()`);
  await g.ev(times(-864e5,-1000));
  await g.page.reload();await g.reloaded();
  eq(await g.ev(`/results are in/.test($('seasonCard').textContent) && !!$('seasonCard').querySelector('[data-slot=galOpen]')`),true,'the card offers the results');
  await g.click('#seasonCard [data-slot=galOpen]');
  await g.page.waitForFunction(() => document.querySelectorAll('#galBody .gal-card').length === 5 && /Season winners/.test(document.getElementById('galBody').textContent) && !/Loading/.test(document.querySelector('.gal-podium').textContent), null, { timeout: 5000 });
  const res=await g.ev(`({first:$('galBody').querySelector('.gal-card b').textContent,txt:$('galBody').textContent,vote:$('galBody').querySelectorAll('[data-gal=vote]').length})`);
  eq(res.vote,0,'no voting after the close');
  assert(/Player 3/.test(res.txt)&&/3 votes/.test(res.txt),'places, votes and creators once it\'s over');
  assert(/Rival 5/.test(res.txt.split('People’s Choice')[0]),'the season winners');
  eq(res.first,await g.ev(`state.resortName`),'your resort came first');
  eq(await g.ev(`[...$('galBody').querySelectorAll('.gal-card')].find((c)=>/Rival 4/.test(c.textContent)).querySelector('small').textContent`),'2 votes','a card without a creator name still shows its votes (4.63.1)');
  // 4.63.1: Season winners fill in when the standings arrive after the gallery, without reopening; no finishers and a failed load say so
  await g.ev(`closeGallery()`);
  await g.ev(`(() => {const rpc=CLOUD.sb.rpc.bind(CLOUD.sb);window.__rpc=rpc;CLOUD.sb.rpc=(f,a)=>f==='season_standings'?new Promise((ok)=>{window.__release=()=>ok(rpc(f,a));}):rpc(f,a);STAND.raw=null;STAND.at=0;openGallery();})()`);
  await g.page.waitForFunction(() => /Rival 5/.test(document.getElementById('galBody').textContent) && document.querySelectorAll('#galBody .gal-card').length === 5, null, { timeout: 5000 });
  assert(/Loading/.test(await g.ev(`$('galBody').querySelector('.gal-podium').textContent`)),'the gallery first, the winners still loading');
  await g.ev(`window.__release()`); // the standings arrive only now, held back so a slow machine can't change the order
  await g.page.waitForFunction(() => !/Loading/.test(document.querySelector('.gal-podium').textContent), null, { timeout: 5000 });
  assert(/Rival 5/.test(await g.ev(`$('galBody').querySelector('.gal-podium > div').textContent`)),'then the winners, in the open dialog');
  await g.ev(`(async () => {CLOUD.sb.rpc=(f,a)=>f==='season_standings'?Promise.resolve({data:null,error:{message:'down'}}):window.__rpc(f,a);STAND.raw=null;STAND.at=0;await loadStandings(true);})()`);
  assert(/couldn’t load/.test(await g.ev(`$('galBody').querySelector('.gal-podium > div').textContent`)),'a failed load says so');
  await g.ev(`(() => {CLOUD.sb.rpc=window.__rpc;STAND.rows=[];renderGallery();})()`);
  assert(/No one finished/.test(await g.ev(`$('galBody').querySelector('.gal-podium > div').textContent`)),'no finishers says so');
  await g.ev(`(async () => {await loadStandings(true);closeGallery();})()`);
  // copy it into an ordinary slot and keep building
  await g.ev(`playSlot('${sid}')`);await g.wait(400);
  const before=await g.ev(`({used:usedSlots(),lifts:world.lifts.length,cash:state.cash})`);
  await g.ev(`openManage('season')`);
  assert(/Copy to your mountains/.test(await g.ev(`$('sheet').textContent`)),'the panel offers a copy');
  await g.click('[data-action=cmpCopy]');await g.wait(300);
  const cp=await g.ev(`({id:slots.active,cmp:state.cmp,season:activeSlot().season,used:usedSlots(),lifts:world.lifts.length,cash:state.cash,word:SZN(),still:!!slotById('${sid}')})`);
  assert(cp.id!==sid,'a new slot');eq([cp.cmp,cp.season||null,cp.word],[null,null,'Season'],'an ordinary resort');
  eq([cp.used,cp.lifts,cp.cash,cp.still],[before.used+1,before.lifts,before.cash,true],'everything built comes along, and the entry stays');
  // 4.63.1: the copy is on Birch Hollow, which has no chip on the everyday boards: it says so instead of pointing to one
  await g.ev(`(() => {CLOUD.boardLoaded=true;})()`);
  const sh=await g.ev(`standingHtml()`);
  assert(/Not on the everyday leaderboards/.test(sh)&&/First Tracks/.test(sh)&&!/Turn on/.test(sh),`the copy's standing explains (${sh})`);
  eq(g.errors,[],'no errors');
  return 'framed, withdrawn, voted three times, results with places, copied out';
}
