// 4.91.2 Chairlift towers are drawn taller (forum thread 55), so chairs clear the skiers below. Only the picture: ride
// length, chair count and tower count come from the line without the extra height, and crossing lifts keep their room.
// (Since 4.98 the drawn line is planned as a whole: scenario 365.)
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn');
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const all = await g.ev(`(() => { const L = world.lifts[0], was = L.type, out = {};
    for (const type of ['single', 'double', 'quad', 'hsq', 'six', 'eight', 'gondola', 'gon12', 'tbar']) { L.type = type; rebuildLift(L); const lay = L.lay; let len = 0, up = 9, low = 9;
      for (let i = 1; i < lay.sup.length; i++) len += Math.hypot((lay.sup[i].s - lay.sup[i - 1].s) * lay.hlen, lay.sup[i].y - lay.sup[i - 1].y);
      for (let k = 0; k <= 300; k++) { const s = k / 300, d = Math.min(s, 1 - s) * lay.hlen; if (d < 9) continue; const y = cableAt({ sup: lay.line }, s); up = Math.min(up, y - cableAt(lay, s)); low = Math.min(low, y - heightAt(L.a.x + lay.dx * s, L.a.z + lay.dz * s)); }
      out[type] = { up, low, len: Math.abs(L.upLen - len) }; }
    L.type = was; rebuildLift(L); return out; })()`);
  for (const [k, o] of Object.entries(all)) {
    assert(o.len < 1e-6, `${k}: the ride is as long as before (${JSON.stringify(o)})`);
    if (k === 'tbar') assert(Math.abs(o.up) < 0.05, `${k}: keeps its height (${o.up})`);
    else assert(o.low > 1.3, `${k}: well over the skiers (${JSON.stringify(o)})`);
  }
  // A lift built across it: the one underneath comes down to its old height there, and goes back up when the other is gone.
  const x = await g.ev(`(() => { const L = world.lifts[0], n = 80, out = {}, gap = (M) => { const c = lineNeighbors(L).near.find((c) => c.o === M); return cableAt({ sup: M.lay.line }, c.u) - cableAt({ sup: L.lay.line }, c.s); };
    state.cash = 1e9; const mid = midAt(L.a, L.b, 0.5), h = L.lay.hlen, px = -L.lay.dz / h, pz = L.lay.dx / h, high = JSON.stringify(L.lay.line.map((p) => p.y));
    for (const type of ['quad', 'gondola']) { let M = null;
      for (let r = 26; r >= 14 && !M; r -= 2) for (const k of [1, -1]) { const p = { x: mid.x + px * r * k, z: mid.z + pz * r * k }, q = { x: mid.x - px * r * k, z: mid.z - pz * r * k }; const i = evalLift(p, q, type); if (i && !i.problems.length) { commitLift(i, type); M = world.lifts[world.lifts.length - 1]; break; } }
      if (!M) { out[type] = null; continue; }
      const line = JSON.stringify(L.lay.line.map((p) => p.y)); out[type] = { gap: gap(M) };
      rebuildLift(L); out[type].same = line === JSON.stringify(L.lay.line.map((p) => p.y));
      world.lifts.splice(world.lifts.indexOf(M), 1); liftGroup.remove(M.group); rebuildLift(L); out[type].back = high === JSON.stringify(L.lay.line.map((p) => p.y)); }
    return out; })()`);
  for (const [type, min] of [['quad', 0.85], ['gondola', 1.2]]) assert(x[type] && x[type].gap >= min && x[type].same && x[type].back, `a ${type} crossing over has its room (${JSON.stringify(x)})`);
  eq(g.errors, [], 'no errors');
  await g.page.close();
}
