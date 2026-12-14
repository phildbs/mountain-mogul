// 4.51 fixes from the Dec 14 simulation audit.
// 1) Night skiing runs only when night skiers can ride up to a lit trail and ski it home, for the plan's lifts: a lit
//    trail off an upper lift with no lit way up used to draw a night crowd (51 parties in the audit) to a mountain with
//    no night lift running. The Evenings panel says what's missing; day guests don't stay on for it.
// 2) A summer-only building (a pavilion) shut for the winter is no cutback: it used to cost about 4 points of
//    winter starting satisfaction. Closing a rental shop still counts.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const put = (type) => `(() => { const L = world.lifts[0];
  for (let r = 6; r < 40; r += 1.5) for (let a = 0; a < 24; a++) { const x = L.a.x + Math.cos(a / 24 * Math.PI * 2) * r, z = L.a.z + Math.sin(a / 24 * Math.PI * 2) * r;
    const i = evalBuilding('${type}', x, z, 0, false, null, null, 0); if (!i.problems.length && isBase({ x, z })) return commitBuilding(i, '${type}', x, z, 0).id; } return null; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7`);

  // the pavilion first, before the upper lift: same plan, same price, with and without it
  const cut = await g.ev(`(() => { const s = () => [Math.round(cutbackScore(resolvePlan('weekend')) * 1000), letdownFor(resolvePlan('weekend'))]; return s(); })()`);
  const pid = await g.ev(put('pavilion'));
  assert(pid, 'a pavilion by the base');
  eq(await g.ev(`[bldModeIn(opsState().plans.weekend, bldById(${pid})), Math.round(cutbackScore(resolvePlan('weekend')) * 1000), letdownFor(resolvePlan('weekend'))]`), ['closed', ...cut],
    'a pavilion shut for the winter changes nothing about winter expectations');
  const rid = await g.ev(put('rental'));
  assert(rid, 'a rental shop by the base');
  const shut = await g.ev(`(() => { const P = opsState().plans.weekend, a = cutbackScore(resolvePlan('weekend')); P.bld[${rid}] = 'closed'; const b = cutbackScore(resolvePlan('weekend')); delete P.bld[${rid}]; return b > a; })()`);
  eq(shut, true, 'closing the rental shop in the plan still counts as a cutback');

  // an upper lift with a lit trail off its top, and nothing lit below it
  const set = await g.ev(`(() => { const i = evalLift({ x: 22, z: -8 }, { x: 25, z: -38 }, 'double'); if (i.problems.length) return i.problems.join('|');
    commitLift(i, 'double'); const [L, M] = world.lifts;
    const pts = [[M.b.x + 3, M.b.z + 2], [M.b.x + 8, (M.b.z + 15) / 2], [23, 16]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
    const t = evalTrail(pts, 'medium', false, true); if (t.an.problems.length) return t.an.problems.join('|');
    commitTrail(t, pts, 'medium'); computeNetwork();
    realTrails().at(-1).lit = true; rebuildLights(); computeNetwork();
    for (const k of Object.keys(opsState().plans)) opsState().plans[k].night = 1200;
    return [L.id, M.id]; })()`);
  assert(Array.isArray(set), `set up (${set})`);
  const [lid] = set;
  const panel = (k = 'weekend') => `(() => { const P = opsState().plans['${k}']; return { ok: nightOk(P), txt: nightOpsHtml(P).replace(/<[^>]+>/g, ' ') }; })()`;
  let p = await g.ev(panel());
  eq(p.ok, 0, 'only the upper trail is lit: no night skiing');
  assert(/None of your lit trails can be skied after dark yet/.test(p.txt) && /can’t reach/.test(p.txt) && /from a base lift/.test(p.txt), `the Evenings panel says why (${p.txt})`);
  const none = await g.ev(`(() => { state.day = 41; openDay(); const night = schedule.filter((e) => e.night).length; return { night, ends: nightEnd(), trails: nightTrails().size }; })()`);
  eq(none, { night: 0, ends: 0, trails: 0 }, 'a day with that plan books no night skiers and runs no night session');
  await g.ev(SETUPS.finishDay);
  eq(await g.ev(`[state.lastReport.night, state.lastReport.exp.night || 0]`), [null, 0], 'no night page, and no lights or night crew to pay');

  // light the base lift's trails too: the upper trail is reachable, and home
  await g.ev(`(() => { $('report').hidden = true; nextDay(); for (const t of world.lifts[0].departing) t.lit = true; rebuildLights(); computeNetwork(); })()`);
  p = await g.ev(panel());
  eq(p.ok, 1200, 'with a lit way up and back, night skiing runs until 8');
  assert(/3 lit trails on 2 lifts/.test(p.txt) && !/can’t/.test(p.txt), `the panel counts them (${p.txt})`);
  // switch the base lift off in the weekend plan: nothing above it can be reached
  p = await g.ev(`(() => { opsState().plans.weekend.lifts[${lid}] = 'off'; return ${panel()}; })()`);
  assert(p.ok === 0 && /this plan turns off/.test(p.txt), `with the feeder off, no night skiing, and the panel names the lift (${p.txt})`);
  eq(await g.ev(`nightOk(opsState().plans.weekday)`), 1200, 'the weekday plan, which runs it, still has night skiing');
  p = await g.ev(`(() => { delete opsState().plans.weekend.lifts[${lid}]; return ${panel()}; })()`);
  eq(p.ok, 1200, 'turned back on, night skiing is back');

  // a day with the route: night skiers are booked and ski; then dark trails below mean no one stays on
  const day = await g.ev(`(() => { state.day = 42; openDay(); return { night: schedule.filter((e) => e.night).length, trails: nightTrails().size }; })()`);
  assert(day.night > 0 && day.trails === 3, `night parties booked for three skiable lit trails (${JSON.stringify(day)})`);
  const stay = await g.ev(`(() => { const r = Math.random, L = world.lifts[0], mk = () => { const x = makeGuest({ id: null }, L.a.x + 2, L.a.z); Object.assign(x, { ab: 2, sat: 90, fat: 0, stam: 100 }); return x; };
    Math.random = () => 0; try { const a = maybeStayNight(mk()); for (const t of L.departing) t.lit = false; const b = maybeStayNight(mk()); for (const t of L.departing) t.lit = true; return [a, b, nightTrails().size]; } finally { Math.random = r; } })()`);
  eq(stay, [true, false, 3], 'a day guest stays on for a reachable lit trail, but not when the lit way up goes dark');
  await g.ev(SETUPS.finishDay);
  const rep = await g.ev(`(() => { const n = state.lastReport.night; return n && { guests: n.guests, lit: n.lit }; })()`);
  assert(rep && rep.guests > 0, `night skiers came (${JSON.stringify(rep)})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `night access: ${day.night} night parties with a lit way up, none without; pavilion is no cutback`;
}
