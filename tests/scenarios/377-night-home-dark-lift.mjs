// A guest at Cedar Crest (Dec 30): seven lit trails, night skiing until 7, and "None of your lit trails can be skied after
// dark". Their lit runs came down to the bottom of a base lift with no lit trail of its own. That lift stands still at
// night, so its bottom didn't count as the base. It does now; the top of a dark lift still isn't a way home.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7`);
  // a second base lift whose bottom is where the first lift's right-hand run comes out, with a dark run of its own
  const set = await g.ev(`(() => { const i = evalLift({ x: 24, z: 56 }, { x: 36, z: 8 }, 'double'); if (i.problems.length) return i.problems.join('|');
    commitLift(i, 'double'); computeNetwork(); const M = world.lifts[1];
    const pts = [[M.b.x + 3, M.b.z + 2], [M.b.x + 9, 28], [M.a.x + 8, 48], [M.a.x + 2, 58]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
    const t = evalTrail(pts, 'medium'); if (t.an.problems.length) return t.an.problems.join('|');
    commitTrail(t, pts, 'medium'); computeNetwork();
    const run = world.lifts[0].departing.find((o) => o.to && o.to.kind === 'lift' && o.to.obj === M);
    if (!run) return 'no run ends at the second lift: ' + world.lifts[0].departing.map((o) => o.to && o.to.kind + ' ' + (o.to.obj && o.to.obj.name)).join(', ');
    run.lit = true; rebuildLights(); computeNetwork();
    for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].night = 1200;
    return { id: run.id, base: M.fromBase, dark: M.departing.every((o) => !o.lit) }; })()`);
  assert(set && set.id, `set up (${JSON.stringify(set)})`);
  eq([set.base, set.dark], [true, true], 'the lit run ends at a base lift with no lit trails');
  const p = await g.ev(`(() => { const P = opsState().plans.weekend; return { ok: nightOk(P), gap: nightGap(P), txt: nightOpsHtml(P).replace(/<[^>]+>/g, ' ') }; })()`);
  eq([p.ok, p.gap], [1200, ''], 'night skiing runs, with nothing to put right');
  assert(/1 lit trail on 1 lift/.test(p.txt), `the Evenings panel counts it (${p.txt})`);

  // the same run, if it came out at the top of that lift: no way home while the lift is dark
  eq(await g.ev(`(() => { const t = trailById(${set.id}), to = t.to; t.to = { ...to, kind: 'top' }; planNights.clear(); const ok = nightOk(opsState().plans.weekend); t.to = to; planNights.clear(); return ok; })()`), 0,
    'the top of a dark lift is not a way home');

  // a whole evening: they come, they ski it, the dark lift stays still, and everyone gets home
  const day = await g.ev(`(() => { state.day = 41; openDay(); const [L, M] = world.lifts, booked = schedule.filter((e) => e.night).length; let n = 0, moved = 0, runs = null;
    while (state.phase === 'open' && n++ < 90000) { const ph = M.phase; simStep(1.5); if (nightNow()) { if (runs === null) runs = [liftLit(L), liftLit(M)]; if (state.time > closeTime() + 90 && M.phase !== ph) moved++; } }
    const r = state.lastReport.night; return { booked, runs, moved, phase: state.phase, at: state.time, guests: r && r.guests, busy: r && r.busiest && r.busiest.n }; })()`);
  eq(day.runs, [true, false], 'only the lift with the lit run carries night skiers');
  assert(day.booked > 0 && day.guests > 0 && day.busy > 0, `night skiers came and skied it (${JSON.stringify(day)})`);
  assert(day.phase !== 'open' && day.at < 1200 + 120, `and everyone was home within two hours of the close (${JSON.stringify(day)})`);
  eq(day.moved, 0, 'the dark lift stands still');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `a lit run down to a dark base lift: ${day.guests} night guests, all home by ${Math.floor(day.at / 60)}:${String(Math.round(day.at % 60)).padStart(2, '0')}`;
}
