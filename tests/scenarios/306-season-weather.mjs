// Seasons (beta): every entry gets the same weather, crowd swing and summer weather on the same year and date, however
// it builds, however fast it plays and wherever it reloads; the player's choices still decide how many guests come.
// Ordinary resorts keep their own random weather.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
// Join the season at the first day of Year 1, as a new entry would (a kind first week, then real weather).
const join=`(() => {activeSlot().season='first-tracks';writeSlots();state.cmp={id:'first-tracks',run:1};state.season=1;state.day=FIRST_DAY;state.phase='closed';state.wx=initWeather(FIRST_DAY,true);state.wx.mild=false;
  for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());window.__fc={};})()`;
// Note today's forecast by date (the six days ahead), and today's crowd swing.
const note=`(() => {for(const w of state.wx.days)(window.__fc[w.d]=window.__fc[w.d]||[]).push(JSON.stringify(w));
  return {d:state.day,swing:seasonRoll(state.day,SALT.demand)()};})()`;
const fc=`window.__fc`;
export default async function({browser,url}) {
  // A: a starter resort that opens every day, with guests drawing random numbers all day
  const a=await openGame(browser,url,{mountain:'birch'});await a.click('#startBtn');await a.ev(`buildStarter(true)`);await a.ev(join);
  const swA={};
  for(let k=0;k<6;k++){const n=await a.ev(note);swA[n.d]=n.swing;await a.ev(`(() => {openDay();state.speed=0;})()`);await a.ev(SETUPS.finishDay);await a.ev(`nextDay()`);}
  const guestsA=await a.ev(`(state.history||[]).filter((h)=>h.season===1||h.season==null).map((h)=>h.guests||0)`);
  // B: an empty mountain that waits out the days, stirs the random numbers in between and reloads half way
  const b=await openGame(browser,url,{mountain:'birch'});await b.click('#startBtn');await b.ev(join);
  const swB={};
  for(let k=0;k<12;k++){
    if(k===5){const keep=await b.ev(`JSON.stringify(window.__fc)`);await b.ev(`saveNow()`);await b.page.reload();await b.reloaded();await b.ev(`(() => {$('startBtn').click();state.speed=0;})()`);await b.ev(`window.__fc=${keep}`);
      eq(await b.ev(`state.cmp&&state.cmp.id`),'first-tracks','the season entry comes back after a reload');}
    await b.ev(`for(let i=0;i<${k*37%101};i++)Math.random()`);
    const n=await b.ev(note);swB[n.d]=n.swing;await b.ev(`nextDay()`);
  }
  const A=await a.ev(fc),B=await b.ev(fc);
  const both=Object.keys(A).filter((d)=>B[d]);
  assert(both.length>=10,`dates seen by both (${both.length})`);
  for(const d of both){const w=new Set([...A[d],...B[d]]);eq(w.size,1,`day ${d}: one forecast for everyone, from six days out to the day itself`);}
  for(const d in swA)if(d in swB)eq(swA[d],swB[d],`day ${d}: the same crowd swing`);
  // Years 2 and 3 have weather of their own, the same for both
  const year=(y)=>`(() => {state.season=${y};state.day=PRESEASON_DAY;state.wx=initWeather(PRESEASON_DAY);const out=[];for(let k=0;k<40;k++){out.push(JSON.stringify(state.wx.days[0]));Math.random();state.day++;advanceWeather();}return out;})()`;
  const a2=await a.ev(year(2)),b2=await b.ev(year(2)),a3=await a.ev(year(3));
  eq(a2,b2,'Year 2 is the same for both');
  assert(a2.join()!==a3.join(),'Year 3 differs from Year 2');
  // Summer weather by date, too
  const sw=`(() => {state.season=2;return JSON.stringify(summerWx(200));})()`;eq(await a.ev(sw),await b.ev(sw),'summer weather by date');
  // Ordinary resorts: their own weather, as before
  const own=`(() => {state.cmp=null;state.season=1;state.wx=initWeather(PRESEASON_DAY);const out=[];for(let k=0;k<30;k++){out.push(JSON.stringify(state.wx.days[0]));state.day++;advanceWeather();}return out.join();})()`;
  assert(await a.ev(own)!==await b.ev(own),'ordinary resorts get weather of their own');
  // Same weather, different resorts: A had guests, B none
  assert(guestsA.some((x)=>x>0),`resort A had guests (${guestsA})`);
  eq(a.errors,[],'no errors (A)');eq(b.errors,[],'no errors (B)');
  return `${both.length} dates matched, A's guests ${guestsA.join('/')}`;
}
