// Starting a season entry over from the menu or after a foreclosure is a restart (a new run), so it saves online. An entry
// reset the old way (before 4.93.1) sits behind its own online copy: the game asks which to keep, and either choice saves.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c) => g.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 });
  await g.click('#startBtn'); await g.ev(`$('mTitle').onclick()`); await until(`!state.started`);
  await g.click('#seasonCard [data-slot=seasonJoin]'); await g.reloaded(); await until(`state.started && CLOUD.ready && !!CLOUD.own`);
  await g.ev(`buildStarter(true)`);
  const up = () => g.ev(`(async () => {saveNow();CLOUD.lastUp=0;await cloudSave(true);const r=JSON.parse(localStorage.getItem('FAKE_DB')).rows.find((x)=>x.id===slots.active).summary;return {run:r.cmp.run,d:r.cmp.d,lifts:r.lifts,err:CLOUD.error};})()`);
  const day = await g.ev(`state.day`);
  await g.ev(`state.day += 5`);
  eq(await up(), { run: 1, d: day + 5, lifts: 1, err: '' }, 'played on and saved');
  await g.wait(1200); eq(await g.ev(`$('crisis').hidden`), true, 'a healthy entry is never asked');
  // the menu
  await g.ev(`$('mReset').onclick()`);
  assert(/season entry starts again/.test(await g.ev(`$('mResetWhat').textContent`)), 'the menu says it restarts the entry');
  await g.ev(`$('mResetYes').onclick()`); await until(`!CLOUD.uploading`);
  eq(await up(), { run: 2, d: day, lifts: 0, err: '' }, 'start over from the menu is run 2 and saves');
  // a foreclosure
  await g.ev(`state.day += 5`); await up();
  await g.ev(`state.bankrupt = true; showGameOver(); $('crRestart').onclick()`); await until(`!CLOUD.uploading`);
  eq(await g.ev(`$('crisis').hidden`), true, 'the foreclosure card closes');
  eq(await up(), { run: 3, d: day, lifts: 0, err: '' }, 'start over after a foreclosure is run 3 and saves');
  // the old way: reset here with no new run
  const stuck = async () => {
    await g.ev(`buildStarter(true); state.day += 9`); await up();
    await g.ev(`(() => {const n=state.resortName;pickSaid=false;clearSave();applySave(null);state.resortName=n;state.cash-=5;saveNow();})()`);
  };
  await stuck();
  const no = await up(); assert(/choose which to keep/.test(no.err), `the save is refused (${no.err})`); eq(no.lifts, 1, 'and the online copy is untouched');
  await until(`!$('crisis').hidden`);
  const t = await g.ev(`$('crisis').textContent`);
  assert(/Which resort do you want to keep/.test(t) && /In this browser/.test(t) && /Saved online/.test(t) && /0 points from finished winters/.test(t), 'a refused save asks which copy to keep');
  // later: nothing changes, and it asks again when the resort is opened
  await g.click('#pkLater'); eq((await up()).run, 3, 'deciding later changes nothing');
  await g.wait(400); eq(await g.ev(`$('crisis').hidden`), true, 'and it does not nag');
  await g.ev(`$('mTitle').onclick()`); await until(`!state.started`); await g.ev(`startFromTitle()`);
  await until(`!$('crisis').hidden`);
  // keep this browser's
  await g.click('#pkHere'); assert(/Replace the online copy/.test(await g.ev(`$('crisis').textContent`)), 'it asks to be sure');
  await g.click('#pkBack'); await g.click('#pkHere'); await g.click('#pkYes');
  await until(`!CLOUD.uploading && !CLOUD.error`);
  eq(await up(), { run: 4, d: day, lifts: 0, err: '' }, 'this browser’s copy is online as a new run');
  eq(await g.ev(`!!seasonBehind()`), false, 'no longer stuck');
  // go back to the online one, after a page reload
  await stuck(); await g.page.reload(); await g.reloaded(); await until(`CLOUD.ready && !!CLOUD.own`);
  await g.ev(`startFromTitle()`); await until(`!$('crisis').hidden`);
  await g.click('#pkOnline'); eq(await g.ev(`!!$('pkFile')`), true, 'it offers a file first');
  await g.click('#pkYes'); await g.reloaded(); await until(`state.started && CLOUD.ready && !!CLOUD.own`);
  eq(await g.ev(`[world.lifts.length, state.day, state.cmp.run]`), [1, day + 9, 4], 'the online copy is back');
  await g.ev(`state.cash -= 5`); eq((await up()).err, '', 'and it saves again');
  await g.wait(1300); eq(await g.ev(`$('crisis').hidden`), true, 'nothing more to ask');
  // a finished winter that differs also blocks saving
  await g.ev(`CLOUD.own.find((x) => x.id === slots.active).cmp.years = [100]`);
  eq(await g.ev(`!!seasonBehind()`), true, 'a different finished winter counts as stuck');
  eq(g.errors, [], 'no errors');
  await g.page.close();
  return 'menu and foreclosure restarts save; stuck entries choose either copy';
}
