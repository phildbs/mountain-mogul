// 4.93.0 Snow under T-bars and platters (rattenslang, forum thread 58): the track needs 6 inches to run, thin cover costs a
// little happiness, and snow guns beside the lift share the water. Saved, undone, sold with the lift. Old saves and
// First Tracks entries carry on as they were.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`state.cash = 5e7; updateCash(false); window.COLD = { hi: 8, lo: -10, type: 'sunny' };
    window.tb = () => world.lifts.find((L) => L.type === 'tbar'); window.snowTo = (d) => { NS.fill(d); for (const t of world.trails) t.machine = 0; refreshSnowState(todayWx()); }`);
  assert(await g.ev(`demoBlackLift(world.lifts[0], 'tbar', [0, 1], [60, 50, 40])`), 'a T-bar with a run from its top');
  // each depth, and only the T-bar minds
  const at = (d) => g.ev(`(() => { snowTo(${d}); return [Math.round(tb().snow), tb().snowHold, tb().windHold, !!world.lifts[0].windHold, liftStatus(tb())[0]]; })()`);
  eq(await at(3), [3, true, true, false, 'Needs snow'], 'too little snow: it can’t run, the chairlift can');
  eq((await at(8)).slice(0, 3), [8, false, false], 'thin, but it runs');
  eq((await at(30)).slice(0, 3), [30, false, false], 'plenty');
  // a trail lends its snow where it crosses, but one deep crossing doesn't hide a bare stretch
  eq(await g.ev(`(() => { snowTo(0); const S = trackOf(tb()), was = S.map((q) => q.t), T = realTrails()[0]; T.machine = 40; const set = (f) => { S.forEach((q, i) => { q.t = i < S.length * f ? T : null; }); refreshSnowState(todayWx()); return tb().snowHold; };
    const r = [set(0.4), set(1)]; S.forEach((q, i) => { q.t = was[i]; }); snowTo(0); return r; })()`), [true, false], 'trails and the track');
  // wind and snow are told apart, and a lull in the wind doesn't mend a bare track
  const W = await g.ev(`(() => { snowTo(3); setWindHolds(5); const a = [tb().windHold, !$('windNote').hidden]; for (const t of tb().departing) t.machine = 30; refreshSnowState(todayWx()); windNote(); const n = $('windNote').innerText; select({ kind: 'lift', obj: tb() }); const card = $('sheet').innerText; select(null); return { a, n, card, snow: tb().snow, held: tb().snowHold }; })()`);
  eq(W.a[0], true, 'still held in a light wind');
  if (W.held) assert(/Not enough snow/.test(W.n) && !/Wind hold/i.test(W.n), `the notice says snow, not wind (${W.n})`);
  assert(/Snow under the lift/i.test(W.card) && !/On wind hold/.test(W.card), 'and so does the card');
  // what it cuts off draws nobody
  const D = await g.ev(`(() => { snowTo(30); const all = demandForDay(); NS.fill(30); tb().snowHold = true; tb().windHold = true; const cut = demandForDay(); snowTo(30); return [all, cut]; })()`);
  assert(D[1] < D[0], `a held T-bar’s run and seats don’t count in the crowd (${D})`);

  // snow guns: bought, making snow, first in line below the need, saved, undone and sold
  await g.ev(`snowTo(0); state.phase = 'closed'; select({ kind: 'lift', obj: tb() })`); await g.wait(50);
  const c0 = await g.ev(`state.cash`), cost = await g.ev(`snowmakingCost(tb())`);
  await g.click('#sheet [data-action=smInstall]'); await g.wait(50);
  eq(await g.ev(`[${c0} - state.cash, tb().sm, gunSpots.filter((q) => q.t === tb()).length === gunCount(tb())]`), [cost, { on: true, mode: 'auto', target: 18 }, true], 'guns on the T-bar');
  await g.click('#sheet [data-action=smTarget][data-d="6"]'); eq(await g.ev(`tb().sm.target`), 24, 'the target moves');
  const night = await g.ev(`(() => { const r = runSnowmaking(COLD); refreshSnowState(todayWx()); return [r.lifts, tb().machine, tb().snow, snowCover(Math.round((tb().a.z + tb().b.z) / 2 + HALF) * NV + Math.round((tb().a.x + tb().b.x) / 2 + HALF))]; })()`);
  eq(night[0], 1, 'they run'); assert(Math.abs(night[1] - 5) < 0.01 && night[3] > 0.3, `and whiten the track (${night})`);
  await g.ev(`runSnowmaking(COLD); refreshSnowState(todayWx())`);
  eq(await g.ev(`[tb().snowHold, tb().windHold]`), [false, false], 'two cold nights and it runs');
  assert(await g.ev(`(() => { const m = tb().machine; meltLiftMachine(tb(), { hi: 55, lo: 40, type: 'warm' }); return tb().machine < m; })()`), 'spring sun melts it');
  eq(await g.ev(`(() => { state.snw.village = 1; world.ponds.length = 0; const t = realTrails()[0]; t.sm = { on: true, mode: 'auto', target: 30 }; tb().machine = 0; refreshSnowState(todayWx()); const o = snowPlan(COLD).items.filter((o) => o.got > 0)[0]; delete t.sm; state.snw.village = 40; return !!o.L; })()`), true, 'a bare T-bar comes first');
  await g.ev(`tb().machine = 12.34; refreshSnowState(todayWx())`);
  const back = await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(false)))); afterLoad(); return [tb().sm, tb().machine, tb().snowHold]; })()`);
  eq([back[0], back[1], !!back[2]], [{ on: true, mode: 'auto', target: 24 }, 12.3, false], 'saved and loaded');
  const up = await g.ev(`(() => { state.phase = 'closed'; const u = liftUpgrades(tb()).find((u) => !u.problems.length && u.type !== 'tbar'), L = tb(), c = state.cash, b = snowOutBack(L); upgradeLift(L, u.type); const r = [state.cash - c === b - u.cost, L.sm === undefined, !!L.snowHold, gunSpots.some((q) => q.t === L)]; undoLast(); return r; })()`);
  eq(up, [true, true, false, false], 'a chairlift needs no track: its guns are sold'); await g.wait(100);
  eq(await g.ev(`[tb().sm.target, tb().machine]`), [24, 12.3], 'undo brings them back');
  await g.ev(`select({ kind: 'lift', obj: tb() })`); await g.wait(50);
  await g.click('#sheet [data-action=smRemove]'); await g.wait(50);
  eq(await g.ev(`[tb().sm, tb().machine, gunSpots.some((q) => q.t === tb())]`), [undefined, 12.3, false], 'taken out: the snow stays');

  // hydrants only (5.3.0, Pistenbully600W): cheaper, no guns of its own, and sled guns make the snow
  await g.ev(`state.snw.sleds = 0; tb().machine = 0; snowTo(0); state.phase = 'closed'; select({ kind: 'lift', obj: tb() })`); await g.wait(50);
  const h0 = await g.ev(`state.cash`), hc = await g.ev(`pipeCost(tb())`), nG = await g.ev(`gunCount(tb())`);
  assert(hc < cost, `hydrants (${hc}) cost less than guns (${cost})`);
  await g.click('#sheet [data-action=smPipe]'); await g.wait(50);
  const lateGuns = `gunSpots.filter((q) => q.t === tb())`;
  eq(await g.ev(`[${h0} - state.cash, tb().sm, ${lateGuns}.length, /no sled guns yet/.test($('sheet').innerText), /Hydrants only/.test($('sheet').innerText), runSnowmaking(COLD).lifts]`), [hc, { on: true, mode: 'auto', target: 18, lv: 0 }, 0, true, true, 0], 'hydrants on the T-bar');
  await g.ev(`buySled(1); buySled(1); renderSheet()`); await g.wait(50);
  await g.click('#sheet [data-action=sledMove][data-d="1"]'); await g.wait(50); await g.click('#sheet [data-action=sledMove][data-d="1"]'); await g.wait(50);
  eq(await g.ev(`[tb().sm.sled, sledsFree(), ${lateGuns}.map((q) => q.kind), sledMesh.count, smGunsInstalled()]`), [2, 0, ['sled', 'sled'], 2, 2], 'two sled guns sent');
  const made = await g.ev(`(() => { const r = runSnowmaking(COLD); refreshSnowState(todayWx()); return [r.lifts, tb().machine]; })()`);
  assert(made[0] === 1 && Math.abs(made[1] - 5 * 2 / nG) < 0.01, `they make snow, by how many there are (${made}, ${nG})`);
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(false)))); afterLoad(); state.phase = 'closed'; return [tb().sm, sledsOut()]; })()`), [{ on: true, mode: 'auto', target: 18, lv: 0, sled: 2 }, 2], 'saved and loaded');
  // fixed guns join them, at the price of the guns alone, one row at most, and none stands on another
  await g.ev(`select({ kind: 'lift', obj: tb() })`); await g.wait(50); const f0 = await g.ev(`state.cash`);
  await g.click('#sheet [data-action=gunRows]'); await g.wait(50);
  eq(await g.ev(`[${f0} - state.cash === gunRowCost(tb()), tb().sm.lv, ${lateGuns}.length, !!document.querySelector('#sheet [data-action=gunRows]')]`), [true, 1, nG + 2, false], 'fixed guns added');
  eq(await g.ev(`(() => { state.snw.sleds = 80; const far = []; setGunRows(tb(), 1); for (let k = 0; k < 90; k++) { const G = ${lateGuns}; far.push(Math.min(...G.flatMap((a, i) => G.slice(i + 1).map((b) => distXZ(a, b))))); moveSled(tb(), 1); } return [tb().sm.lv, tb().sm.sled === gunCount(tb()) * 2, Math.min(...far) > 1]; })()`), [1, true, true], 'one row, two sled guns to each, all apart');
  await g.click('#sheet [data-action=smRemove]'); await g.wait(50);
  eq(await g.ev(`[tb().sm, sledsFree(), ${lateGuns}.length]`), [undefined, 80, 0], 'taken out: the sled guns are free');
  // a T-bar turned into a chairlift sends its sled guns back too
  eq(await g.ev(`(() => { tb().sm = { on: true, mode: 'auto', target: 18, lv: 0, sled: 3 }; const L = tb(), u = liftUpgrades(L).find((u) => !u.problems.length && u.type !== 'tbar'), b = snowOutBack(L), c = state.cash; const out = sledsOut(); upgradeLift(L, u.type); const r = [out, sledsOut(), state.cash - c === b - u.cost]; undoLast(); return r; })()`), [3, 0, true], 'and with an upgrade'); await g.wait(100);
  await g.ev(`delete tb().sm; state.snw.sleds = 0; rebuildGuns()`);

  // a whole day with a bare T-bar: guests ski the rest, nobody rides it
  const day = await g.ev(`(() => { select(null); snowTo(0); for (const t of world.trails) t.machine = 60; for (const t of world.trails) updateTrailSnow(t, todayWx()); for (const q of trackOf(tb())) q.t = null; tb().machine = 0; updateLiftSnow(); openDay(); const id = tb().id; for (let i = 0; i < 4000 && state.phase === 'open' && state.time < 780; i++) simStep(1); return [state.phase, guests.length > 0, today.liftRiders[id] || 0, today.holds.length, Object.values(today.liftRiders).some((n) => n > 0)]; })()`);
  eq(day, ['open', true, 0, 0, true], 'the day runs around it, and isn’t blamed on the wind');
  await g.ev(`endDay()`); await g.wait(100); await g.ev(`$('report').hidden = true; state.phase = 'closed'`);

  // summer: no track needed; First Tracks: as it was
  eq(await g.ev(`(() => { snowTo(0); const a = tb().snowHold; state.summer = true; updateLiftSnow(); const b = [tb().snowHold, tb().windHold]; state.summer = false; const keep = state.snw; state.snw = null; updateLiftSnow(); const c = [tb().snowHold, tb().windHold]; select({ kind: 'lift', obj: tb() }); const card = /Snow under the lift/i.test($('sheet').innerText); state.snw = keep; return [a, b, c, card]; })()`),
    [true, [false, false], [false, false], false], 'summer and First Tracks entries aren’t held');
  // only a bare T-bar up from the base: opening says why
  const only = await g.ev(`(() => { for (const L of [...world.lifts]) if (L.type !== 'tbar') L.open = false; const L = tb(); L.fromBase = true; snowTo(0); for (const t of world.trails) { t.machine = 60; updateTrailSnow(t, todayWx()); } L.snowHold = L.windHold = true; openDay(); return [state.phase, document.body.innerText.includes('the track under it needs')]; })()`);
  eq(only, ['closed', true], 'and it can’t open on one alone');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  const d = await openGame(browser, url, { query: '?snowDemo=1' }); await d.wait(300);
  await d.click('#snowDemo [data-d=tbar]'); await d.wait(50);
  assert(await d.ev(`selected.obj.type === 'tbar' && selected.obj.snowHold`), 'the preview shows a T-bar on bare ground');
  await d.click('#sheet [data-action=sledMove][data-d="1"]'); await d.wait(50); eq(await d.ev(`sledsOn(selected.obj)`), 1, 'with hydrants to send a sled gun to');
  eq(d.errors, [], 'no errors in the preview');
  await d.page.close();
}
