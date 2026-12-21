// Building on a big resort (Dec 21, 2026): only the trails a change could touch are drawn again, and they come out
// exactly as if every trail had been. A mid-day save too big for the browser goes in as two pieces and comes back whole.
// Zoomed out, with no guests drawn, none are sent to the graphics chip.
import { openGame, assert, eq, SETUPS } from '../harness.mjs';
import { bigBuild } from '../big-resort.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(bigBuild);
  const trails = await g.ev(`(() => {
    const shot = () => { const out = {}; for (const t of realTrails()) { let h = 0; for (const k of ['position', 'uv', 'color']) for (const v of t.mesh.geometry.attributes[k].array) h = (Math.imul(h, 31) + Math.round(v * 1e4)) | 0;
      out[t.id] = [h, (t.fx || []).length, t.bridgeGroup ? t.bridgeGroup.children.length : 0].join(); } return out; };
    const drawn = [], bad = []; let n = 0; const real = refreshTrailMesh; refreshTrailMesh = (t, i) => { if (!t.virtual) n++; return real(t, i); };
    const check = (what, f) => { n = 0; f(); drawn.push([what, n]); const a = shot(); refreshTrailMeshes(true); const b = shot(); for (const id in b) if (a[id] !== b[id]) bad.push(what + ' ' + id); };
    refreshTrailMeshes(true);
    check('nothing', () => computeNetwork());
    let e = null, at = null; for (let x = -60; x < 60 && !e; x += 4) for (let z = -60; z < 60 && !e; z += 4) { const q = evalBuilding('truck', x, z, 0); if (!q.problems.length) { e = q; at = [x, z]; } }
    check('building', () => commitBuilding(e, 'truck', at[0], at[1], 0));
    const mid = realTrails()[20], p = mid.samples[mid.samples.length >> 1];
    check('ground', () => { const r = levelRect({ x0: p.x - 3, x1: p.x + 3, z0: p.z - 3, z1: p.z + 3 }, trueY(p.x, p.z) + 0.6, 2.5, false); gradeAndRefresh(r); });
    check('a trail out', () => { removeTrail(realTrails()[30]); computeNetwork(); });
    const T = realTrails()[10], pts = T.pts.map((q) => ({ x: q.x + 4, z: q.z + 2 })), i = evalTrail(pts, 'wide', false, false);
    check('a trail in', () => { commitTrail(i, pts, 'wide'); computeNetwork(); });
    check('a sign', () => { T.sign = (trailSign(T) + 1) % 4; computeNetwork(); });
    check('a lift out', () => { removeLift(world.lifts[5]); computeNetwork(); });
    refreshTrailMesh = real;
    return { drawn, bad, total: realTrails().length };
  })()`);
  eq(trails.bad, [], 'trails redrawn after a change match a full redraw');
  const of = Object.fromEntries(trails.drawn);
  eq(of.nothing, 0, 'no change: no trail drawn again');
  assert(of.building < trails.total && of.ground > 0 && of['a trail in'] > 0 && of['a sign'] > 0, `a change redraws the trails it touches (${JSON.stringify(trails)})`);

  // a busy day, saved with the browser's storage nearly full
  const day = await g.ev(`(() => { state.day = 41; openDay(); state.speed = 0; let k = 0; while (state.time < 600 && k++ < 90000) simStep(1.5);
    const full = JSON.stringify(saveData(true)).length, key = saveKey(); clearSave();
    let used = 0; for (let i = 0; i < localStorage.length; i++) { const q = localStorage.key(i); used += q.length + localStorage.getItem(q).length; }
    let pad = 5 * 1048576 - used - Math.round(full * 0.85); for (; pad > 0; pad -= 100000) try { localStorage.setItem('pad', 'x'.repeat(pad)); break; } catch (e) { /* a little less */ }
    saveNow();
    const raw = JSON.parse(localStorage.getItem(key)), sv = loadSave();
    return { full, pad, split: !!raw.simAt && !raw.sim && !!localStorage.getItem(simKeyOf(key)), guests: guests.length, time: state.time, back: !!sv.sim, same: JSON.stringify(sv.sim) === JSON.stringify(JSON.parse(JSON.stringify(serializeSim()))) }; })()`);
  assert(day.split, `the save went in as two pieces (${JSON.stringify(day)})`);
  assert(day.back && day.same, 'and reads back whole, the same');
  // a stale or broken day-piece is never used, and the resort still loads
  const odd = await g.ev(`(() => { const k = simKeyOf(saveKey()), was = localStorage.getItem(k), out = [];
    localStorage.setItem(k, '1' + was); out.push(loadSave().sim); localStorage.setItem(k, was.slice(0, -400)); const s = loadSave(); out.push(s.sim, s.world.lifts.length === world.lifts.length); localStorage.setItem(k, was); return out; })()`);
  eq(odd, [null, null, true], 'a stale or cut-off piece is left out');
  await g.page.reload(); await g.page.waitForFunction(() => { try { return window.__dbg && window.__dbg('world.lifts.length > 5 && guests.length > 0'); } catch (e) { return false; } }, null, { timeout: 60000 });
  eq(await g.ev(`[state.phase, guests.length, Math.round(state.time)]`), ['open', day.guests, Math.round(day.time)], 'a reload carries on with the day');
  // room again: saved in one, and the piece beside it goes
  eq(await g.ev(`(() => { localStorage.removeItem('pad'); saveNow(); return [!!JSON.parse(localStorage.getItem(saveKey())).sim, localStorage.getItem(simKeyOf(saveKey()))]; })()`), [true, null], 'with room, one piece again');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // what's sent to the graphics chip, zoomed out and close up
  const r = await openGame(browser, url, { render: true, width: 640, height: 480 });
  await r.click('#startBtn'); await r.wait(300); await r.ev(SETUPS.juniperStarter);
  const sent = await r.ev(`(() => { state.speed = 0; openDay(); state.speed = 0; let k = 0; while (state.time < 600 && k++ < 90000) simStep(1.5);
    const at = (v) => { cam.viewH = v; const p = guests.find((q) => q.st === 'queue' || q.st === 'ride' || q.st === 'walk') || world.lifts[0].a; cam.target.x = p.x || world.lifts[0].a.x; cam.target.z = p.z || world.lifts[0].a.z; updateCamera(); const m = figMeshes.jacket.instanceMatrix, was = m.version; drawPeople(); return [figMeshes.jacket.count, m.version - was]; };
    return { far: at(300), near: at(40) }; })()`);
  eq(sent.far, [0, 0], 'no guests drawn, none sent');
  assert(sent.near[0] > 0 && sent.near[1] > 0, `close up, they're drawn (${JSON.stringify(sent)})`);
  eq(r.errors, [], 'no page errors when drawn');
  return `redrawn of ${trails.total}: ${trails.drawn.map(([w, n]) => `${w} ${n}`).join(', ')}; ${Math.round(day.full / 1024)} KB day in two pieces`;
}
