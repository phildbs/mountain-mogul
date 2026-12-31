// Seasons (beta): entering First Tracks from the title with all five slots full, the season resort saved online in its
// own slot, Year wording, a winter's score, no loading a file over it, the season panel and standings, Restart (back
// to Year 1 with the same weather), picking it up again from online, ordinary boards without it, and the lock.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
export default async function({browser,url}) {
  const g=await openGame(browser,url);
  await g.click('#startBtn');
  for(let k=0;k<4;k++)await g.ev(`newMountain('juniper')`);
  await g.ev(`(async () => {for(const s of slots.list){useSlot(s.id);saveNow();CLOUD.lastUp=0;await cloudSave(true);}})()`);
  await g.ev(`$('mTitle').onclick()`);await g.wait(300);
  eq(await g.ev(`usedSlots()`),5,'five ordinary mountains');
  // before it opens: the button is there, greyed out
  await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));d.seasons={'first-tracks':{opens:new Date(Date.now()+3600e3).toISOString(),locks:new Date(Date.now()+864e6).toISOString(),closes:new Date(Date.now()+1037e6).toISOString()}};localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  await g.page.reload();await g.reloaded();
  eq(await g.ev(`(() => {const b=$('seasonCard').querySelector('[data-slot=seasonJoin]');return [!!b&&b.disabled,/Opens/.test($('seasonCard').textContent),/birch\.jpg/.test($('seasonCard').querySelector('.cmp-pic').src)];})()`),[true,true,true],'before it opens: Enter greyed out, the opening time, the mountain\'s photo');
  await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));delete d.seasons;localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  await g.page.reload();await g.reloaded();
  eq(await g.ev(`!$('seasonCard').hidden && !!$('seasonCard').querySelector('[data-slot=seasonJoin]:not([disabled])')`),true,'the title shows First Tracks with Enter');
  await g.click('#seasonCard [data-slot=seasonJoin]');await g.reloaded(); // onto Birch Hollow, the season's mountain
  const j=await g.ev(`({cmp:state.cmp,season:activeSlot().season,started:state.started,used:usedSlots(),day:state.day,first:FIRST_DAY,cash:state.cash,start:MOUNTAIN.cash,word:SZN(),chip:$('tbSub').textContent,wx:JSON.stringify(state.wx.days)})`);
  eq(await g.ev(`state.snw`),null,'First Tracks keeps the old snowmaking');
  eq(j.cmp&&j.cmp.id,'first-tracks','the new resort is the season entry');eq(j.season,'first-tracks','in a season slot');
  eq(j.used,5,'it doesn\'t take one of the five');eq(j.day,j.first,'it starts on the first day of Year 1');
  assert(j.started,'playing');eq(j.word,'Year','winters are years');assert(/First Tracks · Year 1 of 3/.test(j.chip),`the top bar names the season (${j.chip})`);
  // play a day, save online
  eq(await g.ev(`MOUNTAIN.id`),'birch','on the season\'s mountain');
  await g.page.waitForFunction(() => !document.getElementById('cmpHi').hidden, null, { timeout: 5000 });
  assert(/Welcome to First Tracks/.test(await g.ev(`$('cmpHi').textContent`)),'a welcome card the first time');
  await g.click('#cmpHiGo');eq(await g.ev(`[$('cmpHi').hidden,state.cmp.hi]`),[true,1],'seen once');
  await g.ev(`buildStarter(true)`);
  await g.ev(`(() => {for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;})()`);await g.ev(SETUPS.finishDay);await g.ev(`nextDay()`);
  await g.ev(`(async () => {saveNow();CLOUD.lastUp=0;await cloudSave(true);})()`);
  const row=await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));const r=d.rows.find((x)=>x.id===slots.active);return {season:r.season,cmp:r.summary.cmp,err:CLOUD.error};})()`);
  eq(row.err,'','saved online without an error');eq(row.season,'first-tracks','online in its season');
  eq([row.cmp.run,row.cmp.y,row.cmp.d,row.cmp.rules],[1,1,j.first+1,1],'the summary carries run, year, day and rules');
  assert(row.cmp.live!=null,`this winter so far (${row.cmp.live})`);
  // no loading a file over it
  eq(await g.ev(`(() => {fileInto='x';pickResortFile(slots.active);return fileInto;})()`),'x','a file can\'t replace a season resort');
  // a winter's score: profit in thousands × happiness (75 → ×1.15)
  const sc=await g.ev(`(() => {const st={...newSeasonStats(),profit:2000000,satSum:7500,satN:100,visitors:5000,days:100};recordSeason(st);return {years:state.cmp.years,total:cmpTotal(),f:happyF(75),lo:happyF(30),mid:happyF(65),hi:happyF(95),loss:winterScore({profit:-250000,satSum:9000,satN:100})};})()`);
  eq(sc.years[0].score,2300,'Year 1 scores 2,000 × 1.15');eq(sc.total,2300,'the total');
  eq([sc.lo,sc.mid,sc.hi],[0.6,1,1.3],'happiness ×0.6 to ×1.3');
  // busy days count more: 1,000 guests at 90 and 10 at 40 average 89.5 per guest (×1.3), not 65 a day (×1)
  const w=await g.ev(`(() => {const st={...newSeasonStats(),profit:1000000,satSum:130,satN:2,gSat:90*1000+40*10,gN:1010,gD:2};const old={profit:1000000,satSum:130,satN:2};return {w:winterScore(st),old:winterScore(old),live:[state.seasonStats.gD,state.seasonStats.satN,state.seasonStats.gN>0]};})()`);
  eq([w.w,w.old],[1300,1000],'happiness is weighted by guests; a winter without the count falls back on days');
  eq(w.live,[w.live[1],w.live[1],true],'a played day counts its guests');eq(sc.loss,-250,'a loss counts in full');
  // the panel and standings
  await g.ev(`(async () => {saveNow();CLOUD.lastUp=0;await cloudSave(true);openManage('season');await loadStandings(true);})()`);
  const pan=await g.ev(`({txt:$('sheet').textContent,me:!!$('sheet').querySelector('.cmp-stand li.me'),rank:myStand()&&myStand().score})`);
  assert(/Your score/.test(pan.txt)&&/2,300 points/.test(pan.txt),'the panel shows the score');
  assert(pan.me,'your row in the standings');eq(pan.rank,2300,'the standings add up the winters');
  // referral rewards stay out of season resorts (everyone starts with the same money)
  const ref=await g.ev(`(() => {const gu=CLOUD.guest,rs=refState;CLOUD.guest=false;refState={available:true,signed_in:true,claimed:0,qualified:1,friends:[{id:'11111111-1111-4111-8111-111111111111',qualified:true,claimed:false,days:7,real_days:3}]};renderReferrals();const t=$('refBody').innerHTML;CLOUD.guest=gu;refState=rs;return {claim:/data-ref="claim"/.test(t),msg:/can’t go into a season resort/.test(t)};})()`);
  eq([ref.claim,ref.msg],[false,true],'no referral claim in a season resort');
  // a People's Choice entry, to see the restart take it out
  await g.ev(`(() => {const sl=activeSlot();sl.pc={sent:true,at:Date.now()};writeSlots();const d=JSON.parse(localStorage.getItem('FAKE_DB'));(d.gallery=d.gallery||[]).push({mountain_id:sl.id,season:'first-tracks',owner:CLOUD.uid,photo:'data:x',note:''});localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  // Restart: everything goes, Year 1 again, same weather
  await g.ev(`select(null)`);
  await g.ev(`(() => {openManage('season');})()`);await g.click('[data-action=cmpRestart]');await g.click('[data-action=cmpYes]');await g.wait(300);
  const r=await g.ev(`({cmp:state.cmp,lifts:world.lifts.length,day:state.day,cash:state.cash,wx:JSON.stringify(state.wx.days),slot:activeSlot().run,season:state.season})`);
  eq([r.cmp.run,r.cmp.years.length,r.lifts,r.day,r.season],[2,0,0,j.first,1],'restart: run 2, no years, no lifts, Year 1 day one');
  eq(r.cash,j.cash,'the starting money again');eq(r.wx,j.wx,'and the same weather');
  await g.ev(`(async () => {CLOUD.lastUp=0;await cloudSave(true);})()`);
  eq(await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));const x=d.rows.find((x)=>x.id===slots.active);return [x.summary.cmp.run,x.summary.cmp.years.length,CLOUD.error];})()`),[2,0,''],'the restart saved online');
  eq(await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));return [!!activeSlot().pc,(d.gallery||[]).some((x)=>x.mountain_id===slots.active)];})()`),[false,false],'the restart took the People\'s Choice photo out');
  await g.ev(`loadStandings(true)`);
  eq(await g.ev(`[myStand()&&myStand().rank,rankedN()]`),[null,0],'no place until a winter is finished');
  // a tab left open on a version before 4.54.0 (happiness per day) can't save into the season
  const oldv=await g.ev(`(async () => {const sv={...saveData(false),gv:'4.53.1'};const {error}=await CLOUD.sb.from('mountains').upsert({id:slots.active,public:true,summary:summaryDoc(),save:sv,season:'first-tracks'});return error&&error.message;})()`);
  eq(oldv,'season_rules','a save from before 4.54.0 is refused');
  // the winter report shows the happiness the score uses (per guest)
  eq(await g.ev(`(() => {const k=state.seasonStats;state.seasonStats={...newSeasonStats(),satSum:130,satN:2,gSat:90*1000+40*10,gN:1010,gD:2,days:2};showSeasonReport();const t=$('rpBody').textContent;$('report').hidden=true;state.seasonStats=k;return /Satisfaction\s*90%/.test(t);})()`),true,'the winter report shows 90%, not 65%');
  // a device without it: Continue on the card picks it up from online
  const sid=await g.ev(`slots.active`);
  await g.ev(`(() => {const sid=slots.active;useSlot(slots.list.find((s)=>!s.season).id);localStorage.removeItem(slotKey(sid));slots.list=slots.list.filter((s)=>!s.season);writeSlots();})()`);
  await g.reloaded(); // back on Juniper Ridge
  eq(await g.ev(`!!$('seasonCard').querySelector('[data-slot=seasonJoin]') && /Continue/.test($('seasonCard').textContent)`),true,'the card offers Continue from online');
  await g.click('#seasonCard [data-slot=seasonJoin]');await g.reloaded();await g.page.waitForFunction(() => window.__dbg('!!state.cmp'), null, { timeout: 10000 });
  const back=await g.ev(`({id:slots.active,season:activeSlot()&&activeSlot().season,run:state.cmp&&state.cmp.run,used:usedSlots()})`);
  eq([back.id,back.season,back.run,back.used],[sid,'first-tracks',2,5],'picked up from online, still outside the five');
  await g.wait(1200);eq(await g.ev(`$('cmpHi').hidden`),true,'no welcome again on another device');
  // ordinary boards leave season resorts out
  await g.ev(`loadBoard(true)`);await g.wait(300);
  eq(await g.ev(`CLOUD.mountains.filter((m)=>m.cmp).length`),0,'not on the ordinary leaderboards');
  // an ordinary resort is just a resort
  await g.ev(`(() => {const id=slots.list.find((s)=>!s.season).id;useSlot(id);})()`);await g.reloaded();
  eq(await g.ev(`[state.cmp,SZN()]`),[null,'Season'],'ordinary resorts keep seasons');
  // the lock: saves after it are refused, in plain words
  await g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));d.seasons={'first-tracks':{opens:new Date(Date.now()-864e6).toISOString(),locks:new Date(Date.now()-1000).toISOString(),closes:new Date(Date.now()+864e5).toISOString()}};localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  await g.page.reload();await g.reloaded();
  eq(await g.ev(`/Vote by/.test($('seasonCard').textContent) && !/Continue/.test($('seasonCard').textContent)`),true,'the card says it’s on to voting');
  await g.ev(`useSlot('${sid}')`);await g.reloaded();
  await g.ev(`(async () => {state.cash+=1;state.day++;saveNow();CLOUD.lastUp=0;await cloudSave(true);})()`);
  assert(/season has closed/.test(await g.ev(`CLOUD.error`)),'a save after the lock is refused');
  // and the warning about waiting progress doesn't promise it will save online again: said once, not logged as an error
  const shut = await g.ev(`(() => {
    const s=activeSlot(),realToast=toast,realNote=noteError,guest=CLOUD.guest,told=[],noted=[];CLOUD.guest=false;toast=(m)=>told.push(m);noteError=(m)=>noted.push(m);
    try {
      s.pendSince=Date.now()-2*3600e3;s.upFail=Date.now();upStreak={id:s.id,at:Date.now(),n:2};
      behindWarned=null;warnBehind(s);behindWarned=null;warnBehind(s);
      return {told,noted,panel:seasonPanel()};
    } finally {toast=realToast;noteError=realNote;CLOUD.guest=guest;}
  })()`);
  eq([shut.told.length,shut.noted.length],[1,0],'told once, and not logged');
  assert(/First Tracks has closed/.test(shut.told[0])&&/Copy to your mountains/.test(shut.told[0])&&!/until it saves online again/.test(shut.told[0]),'after the lock: '+shut.told[0]);
  assert(/Changes since the cutoff stay in this browser only/.test(shut.panel)&&/data-action="cmpCopy"/.test(shut.panel)&&!/saved online yet/.test(shut.panel),'the season panel agrees, with the copy button');
  eq(g.errors,[],'no errors');
  return 'entered with five slots full, scored, restarted, resumed from online, locked';
}
