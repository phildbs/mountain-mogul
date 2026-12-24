// Opening hours: plays each old save's next day with no hours, then with random hours on most lifts and trails, on the
// same dice, and compares who got stuck. node hours-probe.mjs <rounds> <files from the mountains table, [{ save }]>
// Like save-probe.mjs: the files stay out of the repo and nothing is written to the database.
import { readFileSync } from 'fs';
import { startServer, launch, openGame } from './harness.mjs';
const rounds = +process.argv[2] || 2, files = process.argv.slice(3);
const srv = await startServer(), browser = await launch(), tot = {};
for (const f of files) {
  const sv = JSON.parse(readFileSync(f))[0].save;
  const g = await openGame(browser, srv.url);
  await g.ev(`(() => { ${sv.map ? `keepMapDoc(${JSON.stringify(sv.map)}, true);` : ''} sessionStorage.setItem(BOOT_KEY, JSON.stringify({ mt: ${JSON.stringify(sv.mt)} })); location.reload(); })()`).catch(() => {});
  await g.reloaded(); await g.click('#startBtn').catch(() => {}); await g.page.evaluate((x) => { window.__fx = x; }, sv);
  for (let k = 0; k <= rounds; k++) {
    const r = await g.ev(`(() => { let s = ${k} * 7919 + 11; const R0 = Math.random; Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
      try { applySave(JSON.parse(JSON.stringify(__fx))); let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5); if (state.phase === 'report') nextDay(); if (state.phase !== 'closed') return { skip: state.phase };
        for (const L of world.lifts) L.windHold = false; const w = todayWx(); w.wind = w.windPm = 5; setWindHolds(5);
        const P = opsState().plans[planFor(state.day)]; P.hrs = {};
        if (${k}) for (const o of [...world.lifts.filter((L) => !isVillage(L)), ...realTrails(), ...world.areas.filter(isGlade)]) if (Math.random() < 0.7) { const a = Math.random() < 0.4 ? 510 + 30 * Math.floor(Math.random() * 8) : 0, b = Math.random() < 0.6 ? Math.max(a + 60, 660 + 30 * Math.floor(Math.random() * 9)) : 0; if (a || b) P.hrs[o.id] = [a, b]; }
        openDay(); if (state.phase !== 'open') return { skip: 'would not open' };
        n = 0; let T = null, bad = 0; const last = new Map();
        while (state.phase === 'open' && n++ < 90000) { simStep(1.5); T = today; if (n % 40 === 0) for (const x of guests) if (!x.gone && !(Number.isFinite(x.x) && Number.isFinite(x.z))) bad++; if (state.time > dayHardEnd() - 2) T.still = guests.filter((x) => !x.gone && x.st !== 'incar').length; }
        return { hrs: Object.keys(P.hrs).length, guests: T.guests, stranded: T.complaints.stranded, swept: T.swept || 0, refunded: T.refunded, still: T.still || 0, end: Math.round(state.time), sat: Math.round(T.satSum / Math.max(1, T.satN)), n: T.satN, bad, power: Math.round(T.exp.lifts), noWay: Object.values(T.noWayDown || {}).reduce((a, b) => a + b, 0) }; } finally { Math.random = R0; } })()`);
    console.log(f.split('/').pop(), sv.world.lifts.length, k ? 'hours' : 'none ', JSON.stringify(r));
    if (!r.skip) { const t = tot[k ? 'hours' : 'none'] ||= { days: 0, guests: 0, stranded: 0, still: 0, refunded: 0, bad: 0 }; t.days++; for (const q of ['guests', 'stranded', 'still', 'refunded', 'bad']) t[q] += r[q]; }
  }
  if (g.errors.length) console.log('ERRORS', g.errors.slice(0, 3));
  await g.page.close();
}
console.log(JSON.stringify(tot)); await browser.close(); srv.close();
