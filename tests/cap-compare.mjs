// How a full day runs at different guest caps, on one big resort (26 lifts, 110 trails), with the same random numbers.
// The caps are put into the page as it's served, so index.html isn't edited.
// SAVE=/tmp/big.json CAPS=6500,8000,10000 RUNS=3 SLOW=1,4 NIGHT=0 LIMIT=0 node cap-compare.mjs
// SLOW is how many times slower the processor is made (4 is roughly a mid-range phone); LIMIT is the player's Daily guest limit.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { startServer, launch, openGame } from './harness.mjs';
import { bigBuild } from './big-resort.mjs';
const E = process.env, list = (v) => v.split(',').map(Number), SAVE = E.SAVE;
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const line = 'const DAY_G = 6500, MAX_G = 8000, MAX_CARS = 3840;';
if (!src.includes(line)) throw new Error('the cap line changed: update cap-compare.mjs');
const NIGHT = +(E.NIGHT || 0), LIMIT = +(E.LIMIT || 0);
const browser = await launch();
const seed = `(() => { let s = 7; Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })()`;
const day = `(() => {
  for (let k = 0; k < NV * NV; k++) NS[k] = 60;
  state.day = 60; state.cash = 1e9; state.reputation = 1.4; refreshSnowState(todayWx());
  const s0 = stalls.slice(); while (stalls.length < MAX_CARS) stalls.push({ ...s0[stalls.length % s0.length], car: null }); // room for every car
  const P = opsState().plans; for (const k in P) if (k !== 'summer') { P[k].cap = ${LIMIT}; P[k].night = ${NIGHT}; }
  if (${NIGHT}) { for (const t of world.trails) t.lit = true; computeNetwork(); }
  const real = demandForDay; demandForDay = (...a) => { real(...a); dayWant = MAX_G * AGENT * 3; return MAX_G * AGENT; }; openDay(); demandForDay = real; state.speed = 0;
  let n = 0, peak = 0, peakAt = 0, busy = null; const steps = [], t0 = performance.now(); let side = 0;
  while (state.phase === 'open' && n++ < 200000) {
    const a = performance.now(); simStep(1.5); steps.push([performance.now() - a, state.time]);
    if (n % 20 === 0) { const b = performance.now(); let on = 0; for (const g of guests) if (g.st !== 'incar' && !g.gone) on++; if (on > peak) { peak = on; peakAt = state.time; }
      if (!busy && state.time >= 750) { // half past noon: the save, and placing every figure in view
        const c = performance.now(), sv = saveData(true), text = JSON.stringify(sv), d = performance.now();
        const ok = storeSet('capbench', text, sv), e = performance.now(); let kept = 0; for (const k of ['capbench', simKeyOf('capbench')]) { kept += (localStorage.getItem(k) || '').length; localStorage.removeItem(k); }
        const q = squeeze(text).length;
        cam.viewH = 55; updateCamera(); const f = performance.now(); for (let i = 0; i < 10; i++) drawPeople(); const h = performance.now();
        busy = { on, saveMB: +(text.length / 1048576).toFixed(2), keptMB: +(kept / 1048576).toFixed(2), squeezedMB: +(q / 1048576).toFixed(2), stored: ok, simKept: !!sv.sim, saveMs: Math.round(d - c), storeMs: Math.round(e - d), drawMs: +((h - f) / 10).toFixed(1) }; }
      side += performance.now() - b; }
  }
  const ms = performance.now() - t0 - side, r = state.lastReport, mid = steps.filter((x) => x[1] > 660 && x[1] < 840).map((x) => x[0]).sort((a, b) => a - b), all = steps.map((x) => x[0]).sort((a, b) => a - b);
  return { cap: MAX_G, guests: r.guests, nightGuests: today?.night?.guests ?? r.night?.guests, sat: r.sat, away: r.turnedAway, leftLines: r.leftLines, peak, peakAt: Math.round(peakAt), daySecs: +(ms / 1000).toFixed(1), busyMean: +(mid.reduce((a, b) => a + b, 0) / mid.length).toFixed(2), busyP95: +mid[Math.floor(mid.length * 0.95)].toFixed(2), worst: Math.round(all.at(-1)), ...busy };
})()`;
const servers = {};
for (const cap of list(E.CAPS || '6500,8000,10000')) servers[cap] = await startServer({ source: src.replace(line, `const DAY_G = ${cap}, MAX_G = ${cap}, MAX_CARS = ${Math.round(cap * 0.48)};`) });
const open = async (cap) => { const g = await openGame(browser, servers[cap].url, { mountain: 'juniper' }); await g.click('#startBtn'); await g.wait(300); return g; };
if (!existsSync(SAVE)) { const g = await open(Object.keys(servers)[0]); console.log('built', JSON.stringify(await g.ev(bigBuild))); writeFileSync(SAVE, JSON.stringify(await g.ev('saveData(false)'))); await g.page.close(); }
const save = readFileSync(SAVE, 'utf8');
for (const slow of list(E.SLOW || '1')) for (let k = 0; k < +(E.RUNS || 1); k++) for (const cap of Object.keys(servers)) {
  const g = await open(cap);
  g.page.setDefaultTimeout(0);
  await g.ev(`applySave(${save}); afterLoad()`);
  if (slow > 1) await (await g.page.context().newCDPSession(g.page)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  await g.ev(seed);
  console.log(JSON.stringify({ slow, night: NIGHT, limit: LIMIT, ...(await g.ev(day)) }), g.errors.length ? 'ERRORS ' + g.errors.slice(0, 3).join(' | ') : '');
  await g.page.close();
}
await browser.close(); process.exit(0);
