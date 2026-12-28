// One-off: how far guests walk in a day on a ridge with two or three bases and no village gondola. Give it an older
// index.html to compare: node walk-probe.mjs [old.html] [seeds]
import { startServer, launch, openGame, SETUPS } from './harness.mjs';
import { readFileSync } from 'node:fs';
import { ridgeBuild } from './ridge-resort.mjs';
const old = process.argv[2] && readFileSync(process.argv[2], 'utf8'), seeds = +(process.argv[3] || 2), browser = await launch();
for (const source of [old, undefined].slice(old ? 0 : 1)) {
  const server = await startServer({ source });
  for (const back of [true, false]) for (let k = 1; k <= seeds; k++) {
    const g = await openGame(browser, server.url, { mountain: 'ridgeback' });
    await g.click('#startBtn'); await g.wait(300);
    const b = await g.ev(ridgeBuild({ back })); await g.ev(SETUPS.midwinter);
    const r = await g.ev(`(() => { let s = ${k * 7919}; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      openDay(); const W = new Map(), done = []; let n = 0; const t0 = performance.now();
      while (state.phase === 'open' && n++ < 90000) { simStep(1.5);
        for (const g of guests) { const on = g.st === 'walk' || g.st === 'glide', j = W.get(g.id); if (on) { const y = trueY(g.x, g.z); if (!j) W.set(g.id, { d: 0, t: state.time, x: g.x, z: g.z, y0: y, hi: y, lv: !!g.leaving }); else { j.d += Math.hypot(g.x - j.x, g.z - j.z); j.x = g.x; j.z = g.z; j.hi = Math.max(j.hi, y); j.e = state.time; } } else if (j) { W.delete(g.id); done.push(j); } } }
      for (const j of W.values()) done.push(j);
      const ms = Math.round(performance.now() - t0), long = done.filter((j) => j.d > 60), R = state.lastReport;
      return { guests: R.guests, runs: Math.round(Object.values(today.trailRuns).reduce((a, b) => a + b, 0) / R.guests * 10) / 10, sat: Math.round(R.sat ?? R.satisfaction ?? today.satSum / today.satN), long: long.length, longHome: long.filter((j) => j.lv).length, longest: Math.round(Math.max(0, ...done.map((j) => j.d)) * 32.81), over10: done.filter((j) => j.hi - j.y0 > 10).length,
        stranded: R.complaints.stranded, crossings: R.bases && R.bases.crossings, skiOver: today.skiOver || 0, waits: Math.round((today.waitSum / today.waitN) * 10) / 10, rides: Object.values(R.liftRides), end: Math.round(state.time), ms }; })()`);
    console.log(source ? 'before' : 'after ', back ? '3 bases' : '2 bases', k, JSON.stringify(r), g.errors.length ? g.errors : ''); if (k === 1) console.log('  ', JSON.stringify(b));
    await g.page.close();
  }
  server.close();
}
await browser.close();
