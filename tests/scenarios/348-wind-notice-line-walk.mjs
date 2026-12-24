// 4.89.0 (Phil, Dec 24). Two chairs were on wind hold all day and it looked as if guests had given up on them: a notice
// now stays up while wind stops a lift. And guests go into a fenced lift line under its sign and along the lanes.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);

  // wind: what stops each lift is what its card says, and the notice comes and goes with it
  eq(await g.ev(`(() => { const L = world.lifts[0], n = windLimit(L); return [windHoldAt(L, n), windHoldAt(L, n + 1)]; })()`), [false, true], 'the limit is the limit');
  const note = `(() => { refreshTimebar(true); const el = $('windNote'); return el.hidden ? '' : el.innerText.replace(/\\s+/g, ' ').trim(); })()`;
  await g.ev(`(() => { const w = todayWx(); w.type = 'sunny'; w.wind = w.windPm = 10; openDay(); state.speed = 0; })()`);
  eq(await g.ev(note), '', 'nothing on a calm day');
  await g.ev(`(() => { const w = todayWx(); w.wind = 66; w.windPm = 65; setWindHolds(66); })()`);
  const said = await g.ev(note);
  assert(/^Wind hold: .+ is stopped by 66 mph winds\. It may ease by noon\./.test(said), said);
  await g.click('#windNote [data-w=see]');
  assert(await g.ev(`selected.kind === 'lift' && /On wind hold/.test($('sheet').innerText) && /stops in wind over/i.test($('sheet').innerText)`), 'it opens the lift, which says why');
  await g.ev(`(() => { while (!today.pmDone) simStep(1.5); })()`);
  assert(/65 mph winds\. ✕$/.test(await g.ev(note)), 'after noon, the afternoon’s wind');
  await g.click('#windNote [data-w=x]'); eq(await g.ev(note), '', 'closed');
  await g.ev(`setWindHolds(10)`); eq(await g.ev(note), '', 'and gone when it drops');

  // lines: nobody walks through the barrier, everyone ends up in their place, and moving up never jumps
  for (const [type, ang, shape] of [['quad', 0.3, 'lanes'], ['six', 1.57, 'lanes'], ['double', 2.8, 'straight'], ['gondola', 0, 'straight']]) {
    const r = await g.ev(`(() => { const L = world.lifts[0]; for (const q of L.queue) q.L = null; L.type = '${type}'; L.line = { ang: ${ang}, shape: '${shape}', fence: 'rope', col: LIFT_COLORS[0] }; rebuildLift(L); computeNetwork();
      const P = L.pen, out = { through: 0, n: 0, jump: 0, place: 0, sign: 0 }, inside = (q) => { const [o, a] = penLocal(P, q); return [o, a, o > 0.05 && o < P.len - 0.05 && Math.abs(a) < P.hw]; };
      for (let k = 0; k < 90; k++) for (const far of [2, 9]) { const t = k * 0.7, s = queueSlot(L, k), h = { x: L.a.x + Math.cos(t) * far, z: L.a.z + Math.sin(t) * far, tx: s.x, tz: s.z, L, st: 'walk', then: { k: 'queue', lid: L.id }, onSkis: true };
        const D = Math.hypot(s.x - h.x, s.z - h.z), x0 = h.x, z0 = h.z; if (inside(h)[2]) continue; let was = inside(guestPos(h));
        for (let i = 1; i <= 400; i++) { h.x = x0 + (s.x - x0) * i / 400; h.z = z0 + (s.z - z0) * i / 400; const p = guestPos(h), now = inside(p); if (now[2] !== was[2]) { out.n++; if (Math.min(was[0], now[0]) < P.len - 0.5) out.through++; else out.sign++; } was = now; }
        const end = guestPos(h); out.place = Math.max(out.place, distXZ(end, s)); h.st = 'queue'; out.jump = Math.max(out.jump, distXZ(guestPos(h), end));
        if (k) { const t2 = queueSlot(L, Math.max(0, k - P.w)); h.tx = t2.x; h.tz = t2.z; out.jump = Math.max(out.jump, distXZ(guestPos(h), s)); const x1 = h.x, z1 = h.z; let prev = guestPos(h); for (let i = 1; i <= 20; i++) { h.x = x1 + (h.tx - x1) * i / 20; h.z = z1 + (h.tz - z1) * i / 20; const p = guestPos(h); out.jump = Math.max(out.jump, distXZ(p, prev) - 0.12); prev = p; } out.place = Math.max(out.place, distXZ(prev, t2)); } }
      return out; })()`);
    console.log('   ', type, shape, JSON.stringify(r));
    assert(r.through === 0 && r.sign >= 48, `${type}: in under the sign, never through the rope`);
    assert(r.place < 0.02 && r.jump < 0.05, `${type}: into their place, with no jumps`);
  }
  // it's only the picture: a day drawn and a day not drawn come out the same
  await g.ev(`(() => { const L = world.lifts[0]; L.type = 'quad'; rebuildLift(L); computeNetwork(); })()`);
  eq(await g.ev(`(() => { const L = world.lifts[0], q = guests.find((x) => !x.gone) || {}; const h = { x: L.a.x + 5, z: L.a.z, tx: L.a.x, tz: L.a.z, L, st: 'walk', then: { k: 'queue', lid: L.id } }, a = JSON.stringify([h.x, h.z, h.tx, h.tz]); guestPos(h); return JSON.stringify([h.x, h.z, h.tx, h.tz]) === a; })()`), true, 'drawing them moves nobody');
  eq(g.errors, [], 'no errors');
  await g.page.close();
  const d = await openGame(browser, url, { query: '?liftDemo=1' });
  await d.click('#liftDemo [data-d=wind]'); eq(await d.ev(`[$('windNote').hidden, world.lifts[0].windHold]`), [false, true], 'the preview can show a windy day');
  await d.click('#liftDemo [data-d=wind]'); eq(await d.ev(`[$('windNote').hidden, world.lifts[0].windHold]`), [true, false], 'and a calm one');
  eq(d.errors, [], 'no errors in it'); await d.page.close();
}
