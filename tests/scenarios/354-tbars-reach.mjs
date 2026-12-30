// 4.91.3 T-bars and platters stretch down to their riders where the ground dips under the cable (forum thread 57); empty ones
// are reeled in and stay off the snow.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn');
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const all = await g.ev(`(() => { const L = world.lifts[0], out = {}, m = new THREE.Matrix4();
    for (const type of ['tbar', 'platter', 'quad']) { L.type = type; rebuildLift(L);
      const look = (on) => { L.riders = Array.from({ length: L.chairCount }, () => (on ? [0] : [])); const v = []; for (let k = 0; k < 6; k++) { L.phase += 0.37; placeChairs(L); packChairs(L, false); for (let i = 0; i < L.chairCount; i++) { L.chairs.getMatrixAt(i, m); const e = m.elements; v.push({ s: e[5], bar: e[13] - e[5] * (DRAG_LEN[type] || 0) - heightAt(e[12], e[14]) }); } } return { lo: Math.min(...v.map((q) => q.bar)), hi: Math.max(...v.map((q) => q.bar)), s0: Math.min(...v.map((q) => q.s)), s1: Math.max(...v.map((q) => q.s)) }; };
      out[type] = { on: look(true), off: look(false) }; }
    L.riders = Array.from({ length: L.chairCount }, () => []); return out; })()`);
  for (const k of ['tbar', 'platter']) {
    const { on, off } = all[k];
    assert(on.lo > 0.1 && on.hi < 0.36 && on.s1 > 1.05, `${k}: at its riders' hips all the way (${JSON.stringify(on)})`);
    assert(off.lo > 0.1 && off.s1 <= 1.001, `${k}: empty ones are reeled in, off the snow (${JSON.stringify(off)})`);
  }
  eq([all.quad.on.s0, all.quad.on.s1], [1, 1], 'chairs keep their shape');
  eq(g.errors, [], 'no errors');
  await g.page.close();
}
