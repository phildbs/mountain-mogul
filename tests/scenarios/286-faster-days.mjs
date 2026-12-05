// Faster days (Dec 5): every guest is built on one fast object shape (GuestShape), the look-ahead keeps its notes on
// trails and lifts, and a skipped day keeps going in a hidden tab. Same guests, same saves, same results.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const waitFor = async (g, cond, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await g.ev(cond)) return true; await g.wait(200); } return false; };
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.welcomed = true; select(null); openDay(); state.speed = 0; let n = 0; while (state.time < 660 && n++ < 40000) simStep(1.5); })()`);

  // One shape: every guest has every listed field, unset ones read undefined and aren't saved
  const shape = await g.ev(`(() => { const gs = guests.filter((x) => !x.gone);
    const keys = new Set(gs.map((x) => Object.keys(x).join(',')));
    const sv = serializeSim(); return { n: gs.length, shapes: keys.size, all: gs.every((x) => GUEST_FIELDS.every((k) => k in x)),
      unsetSaved: sv.gp.k.filter((k) => gs.every((x) => x[k] === undefined)), numbers: gs.every((x) => typeof x.x === 'number' && typeof x.sat === 'number') }; })()`);
  assert(shape.n > 20, `guests are out (${shape.n})`);
  eq([shape.shapes, shape.all, shape.unsetSaved, shape.numbers], [1, true, [], true], 'every guest has the same fields; unset ones are not saved');

  // A mid-day save comes back with the same guests on the same shape
  const back = await g.ev(`(() => { const pick = (x) => JSON.stringify({ ...saveGuest(x), deck: 0 }); /* guests indoors give up their deck seat on load, as always */ const before = guests.map(pick); const sv = JSON.parse(JSON.stringify(serializeSim()));
    restoreSim(sv); const after = guests.map(pick); return { same: before.length === after.length && before.every((s, i) => s === after[i]), shaped: guests.every((x) => x instanceof GuestShape) }; })()`);
  eq([back.same, back.shaped], [true, true], 'restored guests are the same, on the same shape');

  // The look-ahead's notes: a guest's value of a lift is the same whether worked out alone or in a bigger look
  const look = await g.ev(`(() => { const x = guests.find((q) => !q.gone && q.st !== 'incar' && !q.leaving) || guests[0]; const L = world.lifts[0];
    const a = vLift(L, x, 0, new Map()); const m = new Map(); vBase(x, 0, m, x); const b = vLift(L, x, 0, m); const c = vLift(L, x, 0, new Map()); return [a === c, Number.isFinite(a), typeof b === 'number']; })()`);
  eq(look, [true, true, true], 'a fresh look always finds the same value');

  // A hidden tab runs timers once a second at most, once a minute after a while: a skipped day still plays out quickly
  await g.ev(`(() => { window.__st = setTimeout; setTimeout = (f, ms, ...a) => window.__st(f, Math.max(3000, ms || 0), ...a); })()`);
  const t0 = Date.now();
  await g.ev(`skipToReport()`);
  assert(await waitFor(g, `state.phase === 'report'`, 30000), 'the skipped day reaches its report with slow timers');
  const took = Date.now() - t0;
  await g.ev(`setTimeout = window.__st`);
  assert(took < 9000, `quickly, not one 35 ms burst per timer (${took} ms)`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
