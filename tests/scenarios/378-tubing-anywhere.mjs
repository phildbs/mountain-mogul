// Forum thread 78 (Keystonelover67, Whistle Lake): nowhere near the lifts of a big resort could take a tubing hill. Flat ground
// is built up into a mound, hills can be shorter and more earth can move, but nothing next to one is touched; and the
// places that fit are shown in green, one click each.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);
  await g.ev(`window.tries = (len, test) => { const L = world.lifts[0], out = []; for (let x = L.a.x - 50; x <= L.a.x + 50; x += 4) for (let z = L.a.z - 24; z <= L.a.z + 40; z += 4) for (let k = 0; k < 8; k++) {
    const b = { x, z }, a = { x: x + Math.sin(k * Math.PI / 4) * len, z: z + Math.cos(k * Math.PI / 4) * len }; if (!inProperty(x, z) || !isBase(b) || !inProperty(a.x, a.z)) continue; const v = evalTubing(a, b, 4); if (test(v, a, b)) out.push({ a, b, v }); } return out; }`);
  // flat ground: built up to the gentlest slope that runs, the top where it was picked first; too long for that says so
  const F = await g.ev(`(() => { const flat = tries(9, (v, a, b) => !v.problems.length && Math.abs(trueY(a.x, a.z) - trueY(b.x, b.z)) < 0.1)[0], long = tries(18, (v) => /Too flat for a hill this long/.test(v.problems[0] || ''))[0];
    const T = flat.v.tub, top = toWorld(flat.v, -T.off, -T.len); return { up: flat.v.mound, slope: flat.v.slope, first: distXZ(top, flat.a), long: long && long.v.problems[0], len: distXZ({ x: 0, z: 0 }, tubeEnd({ x: 0, z: 0 }, { x: 1, z: 0 })) }; })()`);
  assert(F.up > 0.4 && F.up <= 1.2, `the top is built up (${F.up})`); eq([Math.round(F.slope * 1000), F.first < 0.01, F.len], [80, true, 7], 'to 8%, the top where it was picked, from 230 ft long');
  assert(/ft is the most\. Make it shorter/.test(F.long || ''), `a long one on the flat: ${F.long}`);
  // people keep apart on the shortest hill too
  const P = await g.ev(`(() => { const H = { lanes: 8, len: 7, run: tubeRun(7), side: 1, y: () => 0 }; let near = 9, belt = 9; for (let i = 0; i < 120; i++) { const S = []; for (let l = 0; l < 8; l++) for (let k = 0; k < tubePer(7); k++) S.push(tubeSpot(H, l, k, i / 480));
    const R = S.filter((s) => s.how === 'slide'); for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) near = Math.min(near, Math.hypot(R[a].x - R[b].x, R[a].z - R[b].z)); const C = S.filter((s) => s.how === 'belt').map((s) => s.z).sort((a, b) => a - b); C.forEach((z, i) => { if (i) belt = Math.min(belt, z - C[i - 1]); }); } return { near, belt, wide: 2 * (TUBE_R + TUBE_T), per: [7, 10, 18].map(tubePer) }; })()`);
  eq(P.per, [9, 12, 12], 'fewer people a lane on a short hill');
  assert(P.near > P.wide && P.belt > P.wide, `tubes stay apart on a short hill (${JSON.stringify(P)})`);
  // built right beside things: the ground under a building, lot or trail doesn't move, and undo puts the rest back
  const N = await g.ev(`(() => { const beside = (v) => { const m = growBox(tubeBox({ ...v, tub: v.tub }, 0), 1.6); let n = 0; const f = tubeBeside(v, 40, null); for (let j = Math.ceil(m.z0); j <= m.z1; j++) for (let i = Math.ceil(m.x0); i <= m.x1; i++) if (f({ x: i, z: j })) n++; return n; };
    const h = [...tries(7, (v) => !v.problems.length && v.grading > 15000), ...tries(10, (v) => !v.problems.length && v.grading > 15000)].map((h) => ({ ...h, n: beside(h.v) })).sort((p, q) => q.n - p.n)[0]; if (!h || !h.n) return 'nothing beside any';
    const f = tubeBeside(h.v, 40, null), ht = HT.slice(), own = tubeBox(h.v, 0.3); commitBuilding(h.v, 'tubing'); let held = 0, moved = 0, dug = 0;
    for (let k = 0; k < HT.length; k++) { const p = { x: k % NV - HALF, z: Math.floor(k / NV) - HALF }, d = Math.abs(HT[k] - ht[k]); if (d > 0.01) dug++; if (Math.hypot(p.x - h.v.x, p.z - h.v.z) < 30 && boxDist(p, own) && f(p)) { held++; if (d > 0.001) moved++; } }
    return { held: held > 0, moved, dug: dug > 10 }; })()`);
  eq(N, { held: true, moved: 0, dug: true }, 'what stands beside a hill keeps its ground');
  await g.ev(`(() => { const B = world.buildings.find((b) => b.tub); removeBuilding(B); computeNetwork(); })()`);
  // the places that fit, in green: they all do, none overlap, and one click takes one
  const G = await g.ev(`(() => { pickBuilding('tubing'); const s0 = $('sheet').textContent; let n = 0; while (tubeFits.gen && n++ < 5000) tubeFitTick(20); const L = tubeFits.list, s1 = $('sheet').textContent;
    const bad = L.filter((f) => evalTubing(f.a, f.b, 4).problems.length).length, over = L.some((p, i) => L.some((q, j) => j > i && boxOverlap(p.v.bb, q.v.bb))), shown = tubeFits.group.visible;
    $('sheet').querySelector('[data-action=tubFit]').click(); const lit = tubeFits.lit === L[0], f = L[L.length - 1], w = toWorld(f.v.F, f.v.S.cx, -f.v.len / 2); draftTap(w); tubeFitTick(0);
    return { s0: /Looking for places/.test(s0), n: L.length, s1: s1.includes(L.length + ' places that fit are shown in green'), bad, over, shown, lit, ok: draft.info && !draft.info.problems.length, hidden: !tubeFits.group.visible, can: !$('sheet').querySelector('[data-action=build]').disabled }; })()`);
  assert(G.n >= 3 && G.n <= 16, `places found (${G.n})`); eq({ ...G, n: 0 }, { s0: true, n: 0, s1: true, bad: 0, over: false, shown: true, lit: true, ok: true, hidden: true, can: true }, 'shown, all of them fit, and a click picks one');
  // picking the top again is by hand, with the green hills a click away; leaving the tool clears them
  const O = await g.ev(`(() => { draftUndo(); draftUndo(); tubeFitTick(0); const f = tubeFits.list[0], w = toWorld(f.v.F, f.v.S.cx, -f.v.len / 2), off = !tubeFits.group.visible; draftTap(w); const hand = !!draft.tub.a && !draft.tub.b; draftUndo();
    $('sheet').querySelector('[data-action=tubFit]').click(); tubeFitTick(0); const on = tubeFits.group.visible; setTool('explore'); tubeFitTick(0); return { off, hand, on, gone: !tubeFits }; })()`);
  eq(O, { off: true, hand: true, on: true, gone: true }, 'by hand after that, until asked for again');
  // nowhere at all: it says so, and what's in the way
  const Z = await g.ev(`(() => { const was = evalTubing; evalTubing = () => ({ problems: ['no'] }); try { pickBuilding('tubing'); let n = 0; while (tubeFits.gen && n++ < 5000) tubeFitTick(50); return $('sheet').textContent; } finally { evalTubing = was; setTool('explore'); tubeFitTick(0); } })()`);
  assert(/No ready spot found near your base\. Most in the way: \S/.test(Z), `nowhere: ${Z.slice(0, 500)}`);
  // a mound works like any hill: people come and tube
  const D = await g.ev(`(() => { const h = tries(9, (v) => !v.problems.length && v.mound > 0.4)[0], B = commitBuilding(h.v, 'tubing'); computeNetwork(); const w = toWorld(B, 0, -B.tub.len), rise = trueY(w.x, w.z) - trueY(B.x, B.z);
    state.day = 40; while (dateOf(state.day).getUTCDay() !== 6) state.day++; Object.assign(todayWx(), { hi: 26, lo: 12, type: 'sunny', snow: 0 }); refreshSnowState(todayWx()); state.reputation = 1; openDay(); let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5);
    return { rise, tubers: B.yday.services.tube, left: guests.filter((q) => q.tuber).length }; })()`);
  assert(D.rise > 0.5 && D.tubers > 15 && !D.left, `a day on a built-up hill (${JSON.stringify(D)})`);
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  const d = await openGame(browser, url, { query: '?tubeDemo=1' }); await d.wait(300);
  await d.click('#tubeDemo [data-d=mound]'); assert(await d.ev(`world.buildings.filter((b) => b.tub).length === 2 && state.phase === 'closed'`), 'the preview builds one up on flat ground');
  eq(d.errors, [], 'no errors in the preview'); await d.page.close();
  return `${G.n} places shown; a mound ${Math.round(F.up * 32.81)} ft high had ${D.tubers} tubers on a Saturday`;
}
