// Grooming fleet, step 3 (hidden behind ?groom=1): the night's work. With no groomers nothing is groomed; your groomers
// groom what they reach and finish before 6 am, in your order, paid by the hour; the report says what they did.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?groom=1' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const open = `(() => { openDay(); state.speed = 0; return { gn: realTrails().map((t) => t.gn), icy: realTrails().some((t) => t.icy), surface: realTrails().map((t) => t.surface) }; })()`;
  const finish = `(() => { while (state.phase === 'open') simStep(1.5); $('report').hidden = true; state.phase = 'closed'; })()`;

  // no garage: nothing groomed, nothing paid, and the report says why
  await g.ev(`(() => { state.hired = 0; state.wx.days[0] = { ...state.wx.days[0], type: 'sunny', snow: 0, hi: 25, lo: 12 }; for (const t of realTrails()) { t.icy = true; t.gn = undefined; } })()`); // after the hired crew's week
  const m0 = await g.ev(open); await g.ev(finish);
  const none = await g.ev(`(() => { const r = state.lastReport; return { cats: r.groom.cats, cost: r.exp.grooming }; })()`);
  eq({ ...none, gn: m0.gn, icy: m0.icy }, { cats: 0, cost: 0, gn: [false, false], icy: true }, 'no groomers: no trail groomed, the ice stays, nothing paid');
  assert(/No groomers last night/.test(await g.ev(`(() => { showReport(); const h = $('rpBody').innerHTML; $('report').hidden = true; return h; })()`)), 'the report says so');

  // a garage with one groomer by the base: both trails groomed overnight, paid by the hour
  const built = await g.ev(`(() => { state.cash = 5e6; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 0);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); buyGroomer(B, 1); return B.cats; } } } })()`);
  eq(built, 1, 'a garage with one groomer');
  const plan = await g.ev(`(() => { const P = planGrooming(0); return { jobs: P.jobs.length, miss: P.miss.length, hrs: P.hrs, cost: P.cost, area: realTrails().reduce((a, t) => a + groomArea(t), 0) }; })()`);
  eq([plan.jobs, plan.miss], [2, 0], 'tonight both trails get groomed');
  assert(plan.hrs > plan.area / 45 && plan.hrs < plan.area / 45 + 1, `hours are the grooming plus a little driving (${plan.hrs.toFixed(2)} h)`);
  const tonight = await g.ev(`(() => { select({ kind: 'manage', obj: 'trails' }); renderSheet(); return document.getElementById('sheet').textContent; })()`);
  assert(/Tonight: 1 groomer · 2 of 2 trails to groom/.test(tonight), 'the Trails list shows tonight’s plan: ' + tonight.slice(tonight.indexOf('Tonight'), tonight.indexOf('Tonight') + 90));
  await g.ev(`(() => { select(null); for (const t of realTrails()) t.icy = true; state.wx.days[0] = { ...state.wx.days[0], type: 'sunny', snow: 0, hi: 25, lo: 12 }; })()`);
  const m1 = await g.ev(open); await g.ev(finish);
  const done = { ...(await g.ev(`(() => { const r = state.lastReport; return { cats: r.groom.cats, done: r.groom.done, cost: r.exp.grooming, hrs: r.groom.hrs }; })()`)), ...m1 };
  eq([done.cats, done.done, done.gn, done.icy], [1, 2, [true, true], false], 'both groomed overnight, ice gone');
  assert(Math.abs(done.cost - done.hrs * 140) < 30, `paid for the hours worked (${done.hrs} h, ${done.cost})`);
  assert(done.cost > 0 && done.cost < 2000, `about $140 an hour (${done.cost})`);
  eq(done.surface, ['groomed', 'groomed'], 'corduroy in the morning');
  assert(/Last night 1 groomer groomed 2 of 2 trails/.test(await g.ev(`(() => { showReport(); const h = $('rpBody').innerHTML; $('report').hidden = true; return h; })()`)), 'and the report says what they did');

  // a lit trail on a night-skiing night waits until the session ends: too late, and it's left
  const late = await g.ev(`(() => { const t = realTrails()[0]; t.lit = true; const P = planGrooming(1790); t.lit = false; return P.miss.map((m) => m.t === t && m.why); })()`);
  eq(late, ['time'], 'a trail lit until nearly 6 am is out of time');
  // the order: easiest first, or busiest first
  const order = await g.ev(`(() => { const [a, b] = realTrails(); a.sign = 2; b.sign = 1; state.dayUse = { runs: { [a.id]: 500, [b.id]: 5 } };
    state.groomOrder = 'easy'; const e = planGrooming(0).jobs[0].t === b; state.groomOrder = 'busy'; const u = planGrooming(0).jobs[0].t === a; return [e, u]; })()`);
  eq(order, [true, true], 'easiest first by default, busiest first when chosen');
  // a trail joined to nothing is out of reach
  const reach = await g.ev(`(() => { const pts = [[-45, -30], [-46, -5], [-44, 15]].map(([x, z]) => ({ x, z, y: heightAt(x, z) })); commitTrail(evalTrail(pts, 'medium'), pts, 'medium'); computeNetwork();
    const t = realTrails().find((q) => Math.abs(q.samples[0].x + 45) < 2); t.snowOk = true; t.name = 'Lonely Run'; return planGrooming(0).miss.map((m) => m.t === t && m.why); })()`);
  eq(reach, ['reach'], 'a trail no garage reaches is left out');
  assert((await g.ev(`groomTonightHtml()`)).includes('Not tonight: <b>Lonely Run</b> (out of reach of your garages)'), 'and named in tonight’s plan');
  // kept in the save
  eq(await g.ev(`(() => { saveNow(); applySave(loadSave()); return [state.groomOrder, realTrails().slice(0, 2).map((t) => t.gn)]; })()`), ['busy', [true, true]], 'the order and last night’s grooming are saved');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
