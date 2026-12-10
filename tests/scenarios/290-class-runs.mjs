// Ski school runs (pleh's feedback at Granite Heights, Dec 10: a school between a green and a blue run said "none yet").
// Level 2 and 3 classes ride T-bars as well as chairs, take a run that finishes in the base a walk from the lift, and the
// card says what's missing when a level has nowhere to go. Also: a lift's top station beside the end of a trail that
// already finishes at that top adds no link onto it (Easy Street at Granite Ridge: guests skied its last stretch all day).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e6`);
  // a T-bar west of the base, with a green run from its top that finishes in the base 20 units from its bottom
  const built = await g.ev(`(() => {
    const i = evalLift({ x: -8, z: 58 }, { x: -10, z: 30 }, 'tbar'); if (i.problems.length) return 'tbar: ' + i.problems.join('|');
    commitLift(i, 'tbar'); computeNetwork();
    const T = world.lifts.find((L) => L.type === 'tbar');
    const pts = [[T.b.x - 2, T.b.z + 1.5], [-18, 38], [-24, 48], [-28, 58]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
    const t = evalTrail(pts, 'wide'); if (t.an.problems.length) return 'trail: ' + t.an.problems.join('|');
    commitTrail(t, pts, 'wide'); computeNetwork();
    for (let r = 3; r < 20; r += 0.5) for (let a = 0; a < 32; a++) { const x = T.a.x + Math.cos(a / 32 * 6.283) * r, z = T.a.z + Math.sin(a / 32 * 6.283) * r, b = evalBuilding('school', x, z, 0);
      if (b && !b.problems.length) { commitBuilding(b, 'school', x, z, 0); computeNetwork(); return 'ok'; } }
    return 'no school spot'; })()`);
  eq(built, 'ok', 'built a T-bar, a green run to the base and a school');
  const r = await g.ev(`(() => { const T = world.lifts.find((L) => L.type === 'tbar'), t = realTrails().at(-1), S = world.buildings.find((o) => o.type === 'school'), R = classRoute(S, 2);
    return { sign: trailSign(t), to: t.to && t.to.kind, runs: classRuns(T).map((o) => [o.top, Math.round(o.back)]), lift: R && liftById(R.lid).type, run: R && trailById(R.runs[0][0][0]).name, name: t.name, where: classWhere(S) }; })()`);
  eq([r.sign, r.to], [0, 'base'], 'the new run is green and finishes in the base');
  eq(r.runs, [[0, 20]], 'the T-bar has one class run, a 20-unit walk back from where it finishes');
  eq([r.lift, r.run], ['tbar', r.name], 'Level 2 classes ride the T-bar and ski the green run');
  assert(r.where.includes(`then ${r.name}`), `the card names it (${r.where})`);

  // out on the snow: a Level 2 class rides the T-bar, skis down, walks back over the base and goes again
  await g.ev(`(() => { state.day = 40; openDay(); for (const S of world.buildings.filter((o) => o.type === 'school')) S.instr = 12; })()`);
  const seen = new Set(); let laps = 0;
  for (let t = 540; t <= 700; t += 5) {
    const s = await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < ${t} && n < 90000) { simStep(1.5); n++; }
      const T = world.lifts.find((L) => L.type === 'tbar');
      return classes.filter((c) => c.lv === 2).map((c) => [c.lid === T.id, c.st, c.leg && c.leg.k, c.laps]); })()`);
    for (const [onT, st, k, n] of s) if (onT) { seen.add(k && st === 'go' ? `${st}:${k}` : st); laps = Math.max(laps, n); }
  }
  assert(laps >= 1 && seen.has('go:ski') && (seen.has('ride') || seen.has('line')), `a Level 2 class skied a lap from the T-bar (${[...seen]}, ${laps} laps)`);
  eq(g.errors, [], 'no errors on the snow');

  // with the T-bar gone, the card says why there's no Level 2
  const why = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), T = world.lifts.find((L) => L.type === 'tbar'); T.open = false; state.phase = 'closed'; routeAt = -1;
    const w = classWhere(S).split('<br>')[1]; T.open = true; return w; })()`);
  assert(/Level 2.*none yet\. (The way down from .* takes .*, a blue run|It needs a chairlift or T-bar)/.test(why), `Level 2 explains what's missing (${why})`);

  // Easy Street: a run from one lift's top that passes beside another lift's top and finishes there gets no link
  // from that top back onto its own last stretch
  const link = await g.ev(`(() => {
    const A = world.lifts[0], i = evalLift({ x: 32, z: 56 }, { x: 22, z: -4 }, 'double'); if (i.problems.length) return 'lift: ' + i.problems.join('|');
    commitLift(i, 'double'); computeNetwork();
    const M = world.lifts.at(-1), pts = [[A.b.x + 2, A.b.z + 2], [15, -1], [M.b.x - 0.5, M.b.z + 1], [M.b.x + 4, M.b.z + 2.5]].map(([x, z]) => ({ x, z, y: heightAt(x, z) }));
    const t = evalTrail(pts, 'medium'); if (t.an.problems.length) return 'trail: ' + t.an.problems.join('|');
    commitTrail(t, pts, 'medium'); computeNetwork();
    const T = realTrails().at(-1);
    return { to: T.to && T.to.kind, top: T.to && T.to.obj === M, links: world.trails.filter((o) => o.link && o.pid === T.id && o.lid === M.id).length }; })()`);
  eq(link, { to: 'top', top: true, links: 0 }, 'no link from the top a run finishes at back onto that run');
}
