// Speed for big resorts (Dec 3, from twelve of the largest public resorts): the base's walking search keeps only
// walkable squares and a number heap with the same order, so it finds the very same ways; guests due before opening
// come out over the first three minutes instead of all at once; zoomed in, guests off the screen aren't drawn (photos
// still show everyone).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  // 1. The walking search against the old one (whole-map arrays, a heap of pairs), for squares all over the base.
  const flood = await g.ev(`(() => {
    function oldFlood(m, goal) {
      const next = new Int32Array(NV * NV).fill(-1), dist = new Float64Array(NV * NV).fill(Infinity), heap = [[0, goal]];
      dist[goal] = 0; next[goal] = goal;
      const push = (e) => { heap.push(e); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let s = c; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === c) break; [heap[s], heap[c]] = [heap[c], heap[s]]; c = s; } } return top; };
      while (heap.length) {
        const [d, k] = pop(); if (d > dist[k]) continue;
        const i = k % NV, j = (k - i) / NV;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni > WN || nj > WN) continue;
          const n = nj * NV + ni; if (!m[n] || m[n] === BASE_BLOCK) continue;
          if (di && dj && (!m[j * NV + ni] || !m[nj * NV + i] || m[j * NV + ni] === BASE_BLOCK || m[nj * NV + i] === BASE_BLOCK)) continue;
          const nd = d + (di && dj ? 1.414 : 1) * (m[n] === 2 ? BASE_WOOD : 1); if (nd >= dist[n]) continue;
          dist[n] = nd; next[n] = k; push([nd, n]);
        }
      }
      return { next, dist };
    }
    const M = baseMask(), m = M.m, walk = []; for (let k = 0; k < m.length; k++) if (m[k] && m[k] !== BASE_BLOCK) walk.push(k);
    M.floods.clear(); let same = 0, diff = 0, goals = 0;
    for (let s = 0; s < walk.length; s += Math.max(1, Math.floor(walk.length / 12))) {
      goals++; const goal = walk[s], F = maskFlood(M, goal), O = oldFlood(m, goal);
      for (const k of walk) floodTo(M, F, k, Infinity); // a search goes only as far as asked: ask for every square
      for (const k of walk) { if (F.next[M.at[k]] === O.next[k] && F.dist[M.at[k]] === O.dist[k]) same++; else diff++; }
    }
    // a walk a few squares long settles only the squares closer than its end, and the next walk carries on from there
    M.floods.clear(); const g0 = walk[Math.floor(walk.length / 2)], F0 = maskFlood(M, g0), near = walk.find((k) => k !== g0 && Math.abs(k % NV - g0 % NV) <= 3 && Math.abs(Math.floor(k / NV) - Math.floor(g0 / NV)) <= 3);
    floodTo(M, F0, near, Infinity); const early = F0.done.reduce((a, b) => a + b, 0);
    const O0 = oldFlood(m, g0), dd = (k) => (O0.dist[k] === Infinity ? -1 : O0.dist[k]), far = walk.reduce((a, k) => (dd(k) > dd(a) ? k : a), walk[0]);
    const farOk = floodTo(M, F0, far, Infinity) && F0.next[M.at[far]] === O0.next[far] && F0.dist[M.at[far]] === O0.dist[far];
    for (let s = 0; s < Math.min(walk.length, 150); s++) maskFlood(M, walk[s]);
    return { walkable: walk.length, goals, same, diff, early, farOk, kept: M.floods.size, compact: maskFlood(M, walk[0]).next.length === M.atN };
  })()`);
  assert(flood.walkable > 500 && flood.goals >= 10, `a base to search (${JSON.stringify(flood)})`);
  eq(flood.diff, 0, `the same next step and distance from every walkable square, for ${flood.goals} goals`);
  assert(flood.early > 0 && flood.early < flood.walkable / 4, `a short walk searches only nearby squares (${flood.early} of ${flood.walkable})`);
  assert(flood.farOk, 'a later, longer walk to the same goal carries the search on and finds the same way');
  eq(flood.compact, true, 'searches keep walkable squares only');
  assert(flood.kept > 48 && flood.kept <= 160, `more searches kept than the old 48 (${flood.kept})`);

  // 2. A hotel's guests, out before the lifts open, come out over the first three minutes, in order, not at once.
  const open = await g.ev(`(() => {
    state.cash = 5e6; state.reputation = 1;
    const L = world.lifts[0].a; let ok = false;
    for (const [dx, dz] of [[-6,0],[6,0],[-7,3],[7,3],[-6,5],[6,5],[0,7],[-9,2],[9,2],[-8,6],[8,6],[0,9]]) { if (ok) break; for (const r of [0, 1, 2, 3]) { const b = evalBuilding('hotel', L.x + dx, L.z + dz, r, false, null, null, 2); if (!b.problems.length) { commitBuilding(b, 'hotel', L.x + dx, L.z + dz, r, 2); ok = true; break; } } }
    state.day = 41; openDay(); state.speed = 0;
    const o = state.time, hotel = schedule.filter((e) => e.hotel), first = schedule.filter((e) => e.t <= o + 0.025);
    const early = schedule.filter((e) => e.t < o).length, spread = schedule.filter((e) => e.t >= o && e.t <= o + 3);
    let sorted = true; for (let i = 1; i < schedule.length; i++) if (schedule[i].t > schedule[i - 1].t) sorted = false;
    return { ok, hotel: hotel.length, first: first.length, early, spread: spread.length, sorted };
  })()`);
  assert(open.ok && open.hotel > 20, `a hotel with guests to send out (${JSON.stringify(open)})`);
  eq(open.early, 0, 'nobody is due before the lifts open');
  assert(open.spread >= 8 && open.first <= Math.max(3, open.spread / 20), `the early ones come out over three minutes, not in the first moment (${open.first} of ${open.spread})`);
  eq(open.sorted, true, 'the day’s arrivals stay in order');

  // 3. Zoomed in, only guests near the screen are drawn; every guest is still counted, and a photo shows them all.
  const draw = await g.ev(`(() => {
    let n = 0; while (state.time < 690 && n++ < 90000) simStep(1.5);
    camTween = null; glide = null; cam.viewGoal = null;
    const far = world.lifts[0].b; cam.target.set(far.x, heightAt(far.x, far.z), far.z); cam.viewH = 20; updateCamera();
    drawPeople(); const cut = figMeshes.jacket.count, counted = onMountain, crowd = world.trails.map((t) => t.count).join();
    const v = new THREE.Vector3(); let inView = 0; for (const x of guests) if (x.px != null) { v.set(x.px, x.py, x.pz).project(camera); if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) inView++; }
    figAll = true; drawPeople(); const all = figMeshes.jacket.count; figAll = false;
    const photo = captureSceneCanvas(camera.clone(), 160, 120).width, after = (drawPeople(), figMeshes.jacket.count);
    return { cut, all, inView, counted, same: onMountain === counted && world.trails.map((t) => t.count).join() === crowd, photo, after, range: figMeshes.jacket.instanceMatrix.updateRange.count };
  })()`);
  assert(draw.all > 30, `guests on the mountain (${JSON.stringify(draw)})`);
  assert(draw.cut < draw.all, `fewer figures drawn zoomed in on the summit (${draw.cut} of ${draw.all})`);
  assert(draw.cut >= draw.inView, `every guest on the screen is drawn (${draw.inView} in view)`);
  eq(draw.same, true, 'guests on the mountain and on each trail are counted the same either way');
  eq(draw.photo, 160, 'a photo still renders');
  eq(draw.after, draw.cut, 'after a photo, only the guests near the screen again');

  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `walking search same for ${flood.goals} goals, ${flood.kept} kept; ${open.spread} early arrivals spread; ${draw.cut} of ${draw.all} figures drawn zoomed in`;
}
