// Adum888's summer feedback at Granite Ridge (Nov 30): a summer lift set to Full speed went back to Off; a village
// gondola set Off kept running; between days the Lifts list said Running for lifts the summer plan keeps shut; bike
// trails couldn't start at a mid-station; the Trails list should show the bike trails in summer. Also a crash in the
// Summer panel when an event offer's pavilion had been removed.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const toSummer = `(() => { state.day = 150; state.phase = 'season'; nextDay(); })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?summer=1' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev('state.cash = 5e7');
  const two = await g.ev(`(() => { for (const [a, b] of [[{x:2,z:58},{x:-2,z:12}], [{x:-4,z:56},{x:-8,z:14}], [{x:24,z:58},{x:26,z:16}], [{x:6,z:58},{x:4,z:20}]]) {
    const i = evalLift(a, b, 'double'); if (!i.problems || !i.problems.length) { commitLift(i, 'double'); computeNetwork(); return world.lifts.length; } } return world.lifts.length; })()`);
  assert(two === 2, 'a second lift was built');
  await g.ev(toSummer);

  // 1) The summer plan: Full speed on a lift that isn't the main one stays Full
  const plan = await g.ev(`(() => { const P = opsState().plans.summer, L = world.lifts.find((x) => x.id !== summerMainLift()), mode = () => liftModeIn(P, L);
    const set = (v) => opsAction('opsLift', { dataset: { plan: 'summer', v, id: String(L.id) } });
    const before = mode(); set('full'); const full = mode(); set('slow'); const slow = mode(); set('off'); const off = mode(); set('full');
    renderSheet(); select({ kind: 'manage', obj: 'lifts' }); const list = $('sheet').textContent;
    return { before, full, slow, off, again: mode(), list: /Off in plan/.test(list) }; })()`);
  eq(plan, { before: 'off', full: 'full', slow: 'slow', off: 'off', again: 'full', list: false }, 'a summer lift set to Full speed stays at Full speed');
  const shut = await g.ev(`(() => { const L = world.lifts.find((x) => x.id !== summerMainLift()); opsAction('opsLift', { dataset: { plan: 'summer', v: 'off', id: String(L.id) } });
    select({ kind: 'manage', obj: 'lifts' }); const list = $('sheet').textContent; select({ kind: 'lift', obj: L }); return { list: /Off in plan/.test(list), card: /Off in plan/.test($('sheet').textContent), main: liftStatus(liftById(summerMainLift()))[0] }; })()`);
  eq(shut, { list: true, card: true, main: 'Running' }, 'between days, a lift the summer plan keeps shut reads Off in plan, not Running');

  // 2) A village gondola: runs in summer unless the plan turns it off, then stops
  const vil = await g.ev(`(() => { const L = world.lifts.find((x) => x.id !== summerMainLift()), was = L.type; L.type = 'village';
    const P = opsState().plans.summer; delete P.lifts[L.id]; const dflt = liftModeIn(P, L);
    P.lifts[L.id] = 'off'; const ops = startOps(state.day); const off = [L.open, L.planOff, ops.off.includes(L.id)]; endOps();
    L.type = was; delete P.lifts[L.id]; return { dflt, off, back: L.open }; })()`);
  eq(vil, { dflt: 'full', off: [false, true, true], back: true }, 'a village gondola set Off in the plan stops for the day');

  // 3) An event offer for a pavilion since removed: the Summer panel opens, and the offer goes
  const ev = await g.ev(`(() => { state.sum.offers = [{ id: 99, kind: 'wedding', day: state.sum.days[state.sum.k + 3], guests: 80, pay: 9000, bid: 987654, k: state.sum.k + 2 }];
    let ok = true; try { sevPanel(); } catch (e) { ok = String(e); } summerOffers(); return { ok, left: state.sum.offers.filter((o) => o.bid === 987654).length }; })()`);
  eq(ev, { ok: true, left: 0 }, 'an offer for a removed pavilion no longer crashes the Summer panel');

  // 4) A bike trail from the main lift's mid-station
  const mid = await g.ev(`(() => { const L = liftById(summerMainLift()); L.bikes = true;
    for (const s of [0.5, 0.45, 0.55, 0.4, 0.6]) if (!L.midUp) addMid(L, s, false);
    if (!L.midUp) return 'no mid-station';
    const M = L.midUp.a, dx = L.a.x - M.x, dz = L.a.z - M.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
    const at = (s, o) => ({ x: Math.round((M.x + ux * s - uz * o) * 4) / 4, z: Math.round((M.z + uz * s + ux * o) * 4) / 4 });
    let best = null;
    for (const side of [1, -1]) for (const w of [6, 9, 12, 15]) for (const legs of [4, 6, 8, 10]) {
      const C = [at(0.5, side * 3)];
      for (let k = 1; k < legs; k++) C.push(at(d * k / legs, side * (k % 2 ? w : 3)));
      C.push(at(d - 1, side * 8));
      if (C.some((p, i) => i && distXZ(p, C[i - 1]) > CHAIN.bike.span)) continue;
      const v = evalChain(C, 'bike'); if (!v.problems.length && (!best || v.an.max < best.an.max)) best = v;
    }
    if (!best) return 'no trail fits';
    const B = commitBuilding(best, 'bike', best.x, best.z, 0); computeNetwork();
    select({ kind: 'bld', obj: B }); const card = $('sheet').textContent;
    return { id: B.id, from: bikeLiftAt(toWorld(B, 0, 0)) === L, card: /getting off at its mid-station/.test(card) }; })()`);
  assert(typeof mid === 'object', `a bike trail starts at the mid-station (${mid})`);
  eq([mid.from, mid.card], [true, true], 'the trail counts the lift, and its card says riders get off at the mid-station');

  // 5) The Trails list in summer: the bike trails, with the ski trails a tap away
  const list = await g.ev(`(() => { select({ kind: 'manage', obj: 'trails' }); const t = $('sheet').textContent, bike = /Bike trails/.test(t) && t.includes(bldById(${mid.id}).name) && /mid-station/.test(t);
    $('sheet').querySelector('[data-action=trailKind][data-v=ski]').click(); const ski = /trails open/.test($('sheet').textContent);
    $('sheet').querySelector('[data-action=trailKind][data-v=bike]').click(); return { bike, ski }; })()`);
  eq(list, { bike: true, ski: true }, 'the Trails list shows the bike trails in summer, with a Ski trails tab');
  // Winter and Summer tabs all year (Phil, Dec 19): in winter the list opens on Winter, and Summer shows the bike trails
  // under the snow; back in summer it opens on Summer again. With no bike trail yet, Summer says how to build one.
  const seasons = await g.ev(`(() => {
    const pressed = () => [...$('sheet').querySelectorAll('[data-action=trailKind]')].map((b) => b.textContent + ':' + b.getAttribute('aria-pressed')).join(' ');
    state.summer = false; select({ kind: 'manage', obj: 'trails' });
    const winter = { tabs: pressed(), ski: /trails open/.test($('sheet').textContent) };
    $('sheet').querySelector('[data-action=trailKind][data-v=bike]').click();
    const t = $('sheet').textContent, snow = /under the snow until summer/.test(t) && t.includes(bldById(${mid.id}).name) && !/ Open/.test(t);
    state.summer = true; renderSheet(); const back = pressed();
    const all = world.buildings; world.buildings = all.filter((b) => !isBike(b)); renderSheet();
    const empty = /No bike trails yet/.test($('sheet').textContent); world.buildings = all; renderSheet();
    return { winter, snow, back, empty };
  })()`);
  eq(seasons, { winter: { tabs: 'Winter:true Summer:false', ski: true }, snow: true, back: 'Winter:false Summer:true', empty: true },
    'Winter and Summer tabs all year: winter opens on ski trails, Summer shows the bike trails under the snow; summer opens on Summer; none built yet says how');

  // a summer day: riders get off at the mid-station and lap the trail
  const day = await g.ev(`(() => { let seed = 3; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    state.sum.wx = { type: 'sumsun', hi: 80, lo: 55, snow: 0, wind: 5 }; openDay(); let n = 0, off = 0;
    while (state.phase === 'open' && n++ < 80000) { simStep(1.5); off = Math.max(off, ((today.midOff || {})[summerMainLift()] || 0)); }
    return { off, laps: ((state.lastReport.bikes || {}).runs) || 0, left: guests.length }; })()`);
  assert(day.off > 0 && day.laps > 0 && day.left === 0, `riders got off at the mid-station and lapped the trail (${JSON.stringify(day)})`);
  eq(g.errors, [], 'no errors');
  await g.page.close();
  return `${day.off} got off at the mid-station, ${day.laps} laps`;
}
