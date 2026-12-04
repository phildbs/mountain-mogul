// A mountain's own scenario (4.39): the maker sets goals, a deadline, the start (money, a loan, how well known) and
// rules (no snowmaking, no night skiing, a lift limit) in the editor, with an intro. A resort on it starts that way,
// shows the intro once, has the maker's goals, keeps the rules, and is told once when it wins or runs out of time.
// Also: the weather presets and the typical-season snow chart.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const a = await openGame(browser, url, { query: '?editor=1', mountain: 'fresh' });
  await a.click('#edMaps'); await a.ev(`document.getElementById('edFrom').value = 'juniper'`); await a.click('#crisis [data-ed-new=shape]'); await a.reloaded();
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; ED.unnamed = false; })()`);
  const id0 = await a.ev(`mapIdOf(edDoc())`);
  // weather presets set the three weather sliders; the chart shows a typical season's snow
  await a.ev(`$('edSet').open = true`);
  await a.click('#edPanel [data-preset=alps]');
  eq(await a.ev(`[ED.set.snow, ED.set.wind, ED.set.thaw, document.querySelector('#edPanel [data-preset=alps]').getAttribute('aria-pressed')]`), [6, 3, 3, 'true'], 'Alps sets snowfall, wind and thaws');
  await a.page.waitForFunction(() => !!document.querySelector('#edSnow svg'), null, { timeout: 8000 });
  assert(/Typical snow depth/.test(await a.ev(`document.querySelector('#edSnow svg').getAttribute('aria-label')`)), 'the chart of a typical season is there');
  const deep = await a.ev(`seasonSnow({ storm: 1.3, wind: 1, warm: 0.7, temp: 0, ice: 0.3 }).fall`), dry = await a.ev(`seasonSnow({ storm: 0.6, wind: 1, warm: 1.2, temp: 3, ice: 0.3 }).fall`);
  assert(deep > dry, `more snow falls with stormier, colder weather (${deep} > ${dry})`);
  // the scenario fold: nothing to start with
  await a.ev(`$('edScn').open = true`);
  eq(await a.ev(`[ED.scn, edDoc().scn === undefined, document.getElementById('edReady').textContent.includes('No scenario')]`), [null, true, true], 'no scenario until one is set');
  const change = (sel, v) => a.ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el.type === 'checkbox') el.checked = ${JSON.stringify(v)}; else el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await a.click('#edGoalAdd'); await a.click('#edGoalAdd');
  eq(await a.ev(`ED.scn.goals`), [{ k: 'guests', n: 500 }, { k: 'sat', n: 80 }], 'two goals added, each with a starting number');
  await change('[data-goalk="1"]', 'lifts'); await change('[data-goaln="1"]', '1');
  await change('[data-goaln="0"]', '9999999');
  eq(await a.ev(`ED.scn.goals`), [{ k: 'guests', n: 20000 }, { k: 'lifts', n: 1 }], 'a goal can change kind, and its number stays in range');
  await change('[data-goaln="0"]', '60');
  await change('#edScnBy', '1');
  await change('#edScnIntro', 'The old owners left in a hurry.\nThe bank wants its money back.');
  await a.click('#edPanel [data-scncash="1000000"]');
  await a.click('#edPanel [data-scnloan="1000000"]'); await a.click('#edPanel [data-scnrep="0.6"]');
  eq(await a.ev(`[ED.scn.loan, document.querySelector('#edPanel [data-scnloan="1000000"]').disabled]`), [500000, true], 'an unknown resort can’t owe more than the bank would lend it');
  await change('[data-scnno=snow]', true); await change('#edScnLifts', '2');
  const scn = { intro: 'The old owners left in a hurry.\nThe bank wants its money back.', goals: [{ k: 'guests', n: 60 }, { k: 'lifts', n: 1 }], by: 1, cash: 1000000, loan: 500000, rep: 0.6, lifts: 2, no: ['snow'] };
  eq(await a.ev(`edDoc().scn`), scn, 'the scenario is in the document');
  assert(await a.ev(`validMapDoc(edDoc()) && mapIdOf(edDoc()) !== ${JSON.stringify(id0)}`), 'a valid document, and another mountain');
  assert(await a.ev(`document.getElementById('edReady').textContent.includes('Scenario: 2 goals, by the end of season 1')`), 'the ready list says so');
  eq(await a.ev(`[validScn({ loan: 1000000, rep: 0.6 }), validScn({ by: 2 }), validScn({ goals: [{ k: 'sat', n: 120 }] }), validScn({ no: ['snow'], x: 1 })]`), [false, false, false, false], 'a scenario that doesn’t make sense isn’t accepted');
  // the draft keeps it over a reload
  await a.ev(`ED.saved = false; edSave()`); await a.page.reload(); await a.reloaded();
  eq(await a.ev(`edDoc().scn`), scn, 'the draft keeps its scenario');
  // play it: the scenario's start, then its intro once
  await a.ev(`(() => { setSandboxNext(false); ED.saved = false; edSave(); const id = keepMapDoc(edDoc()); sessionStorage.setItem(BOOT_KEY, JSON.stringify({ then: 'newMap', mt: id })); location.href = location.pathname; })()`).catch(() => {});
  await a.reloaded();
  eq(await a.ev(`[!!MOUNTAIN.scn, Math.round(state.cash), state.debt, state.reputation]`), [true, 1000000, 500000, 0.6], 'a resort on it starts with the money, the loan and the name the maker set');
  await a.page.waitForFunction(() => !document.getElementById('crisis').hidden && /old owners/.test(document.getElementById('crisis').textContent), null, { timeout: 8000 });
  const intro = await a.ev(`document.getElementById('crisis').textContent.replace(/\\s+/g, ' ')`);
  assert(/Welcome 60 guests in one day/.test(intro) && /end of season 1/.test(intro) && /no snowmaking, at most 2 lifts/.test(intro), `the intro shows the goals, the deadline and the rules (${intro.slice(0, 400)})`);
  await a.click('#crNo');
  eq(await a.ev(`goalList().map((G) => G.id + ':' + G.title)`), ['s0:Full house', 's1:Lift network'], 'the maker’s goals in place of the usual ones');
  // the rules: no snowmaking, at most two lifts
  await a.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; state.phase = 'closed'; state.cash = 5e6; })()`);
  const cash = await a.ev(`state.cash`);
  await a.ev(`sheetAct({ dataset: { action: 'baseSmInstall' } })`);
  eq(await a.ev(`[state.baseSm, state.cash]`), [null, cash], 'no snowmaking');
  const build = (x) => a.ev(`(() => { const i = evalLift({ x: ${x}, z: 56 }, { x: ${x - 5}, z: -10 }, 'double'); if (i.problems.length) return i.problems; commitLift(i, 'double'); computeNetwork(); return []; })()`);
  eq(await build(0), [], 'a first lift'); eq(await build(-30), [], 'a second lift');
  assert((await build(30)).some((p) => /allows 2 lifts/.test(p)), 'a third is over the limit');
  // the deadline passes with a goal still to reach: lost, told once
  await a.ev(`state.season = 1; scnCheck(true)`);
  eq(await a.ev(`[state.scnEnd.won, state.scnEnd.n]`), [false, 0], 'the first season over without the goals: time’s up');
  await a.ev(`$('title').hidden = true; $('menu').hidden = true; maybeScnCard()`);
  assert(/Time’s up/.test(await a.ev(`$('crTitle').textContent`)), 'and the player is told');
  await a.click('#crNo'); await a.ev(`maybeScnCard()`); assert(await a.ev(`$('crisis').hidden`), 'only once');
  // the same resort, reaching both goals in time: won
  await a.ev(`(() => { state.scnEnd = null; state.goals = {}; for (const L of world.lifts) L.open = true; checkGoals('day', { guests: 75, sat: 70 }); scnCheck(false); })()`);
  eq(await a.ev(`[starsOf(), state.scnEnd && state.scnEnd.won]`), [2, true], 'both goals reached: won');
  await a.ev(`maybeScnCard()`); assert(/You did it/.test(await a.ev(`$('crTitle').textContent`)), 'and told so');
  await a.click('#crNo');
  // saved and loaded: no intro again, and the result stays
  await a.ev(`saveNow()`); await a.page.reload(); await a.reloaded(); await a.wait(900);
  eq(await a.ev(`[state.scnSeen, state.scnEnd.won, state.scnEnd.told, state.debt, $('crisis').hidden]`), [true, true, true, 500000, true], 'kept over a reload, with no intro again');
  eq(a.errors, [], 'no page errors');
}
