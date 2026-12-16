// First Tracks, People's Choice nudge (4.65.0, Phil Dec 16: 69 entries and no photos): once Year 1 is in, going into
// summer opens a short "Show off" card with what People's Choice is and how to take a photo, once per entry. Frame a photo
// starts framing; Later closes it for good. It comes on load for an entry already past Year 1, and never when the entry
// already has a photo or hasn't finished a winter.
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
  await c.ev(`(async () => {await pcNudge();})()`);eq(await c.ev(`[$('cmpHi').hidden,!!state.cmp.pcAsk]`),[true,false],'C: no winter finished, no card');
  await c.ev(`(() => {activeSlot().pc={photo:'data:image/jpeg;base64,/9j/AAAA',note:'',look:'day',at:Date.now(),sent:false};writeSlots();state.cmp.years=[{y:1,score:5,profit:5000,sat:60,guests:10,days:3}];})()`);
  await c.ev(`(async () => {await pcNudge();})()`);eq(await c.ev(`[$('cmpHi').hidden,!!state.cmp.pcAsk]`),[true,false],'C: a photo already, no card');
  // D: an ordinary resort never sees it
  const d=await openGame(browser,url,{mountain:'birch'});await d.click('#startBtn');
  await d.ev(`(async () => {await pcNudge();})()`);eq(await d.ev(`$('cmpHi').hidden`),true,'D: ordinary resort, no card');
  for(const [n,g] of Object.entries({a,b,c,d}))eq(g.errors,[],`no errors (${n})`);
  return 'card after Year 1 and on load, once, not with a photo';
}
