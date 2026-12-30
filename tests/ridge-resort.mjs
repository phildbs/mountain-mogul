// Ridgeback for walking tests: gondolas from three bases round the ridge (or two), with runs from the top of one down to
// the next base, and no village gondola. `ridgeTrail(from, to)` finds a way down the mountain by itself.
export const ridgeBuild = ({ back = true } = {}) => `(() => {
  state.cash = 9e7;
  state.parks = [{ R: 3, a: Math.PI, n: 96, x: -66.5, z: 67, id: 1, ents: [{ s: 0, t: 7 }], name: 'Main lot' }, { R: 3, a: 0, n: 96, x: 66.5, z: 39, id: 2, ents: [{ s: 2, t: 0.45 }], name: 'East lot' }${back ? `,
    { R: 5, a: 1.5708, n: 114, x: 88.95, z: -50.39, id: 5, ents: [{ s: 1, t: 1.4 }], name: 'Back lot' }` : ''}];
  state.proads = [{ id: 1, kind: 'road', name: 'Snowshoe Lane', cost: 0, pts: [[19.07,67.57],[29.49,62.27],[35.13,60.76],[44.72,57.61],[56.13,55.53],[76.12,53.4],[84.4,54.28],[91.03,53.56],[94.17,45.87],[94.12,22.85],[94.99,-1.02],[94.55,-20.99]] }];
  netChanged(); buildLot();
  const lift = (a, b, t) => { let i = evalLift(a, b, t), first = i.problems; for (let r = 2; i.problems.length && r < 14; r += 2) for (let q = 0; q < 6.28 && i.problems.length; q += 0.5) i = evalLift(a, { x: b.x + r * Math.cos(q), z: b.z + r * Math.sin(q) }, t);
    if (i.problems.length) throw new Error(t + ': ' + first); const L = commitLift(i, t); computeNetwork(); return L; };
  // The cheapest way over a coarse grid, where climbing costs far more than distance.
  const ridgeTrail = (p, q) => { const N = 80, S = 2.7, X = (i) => (i % N - N / 2) * S, Z = (i) => (Math.floor(i / N) - N / 2) * S, D = new Float64Array(N * N).fill(Infinity), P = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N);
    const near = (o) => { let b = 0, bd = 1e9; for (let i = 0; i < N * N; i++) { const d = Math.hypot(X(i) - o.x, Z(i) - o.z); if (d < bd) { bd = d; b = i; } } return b; }, s = near(p), t = near(q); D[s] = 0;
    for (;;) { let k = -1, kd = Infinity; for (let i = 0; i < N * N; i++) if (!done[i] && D[i] < kd) { kd = D[i]; k = i; } if (k < 0 || k === t) break; done[k] = 1;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = k % N + a, j = Math.floor(k / N) + b; if ((!a && !b) || i < 0 || j < 0 || i >= N || j >= N) continue; const n = j * N + i, up = trueY(X(n), Z(n)) - trueY(X(k), Z(k)), c = kd + Math.hypot(a, b) + Math.max(0, up + 0.02) * 60; if (c < D[n]) { D[n] = c; P[n] = k; } } }
    const w = []; for (let k = t; k !== s && k >= 0; k = P[k]) w.push([X(k), Z(k)]); w.reverse(); w.unshift([p.x + (w[0][0] - p.x) * 0.5, p.z + (w[0][1] - p.z) * 0.5]); w[w.length - 1] = [q.x + 2, q.z + (q.z > 0 ? -3 : 3)];
    const pts = w.map(([x, z]) => ({ x, z, y: heightAt(x, z) })), i = evalTrail(pts, 'wide'); if (i.an.problems.length) throw new Error('trail: ' + i.an.problems); const T = commitTrail(i, pts, 'wide'); computeNetwork(); return T; };
  const M = lift({ x: -51.1, z: 51.8 }, { x: -53, z: -4 }, 'gondola'), E = lift({ x: 59.3, z: 25.5 }, { x: 42.8, z: -14.8 }, 'gondola'), K = ${back ? `lift({ x: 62.8, z: -63.3 }, { x: 48.8, z: -28.4 }, 'gondola')` : 'null'};
  const drawn = (w) => { const pts = w.map(([x, z]) => ({ x, z, y: heightAt(x, z) })), i = evalTrail(pts, 'wide'); if (i.an.problems.length) throw new Error('trail: ' + i.an.problems); const T = commitTrail(i, pts, 'wide'); computeNetwork(); return T; };
  const T = { main: drawn([[-50, -2], [-60, 15], [-55, 30], [-48, 48]]), east: drawn([[40, -12], [30, 5], [45, 20], [57, 27]]), mainEast: ridgeTrail(M.b, E.a) };
  const X = lift({ x: 24, z: 40 }, { x: -20, z: -6 }, 'quad'); T.westMain = ridgeTrail(X.b, M.a); T.westEast = ridgeTrail(X.b, X.a);
  if (K) { T.eastBack = ridgeTrail(E.b, K.a); T.backEast = ridgeTrail(K.b, E.a); }
  computeNetwork();
  return { bases: baseCount(), at: [M, E, X].map((L) => baseOf(L.a)), X: X.id, M: M.id, E: E.id, K: K && K.id, trails: Object.fromEntries(Object.entries(T).map(([k, t]) => [k, [t.id, t.an.rating]])) };
})()`;
