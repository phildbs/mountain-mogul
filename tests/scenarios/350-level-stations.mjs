// 4.90.1 Cables run level into chairlift and gondola stations (forum thread 49), over a breakover tower outside. Only the
// picture: ride length, chair count and tower count come from the line without the bends.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn');
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const all = await g.ev(`(() => { const L = world.lifts[0], was = L.type, out = {};
    for (const type of ['single', 'double', 'quad', 'hsq', 'six', 'eight', 'gondola', 'gon12', 'tbar']) { L.type = type; rebuildLift(L); const lay = L.lay, len = (sup) => { let t = 0; for (let i = 1; i < sup.length; i++) t += Math.hypot((sup[i].s - sup[i - 1].s) * lay.hlen, sup[i].y - sup[i - 1].y); return t; };
      let low = 0; for (let k = 0; k <= 300; k++) { const s = k / 300, y = heightAt(L.a.x + lay.dx * s, L.a.z + lay.dz * s), now = cableAt({ sup: lay.line }, s) - y; if (now < Math.min(cableAt(lay, s) - y, isGon(type) ? 1.3 : 0.5) - 0.05) low++; }
      const p = new THREE.Vector3(); liftPoint(L, L.upLen - Math.min(0.5, lay.flat[1]), p);
      out[type] = { bent: lay.line !== lay.sup, kept: lay.line.every((p) => lay.sup.includes(p)), flat: lay.flat, was: lineRise(lay, true), now: lineRise({ sup: lay.line, hlen: lay.hlen }, true), low, len: Math.abs(L.upLen - len(lay.sup)), cum: L.upCum.every((v, i) => !i || v > L.upCum[i - 1]) && L.downCum.every((v, i) => !i || v > L.downCum[i - 1]), level: Math.abs(p.y - L.upPath[L.upPath.length - 1].y) }; }
    L.type = was; rebuildLift(L); return out; })()`);
  for (const [k, o] of Object.entries(all)) {
    assert(o.low === 0 && o.len < 1e-6 && o.cum, `${k}: clears the snow, and the ride is as long as before (${JSON.stringify(o)})`);
    if (k === 'tbar') assert(o.kept && !o.flat[0] && !o.flat[1], 'a T-bar keeps its line, less any tower crowding the next');
    else assert(o.was < -0.08 && o.flat[1] >= 1.2 && Math.abs(o.now) < 0.01 && o.level < 0.01, `${k}: comes in level at the top (${JSON.stringify(o)})`);
  }
  // a mid-station is as far along the ride as on the line without the bends
  const mid = await g.ev(`(() => { const L = world.lifts[0], was = L.type; L.type = 'gondola'; rebuildLift(L); const ok = [0.5, 0.4, 0.6].some((s) => addMid(L, s)); if (!ok) return null;
    const p = liftPoint(L, L.midP, new THREE.Vector3()), q = midAt(L.a, L.b, L.mid.s); const r = Math.abs(distXZ(p, q) - L.off); L.type = was; return r; })()`);
  assert(mid !== null && mid < 0.01, `guests get off at the mid-station (${mid})`);
  eq(g.errors, [], 'no errors');
  await g.page.close();
}
