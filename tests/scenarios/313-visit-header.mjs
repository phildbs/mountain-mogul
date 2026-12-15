// Visiting on a phone or small tablet held sideways (Phil, Dec 15): the eye button sat on top of the time bar when the
// time bar drops to its own row; with no cash box showing, the time bar keeps the top row where it fits. And the season standings name each entry's creator, not only guests.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
const fake=(f)=>`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));(${f})(d);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`;
const RIVAL='00000000-0000-4000-8000-000000000002';
const overlap=(a,b)=>a&&b&&a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b;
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
  await g.ev(fake(`(d)=>{const me=d.rows.find((r)=>r.id===${JSON.stringify(sid)});d.rows.push({...JSON.parse(JSON.stringify(me)),id:'${RIVAL}',owner:'u2',summary:{...me.summary,name:'Rival Peak',creator:'Player Two'}});d.rows.push({...JSON.parse(JSON.stringify(me)),id:'00000000-0000-4000-8000-000000000003',owner:'u3',summary:{...me.summary,name:'Guest Hill',creator:'',guest:true}});}`));
  await g.ev(`showTitle()`);await g.ev(`loadStandings(true)`);await g.ev(`renderSlots()`);
  await g.click('#seasonCard [data-slot=cmpLook]');
  const txt=await g.ev(`[...$('cmpLookBody').querySelectorAll('li')].map((li)=>li.querySelector('.nm').firstChild.parentNode.innerText.split('\\n')[0])`);
  assert(txt.some((t)=>/Rival Peak.*by Player Two/.test(t)),`the creator is named: ${txt}`);
  assert(txt.some((t)=>/Guest Hill.*Guest/.test(t)),`a guest still says Guest: ${txt}`);
  await g.click(`#cmpLookBody [data-action=cmpVisit][data-v="${RIVAL}"]`);
  await g.page.waitForFunction(() => window.__dbg('!!visiting'), null, { timeout: 10000 });
  const rect=(sel)=>`(() => {const e=document.querySelector(${JSON.stringify(sel)});if(!e||e.hidden||!e.offsetParent)return null;const r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom};})()`;
  for (const [w,h] of [[1000,625],[900,420],[1280,800],[820,1180],[390,844],[844,390]]) {
    await g.page.setViewportSize({width:w,height:h});await g.wait(400);await g.ev(`fitTopBar()`);
    const fab=await g.ev(rect('#mpFab')), bar=await g.ev(rect('#timebar')), badge=await g.ev(rect('#badge'));
    assert(fab,`the eye shows at ${w}×${h}`);
    if (w>=1000) assert(bar.t<40,`the time bar keeps the top row while visiting at ${w}×${h} (no cash box to make room for): ${JSON.stringify(bar)}`);
    assert(!overlap(fab,bar),`the eye clears the time bar at ${w}×${h}: ${JSON.stringify({fab,bar})}`);
    assert(!overlap(fab,badge),`the eye clears the name at ${w}×${h}: ${JSON.stringify({fab,badge})}`);
    await g.ev(`mpMenu(true)`);const vb=await g.ev(rect('#visitBar'));
    assert(vb&&!overlap(vb,bar),`the visit menu clears the time bar at ${w}×${h}: ${JSON.stringify({vb,bar})}`);
    await g.ev(`mpMenu(false)`);
    if (process.env.SHOTS) await g.page.screenshot({path:`/tmp/claude-0/s/093986040069/scratchpad/visit-${w}x${h}.png`});
  }
  eq(g.errors,[],'no errors');
  return 'creators named in the standings; the eye clears the time bar at six sizes';
}
