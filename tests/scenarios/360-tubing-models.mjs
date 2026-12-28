// The planned tubing hill (TUBING_PLAN.md): its models build in every theme, how many lanes fit goes by what's in the way,
// and no two tubes are ever in one spot. Nothing in the game uses them yet.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  // the ground beside the line, in strips a lane wide: clear from a to b, blocked outside
  const F = await g.ev(`(() => { const fit = (a, b) => tubeFit((j) => j < a ? 'creek' : j > b ? 'hut' : ''); const f = (a, b) => { const r = fit(a, b); return [r.max, r.left, r.right]; };
    const spots = []; for (let a = -12; a <= 0; a++) for (let b = 0; b <= 12; b++) { const r = fit(a, b); for (let n = TUBE_MIN; n <= r.max; n++) spots.push({ a, b, n, ...r.at(n) }); }
    return { six: f(-3, 4), least: f(0, 3), none: f(0, 2), blocked: f(1, 5), open: f(-40, 40), over: fit(-3, 4).at(7), spots }; })()`);
  eq(F.six, [6, 'creek', 'hut'], 'eight clear strips: six lanes and the conveyor, with why not more on each side');
  eq(F.least, [2, 'creek', 'hut'], 'four clear strips are the least a hill needs');
  eq(F.none, [0, 'creek', 'hut'], 'three are too few');
  eq(F.blocked, [0, 'creek', 'creek'], 'nothing fits with the line itself blocked');
  eq(F.open, [8, '', ''], 'never more than eight lanes');
  eq(F.over, null, 'more lanes than fit have no place');
  const bad = F.spots.filter((s) => s.from < s.a || s.to > s.b || s.to - s.from + 1 !== s.n + 2 || s.first !== (s.side > 0 ? s.from : s.from + 2));
  eq(bad, [], `all ${F.spots.length} places keep to clear ground, the conveyor beside the lanes`);
  assert(F.spots.every((s) => s.from <= 0 && s.to >= 0), 'the hill always covers the line the player drew');
  // every theme and size builds, with no broken corners
  const M = await g.ev(`(() => { const out = []; for (const t of Object.keys(THEMES)) for (const lanes of [2, 5, 8]) for (const side of [1, -1]) {
    const m = modelTubing({ lanes, len: 15, run: tubeRun(15), side, y: (z) => clamp(-z / 15, 0, 1) * 4.6 }, t); let ok = 0, nan = 0;
    m.traverse((o) => { if (o.geometry) { ok++; for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) nan++; } }); out.push([ok > 5, nan]); } return out; })()`);
  eq(M.filter(([ok, nan]) => !ok || nan), [], 'every theme and size builds');
  // nobody overlaps, through a whole lap of a full hill, and nobody jumps between two moments
  const P = await g.ev(`(() => { let near = 9, belt = 9, jump = 0, off = 0; const how = new Set();
    for (const lanes of [2, 5, 8]) { const H = { lanes, len: 15, run: tubeRun(15), side: 1, y: (z) => clamp(-z / 15, 0, 1) * 4.6 };
      for (let i = 0; i < 120; i++) { const t = i / 120 / TUBE_PER_LANE * 3, S = []; for (let l = 0; l < lanes; l++) for (let k = 0; k < TUBE_PER_LANE; k++) { const s = tubeSpot(H, l, k, t); S.push(s); how.add(s.how); if (![s.x, s.y, s.z, s.yaw, s.pitch].every(Number.isFinite)) off++; }
        const R = S.filter((s) => s.how === 'slide'); for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) near = Math.min(near, Math.hypot(R[a].x - R[b].x, R[a].z - R[b].z));
        const C = S.filter((s) => s.how === 'belt').map((s) => s.z).sort((a, b) => a - b); C.forEach((z, i) => { if (i) belt = Math.min(belt, z - C[i - 1]); }); }
      let p = tubeSpot(H, 1, 0, 0); for (let i = 1; i <= 4000; i++) { const q = tubeSpot(H, 1, 0, i / 4000); jump = Math.max(jump, Math.hypot(q.x - p.x, q.z - p.z)); p = q; } }
    return { near, belt, jump, off, how: [...how].sort(), wide: 2 * (TUBE_R + TUBE_T) }; })()`);
  eq(P.off, 0, 'every spot is a real one');
  eq(P.how, ['belt', 'slide', 'wait', 'walk'], 'a lap is a slide, a walk, a wait and the conveyor');
  assert(P.near > P.wide, `sliding tubes stay apart (nearest ${P.near.toFixed(2)}, a tube is ${P.wide.toFixed(2)} wide)`);
  assert(P.belt > P.wide, `tubes on the conveyor stay apart (nearest ${P.belt.toFixed(2)})`);
  assert(P.jump < 0.4, `no jumps from one moment to the next (${P.jump.toFixed(2)})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
