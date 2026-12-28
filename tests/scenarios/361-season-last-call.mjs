// First Tracks last call: in the season's last two days, and again in the last six hours, everyone with an entry is told
// (whichever resort they open) that only finished winters count, when scores lock and to come back and vote.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c) => g.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 });
  const locksIn = (h) => g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB'));const t=(n)=>new Date(Date.now()+n*3600e3).toISOString();d.seasons={'first-tracks':{opens:t(-24),locks:t(${h}),closes:t(${h}+48)}};localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  const again = async () => { await g.page.reload(); await g.reloaded(); await until(`CLOUD.ready && !!CLOUD.own`); await g.ev(`startFromTitle()`); await until(`state.started`); };
  const up = `!$('crisis').hidden && /Last call/.test($('crisis').textContent)`, text = () => g.ev(`$('crisis').textContent`);
  await g.click('#startBtn'); const home = await g.ev(`slots.active`);
  await g.ev(`$('mTitle').onclick()`); await until(`!state.started`);
  // no entry: never
  await locksIn(30); await again(); await g.wait(3200);
  eq(await g.ev(up), false, 'no entry, no reminder');
  await g.ev(`$('mTitle').onclick()`); await until(`!state.started`);
  await g.click('#seasonCard [data-slot=seasonJoin]'); await g.reloaded(); await until(`state.started && CLOUD.ready && !!CLOUD.own`);
  await g.wait(3200); eq(await g.ev(up), false, 'a brand-new entry gets only the welcome');
  await g.ev(`cmpBye(); buildStarter(true); state.cmp.years=[{y:1,score:2300,profit:2e6,sat:75,guests:5000,days:100}]; state.cmp.pcAsk=1; state.season=2`);
  await g.ev(`(async () => {saveNow();CLOUD.lastUp=0;await cloudSave(true);})()`); eq(await g.ev(`CLOUD.error`), '', 'saved online');
  // too early
  await locksIn(60); await again(); await g.wait(3200); eq(await g.ev(up), false, 'not with more than two days left');
  // the last two days, but not during a day
  await locksIn(30); await again(); await g.ev(`(() => {for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;})()`); eq(await g.ev(`state.phase`), 'open', 'a day is on'); await g.wait(3200); eq(await g.ev(up), false, 'not during a day');
  await g.ev(SETUPS.finishDay); await g.ev(`nextDay()`); await until(up);
  const t = await text();
  assert(/Only finished winters count/.test(t) && /1 of 3 in, for 2,300 points/.test(t) && /If Year 2 isn’t finished in time/.test(t), `finished winters (${t})`);
  assert(/come back and vote/.test(t) && /three votes/.test(t) && /haven’t entered a People’s Choice photo/.test(t), 'the photo and the vote');
  await g.click('#lcOk'); eq(await g.ev(`$('crisis').hidden`), true, 'Got it closes it');
  await again(); await g.wait(3200); eq(await g.ev(up), false, 'once');
  // the last six hours, from another resort
  await locksIn(5); await g.ev(`useSlot('${home}', null, 'start')`); await g.reloaded(); await until(`state.started && CLOUD.ready && !!CLOUD.own`);
  await until(up); assert(/1 of 3 in/.test(await text()), 'again near the end, from an ordinary resort');
  await g.click('#lcGo'); await g.reloaded(); await until(`state.started && cmpOn()`);
  await g.wait(3200); eq(await g.ev(up), false, 'its button opens the entry, and that was the last one');
  // all winters in; and closed
  await g.ev(`lastCallCard(cmpDef(), {name:'X',when:'',cmp:{y:3,years:[1,2,3],score:6,done:true}}, {here:true,left:36e5,photo:true,guest:false,pub:true})`);
  const d = await text(); assert(/All 3 of your winters are in/.test(d) && !/isn’t finished/.test(d) && !/haven’t entered/.test(d), 'nothing left to finish');
  await g.click('#lcOk');
  await g.ev(`localStorage.removeItem('mm.lastCall.first-tracks')`); await locksIn(-1); await again(); await g.wait(3200);
  eq(await g.ev(up), false, 'not after the lock');
  eq(g.errors, [], 'no errors');
  await g.page.close();
  return 'two reminders, from any resort, between days, not after the lock';
}
