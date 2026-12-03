// The night shift (Phil, Dec 3): while the day report is up the mountain stays dark and the groomers work tonight's plan
// as a time-lapse, each trail turning to corduroy as it's finished, then dawn. Watch it with the report out of the way,
// skip it, or turn it off. Overnight they wait where they finished and drive home as the next day opens. The report has
// a Grooming page: tonight's progress and what last night's groomers did.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; state.hired = 0; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 1);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); for (let i = 0; i < 3; i++) buyGroomer(B, 1); return; } } } })()`);
  const parked = await g.ev(`(() => { state.welcomed = true; select(null); drawGroomers(); return catGroup.children.map((m) => [m.position.x, m.position.z]); })()`);
  await g.ev(`(() => { openDay(); state.speed = 0; })()`);
  eq(await g.ev(SETUPS.finishDay), 'report', 'the day ends');

  const start = await g.ev(`(() => { const s = theNight(); return s && { k: nightK(), jobs: s.P.jobs.length, started: s.T <= s.t0 + 30, rate: s.rate >= NIGHT_RATE, long: (s.t1 - s.t0) / s.rate <= NIGHT_SECS + 1e-6,
    tab: !!document.querySelector('[data-rptab="groom"]'), watch: !$('rpWatch').hidden, line: document.querySelector('[data-nl]').textContent }; })()`);
  assert(start, 'a night shift starts with the report');
  eq([start.k, start.jobs, start.started, start.rate, start.long, start.tab, start.watch], [1, 2, true, true, true, true, true], 'dark, two trails to groom, at least NIGHT_RATE and a minute at most, with a Grooming page and a Watch button');
  assert(/Night shift · .*0 of 2 trails groomed so far/.test(start.line), 'the summary says how far it has got: ' + start.line);

  // Halfway: the groomers are out on the mountain with their lights on
  const mid = await g.ev(`(() => { const s = theNight(), j = s.P.jobs[0]; s.T = (j.arrive + j.end) / 2; drawGroomers();
    const out = catGroup.children.filter((m, i) => Math.hypot(m.position.x - ${JSON.stringify(parked)}[i][0], m.position.z - ${JSON.stringify(parked)}[i][1]) > 2).length;
    return { out, pools: catGroup.children.filter((m) => m.getObjectByName('pool').visible).length }; })()`);
  assert(mid.out >= 1 && mid.pools >= 1, `groomers out on the mountain, lights on: ${JSON.stringify(mid)}`);

  // Time-lapse to the end: every trail corduroy, the list ticked off, then dawn
  const end = await g.ev(`(() => { const s = theNight(); for (let i = 0; i < 2000 && s.T < s.t1; i++) stepNight(0.05);
    const dark = nightK(); for (let i = 0; i < 80; i++) stepNight(0.05); nightUi(true);
    return { done: s.P.done.size, cord: s.P.jobs.every((j) => trailLook(j.t) === CORD), dark, dawn: nightK(),
      line: document.querySelector('[data-nl]').textContent, ticks: [...document.querySelectorAll('[data-nlist] li.done')].length, skip: document.querySelector('[data-nightdo="skip"]').closest('[data-nightrun]').hidden }; })()`);
  eq([end.done, end.cord, end.dark > 0.9, end.dawn, end.ticks, end.skip], [2, true, true, 0, 2, true], 'both trails groomed and corduroy, dark until the work is done, then dawn; nothing left to skip');
  assert(/Night shift done\. .*2 of 2 trails/.test(end.line), 'the summary says it is done: ' + end.line);

  // Watching: the report steps aside for a bar, and comes back
  await g.click('#rpWatch');
  eq(await g.ev(`[$('report').hidden, $('nightBar').hidden, getComputedStyle($('hud')).display]`), [true, false, 'none'], 'watching: the report and the controls step aside for the bar');
  await g.click('#nbBack');
  eq(await g.ev(`[$('report').hidden, $('nightBar').hidden, document.body.classList.contains('nightwatch')]`), [false, true, false], 'back to the report');

  // Overnight: the groomers wait out on the mountain where they finished; the trails stay corduroy
  await g.click('#rpNext');
  const night = await g.ev(`(() => { drawGroomers(); const s = theNight();
    return { phase: state.phase, s: !!s, cord: s && s.P.jobs.every((j) => trailLook(j.t) === CORD), dark: duskK,
      out: catGroup.children.filter((m, i) => Math.hypot(m.position.x - ${JSON.stringify(parked)}[i][0], m.position.z - ${JSON.stringify(parked)}[i][1]) > 2).length }; })()`);
  eq([night.phase, night.s, night.cord, night.dark, night.out], ['closed', true, true, 0, 2], 'overnight in daylight: the two that worked wait where they finished, on corduroy');

  // Morning: they drive home along the trails as the day opens, and park
  const morn = await g.ev(`(() => { openDay(); state.speed = 0; const trips = morningRun ? [...morningRun.values()] : [];
    const T0 = state.time, j = trips[0], way = j && catAt({ jobs: [j] }, (j.leave + j.arrive) / 2), home = j && catAt({ jobs: [j] }, j.arrive + 1);
    return { n: trips.length, leave: trips.every((x) => x.leave === T0 && x.arrive > T0), way: !!way && !way.idle, home, gone: theNight() }; })()`);
  eq(morn, { n: 2, leave: true, way: true, home: null, gone: null }, 'both drive home from the first minute of the day and park');

  // The next report's Grooming page says what last night's groomers did, trail by trail
  eq(await g.ev(SETUPS.finishDay), 'report', 'the second day ends');
  const page = await g.ev(`(() => { const r = state.lastReport; return { names: r.groom && r.groom.names, html: groomPageHtml(r, true) }; })()`);
  eq(page.names && page.names.length, 2, 'the report keeps the names of the trails groomed last night');
  assert(/Last night/.test(page.html) && page.names.every((n) => page.html.includes(n)), 'an old report’s Grooming page says what was groomed');
  assert(!/data-nl/.test(page.html), 'and has no live night shift');

  // Turned off: the night jumps straight to morning, no darkness
  const off = await g.ev(`(() => { localStorage.setItem('mm.nightShift', '0'); nextDay(); openDay(); state.speed = 0;
    let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5); const s = theNight(); return s && [s.T === s.t1, nightK(), s.P.done.size]; })()`);
  eq(off, [true, 0, 2], 'turned off: straight to the end, trails groomed, no dark');
  eq(await g.ev(`(() => { localStorage.removeItem('mm.nightShift'); const s = theNight(); s.T = s.t0; s.dawn = 0; s.P.done.clear(); skipNight(); return [s.T === s.t1, s.P.done.size, nightK()]; })()`), [true, 2, 0], 'Skip to morning does the same');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
