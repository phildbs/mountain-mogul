// Realistic snowmaking: guns take turns for water (trails too thin to open first), ponds have pumps and run down, high
// ponds are cheaper, compressors help on borderline nights, rows of guns and sled guns, heaps until groomed. Older
// resorts keep the water they had; First Tracks entries keep the old snowmaking exactly.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter);
  await g.ev(`state.cash = 5e6; updateCash(false); window.COLD = { hi: 8, lo: -10, type: 'sunny' }`);
  eq(await g.ev(`[state.snw.village, state.snw.seen]`), [40, true], 'a new resort: village water for 40 guns, and no card about a change');

  // taking turns: two trails, water for one
  const turn = await g.ev(`(() => { const [a, b] = realTrails(); NS.fill(0);
    for (const t of [a, b]) { t.sm = { on: true, mode: 'auto', target: 30 }; t.machine = 0; }
    state.snw.village = gunsOf(a); a.machine = 20; b.machine = 6; for (const t of [a, b]) updateTrailSnow(t, COLD);
    const why = () => Object.fromEntries(snowPlan(COLD).items.map((o) => [o.t.id === a.id ? 'a' : 'b', [o.why, Math.round(o.got)]]));
    const thin = why(); a.sm.mode = 'always'; const always = why();
    b.machine = 20; updateTrailSnow(b, COLD); const both = why();
    state.snw.first = a.id; const first = why(); state.snw.first = null;
    b.sm.target = 12; const deep = why(); b.sm.target = 30; a.sm.mode = 'auto';
    b.machine = 6; updateTrailSnow(b, COLD); const m = [a.machine, b.machine], r = runSnowmaking(COLD);
    return { n: gunsOf(a), thin, always, both, first, deep, made: [a.machine - m[0], b.machine - m[1]], r }; })()`);
  eq(turn.thin, { a: ['wait', 0], b: ['run', turn.n] }, 'the trail too thin to open gets the water');
  eq(turn.always, turn.thin, 'a deep trail on Always can’t take it');
  eq(turn.both, { a: ['wait', 0], b: ['run', turn.n] }, 'then below its target, before Always');
  eq(turn.first, { a: ['run', turn.n], b: ['wait', 0] }, 'Make snow here first moves a trail to the front');
  eq(turn.deep.b, ['deep', 0], 'deep enough: its guns rest');
  assert(turn.made[0] === 0 && Math.abs(turn.made[1] - 5) < 0.01, `one trail gets the whole night’s snow (${turn.made})`);
  eq([turn.r.want, turn.r.ran, turn.r.waitN], [turn.n * 2, turn.n, 1], 'and the night says so');

  // the night: colder and drier makes more; compressed air only helps when it’s borderline
  const N = await g.ev(`(() => { const e = (lo, type) => snowNight({ lo, hi: lo + 16, type }, midH()); return { warm: e(40, 'cloudy'), dry: e(26, 'sunny'), damp: e(26, 'showers'), cold: e(0, 'cloudy') }; })()`);
  eq([N.warm.eff, N.warm.air, N.cold.eff], [0, 0, 1], 'nothing on a warm night, everything on a cold one');
  assert(N.dry.eff > N.damp.eff + 0.1, `dry air helps (${N.dry.eff} vs ${N.damp.eff})`);
  assert(N.damp.air > N.damp.eff + 0.1 && N.cold.air === N.cold.eff, 'a compressor helps on the borderline night only');

  // a pond: pumps set the guns, the level drains and refills, height is cheaper
  const P = await g.ev(`(() => { const [a, b] = realTrails(); state.snw.village = 0; for (const t of [a, b]) { t.sm = { on: true, mode: 'always', target: 30 }; }
    const P = { id: 9900, name: 'Test Pond', cells: Array.from({ length: 80 }, (_, i) => cellKey(-60 + i % 10, 60 + Math.floor(i / 10))), pumps: 1, water: MOUNTAIN.baseH, fed: false }; world.ponds.push(P);
    const cap = pondStore(P), one = runSnowmaking(COLD), after = P.lv; P.pumps = 2; const two = runSnowmaking(COLD);
    P.lv = cap; const lowCost = snowPlan(COLD).cost; P.water = MOUNTAIN.summitH; const highCost = snowPlan(COLD).cost; P.water = MOUNTAIN.baseH;
    P.lv = 5; const dry = snowPlan(COLD).ran, low = pondsLow(); P.lv = 0; for (const t of [a, b]) t.sm.mode = 'off'; runSnowmaking(COLD); const back = P.lv;
    runSnowmaking({ hi: 45, lo: 36, type: 'rain' }); const rain = P.lv - back; world.ponds.pop(); return { cap, one, after, two, lowCost, highCost, dry, low, back, rain }; })()`);
  eq([P.cap, P.one.ran, P.two.ran], [1200, 30, Math.min(60, turn.n * 2)], 'each pump runs 30 guns; the pond holds ten nights');
  assert(Math.abs(P.after - 1170) < 1, `a night takes its water (${P.after})`);
  assert(P.highCost < P.lowCost * 0.95, `a high pond is cheaper (${P.highCost} vs ${P.lowCost})`);
  assert(P.dry <= 5.01 && P.low, 'a nearly empty pond runs only what’s left');
  assert(Math.abs(P.back - 60) < 0.01 && Math.abs(P.rain - 180) < 0.01, `it refills a twentieth a day, three times that in the rain (${P.back}, ${P.rain})`);

  // rows of guns and sled guns from the trail’s card
  await g.ev(`(() => { state.snw.village = 400; const t = realTrails()[0]; t.sm = { on: true, mode: 'auto', target: 30 }; rebuildGuns(); state.phase = 'closed'; select({ kind: 'trail', obj: t }); })()`); await g.wait(50);
  await g.click('#sheet [data-action=gunRows][data-d="1"]'); await g.wait(50);
  eq(await g.ev(`(() => { const t = realTrails()[0]; return [t.sm.lv, gunsOf(t) / gunCount(t), towerMesh.count === gunCount(t)]; })()`), [2, 2, true], 'a second row doubles the guns, as towers');
  await g.ev(`buySled(1); buySled(1); select({ kind: 'trail', obj: realTrails()[0] })`); await g.wait(50);
  await g.click('#sheet [data-action=sledMove][data-d="1"]'); await g.wait(50);
  eq(await g.ev(`[sledsOut(), sledsFree(), sledMesh.count]`), [1, 1, 1], 'a sled gun sent to the trail');
  const inch2 = await g.ev(`(() => { const t = realTrails()[0]; t.machine = 0; NS.fill(0); updateTrailSnow(t, COLD); runSnowmaking(COLD); return [t.machine, 5 * gunsOf(t) / gunCount(t)]; })()`);
  assert(Math.abs(inch2[0] - inch2[1]) < 0.01, `more guns, more snow (${inch2})`);
  // hydrants only
  await g.ev(`(() => { const t = realTrails()[1]; delete t.sm; rebuildGuns(); select({ kind: 'trail', obj: t }); })()`); await g.wait(50);
  await g.click('#sheet [data-action=smPipe]'); await g.wait(50);
  eq(await g.ev(`(() => { const t = realTrails()[1]; return [t.sm.lv, gunsOf(t), snowTonight().items.find((o) => o.t === t).why]; })()`), [0, 0, 'none'], 'hydrants alone make no snow');

  // and out again: a quarter back, sled guns free, undo brings them back
  const take = async (i) => { await g.ev(`select({ kind: 'trail', obj: realTrails()[${i}] })`); await g.wait(50); const c = await g.ev(`state.cash`); const label = await g.ev(`document.querySelector('#sheet [data-action=smRemove]').textContent`);
    await g.click('#sheet [data-action=smRemove]'); await g.wait(50); return { label, back: await g.ev(`state.cash - ${c}`), ...(await g.ev(`({ sm: !!realTrails()[${i}].sm, free: sledsFree(), guns: gunSpots.filter((q) => q.t === realTrails()[${i}]).length, add: !!document.querySelector('#sheet [data-action=smPipe]') })`)) }; };
  const pipe = await g.ev(`Math.round(pipeCost(realTrails()[1]) / 4)`), h = await take(1);
  assert(/^Remove hydrants/.test(h.label), `the link says what goes (${h.label})`);
  eq([h.back, h.sm, h.add], [pipe, false, true], 'hydrants out for a quarter back, and they can go in again');
  await g.ev(`undoLast()`); await g.wait(100);
  eq(await g.ev(`realTrails()[1].sm.lv`), 0, 'undo puts them back');
  await g.ev(`state.snw.first = realTrails()[0].id`);
  const all = await take(0);
  assert(/^Remove guns and hydrants/.test(all.label) && all.back > 0, 'with guns, everything goes');
  eq([all.sm, all.free, all.guns, await g.ev(`state.snw.first`)], [false, 2, 0, null], 'its sled gun is free again and nothing is left behind');
  await g.ev(`undoLast()`); await g.wait(100);
  eq(await g.ev(`[realTrails()[0].sm.lv, sledsOut()]`), [2, 1], 'and undo brings it all back');

  // heaps: rough until groomed
  eq(await g.ev(`(() => { const t = realTrails()[0]; t.gn = true; t.groomed = true; t.open = true; t.machine = 40; t.heaps = 8; updateTrailSnow(t, COLD); placeHeaps(); const night = [t.surface, heapMesh.count > 0]; state.hired = 5; hiredNight(); updateTrailSnow(t, COLD); placeHeaps(); return [...night, t.surface, heapMesh.count]; })()`), ['heaps', true, 'groomed', 0], 'new machine snow lies in heaps until a groomer spreads it');

  // the panels and the map
  await g.ev(`select({ kind: 'manage', obj: 'snow' })`); await g.wait(50);
  const txt = await g.ev(`$('sheet').innerText`);
  for (const re of [/Tonight’s snowmaking/i, /Make snow first on/i, /Village water/, /Sled guns/]) assert(re.test(txt), `Manage › Snow shows ${re}`);
  await g.ev(`setMapView('guns')`); eq(await g.ev(`[$('lgGuns').hidden, gunView.size]`), [false, 2], 'the snowmaking map colours'); await g.ev(`setMapView(false)`);

  // save and load
  const back = await g.ev(`(() => { const sv = JSON.parse(JSON.stringify(saveData(false))); applySave(sv); afterLoad(); const t = realTrails()[0]; return [t.sm.lv, t.sm.sled, state.snw.sleds, state.snw.village]; })()`);
  eq(back, [2, 1, 2, 400], 'it all comes back');
  // a resort from before: the water it had, free pumps, one card
  const old = await g.ev(`(() => { const sv = JSON.parse(JSON.stringify(saveData(false))); delete sv.clock.snw; for (const t of sv.world.trails) if (t.sm) { delete t.sm.lv; delete t.sm.sled; }
    applySave(sv); afterLoad(); const a = [state.snw.village, state.snw.seen, realTrails().every((t) => !t.sm || gunsOf(t) === gunCount(t))]; maybeSnowCard(); const card = !$('crisis').hidden; $('crisis').hidden = true; return [...a, card, state.snw.seen]; })()`);
  eq(old, [120, false, true, true, true], 'an older resort keeps its 120 guns of village water and is told once');
  eq(await g.ev(`(() => { const P = { cells: new Array(100).fill(0) }; return pumpsFor(P) * PUMP_GUNS >= pondGunsOf(P); })()`), true, 'free pumps cover all a pond ran before');

  // a First Tracks entry: the old snowmaking, to the dollar, until the season is over
  const ft = await g.ev(`(() => { const S = SEASONS['first-tracks'], keep = [S.closes, S.locks]; state.snw = null; state.cmp = { id: 'first-tracks', run: 1, years: [] };
    S.closes = S.locks = '2099-01-01T00:00:00Z'; ensureSnw(true); const during = state.snw;
    for (const t of realTrails()) { t.sm = { on: true, mode: 'always', target: 30 }; t.machine = 0; } const r = runSnowmaking({ hi: 30, lo: 15, type: 'sunny' }), m = realTrails().map((t) => t.machine);
    for (const t of realTrails()) t.machine = 0; const o = runSnowmakingOld(15), m2 = realTrails().map((t) => t.machine);
    const card = (() => { select({ kind: 'manage', obj: 'snow' }); return /Tonight’s snowmaking/i.test($('sheet').innerText); })();
    S.closes = '2020-01-01T00:00:00Z'; S.locks = '2019-01-01T00:00:00Z'; ensureSnw(true); const after = !!state.snw; [S.closes, S.locks] = keep; state.cmp = null;
    return { during, same: JSON.stringify([r, m]) === JSON.stringify([o, m2]), made: m[0], card, after }; })()`);
  eq([ft.during, ft.same, ft.card, ft.after], [null, true, false, true], 'First Tracks keeps the old snowmaking until it closes');
  assert(ft.made > 0, 'and it makes snow');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // the ?snowDemo=1 preview: more guns than water, and every button works
  const d = await openGame(browser, url, { query: '?snowDemo=1' }); await d.wait(300);
  const s0 = await d.ev(`({ trails: realTrails().length, guns: smGunsInstalled(), pond: world.ponds.length, air: airGuns(), mach: Math.max(...realTrails().map((t) => t.machine || 0)) })`);
  assert(s0.trails >= 3 && s0.guns > 40 && s0.pond === 1 && s0.air === 60 && !s0.mach, `the preview is set up (${JSON.stringify(s0)})`);
  await d.click('#snowDemo [data-d=wait]'); await d.wait(200);
  assert(await d.ev(`state.nightCost.waitN`) > 0, 'with a trail left waiting for water');
  assert(await d.ev(`Math.max(...realTrails().map((t) => t.machine || 0))`) > 2, 'a cold night makes snow');
  assert(await d.ev(`heapMesh.count`) > 0, 'and mounds in front of the guns, before the trail is deep enough to open');
  for (const k of ['plan', 'trail', 'pond', 'air', 'map']) { await d.click(`#snowDemo [data-d=${k}]`); await d.wait(80); }
  eq(await d.ev(`overlay.guns`), true, 'and the map view opens');
  // mounds grow night after night, and the groomers clear them as the resort opens
  const M = await d.ev(`(() => { setMapView(false); for (let i = 0; i < 4; i++) { Object.assign(state.wx.days[1], { hi: 24, lo: 8, type: 'sunny', snow: 0 }); nextDay(); }
    const grew = [Math.max(...realTrails().map((t) => t.heaps)) > 15, heapMesh.count > 0]; openDay(); state.speed = 0; return [...grew, heapMesh.count]; })()`);
  eq(M, [true, true, 0], 'mounds until the groomers come out');
  eq(d.errors, [], 'no errors in the preview');
  await d.page.close();
}
