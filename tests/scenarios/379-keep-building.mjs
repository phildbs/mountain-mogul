// Keep building (5.7.1): after a season's cutoff its resort's card says so, and one tap copies it to your mountains with
// everything since, a day in progress included; it saves online, from this mountain or another, and full slots say so.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c) => g.page.waitForFunction((c) => window.__dbg && window.__dbg(c), c, { timeout: 20000 });
  const db = (f) => g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB')||'{"rows":[],"users":{}}');const t=(n)=>new Date(Date.now()+n*3600e3).toISOString();const r=(${f})(d,t);localStorage.setItem('FAKE_DB',JSON.stringify(d));return r;})()`);
  const ready = () => until(`CLOUD.ready && !!CLOUD.own`);
  await db(`(d,t)=>{(d.users=d.users||{}).me1={anon:false};d.seasons={'first-tracks':{opens:t(-300),locks:t(5),closes:t(50)}};}`);
  await g.page.evaluate(() => localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'me1', is_anonymous: false, email: 'me1@example.com' } })));
  await g.page.reload(); await g.reloaded(); await ready();
  await g.click('#seasonCard [data-slot=seasonJoin]'); await g.reloaded(); await ready(); await until(`state.started && !!state.cmp`);
  await g.ev(`(async () => {cmpBye();buildStarter(true);saveNow();CLOUD.lastUp=0;await cloudSave(true);})()`);
  const sid = await g.ev(`slots.active`), online = await db(`(d)=>JSON.stringify(d.rows.find((r)=>r.season))`);
  assert(online, 'the entry is online');
  await g.ev(`showTitle()`);
  eq(await g.ev(`!!document.querySelector('[data-slot=keep]')`), false, 'no button while the season is open');
  // it closes; played on since, and left mid-day
  await db(`(d,t)=>{d.seasons['first-tracks'].locks=t(-1);}`);
  await g.page.reload(); await g.reloaded(); await ready();
  await g.ev(`startFromTitle()`); await until(`state.started`);
  await g.ev(`(async () => {state.cash+=12345;state.day++;saveNow();CLOUD.lastUp=0;await cloudSave(false);})()`);
  await g.ev(`(() => {for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;for(let i=0;i<600;i++)simTick(0.05);})()`).catch(() => {});
  const was = await g.ev(`(() => {saveNow();return {day:state.day,phase:state.phase,cash:Math.round(state.cash),lifts:world.lifts.length,time:Math.round(state.time)};})()`);
  eq(was.phase, 'open', 'a day is on');
  await g.ev(`showTitle()`); await g.wait(300);
  const hero = () => g.ev(`(() => {const h=$('titleHero'),b=h.querySelector('.sc-badge');return [b&&b.textContent,!!b&&b.classList.contains('warn'),!!h.querySelector('[data-slot=keep]')];})()`);
  eq(await hero(), ['Season closed · new progress only on this device', true, true], 'the card says so and offers Keep building');
  // full slots
  await g.ev(`(() => {window.__max=slots.list.length;for(let k=0;k<5;k++)slots.list.push({id:'full'+k,owner:CLOUD.uid,mountain:'juniper',name:'F'+k,savedAt:1});})()`);
  await g.click('#titleHero [data-slot=keep]'); await g.wait(400);
  assert(/slots are in use/.test(await g.ev(`[...document.querySelectorAll('.toast')].map((t)=>t.textContent).join('|')`)), 'full: it says so');
  eq(await g.ev(`[slots.active,slots.list.length-__max,$('mtsBox').hidden]`), [sid, 5, false], 'nothing copied, and your mountains open to make room');
  await g.ev(`(() => {closeMine();slots.list=slots.list.filter((s)=>!s.id.startsWith('full'));writeSlots();refreshTitle();})()`);
  // one tap (two quick ones make one copy)
  await g.ev(`(() => {const b=document.querySelector('#titleHero [data-slot=keep]');b.click();b.click();})()`);
  await until(`state.started && !state.cmp`);
  const now = await g.ev(`({day:state.day,phase:state.phase,cash:Math.round(state.cash),lifts:world.lifts.length,time:Math.round(state.time)})`);
  eq([now.day, now.phase, now.cash, now.lifts, now.time], [was.day, was.phase, was.cash, was.lifts, was.time], 'everything since the cutoff, the day in progress too');
  const cid = await g.ev(`slots.active`);
  eq(await g.ev(`[slots.list.length,activeSlot().season||null,!!activeSlot().kept,!!slotById('${sid}').season]`), [2, null, false, true], 'one ordinary copy beside the entry');
  await g.ev(`(async () => {state.phase='closed';saveNow();CLOUD.lastUp=0;await cloudSave(false);})()`);
  eq(await db(`(d)=>[d.rows.some((r)=>r.id==='${cid}'&&!r.season),JSON.stringify(d.rows.find((r)=>r.season))]`), [true, online], 'the copy is online, the entry unchanged');
  await g.ev(`(() => {showTitle();openMine();})()`); await g.wait(300);
  eq(await g.ev(`!!document.querySelector('[data-slot=keep]')`), false, 'copied: no more button');
  // from another mountain: it reloads onto the season's one, starts, and goes online by itself; on a device without the entry, from online
  await g.ev(`(async () => {closeMine();await deleteMountain('${cid}');newMountain('juniper');})()`).catch(() => {});
  await until(`MOUNTAIN.id==='juniper'`); await ready();
  await g.ev(`(() => {dropStored(slotKey('${sid}'));slots.list=slots.list.filter((s)=>!s.season);writeSlots();showTitle();openMine();})()`);
  await until(`!!document.querySelector('#mtsBox [data-slot=keep]')`);
  await g.click('#mtsBox [data-slot=keep]');
  await until(`MOUNTAIN.id==='birch' && state.started && !state.cmp && world.lifts.length===${was.lifts}`);
  await until(`(JSON.parse(localStorage.getItem('FAKE_DB')).rows.some((r)=>r.id===slots.active&&!r.season))`);
  assert(/is now one of your mountains/.test(await g.ev(`[...document.querySelectorAll('.toast')].map((t)=>t.textContent).join('|')`)), 'and it says so');
  eq(g.errors, [], 'no errors');
  // the preview
  await g.page.evaluate(() => localStorage.clear());
  await g.page.goto(url + '?seasonTry=shut' + (process.env.SHOT ? '&render' : ''));
  await until(`MOUNTAIN.id==='birch' && world.lifts.length>0 && !!document.querySelector('#titleHero [data-slot=keep]')`);
  eq((await hero())[0], 'Season closed · new progress only on this device', 'the preview shows the badge');
  if (process.env.SHOT) for (const [w, h] of [[360, 740], [1280, 800]]) { await g.page.setViewportSize({ width: w, height: h }); await g.wait(800); await g.page.screenshot({ path: `${process.env.SHOT}/keep-${w}.png` }); }
  await g.click('#titleHero [data-slot=keep]'); await until(`state.started && !state.cmp && world.lifts.length>0`);
  eq(g.errors, [], 'no errors in the preview');
  await g.page.close();
  return 'badge, one tap with the day in progress, full slots, from another mountain, the preview';
}
