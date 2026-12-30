// January Thaw's two challenges, on the same dates for everyone: a lift's part breaks (run it slowly, stop it, or rush the
// part, flown in if there's a helipad), and a warning before each thaw (stockpile snow, sell cheaper tickets, or ride it out).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const put = (type) => `(() => { const L = world.lifts[0]; for (let r = 5; r < 70; r += 1.5) for (let a = 0; a < 28; a++) for (let rot = 0; rot < 4; rot++) {
    const x = L.a.x + Math.cos(a / 28 * 6.283) * r, z = L.a.z + Math.sin(a / 28 * 6.283) * r; if (!isBase({ x, z })) continue;
    const v = evalBuilding('${type}', x, z, rot, false, null, null, 0); if (!v.problems.length) { const B = commitBuilding(v, '${type}', x, z, rot); computeNetwork(); return B.id; } } return null; })()`;
// The start of a day of one winter, with plenty of snow and calm weather
const at = (y, d, depth = 50) => `(() => { $('crisis').hidden = true; $('report').hidden = true; state.sch = null; state.chAcc = 0; state.season = ${y}; state.day = ${d} - 1; state.phase = 'closed'; state.wx = initWeather(state.day); for (let k = 0; k < NV * NV; k++) NS[k] = ${depth}; nextDay(); })()`;
const calm = `Object.assign(todayWx(), { type: 'sunny', wind: 8, windPm: 8, snow: 0, hi: 25, lo: 10 }); refreshSnowState(todayWx()); setWindHolds(8)`;
const ask = (g) => g.page.waitForFunction(() => !document.getElementById('crisis').hidden, null, { timeout: 8000 });
export default async function ({ browser, url }) {
  const [p, g] = await Promise.all([openGame(browser, url), openGame(browser, url, { query: '?seasonTry=january-thaw', mountain: 'goliath' })]);
  await g.ev(`joinSeason(SEASON_NOW)`).catch(() => {}); await g.reloaded();
  await g.ev(`(() => { for (const m of document.querySelectorAll('.modal-bg')) m.hidden = true; buildStarter(); state.cash = 2e7; })()`);
  // The dates: one broken part late in the first winter, just before Presidents' Day weekend, and four days' notice of every thaw
  eq(await g.ev(`SEASONS['january-thaw'].winters.map((W) => [W.part || 0, W.thaw.from - THAW_NOTE])`), [[71, 40], [0, 35], [0, 37]], 'the dates');
  // Nothing on other days, in another winter, or outside the season
  await g.ev(at(2, 71)); eq(await g.ev('[partNow(), !!chNow().thaw]'), [null, false], 'the second winter has no broken part');
  await g.ev(at(1, 70)); eq(await g.ev('partNow()'), null, 'not the day before');
  // The part: the only lift, slow until something is chosen
  await g.ev(at(1, 71)); await ask(g);
  const say = await g.ev(`$('crBody').innerText`);
  assert(/Run it slowly/i.test(say) && /Stop it and wait/i.test(say) && /Rush the part/i.test(say) && /only lift from the base/.test(say) && /With a helipad/.test(say), `the three choices (${say})`);
  await g.click('#chLater');
  eq(await g.ev(`[$('windNote').hidden, /Broken part/.test($('windNote').textContent)]`), [false, true], 'putting it off leaves a note under the time bar');
  await g.click('#windNote [data-w=ch]'); await ask(g); await g.click('#crisis [data-ch=slow]');
  const L = `liftById(state.sch.part.id)`;
  eq(await g.ev(`[liftPlanMode(${L}), state.sch.part.due - state.day, state.chAcc || 0]`), ['slow', 8, 0], 'slow, with a new part in eight days, and nothing paid yet');
  await g.ev(`${calm}; openDay()`);
  eq(await g.ev(`(setLiftNow(${L}, 'full'), liftMode(${L}))`), 'slow', 'it can’t be put back to full speed');
  // Saved mid-day and loaded
  await g.ev('saveNow()'); await g.page.reload(); await g.reloaded(); await g.click('#startBtn');
  eq(await g.ev(`[state.sch.part.run, liftMode(${L}), liftPlanMode(${L})]`), ['slow', 'slow', 'slow'], 'a save keeps it');
  await g.ev(SETUPS.finishDay); eq(await g.ev('state.sch.part.wear'), 1, 'a day of wear');
  await g.ev(`select({ kind: 'lift', obj: ${L} })`); assert(/Broken part/i.test(await g.ev(`$('sheet').innerText`)) && /1 day of wear/.test(await g.ev(`$('sheet').innerText`)), 'the lift’s card says so');
  // It's mended when the part comes, and the bill is in the next report
  const bill = await g.ev('partBill(partNow())'), id = await g.ev('state.sch.part.id');
  assert(bill >= 15000 && bill === await g.ev('partShare(partNow(), PART.fix) + partShare(partNow(), PART.wear)'), `fitting, and one day’s wear (${bill})`);
  await g.ev(`(() => { while (state.day < 78) nextDay(); })()`); eq(await g.ev('!!partNow()'), true, 'still waiting on the seventh day');
  await g.ev('nextDay()'); eq(await g.ev(`[partNow(), state.chAcc, liftPlanMode(liftById(${id}))]`), [null, bill, 'full'], 'mended on the eighth');
  await g.ev(`${calm}; openDay()`); await g.ev(SETUPS.finishDay);
  eq(await g.ev('[state.lastReport.exp.repair, state.chAcc]'), [bill, 0], 'the bill is in the report');
  assert(await g.ev(`$('report').textContent.includes('Lift repairs and thaw work')`), 'on its own line');
  // Stopped: nobody rides, and no wear
  await g.ev(at(1, 71)); await ask(g); await g.click('#crisis [data-ch=stop]');
  eq(await g.ev(`[liftPlanMode(${L}), state.sch.part.run]`), ['off', 'stop'], 'stopped');
  await g.ev(`startOps(state.day); partWear(); endOps()`); eq(await g.ev('state.sch.part.wear'), 0, 'no wear while it stands');
  // Rushed by road: three days
  await g.ev(at(1, 71)); await ask(g); const c0 = await g.ev('state.cash'); await g.click('#crisis [data-ch=rush]');
  eq(await g.ev(`[state.sch.part.due - state.day, ${c0} - state.cash === partShare(state.sch.part, PART.rushCost), state.chAcc === ${c0} - state.cash]`), [3, true, true], 'paid now, in three days');
  await g.ev(`(() => { while (state.day < 74) nextDay(); })()`); eq(await g.ev('partNow()'), null, 'and mended');
  // Rushed with a helipad: a helicopter brings it, and it's fitted that night
  assert(await g.ev(put('helipad')) != null, 'helipad placed');
  await g.ev(at(1, 71)); await ask(g); assert(/Flown straight in/.test(await g.ev(`$('crBody').innerText`)), 'the pad is offered'); await g.click('#crisis [data-ch=rush]');
  await g.ev(`state.vip = { next: 999, met: {}, now: null }; ${calm}; openDay(); (() => { let n = 0; while (state.phase === 'open' && !heliFl().some((f) => f.job === 'part') && n++ < 9000) simStep(1.5); drawHelis(0.02); })()`);
  eq(await g.ev(`[heliFl()[0].m, heliDraw.get(heliFl()[0].id).userData.crate.visible]`), ['bison', true], 'on its way, with a crate under it');
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && !partNow().flew && n++ < 9000) simStep(1.5); })()`); eq(await g.ev('partNow().flew'), 1, 'landed');
  await g.ev(SETUPS.finishDay); await g.ev('nextDay()'); eq(await g.ev('[partNow(), state.day]'), [null, 72], 'fitted overnight');
  // Sold: nothing left to mend
  await g.ev(at(1, 71)); await ask(g); eq(await g.ev(`(() => { const L = ${L}, t = L.type; L.type = 'triple'; const a = partNow(); L.type = t; return a; })()`), null, 'an upgrade brings a new drive');
  // The thaw: four days' notice, how many trails are at risk, and three choices
  await g.ev(at(2, 35, 16)); await ask(g); const f = await g.ev(`$('crBody').innerText`);
  assert(/10 warm days/.test(f) && /too thin to ski/.test(f) && /Stockpile snow/.test(f) && /Sell thaw tickets/.test(f) && /Ride it out/.test(f), `the forecast (${f})`);
  const full = await g.ev('ticketOn(40)'); await g.click('#crisis [data-ch=deal]');
  eq(await g.ev('[38, 39, 48, 49].map((d) => thawDeal(d))'), [false, true, true, false], 'cheaper tickets on the warm days only');
  eq(await g.ev('ticketOn(40)'), Math.round(full * 0.8), 'a fifth off');
  await g.ev(at(2, 35)); await ask(g); const cost = await g.ev('pileCost()'); await g.click('#crisis [data-ch=pile]');
  eq(await g.ev('[state.chAcc, ticketOn(40)]'), [cost, full], 'crews are paid now, and tickets stay as they were');
  const left = await g.ev(`(() => { const out = []; for (const k of ['none', 'pile']) { state.sch.thaw.pick = k; state.day = 40; for (let i = 0; i < NV * NV; i++) NS[i] = 50; applyDayMelt({ type: 'warm', hi: 50, lo: 30, snow: 0, wind: 5 }); out.push(NS.reduce((a, b) => a + b, 0) / NV / NV); } return out; })()`);
  assert(left[1] > left[0] + 0.3, `stockpiled snow lasts longer (${left.map((x) => x.toFixed(2))})`);
  // Ordinary resorts and First Tracks have none of it, and their saves say nothing of it
  eq(await p.ev(`(() => { chMorning(); const a = [state.sch, saveData().clock.sch === undefined]; state.cmp = { id: 'first-tracks', run: 1 }; state.season = 2; state.day = 18; chMorning(); return [...a, state.sch, thawKeep(), thawDeal(40)]; })()`), [null, true, null, 1, false], 'nothing outside this season');
  // The preview opens on the morning it breaks, and never saves
  const d = await openGame(browser, url, { query: '?thawDemo=1' }); await ask(d);
  eq(await d.ev(`[NO_SAVE, MOUNTAIN.id, state.day, !!partNow()]`), [true, 'goliath', 71, true], 'the preview');
  await d.ev(`document.querySelector('#thawDemo [data-d=thaw]').click()`); await ask(d); assert(/A thaw is coming/i.test(await d.ev(`$('crBody').innerText`)), 'and the forecast');
  for (const x of [p, g, d]) eq(x.errors, [], 'no errors');
  return `bill ${bill}, piles ${cost}, melt ${left.map((x) => (50 - x).toFixed(2)).join(' / ')}`;
}
