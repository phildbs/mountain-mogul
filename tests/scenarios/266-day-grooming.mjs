// Grooming fleet (hidden behind ?groom=1): close a trail during the day and a free groomer grooms it, then it can be
// reopened groomed (Phil's idea). Reopened too soon, the groomer heads home; jobs only start if they're done by closing.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?groom=1' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 0);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); buyGroomer(B, 1); return; } } } })()`);
  await g.ev(`(() => { state.wx.days[0] = { ...state.wx.days[0], type: 'sunny', snow: 0, hi: 25, lo: 12 }; openDay(); state.speed = 0; while (state.time < 600) simStep(1.5); })()`);
  const run = (until) => g.ev(`(() => { let n = 0; while (state.time < ${until} && state.phase === 'open' && n++ < 1e6) simStep(1.5); return state.time; })()`);

  // a bumpy trail, closed at 10 am: a groomer goes out, grooms it and drives home; then it can be reopened
  const start = await g.ev(`(() => { const a = realTrails()[0]; a.bumps = 6; a.surface = 'moguls'; setOpen('trail', a, false); simStep(1.5); simStep(60);
    const j = today.dayGroom.jobs[0]; return { jobs: today.dayGroom.jobs.length, leave: j && Math.round(j.leave), end: j && j.end, home: j && j.back.end, card: groomTrailText(a), cash: state.cash }; })()`);
  eq(start.jobs, 1, 'a groomer heads out to the closed trail');
  assert(/^Closed: (a groomer is on its way|being groomed), done about/.test(start.card), 'its card says when it will be done: ' + start.card);
  const drawn = await g.ev(`(() => { while (state.time < today.dayGroom.jobs[0].arrive + 5) simStep(1.5); drawGroomers(); const m = catGroup.children[0], B = world.buildings.find((b) => b.type === 'garage'), L = garageLayout(B.tier), p = toWorld(B, L.doorX[0], L.front + 0.55);
    return Math.hypot(m.position.x - p.x, m.position.z - p.z) > 1 && m.visible; })()`);
  eq(drawn, true, 'and it is seen out on the mountain');
  await run(start.end + 2);
  const done = await g.ev(`(() => { const a = realTrails()[0]; return { surface: a.surface, bumps: a.bumps, gn: a.gn, open: a.open, toast: $('toast').textContent, paid: today.dayGroom.cost, card: groomTrailText(a) }; })()`);
  eq([done.surface, done.bumps, done.gn, done.open], ['groomed', 0, true, false], 'groomed: smooth again, still closed until you reopen it');
  assert(/is groomed and ready to reopen/.test(done.toast), 'you’re told it’s ready: ' + done.toast);
  assert(done.paid > 0 && done.paid === Math.round((start.home - start.leave) / 60 * 140 / 10) * 10, `paid for its hours, there and back (${done.paid})`);
  eq(done.card, 'Groomed today: ready to reopen', 'its card says so');
  await g.ev(`setOpen('trail', realTrails()[0], true)`);

  // reopened before it's done: the groomer turns for home, the trail stays as it was, and you pay for the time so far
  const cut = await g.ev(`(() => { const b = realTrails()[1]; b.bumps = 6; b.surface = 'moguls'; while (today.dayGroom.jobs.some((j) => !j.paid || state.time < j.back.end)) simStep(1.5);
    setOpen('trail', b, false); simStep(1.5); simStep(60); const j = today.dayGroom.jobs.find((x) => x.t === b); if (!j) return null;
    while (state.time < j.arrive + 3) simStep(1.5); const c0 = today.dayGroom.cost; setOpen('trail', b, true); simStep(60);
    return { cut: j.cut, paid: today.dayGroom.cost - c0, bumps: b.bumps, surface: b.surface, home: j.back.end > state.time }; })()`);
  assert(cut && cut.cut, 'reopened early: the job is called off');
  assert(cut.paid > 0 && cut.bumps >= 6 && cut.surface === 'moguls', `not groomed, paid for the time so far (${cut.paid})`);

  // too late in the day to finish before closing: nobody goes out
  const late = await g.ev(`(() => { while (today.dayGroom.jobs.some((j) => state.time < j.back.end)) simStep(1.5); while (state.time < 950) simStep(1.5);
    const a = realTrails()[0]; a.bumps = 6; a.surface = 'moguls'; const n = today.dayGroom.jobs.length; setOpen('trail', a, false); simStep(60); simStep(60); return today.dayGroom.jobs.length - n; })()`);
  eq(late, 0, 'too late to finish before closing: left for the night');

  // the report
  await run(1e9);
  const rep = await g.ev(`(() => { const r = state.lastReport; showReport(); const h = $('rpBody').innerHTML; $('report').hidden = true; return { dg: r.dayGroom, note: /During the day your groomers groomed 1 closed trail/.test(h) }; })()`);
  eq([rep.dg.n, rep.note], [1, true], 'the report says what they did in the day');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
