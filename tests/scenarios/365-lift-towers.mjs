// 4.98 Lift towers (feedback, Dec 28: "clipping, or too high or small towers where you don't need them"). How a line is
// drawn: no stub towers outside the stations, none crowded, chairs clear of the snow at both ends of the seat, and lifts
// that cross keep their room whichever is drawn first. Only the picture: the ride and its layout stay as they were.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn');
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const all = await g.ev(`(() => { const L = world.lifts[0], out = {};
    const look = (L) => { const lay = L.lay, h = lay.hlen, line = lay.line, px = -lay.dz / h, pz = lay.dx / h, w = liftOff(L.type) + (seatLift(L.type) ? chairHalf(L.type) : 0.25), drop = seatLift(L.type) ? 0.49 : 0.82;
      const tw = line.filter((p) => !p.term && !p.bare).map((p) => ({ d: p.s * h, h: p.y - heightAt(L.a.x + lay.dx * p.s, L.a.z + lay.dz * p.s) })); let low = 9, near = 99;
      for (let k = 0; k <= 400; k++) { const s = k / 400; if (Math.min(s, 1 - s) * h < 5) continue; for (const o of [-w, 0, w]) low = Math.min(low, cableAt({ sup: line }, s) - drop - heightAt(L.a.x + lay.dx * s + px * o, L.a.z + lay.dz * s + pz * o)); }
      for (let k = 1; k < tw.length; k++) near = Math.min(near, tw[k].d - tw[k - 1].d);
      let len = 0; for (let i = 1; i < lay.sup.length; i++) len += Math.hypot((lay.sup[i].s - lay.sup[i - 1].s) * h, lay.sup[i].y - lay.sup[i - 1].y);
      return { n: tw.length, short: Math.min(...tw.map((t) => t.h)), tall: Math.max(...tw.map((t) => t.h)), near, low, ride: Math.abs(L.upLen - len) }; };
    for (const type of ['single', 'double', 'triple', 'quad', 'hsq', 'six', 'eight', 'gondola', 'gon12']) { L.type = type; rebuildLift(L); out[type] = look(L); }
    // lines all over the hill, on ground of every kind
    L.type = 'six'; const worst = { short: 9, near: 99, low: 9, tall: 0, n: 0 };
    for (let x = -60; x <= 60; x += 15) for (const [z0, z1] of [[50, -5], [20, -50], [40, 5]]) for (const dx of [-12, 0, 12]) { const M = { a: { x, z: z0 }, b: { x: x + dx, z: z1 }, type: 'six', color: 0xd8502a };
      if (heightAt(M.b.x, M.b.z) - heightAt(M.a.x, M.a.z) < 1) continue; M.lay = liftLayout(M.a, M.b, M.type); drawnLine(M, M.lay); const r = look({ ...M, upLen: 0 });
      worst.n++; worst.short = Math.min(worst.short, r.short); worst.near = Math.min(worst.near, r.near); worst.low = Math.min(worst.low, r.low); worst.tall = Math.max(worst.tall, r.tall); }
    out.worst = worst; L.type = 'double'; rebuildLift(L); return out; })()`);
  const { worst, ...kinds } = all;
  for (const [k, o] of Object.entries(kinds)) assert(o.short > 1.14 && o.tall < 4.2 && o.near > 2.5 && o.low > 0.2 && o.ride < 1e-6, `${k}: sensible towers, clear of the snow (${JSON.stringify(o)})`);
  assert(worst.n > 30 && worst.short > 1.14 && worst.near > 2 && worst.low > 0, `sensible towers wherever a lift runs (${JSON.stringify(worst)})`);
  // Two lifts across the first, one over the other: the same picture whichever is drawn last, with room at each crossing.
  const x = await g.ev(`(() => { const L = world.lifts[0], mid = midAt(L.a, L.b, 0.5), h = L.lay.hlen, px = -L.lay.dz / h, pz = L.lay.dx / h; state.cash = 1e9;
    for (const type of ['quad', 'gondola']) go: for (let r = 26; r >= 14; r -= 2) for (const k of [1, -1]) for (const t of [0, 5, -5, 9]) { const o = { x: mid.x + L.lay.dx / h * t, z: mid.z + L.lay.dz / h * t }, i = evalLift({ x: o.x + px * r * k, z: o.z + pz * r * k }, { x: o.x - px * r * k, z: o.z - pz * r * k }, type); if (!i.problems.length) { commitLift(i, type); break go; } }
    const snap = () => JSON.stringify(world.lifts.map((L) => L.lay.line.map((p) => [p.s, +p.y.toFixed(6)]))), one = snap();
    const gaps = world.lifts.flatMap((L) => lineNeighbors(L).near.map((c) => Math.abs(cableAt({ sup: c.o.lay.line }, c.u) - cableAt({ sup: L.lay.line }, c.s))));
    const same = world.lifts.map((L) => { rebuildLift(L); return snap() === one; });
    const M = world.lifts[0]; setLiftColor(M, LIFT_COLORS.find((c) => c !== M.color)); let painted = false; M.group.traverse((o) => { if (o.material === accentMat(M.color)) painted = true; });
    return { n: world.lifts.length, gaps, same, painted }; })()`);
  assert(x.n >= 2 && x.gaps.length && Math.min(...x.gaps) > 0.84, `crossing lifts keep their room (${JSON.stringify(x)})`);
  assert(x.same.every(Boolean), `the same whichever is drawn last (${JSON.stringify(x)})`);
  eq(x.painted, true, 'the pads take the lift’s color');
  eq(g.errors, [], 'no errors');
  await g.page.close();
}
