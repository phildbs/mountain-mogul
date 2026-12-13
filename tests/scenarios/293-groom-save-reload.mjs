// A mid-day save with groomers out loads again (feedback Dec 13: "today.gplan.done.has is not a function" on every frame
// after reloading an evening save). Tonight's plan is made again; a day job keeps its trail and garage.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 0);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); buyGroomer(B, 1); return; } } } })()`);
  await g.ev(`(() => { state.wx.days[0] = { ...state.wx.days[0], type: 'sunny', snow: 0, hi: 25, lo: 12 }; openDay(); state.speed = 0; while (state.time < 600) simStep(1.5); })()`);

  // a closed bumpy trail: a groomer is out on it when the game saves
  const before = await g.ev(`(() => { const a = realTrails()[0]; a.bumps = 6; a.surface = 'moguls'; setOpen('trail', a, false); simStep(1.5); simStep(60);
    const j = today.dayGroom.jobs[0]; while (state.time < j.arrive + 3) simStep(1.5); saveNow();
    const raw = JSON.stringify(serializeSim().today.dayGroom); return { id: a.id, end: j.end, n: today.dayGroom.jobs.length, small: raw.length < 4000 && !/samples/.test(raw) }; })()`);
  eq(before.n, 1, 'a groomer is out');
  assert(before.small, 'the save keeps the job’s trail and garage by id, not copies of them');
  await g.page.reload(); await g.reloaded();
  const after = await g.ev(`(() => { const j = today.dayGroom.jobs[0], a = realTrails().find((t) => t.id === ${before.id}), B = world.buildings.find((b) => b.type === 'garage');
    return { phase: state.phase, t: j.t === a, B: j.c.B === B && j.back.B === B, card: groomTrailText(a) }; })()`);
  eq([after.phase, after.t, after.B], ['open', true, true], 'after reloading the job is linked to the real trail and garage');
  assert(/^Closed: being groomed/.test(after.card), 'its card still says it’s being groomed: ' + after.card);
  const done = await g.ev(`(() => { while (state.time < ${before.end} + 2) simStep(1.5); const a = realTrails().find((t) => t.id === ${before.id});
    return { surface: a.surface, gn: a.gn, jobs: today.dayGroom.jobs.filter((j) => j.t === a).length }; })()`);
  eq([done.surface, done.gn, done.jobs], ['groomed', true, 1], 'the real trail gets groomed, once');

  // the evening: tonight's plan is out (gplan) when the game saves
  await g.ev(`(() => { while (state.time < DAY_CLOSE + 20) simStep(1.5); drawGroomers(); syncTrailLooks(); saveNow(); })()`);
  eq(await g.ev(`!!today.gplan && !('gplan' in serializeSim().today)`), true, 'tonight’s plan is not saved');
  // a save from before this fix, with the plan in it: its sets came back as {}
  await g.ev(`(() => { const s = serializeSim(); s.today.gplan = JSON.parse(JSON.stringify({ cats: [], done: new Set([1]) })); saveNow(); const k = saveKey(), d = JSON.parse(localStorage.getItem(k)); d.sim = s; localStorage.setItem(k, JSON.stringify(d)); saveNow = () => {}; })()`);
  await g.page.reload(); await g.reloaded();
  const eve = await g.ev(`(() => { for (let k = 0; k < 5; k++) { simStep(1.5); drawGroomers(); syncTrailLooks(); } return { phase: state.phase, done: today.gplan && today.gplan.done instanceof Set }; })()`);
  eq([eve.phase, eve.done], ['open', true], 'an evening save loads and tonight’s plan is made again');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
