// First Tracks, People's Choice nudge (4.65.0, Phil Dec 16: 69 entries and no photos): once Year 1 is in, going into
// summer opens a short "Show off" card with what People's Choice is and how to take a photo, once per entry. Frame a photo
// starts framing; Later closes it for good. It comes on load for an entry already past Year 1, and never when the entry
// already has a photo or hasn't finished a winter. The purple First Tracks button (overnight, on season entries) opens the
// season panel with People's Choice first, shows a dot until a photo is in, and never covers the top bar or the side bar.
// 4.65.1: the button stays during a day, and framing then pauses the day with Now's real light.
import {openGame,eq,assert} from '../harness.mjs';
const join=`(() => {activeSlot().season='first-tracks';writeSlots();state.cmp={id:'first-tracks',run:1,hi:1};state.season=1;state.phase='closed';
  for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());})()`;
const endWinter=`(() => {state.day=SEASON_LAST+2;state.wx=initWeather(state.day);state.speed=0;nextDay();state.seasonStats.shut=true;nextDay();return [state.phase,state.cmp.years.length];})()`;
const card=`(!document.getElementById('cmpHi').hidden && /Show off/.test(document.getElementById('cmpHiTitle').textContent))`;
export default async function({browser,url}) {
  // A: the end of Year 1, into summer: the card, then Later; not again after a reload
  const a=await openGame(browser,url,{mountain:'birch'});await a.click('#startBtn');await a.ev(`buildStarter(true)`);await a.ev(join);
  eq(await a.ev(endWinter),['season',1],'A: Year 1 is in, the winter report is up');
  await a.wait(1800);eq(await a.ev(card),false,'A: not over the winter report');
  await a.ev(`$('rpNext').click()`);
  await a.page.waitForFunction(new Function(`return ${card}`), null, { timeout: 5000 });
  const t=await a.ev(`$('cmpHiBody').textContent`);
  assert(/Year 1 is in/.test(t)&&/People’s Choice/.test(t)&&/three favourite/.test(t),'A: what it is for');
  assert(/Frame a photo/.test(t)&&/Use this photo/.test(t)&&/as often as you like/.test(t),'A: how, and that it can be retaken');
  eq(await a.ev(`[state.summer,state.cmp.pcAsk]`),[true,1],'A: in summer, asked once');
  await a.click('#cmpPcLater');
  eq(await a.ev(`$('cmpHi').hidden`),true,'A: Later closes it');
  await a.ev(`saveNow()`);await a.page.reload();await a.reloaded();await a.click('#startBtn');await a.wait(2000);
  eq(await a.ev(`[!!state.cmp,state.cmp&&state.cmp.pcAsk,$('cmpHi').hidden]`),[true,1,true],'A: not again after a reload');
  // B: an entry already past Year 1, opened again: the card on load; Frame a photo starts framing
  const b=await openGame(browser,url,{mountain:'birch'});await b.click('#startBtn');await b.ev(`buildStarter(true)`);await b.ev(join);
  await b.ev(`(() => {state.cmp.years=[{y:1,score:900,profit:900000,sat:70,guests:5000,days:100}];state.season=2;saveNow();})()`);
  await b.page.reload();await b.reloaded();await b.click('#startBtn');
  await b.page.waitForFunction(new Function(`return ${card}`), null, { timeout: 6000 });
  await b.click('#cmpPcGo');
  eq(await b.ev(`[$('cmpHi').hidden,!$('pcFrame').hidden,!$('pcBar').hidden]`),[true,true,true],'B: Frame a photo opens the framing box');
  await b.ev(`pcEnd()`);
  // C: a photo already taken, or no winter finished: no card
  const c=await openGame(browser,url,{mountain:'birch'});await c.click('#startBtn');await c.ev(`buildStarter(true)`);await c.ev(join);
  // the purple First Tracks button from day one: a dot without a photo, the season panel with People's Choice first
  await c.ev(`refreshTimebar(true)`);
  eq(await c.ev(`[$('cmpFab').hidden,$('cmpFab').querySelector('.dot').hidden]`),[false,false],'C: the First Tracks button, with a dot');
  await c.click('#cmpFab');
  const pnl=await c.ev(`(() => {const t=$('sheet').innerHTML;return {season:selected&&selected.obj,pcFirst:t.indexOf('People’s Choice')<t.indexOf('cmp-score'),frame:!!$('sheet').querySelector('[data-action=pcFrame]')};})()`);
  eq([pnl.season,pnl.pcFirst,pnl.frame],['season',true,true],'C: it opens the season panel, People’s Choice above the score');
  await c.click('#cmpFab');eq(await c.ev(`selected`),null,'C: pressed again, it closes');
  assert(/›/.test(await c.ev(`$('tbSub').querySelector('.tb-cmp').textContent`)),'C: the time bar pill shows it opens something');
  // 4.65.1: there during a day too; framing then pauses the day, Now keeps the real light, and the day carries on after
  await c.ev(`(() => {openDay();state.speed=2;state.time=15.5;refreshTimebar(true);})()`);eq(await c.ev(`$('cmpFab').hidden`),false,'C: there while a day runs');
  await c.click('#cmpFab');await c.click('[data-action=pcFrame]');
  const fz=await c.ev(`(() => {const t0=state.time;for(let n=0;n<50;n++)simStep(0.5);return {look:PC.look,lookNow,speed:state.speed,moved:state.time!==t0,now:!!$('pcBar').querySelector('[data-v=now]'),said:/paused/.test($('pcBar').textContent)};})()`);
  eq([fz.look,fz.lookNow,fz.speed,fz.now,fz.said],['now',null,0,true,true],'C: framing during a day: paused, Now, its real light');
  await c.click('#pcBar [data-v=dusk]');eq(await c.ev(`lookNow`),'dusk','C: Dusk still there');
  await c.click('#pcBar [data-v=now]');eq(await c.ev(`lookNow`),null,'C: and back to Now');
  await c.ev(`(async () => {await pcTake();})()`);
  eq(await c.ev(`[state.speed,activeSlot().pc&&['day','dusk','night'].includes(activeSlot().pc.look),!!PC]`),[2,true,false],'C: taken: a gallery look, the day running again at its speed');
  await c.ev(`(() => {delete activeSlot().pc;writeSlots();GAL.photos.delete(activeSlot().id);pcStart();})()`);await c.ev(`pcEnd()`);
  eq(await c.ev(`state.speed`),2,'C: cancelled: carries on too');
  await c.ev(`(() => {state.phase='closed';refreshTimebar(true);})()`);eq(await c.ev(`$('cmpFab').hidden`),false,'C: and overnight');
  await c.ev(`(() => {pcStart();})()`);eq(await c.ev(`getComputedStyle($('cmpFab')).display`),'none','C: hidden while framing');
  await c.ev(`pcEnd()`);
  await c.ev(`(async () => {await pcNudge();})()`);eq(await c.ev(`[$('cmpHi').hidden,!!state.cmp.pcAsk]`),[true,false],'C: no winter finished, no card');
  await c.ev(`(() => {activeSlot().pc={photo:'data:image/jpeg;base64,/9j/AAAA',note:'',look:'day',at:Date.now(),sent:false};writeSlots();state.cmp.years=[{y:1,score:5,profit:5000,sat:60,guests:10,days:3}];})()`);
  await c.ev(`(async () => {await pcNudge();})()`);eq(await c.ev(`[$('cmpHi').hidden,!!state.cmp.pcAsk]`),[true,false],'C: a photo already, no card');
  await c.ev(`cmpFabSync()`);eq(await c.ev(`$('cmpFab').querySelector('.dot').hidden`),true,'C: a photo in, no dot');
  // D: an ordinary resort never sees it
  const d=await openGame(browser,url,{mountain:'birch'});await d.click('#startBtn');
  await d.ev(`(async () => {await pcNudge();})()`);eq(await d.ev(`$('cmpHi').hidden`),true,'D: ordinary resort, no card');
  await d.ev(`refreshTimebar(true)`);eq(await d.ev(`$('cmpFab').hidden`),true,'D: ordinary resort, no First Tracks button');
  // E: the button never covers the time bar, the name or the side bar, from phones to big screens
  const e=await openGame(browser,url,{mountain:'birch'});await e.click('#startBtn');await e.ev(`buildStarter(true)`);await e.ev(join);
  for(const [w,h] of [[1920,1080],[1280,800],[1280,560],[1000,625],[800,600],[390,844],[360,740]]){
    await e.page.setViewportSize({width:w,height:h});await e.ev(`(() => {refreshTimebar(true);fitTopBar();cmpFabSync();})()`);
    const hit=await e.ev(`(() => {const f=$('cmpFab').getBoundingClientRect(),hit=[];
      for(const id of ['badge','tipsBtn','timebar','manage','cashBox']){const r=$(id).getBoundingClientRect();if(r.height&&f.left<r.right&&r.left<f.right&&f.top<r.bottom&&r.top<f.bottom)hit.push(id);}
      const m=$('manage').getBoundingClientRect();if(m.height&&m.bottom>innerHeight)hit.push('manage off screen');return hit;})()`);
    eq(hit,[],`E: ${w}×${h}, nothing covered`);
  }
  await e.ev(`(() => {openDay();state.speed=0;})()`);
  for(const [w,h] of [[1280,800],[1000,625],[800,600],[390,844],[360,740]]){
    await e.page.setViewportSize({width:w,height:h});await e.ev(`(() => {refreshTimebar(true);fitTopBar();cmpFabSync();})()`);
    const hit=await e.ev(`(() => {const f=$('cmpFab').getBoundingClientRect(),hit=[];if(!f.height)return ['hidden'];
      for(const id of ['badge','tipsBtn','timebar','manage','cashBox','skipCard']){const el=$(id);if(!el)continue;const r=el.getBoundingClientRect();if(r.height&&f.left<r.right&&r.left<f.right&&f.top<r.bottom&&r.top<f.bottom)hit.push(id);}
      return hit;})()`);
    eq(hit,[],`E: ${w}×${h} during a day, there and nothing covered`);
  }
  // Parking in Money counts every lot and garage (Phil, Dec 16: a visit said 96 spaces beside a garage)
  const pk=await d.ev(`(() => {buildStarter(true);const one=lotCapacity(),sum=()=>parks().reduce((a,P)=>a+parkSpaces(P),0);state.parks.push({...state.parks[0],id:'g2',name:'Garage',lv:3});
    const two=lotCapacity(),ok=two===sum()&&two>one;const txt=moreHub()+(()=>{visiting={name:'X'};try{return visitResortSheet();}finally{visiting=null;}})();state.parks.pop();return {one,two,ok,shown:txt.includes(two.toLocaleString('en-US')+' spaces')&&txt.includes('Lots '+two.toLocaleString('en-US'))};})()`);
  eq([pk.ok,pk.shown],[true,true],`D: parking ${pk.one} → ${pk.two} with a garage, shown in Money`);
  for(const [n,g] of Object.entries({a,b,c,d,e}))eq(g.errors,[],`no errors (${n})`);
  return 'card after Year 1 and on load, once, not with a photo; First Tracks button with its dot, clear at 7 sizes';
}
