// Seasons in Explore and the Leaderboards: season entries stay off the ordinary boards and shelves, and get a section
// of their own (purple): a shelf leading Explore and the standings leading the Leaderboards, under All mountains only.
// Visit from either opens the show-off visit.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
const fake=(f)=>`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));(${f})(d);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`;
const RIVAL='00000000-0000-4000-8000-000000000003';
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
  await g.ev(fake(`(d)=>{const me=d.rows.find((r)=>r.id===${JSON.stringify(sid)});d.rows.push({...JSON.parse(JSON.stringify(me)),id:'${RIVAL}',owner:'u2',summary:{...me.summary,name:'Rival Peak',creator:'Player 2',cmp:{...me.summary.cmp,live:5000}}});}`));
  await g.ev(`showTitle()`);await g.ev(`setBoardMt('');setBrowseMt('')`);
  // Explore: the season's shelf first, the rival on it, not on the ordinary shelves
  await g.ev(`openCommunity('browse')`);await g.ev(`(async()=>{CLOUD.boardAt=0;await loadBoard(true);await loadStandings(true);refreshCommunity();})()`);
  const br=await g.ev(`(()=>{const s=[...$('cmBrowseTab').querySelectorAll('section.shelf')];return {first:s[0]&&s[0].classList.contains('cmp-sec'),head:s[0]&&s[0].querySelector('h4').textContent,cards:s[0]?s[0].querySelectorAll('.bcard').length:0,rival:s[0]&&/Rival Peak/.test(s[0].textContent),rank:s[0]&&s[0].querySelector('.bc-stats').textContent,likes:s[0]?s[0].querySelectorAll('.bc-like').length:-1,elsewhere:s.slice(1).some((x)=>/Rival Peak/.test(x.textContent))};})()`);
  eq([br.first,br.cards,br.rival,br.likes,br.elsewhere],[true,1,true,0,false],`Explore: a season shelf first, the rival only there (${JSON.stringify(br)})`);
  assert(/First Tracks/.test(br.head),`the shelf is named: ${br.head}`);
  assert(/#1 so far · 5,000 points \(this winter 5,000 points\)$/.test(br.rank),`the card shows its place so far and points: ${br.rank}`);
  assert(/Places so far include the winter in progress/.test(await g.ev(`$('cmBrowseTab').querySelector('.cmp-sec').textContent`)),'the shelf says what so far means');
  // one mountain chosen: no season shelf
  await g.ev(`setBrowseMt('juniper');refreshCommunity()`);
  eq(await g.ev(`$('cmBrowseTab').querySelectorAll('.cmp-sec').length`),0,'no season shelf with one mountain chosen');
  await g.ev(`setBrowseMt('');refreshCommunity()`);
  // Leaderboards: the standings in their own section, the rival not on the ordinary board
  await g.ev(`cmTab('board');refreshCommunity()`);
  const bd=await g.ev(`(()=>{const c=$('cmBoard').querySelector('.cmp-sec');return {sec:!!c,first:$('cmBoard').firstElementChild===c,rows:c?c.querySelectorAll('.cmp-stand li').length:0,visit:c?c.querySelectorAll('[data-action=cmpVisit]').length:0,rival:c&&/Rival Peak/.test(c.textContent),ranked:ranked('guests').some((m)=>m.name==='Rival Peak'||m.cmp)};})()`);
  eq([bd.sec,bd.first,bd.rows,bd.visit,bd.rival,bd.ranked],[true,true,2,1,true,false],`Leaderboards: season standings first, apart from the boards (${JSON.stringify(bd)})`);
  // places so far: the winter in progress counts, the rival first
  const pl=await g.ev(`[...$('cmBoard').querySelectorAll('.cmp-sec .cmp-stand li')].map((li)=>[li.querySelector('.rk').textContent,li.querySelector('.nm').firstChild.textContent.trim(),li.querySelector('b').textContent])`);
  eq(pl.map((r)=>r[0]+' '+r[1]),['1 Rival Peak','2 '+await g.ev(`state.resortName`)],'ordered by points so far');
  assert(pl[0][2]==='5,000 pointsso far','the points so far, marked so: '+pl[0][2]);
  assert(/#2 so far of 2/.test(await g.ev(`seasonCard().replace(/<[^>]+>/g, '')`)),'the title card shows your place so far');
  // a finished winter counts once (outside audit, Dec 15): between the winter report and summer, a summary saved by 4.61.0
  // carried it in the finished winters and as the winter in progress; the reader drops the live part, and the game stops sending it
  eq(await g.ev(`[soFar({score:123,live:123,y:1,years:[123]}),soFar({score:123,live:40,y:2,years:[123]}),soFar({score:0,live:40,y:1,years:[]}),soFar({score:5,live:9})]`),[123,163,40,14],'a winter already finished counts once; one in progress counts');
  eq(await g.ev(`(()=>{const c=state.cmp,was=c.years;c.years=[...(was||[]),{y:state.season,score:1}];const v=cmpLive();c.years=was;return v;})()`),null,'once this winter is recorded, it is no longer the winter in progress');
  // once the season closes, only finished winters count: no places yet
  const locks=await g.ev(`SEASONS[SEASON_NOW].locks`);
  await g.ev(`(async()=>{SEASONS[SEASON_NOW].locks=new Date(Date.now()-1000).toISOString();await loadStandings(true);refreshCommunity();})()`);
  const cl=await g.ev(`[...$('cmBoard').querySelectorAll('.cmp-sec .cmp-stand li')].map((li)=>li.querySelector('.rk').textContent+' '+li.querySelector('b').textContent)`);
  eq(cl,['– 0 points','– 0 points'],'closed: the real standings, finished winters only');
  await g.ev(`(async()=>{SEASONS[SEASON_NOW].locks=${JSON.stringify(locks)};await loadStandings(true);refreshCommunity();})()`);
  await g.ev(`setBoardMt('maple');refreshCommunity()`);
  eq(await g.ev(`$('cmBoard').querySelectorAll('.cmp-sec').length`),0,'no season section with one mountain chosen');
  await g.ev(`setBoardMt('');refreshCommunity()`);
  if(process.env.SHOTS){ // opt-in captures (SHOTS=1): both tabs, desktop and phone
    const dir=process.env.SHOT_DIR||'.';
    for(const [w,h,n] of [[1280,900,'desk'],[412,860,'phone']]){
      await g.page.setViewportSize({width:w,height:h});await g.wait(300);
      await g.page.screenshot({path:`${dir}/311-board-${n}.png`});
      await g.ev(`cmTab('browse');refreshCommunity()`);await g.wait(500);await g.page.screenshot({path:`${dir}/311-browse-${n}.png`});
      await g.ev(`cmTab('board');refreshCommunity()`);
    }
    await g.page.setViewportSize({width:1280,height:900});
  }
  // Visit from the Leaderboards: the show-off visit
  await g.click('#cmBoard .cmp-sec [data-action=cmpVisit]');
  await g.page.waitForFunction((id) => window.__dbg('!!visiting && visiting.id==="'+id+'"'), RIVAL, { timeout: 10000 });
  eq(await g.ev(`[visiting.show,visiting.name]`),[true,'Rival Peak'],'Visit opens the show-off visit');
  eq(await g.ev(`ranked('guests').some((m)=>m.cmp)`),false,'a visited entry stays off the ordinary boards');
  eq(g.errors,[],'no errors');
  return 'season shelf in Explore, standings in the Leaderboards, both apart from ordinary resorts; Visit works';
}
