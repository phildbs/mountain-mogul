// First Tracks scoring (4.62.0, outside audit Dec 15): every cost of a winter counts in it, closed days included, and
// summer costs never land in a winter. Costs paid overnight wait for the next open day's report; at the end of a winter
// what's still waiting is settled into it before it's scored, and at the end of summer what's waiting is summer's.
// Also: cached standings follow the season's lock (no "#2 of 1"), and the What next? bulb never covers the cash.
import {openGame,eq,assert} from '../harness.mjs';
const join=`(() => {activeSlot().season='first-tracks';writeSlots();state.cmp={id:'first-tracks',run:1};state.season=1;state.phase='closed';
  for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());})()`;
// Spring, after Mar 31: open (or not), then two closed nights, then end the season yourself overnight.
const spring=(open)=>`(() => {state.day=SEASON_LAST+2;state.wx=initWeather(state.day);for(let k=0;k<NV*NV;k++)NS[k]=60;refreshSnowState(todayWx());state.speed=0;
  ${open?`openDay();state.speed=0;let n=0;while(state.phase==='open'&&n<90000){simStep(1.5);n++;}`:''}
  const c0=state.cash,days=state.seasonStats.days,p0=state.seasonStats.profit;
  nextDay();nextDay();state.seasonStats.shut=true;nextDay();
  return {phase:state.phase,drop:Math.round(c0-state.cash),days,p0:Math.round(p0),y:state.cmp.years[0],closed:state.seasonStats.closedCosts||0,pend:pendingCosts(),profit:Math.round(state.seasonStats.profit)};})()`;
export default async function({browser,url}) {
  // A: a starter resort open on its last day, then closed two nights before the season ends
  const a=await openGame(browser,url,{mountain:'birch'});await a.click('#startBtn');await a.ev(`buildStarter(true)`);await a.ev(join);
  const A=await a.ev(spring(true));
  eq(A.phase,'season','A: the winter is over');
  assert(A.days>=1,`A opened (${A.days} days)`);
  assert(A.drop>0,`A: the closed nights cost money (${A.drop})`);
  assert(Math.abs(A.closed-A.drop)<=2,`A: the closed nights' costs count in the winter (${A.closed} of ${A.drop})`);
  assert(Math.abs(A.profit-(A.p0-A.drop))<=2,`A: winter profit takes them off (${A.profit} vs ${A.p0}-${A.drop})`);
  eq(A.y.profit,A.profit,'A: the recorded winter is the settled one');
  eq(A.pend,0,'A: nothing waits for summer');
  // B: a winter never opened scores its costs as a loss, not zero
  const b=await openGame(browser,url,{mountain:'birch'});await b.click('#startBtn');await b.ev(`buildStarter(true)`);await b.ev(join);
  const B=await b.ev(spring(false));
  eq(B.days,0,'B never opened');
  assert(B.y.score<0&&B.y.profit<=-B.drop+2,`B: a closed winter is a loss (${B.y.profit}, ${B.y.score} points, cash down ${B.drop})`);
  // C: the same save into Year 2, skipping summer straight away or staying closed on every condensed summer day: the
  // same cash, and nothing from summer waiting for Year 2's first open day
  await a.ev(`nextDay()`); // into summer
  eq(await a.ev(`!!state.summer&&!!state.sum`),true,'A: summer');
  await a.ev(`summerLength('short')`);
  const snap=await a.ev(`JSON.stringify(saveData(true))`);
  const year2=`(() => {const out={cash:Math.round(state.cash),pend:pendingCosts(),season:state.season};for(let k=0;k<5;k++)nextDay();out.pend5=pendingCosts();out.cash5=Math.round(state.cash);return out;})()`;
  await a.ev(`summerEnd()`);const skip=await a.ev(year2);
  await a.ev(`(() => {applySave(JSON.parse(${JSON.stringify(snap)}));let n=0;while(state.summer&&n++<400)summerNext();})()`);
  const play=await a.ev(year2);
  eq(skip.season,2,'skip: Year 2');eq(play.season,2,'played out: Year 2');
  eq(skip.pend,0,'skip: no summer cost waits for Year 2');eq(play.pend,0,'played out: no summer cost waits for Year 2');
  assert(Math.abs(skip.cash-play.cash)<=2,`the same cash into Year 2 (${skip.cash} vs ${play.cash})`);
  assert(Math.abs(skip.pend5-play.pend5)<=2,`the same costs waiting for Year 2's first open day (${skip.pend5} vs ${play.pend5})`);
  // D: standings cached while the season was open, then the lock passes: final order and official ranks at once
  const order=await a.ev(`(() => {const S=SEASONS['first-tracks'],keep={...S};S.locks=new Date(Date.now()+3600e3).toISOString();S.closes=new Date(Date.now()+7200e3).toISOString();
    STAND.id='first-tracks';STAND.rows=standOrder([{id:'a',rank:1,score:20,live:null,y:2,years:[20]},{id:'b',rank:null,score:0,live:99,y:1,years:[]}],'first-tracks');
    const before=STAND.rows.map((r)=>r.id+r.pr);S.locks=new Date(Date.now()-60e3).toISOString();
    const after=STAND.rows.map((r)=>r.id+(r.pr??'-'));const word=placeWord(STAND.rows[0]);Object.assign(S,keep);return {before,after,word};})()`);
  eq(order.before,['b1','a2'],'open: places so far');
  eq(order.after,['a1','b-'],'locked: the finisher first, the unfinished entry unplaced');
  eq(order.word,'#1 of 1','locked: "#1 of 1"');
  eq(a.errors,[],'no errors (A)');eq(b.errors,[],'no errors (B)');
  // E: phones: a long name and a big balance, the bulb clear of the cash at every width
  const p=await openGame(browser,url,{mountain:'birch',width:390,height:844,hasTouch:true});await p.click('#startBtn');
  const gaps=[];
  for(const w of [320,360,375,390,412]){
    await p.page.setViewportSize({width:w,height:844});
    for(const cash of [1476200,12345678]){
      const g=await p.ev(`(() => {state.resortName='The Great White Mountain';$('resortName').textContent=state.resortName;state.cash=${cash};updateCash(false);phoneBar();
        const t=$('tipsBtn').getBoundingClientRect(),c=$('cashBox').getBoundingClientRect();return Math.round(c.left-t.right);})()`);
      gaps.push(g);assert(g>=4,`${w} px, $${cash}: the bulb clears the cash (gap ${g})`);
    }
  }
  eq(p.errors,[],'no errors (phone)');
  return `closed nights $${A.closed} counted, closed winter ${B.y.score} points, Year 2 cash ${skip.cash}=${play.cash}, phone gaps ${gaps.join('/')}`;
}
