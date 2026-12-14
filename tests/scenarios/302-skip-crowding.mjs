// Crowding and the day's peak are counted by the simulation itself, not by drawing the guests (4.50.0): a day that is
// only simulated (Skip, tests) sees busy trails and reports its peak; drawing changes nothing; a mid-day reload comes
// back with the trails as busy as they were.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
export default async function({browser,url}) {
  const g=await openGame(browser,url);await g.click('#startBtn');await g.ev(SETUPS.juniperStarter);await g.ev(SETUPS.midwinter);
  await g.ev(`(() => {state.day=41;openDay();state.speed=0;})()`);
  const r=await g.ev(`(() => {let n=0;while(state.phase==='open'&&state.time<660&&n++<90000)simStep(1.5);
    const live=guests.filter((x)=>x.st!=='incar'&&!x.gone).length, ski=world.trails.map((t)=>guests.filter((x)=>x.st==='ski'&&x.T===t).length);
    const crowd=world.trails.map((t)=>+t.crowd.toFixed(6)), want=world.trails.map((t,i)=>+(ski[i]*AGENT/Math.max(4,t.an.len*(t.hwAvg||trailHW(t))*0.06)).toFixed(6));
    drawPeople(); const after=world.trails.map((t)=>+t.crowd.toFixed(6));
    return {peak:today.peak,onMountain,live,skiing:ski.reduce((a,b)=>a+b,0),crowd,want,after,count:world.trails.map((t)=>t.count),ski};})()`);
  console.log('    11:00',JSON.stringify({peak:r.peak,onMountain:r.onMountain,skiing:r.skiing,crowd:r.crowd}));
  assert(r.skiing>0,'guests are skiing by 11:00');
  eq(r.onMountain,r.live,'guests on the mountain are counted without drawing');
  assert(r.peak>=r.onMountain&&r.peak>0,`the day's peak is kept without drawing (${r.peak})`);
  eq(r.count,r.ski,'each trail counts its skiers');
  eq(r.crowd,r.want,'and how crowded it is');
  assert(r.crowd.some((c)=>c>0),'some trail is busy');
  eq(r.after,r.crowd,'drawing the guests leaves crowding as it was');
  // a mid-day save and reload: the trails come back as busy as they were
  await g.ev(`(() => {simStep(1.5);saveNow();})()`);
  const before=await g.ev(`world.trails.map((t)=>+t.crowd.toFixed(6))`);
  await g.page.reload();await g.reloaded();
  await g.ev(`(() => {$('startBtn').click();state.speed=0;})()`);
  const back=await g.ev(`world.trails.map((t)=>+t.crowd.toFixed(6))`);
  eq(back,before,'a reload keeps how busy each trail is');
  await g.ev(SETUPS.finishDay);
  const end=await g.ev(`({phase:state.phase,peak:state.lastReport?state.lastReport.peak:null})`);
  assert(end.phase==='report','the day plays to its report');
  eq(g.errors,[],'no errors');
  return `peak ${r.peak}, ${r.skiing} skiing at 11:00, busiest trail ${Math.max(...r.crowd).toFixed(2)}`;
}
