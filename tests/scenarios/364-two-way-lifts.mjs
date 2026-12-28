// Two-way travel (4.96, from feedback Dec 28): a switch on chairlifts and gondolas that lets guests board at both stations, so a
// lift can also run over level ground and carry them across the base, to another base or between two parts of the mountain.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
import { ridgeBuild } from '../ridge-resort.mjs';
const until = (g, t) => g.ev(`(() => { for (let n = 0; n < 90000 && state.phase === 'open' && state.time < ${t}; n++) simStep(1.5); return state.time; })()`);
const TRAIL = `const trail = (w) => { const pts = w.map(([x, z]) => ({ x, z, y: heightAt(x, z) })), i = evalTrail(pts, 'wide'); if (i.an.problems.length) throw new Error('trail: ' + i.an.problems); const T = commitTrail(i, pts, 'wide'); computeNetwork(); return T; };`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 9e7`);

  // ---- placing one: the same level span fails with the switch off and is fine with it on, for a chair and a gondola
  await g.ev(`setTool('lift'); draft.liftType = 'quad'; renderSheet()`);
  eq(await g.ev(`document.querySelector('[data-action=draftTwo]').getAttribute('aria-checked')`), 'false', 'off to start with');
  await g.ev(`draft.pts = [{ x: -10, z: 58 }, { x: -72, z: 58 }]; draft.dirty = true; recomputeDraft(); renderSheet()`);
  assert(/at least 66 ft higher.*Two-way travel/s.test(await g.ev(`$('sheet').innerText`)), 'one-way: too level, and it says what to turn on');
  await g.click('[data-action=draftTwo]'); await g.ev(`recomputeDraft(); renderSheet()`);
  eq(await g.ev(`draft.info.problems`), [], 'two-way: fine'); assert(/both ways when it’s quicker than walking/.test(await g.ev(`$('sheet').innerText`)), 'and it says what it’s for');
  for (const type of ['double', 'triple', 'quad', 'hsq', 'six', 'eight', 'gondola'])
    eq(await g.ev(`[false, true].map((two) => evalLift({ x: -10, z: 58 }, { x: -72, z: 58 }, '${type}', false, undefined, two).problems.length)`), [1, 0], `${type}: only with two-way travel`);
  for (const type of ['carpet', 'rope', 'platter', 'tbar', 'village', 'tram']) {
    eq(await g.ev(`(() => { draft.liftType = '${type}'; const i = (two) => JSON.stringify(evalLift({ x: -10, z: 58 }, { x: -72, z: 58 }, '${type}', false, undefined, two).problems); return [i(true) === i(false), JSON.parse(i(true)).length > 0, /data-action="draftTwo"/.test(liftDraftSheet())]; })()`), [true, true, false], `${type}: no such switch, and the same rules as ever`);
  }
  // no rise at all, just under 20 m and just over; and everything else still counts
  const rise = await g.ev(`(() => { const at = {}; for (let x = -85; x <= 85; x += 5) for (let z = 20; z <= 70; z += 5) for (let q = 0; q < 6.28; q += 0.5) for (const len of [25, 40]) { const a = { x, z }, b = { x: x + len * Math.cos(q), z: z + len * Math.sin(q) }; if (Math.abs(b.x) > 90 || Math.abs(b.z) > 90) continue;
      const v = Math.abs(trueY(a.x, a.z) - trueY(b.x, b.z)) * 10, k = v < 0.4 ? 'level' : v > 18.5 && v < 19.99 ? 'under' : v > 20.01 && v < 21.5 ? 'over' : null; if (!k || at[k]) continue; const t = evalLift(a, b, 'quad', false, undefined, true); if (!t.problems.length) at[k] = [Math.round(t.lay.vertM * 10) / 10, evalLift(a, b, 'quad').problems.length, t.problems.length]; }
    return at; })()`);
  eq([rise.level.slice(1), rise.under.slice(1), rise.over.slice(1)], [[1, 0], [1, 0], [0, 0]], `level, just under and just over 20 m (${JSON.stringify(rise)})`);
  eq(await g.ev(`[evalLift({ x: -10, z: 58 }, { x: -14, z: 58 }, 'quad', false, undefined, true), evalLift({ x: 14, z: 57 }, { x: -72, z: 58 }, 'quad', false, undefined, true), evalLift({ x: lotSite(0).x, z: lotSite(0).z }, { x: -72, z: 58 }, 'quad', false, undefined, true)].map((i) => i.problems.length > 0)`), [true, true, true], 'too short, on top of another station, or on the lot: still no');
  const ends = await g.ev(`(() => { const a = { x: -10, z: 58 }, b = { x: -72, z: 58 }, i = evalLift(a, b, 'quad', false, undefined, true), j = evalLift(b, a, 'quad', false, undefined, true); return [i.a.x, i.b.x, j.a.x, j.b.x]; })()`);
  eq(ends, [-10, -72, -72, -10], 'on nearly level ground each station stays the end it was put down as');

  // on a phone the card shrinks once both stations are down: the switch stays in sight when it's what the line needs
  await g.page.setViewportSize({ width: 390, height: 800 });
  await g.ev(`draft.two = false; draft.liftType = 'quad'; draft.pts = []; draft.dirty = true; recomputeDraft(); renderSheet(); draft.pts = [{ x: -10, z: 58 }, { x: -72, z: 58 }]; draft.dirty = true; recomputeDraft(); renderSheet()`); await g.wait(100);
  eq(await g.ev(`[sheet.classList.contains('compact'), !!document.querySelector('[data-action=draftTwo]').offsetParent]`), [true, true], 'phone: the switch is on the short card');
  await g.click('[data-action=draftTwo]'); await g.ev(`recomputeDraft(); renderSheet()`); eq(await g.ev(`[draft.two, draft.info.problems.length, !document.querySelector('#sheet [data-action=build]').disabled]`), [true, 0, true], 'and a tap makes it buildable');
  await g.page.setViewportSize({ width: 1280, height: 800 });

  // ---- a second ski lift at the far end of the base, and a level express chair along the base to it
  await g.ev(`setTool('explore')`);
  const ids = await g.ev(`(() => { ${TRAIL} const i = evalLift({ x: -78, z: 48 }, { x: -76, z: 8 }, 'quad'); if (i.problems.length) throw new Error(i.problems); const W = commitLift(i, 'quad'); computeNetwork(); trail([[W.b.x + 2, W.b.z + 2], [W.b.x + 9, 28], [W.a.x + 4, W.a.z + 2]]); return { W: W.id, E: world.lifts[0].id }; })()`);
  await g.ev(`setTool('lift'); draft.liftType = 'hsq'; renderSheet()`); await g.click('[data-action=draftTwo]');
  await g.ev(`draft.pts = [{ x: -10, z: 58 }, { x: -72, z: 58 }]; draft.dirty = true; recomputeDraft(); renderSheet()`); 
  await g.click('#sheet [data-action=build]'); await g.wait(100);
  ids.F = await g.ev(`world.lifts[world.lifts.length - 1].id`);
  eq(await g.ev(`(() => { const F = liftById(${ids.F}); return [F.type, F.two, F.join, F.link, !!F.back, F.back.net, draft.two]; })()`), ['hsq', true, true, true, true, false, false], 'built two-way, across the base; the next lift is an ordinary one');
  eq(await g.ev(`(() => { const F = liftById(${ids.F}), rnd = Math.random; Math.random = () => 0.5; const t = [fairTicket(), demandForDay()]; world.lifts.splice(world.lifts.indexOf(F), 1); const u = [fairTicket(), demandForDay()]; world.lifts.push(F); Math.random = rnd; return [t[0] === u[0], t[1] === u[1], canRide(F, { ab: 1 }), canScenic(F)]; })()`), [true, true, false, false], 'draws no extra guests, and nobody picks it to ski');

  // ---- its card: can't be turned off (too level), a sloped one can; undo, moving, upgrading, plans, saving
  await g.ev(`setTool('explore'); select({ kind: 'lift', obj: liftById(${ids.F}) })`); await g.wait(50);
  eq(await g.ev(`document.querySelector('#sheet [data-action=twoWay]').disabled`), true, 'too level to turn off'); assert(/can’t be turned off/.test(await g.ev(`$('sheet').innerText`)), 'and it says why');
  assert(!/No trails leave/.test(await g.ev(`$('sheet').innerText`)), 'not called a dead end');
  await g.ev(`twoWaySet(liftById(${ids.F}))`); eq(await g.ev(`liftById(${ids.F}).two`), true, 'nor any other way');
  await g.ev(`select({ kind: 'lift', obj: liftById(${ids.E}) })`); await g.wait(50); await g.click('#sheet [data-action=twoWay]'); await g.wait(50);
  eq(await g.ev(`(() => { const L = liftById(${ids.E}); return [L.two, L.back.net, L.back.outBase, liftById('bk' + L.id) === L.back]; })()`), [true, true, true, true], 'a ski lift turned two-way: down to the base');
  await g.click('#sheet [data-action=twoWay]'); await g.wait(50); eq(await g.ev(`(() => { const L = liftById(${ids.E}); return [L.two, L.back]; })()`), [undefined, null], 'and off again');
  await g.ev(`undoLast()`); await g.wait(200); eq(await g.ev(`liftById(${ids.E}).two`), true, 'undone');
  const saved = await g.ev(`(() => { const w = JSON.parse(JSON.stringify(serializeWorld())), of = (id) => w.lifts.find((l) => l.id === id); return [of(${ids.F}).two, 'two' in of(${ids.W}), of(${ids.W}).two]; })()`);
  eq(saved, [true, false, undefined], 'saved with the lift, and only when it’s on');
  await g.ev(`(() => { const w = JSON.parse(JSON.stringify(serializeWorld())); for (const l of w.lifts) if (l.id === ${ids.E}) delete l.two; rebuildWorld(w); computeNetwork(); })()`);
  eq(await g.ev(`[liftById(${ids.F}).link, liftById(${ids.F}).back.a.x, liftById(${ids.E}).two]`), [true, -72, undefined], 'and back after a load; a lift saved without it is one-way');
  eq(await g.ev(`(() => { const F = liftById(${ids.F}), i = evalLiftMove(F, { x: -12, z: 60 }, F.b); if (i.problems.length) return i.problems; doLiftMove(F, i); return [F.two, F.a.x, F.b.x, F.back.b.x, F.link]; })()`), [true, -12, -72, -12, true], 'moved: still two-way, each end where it was');
  eq(await g.ev(`(() => { const F = liftById(${ids.F}); upgradeLift(F, 'six'); return [F.type, F.two, F.link]; })()`), ['six', true, true], 'upgraded: still two-way');
  eq(await g.ev(`(() => { const F = liftById(${ids.F}), i = evalLift({ x: -14, z: 64 }, { x: -60, z: 64 }, 'double', false, undefined, true); if (i.problems.length) return i.problems; addPlan({ kind: 'lift', a: i.a, b: i.b, type: 'double', two: true, cost: i.cost }); const p = world.plans[world.plans.length - 1], d = planData(p), ok = buildPlan(p); cancelPlan(p); const L = world.lifts[world.lifts.length - 1], r = [d.two, ok, L.two, L.type]; removeLift(L); computeNetwork(); return r; })()`), [true, true, true, 'double'], 'planned and built overnight');

  // ---- a day: riders from both ends at once, each chair no fuller than its seats, off at the far end and on with their plans
  await g.ev(`openDay()`); await until(g, 640);
  const both = await g.ev(`(() => { const F = liftById(${ids.F}), W = liftById(${ids.W}), E = liftById(${ids.E}), seats = LIFT_TYPES[F.type].seats;
    const all = guests.filter((x) => (x.st === 'ski' || x.st === 'queue') && !x.leaving && !x.hotel && !x.sight).slice(0, 48), out = { n: all.length, most: 0, both: 0 };
    for (const x of all) { if (x.st === 'queue') x.L.queue.splice(x.L.queue.indexOf(x), 1); x.T = null; x.leaveAt = 1000; }
    all.forEach((x, i) => { const end = i % 2 ? 'b' : 'a', p = F[end]; x.x = p.x; x.z = p.z; x.onSkis = true; x.r0 = x.runs; x.to = end === 'a' ? F.b : F.a; goQueue(x, liftStop(F, end), 'walk', { k: 'queue', lid: end === 'a' ? W.id : E.id }); });
    const off = new Map(); for (let n = 0; n < 4000 && off.size < all.length; n++) { simStep(1.5); for (const r of F.riders) out.most = Math.max(out.most, r.length); if (F.topQ.length && F.queue.length) out.both++;
      for (const x of all) if (x.was === 'ride' && x.st !== 'ride' && !off.has(x.id)) off.set(x.id, [distXZ(x, x.to) < 3, x.runs === x.r0, x.thru === undefined, x.then && x.then.lid || (x.L && x.L.id)]); for (const x of all) x.was = x.st; }
    out.off = off.size; out.right = [...off.values()].filter((o) => o[0] && o[1] && o[2]).length; out.onward = [...off.entries()].filter(([id, o]) => o[3] === (all.findIndex((x) => x.id === id) % 2 ? E.id : W.id)).length; out.seats = seats; return out; })()`);
  assert(both.n >= 30 && both.off === both.n && both.right === both.n, `all ride across, get off at the far end, and it isn’t a run (${JSON.stringify(both)})`);
  assert(both.most <= both.seats && both.both > 0 && both.onward >= both.n * 0.9, `both lines at once, never over the seats, then on to the lift they were heading for (${JSON.stringify(both)})`);
  // saved in the middle of it: the lines and what they were doing come back
  const mid = await g.ev(`(() => { const F = liftById(${ids.F}), x = guests.filter((x) => x.st === 'ski' && !x.leaving).slice(0, 24); for (const q of x) { q.T = null; q.x = F.b.x; q.z = F.b.z; goQueue(q, F.back, 'walk', { k: 'car' }); } for (let n = 0; n < 400 && F.topQ.length < 4; n++) simStep(0.2); const q0 = F.topQ.length, st = JSON.parse(JSON.stringify(serializeSim())), ro = runOps; restoreSim(st); resumeOps(ro); const G = liftById(${ids.F}); return [q0 > 0, G.topQ.length === q0, G.topQ.every((q) => q.L === G.back && q.st === 'queue' && q.thru) && G.topQ.some((q) => q.thru.k === 'car')]; })()`);
  eq(mid, [true, true, true], 'a day saved partway keeps the line at the far station and what they were doing');
  // stopped or on wind hold: both lines let go, those aboard finish the ride, and guests walk instead
  for (const [how, back] of [['F.windHold = true', 'F.windHold = false'], ['F.open = false', 'F.open = true']]) {
    const r = await g.ev(`(() => { const F = liftById(${ids.F}), x = guests.filter((x) => x.st === 'ski' && !x.leaving).slice(0, 24); x.forEach((q, i) => { q.T = null; const end = i % 2 ? 'b' : 'a'; q.x = F[end].x; q.z = F[end].z; goQueue(q, liftStop(F, end), 'walk', { k: 'car' }); }); for (let n = 0; n < 400 && F.queue.length + F.topQ.length < 3; n++) simStep(0.2); const had = F.queue.length + F.topQ.length; ${how === 'F.open = false' ? `setOpen('lift', F, false)` : `F.windHold = true; for (const q of F.queue.splice(0)) baseDecision(q)`}; for (let n = 0; n < 700; n++) simStep(1.5); const r = [had >= 3, F.queue.length + F.topQ.length, liftRiding(F), x.filter((q) => (q.st === 'queue' && q.L === F.back) || (q.st === 'ride' && q.L === F)).length, !!nearLift({ x: -10, z: 60 }, { x: -76, z: 50 }, false)]; ${back}; return r; })()`);
    eq(r, [true, 0, 0, 0, false], `${how}: nobody is left waiting or aboard, and it’s no way across`);
  }
  // walking home a long way along the base: they ride, and end at the car
  const home = await g.ev(`(() => { const F = liftById(${ids.F}), q = guests.find((x) => x.st === 'ski' && !x.leaving && !x.hotel && !x.bus && cars.some((c) => c.id === x.car && c.st === 'parked')); q.T = null; q.x = -76; q.z = 52; q.leaving = true; q.homeAt = state.time; goCar(q); let rode = 0, turns = 0, was = ''; const t0 = state.time; for (let n = 0; n < 9000 && q.st !== 'incar' && !q.gone; n++) { simStep(1.5); if (q.st === 'ride' && was !== 'ride') { turns++; if (q.L === F) rode++; } was = q.st; } return [q.st === 'incar' || !!q.gone, rode, turns, Math.round(state.time - t0)]; })()`);
  eq(home.slice(0, 3), [true, 1, 1], `one ride back towards the car, then in it (${home[3]} min)`);
  const day = await g.ev(`(() => { const F = liftById(${ids.F}); while (state.phase === 'open') simStep(1.5); const R = state.lastReport; return { thru: (today.thru || {})[F.id], down: (today.backRiders || {})[F.id], stranded: R.complaints.stranded, left: guests.filter((x) => !x.gone && x.st !== 'incar').length, line: F.queue.length + F.topQ.length }; })()`);
  assert(day.thru > 60 && day.down > 10 && day.left === 0 && day.line === 0, `a day of it: guests use it both ways and everyone gets home (${JSON.stringify(day)})`);

  // ---- up the mountain: a nearly level chair from the top of one lift to a run that starts by its far station, either way round
  await g.ev(`finishReport && 0`).catch(() => {});
  await g.ev(`(() => { state.phase = 'closed'; })()`);
  for (const [far, name] of [[{ x: -11.5, z: -18.6 }, 'riding up it'], [{ x: 54.4, z: -21.1 }, 'riding down it']]) {
    const c = await g.ev(`(() => { ${TRAIL} const E = liftById(${ids.E}), i = evalLift({ x: 16.6, z: -8 }, { x: ${far.x}, z: ${far.z} }, 'quad', false, undefined, true); if (i.problems.length) throw new Error(i.problems); const C = commitLift(i, 'quad'); computeNetwork(); const near = distXZ(C.a, { x: 16.6, z: -8 }) < 1, X = near ? C : C.back, p = X.b;
      let T = null, why = ''; for (const [mx, ex] of [[4, 4], [-4, -4], [10, 6], [-10, -6], [0, 0], [16, 8], [-16, -8]]) { try { T = trail([[p.x + 1, p.z + 3], [p.x + mx, p.z + 38], [p.x + ex, 58]]); break; } catch (e) { why = e.message; } } if (!T) throw new Error(why);
      const r = { near, from: T.from.obj === X, reach: T.reachable, ret: T.returns, trans: E.transfers.includes(X), C: C.id, T: T.id, rise: C.lay.vertM }; return r; })()`);
    assert(c.from && c.reach && c.ret && c.trans && c.rise < 20, `${name}: joins the lift’s top to the run at the far end (${JSON.stringify(c)})`);
    eq(c.near, name === 'riding up it', `${name}: that end is the ${name === 'riding up it' ? 'top' : 'bottom'} station`);
    await g.ev(`state.day++; openDay()`); await until(g, 900);
    const r = await g.ev(`(() => { const C = liftById(${c.C}); return [today.trailRuns[${c.T}] || 0, C.riders.reduce((a, x) => a + x.length, 0) >= 0, (today.liftRiders[C.id] || 0), (today.backRiders || {})[C.id] || 0]; })()`);
    assert(r[0] > 5 && r[2] >= r[0] * 0.8 && (name === 'riding down it' ? r[3] >= r[0] * 0.8 : true), `${name}: guests ride across and ski the run (${JSON.stringify(r)})`);
    await g.ev(`(() => { while (state.phase === 'open') simStep(1.5); state.phase = 'closed'; removeTrail(trailById(${c.T})); removeLift(liftById(${c.C})); computeNetwork(); })()`);
  }

  // ---- a sloped lift with its usual skiers going up, and a beginner riding down when all that leaves the top is too hard
  await g.ev(`(() => { const E = liftById(${ids.E}); E.two = true; syncBack(E); computeNetwork(); state.day++; openDay(); })()`); await until(g, 660);
  const down = await g.ev(`(() => { const E = liftById(${ids.E}), signs = E.departing.map((t) => [t, t.sign]); for (const t of E.departing) { t.sign = 3; } const q = guests.find((x) => x.st === 'ski' && !x.leaving && !x.hotel); q.T = null; q.ab = 0; q.pref = 0; q.seen = {}; q.leaving = true; q.x = E.b.x; q.z = E.b.z; const up0 = today.liftRiders[E.id] || 0; topDecision(q, E, true); const st = [q.then && q.then.lid]; let rode = false; for (let n = 0; n < 4000 && !(rode && q.st !== 'ride'); n++) { simStep(1.5); if (q.st === 'ride') rode = true; } const r = [st[0], rode, distXZ(q, E.a) < 8, (today.liftRiders[E.id] || 0) - up0 > 3]; for (const [t, s] of signs) t.sign = s; return r; })()`);
  eq(down, ['bk' + ids.E, true, true, true], 'the beginner rides down to the base while others keep riding up');
  const plain = await g.ev(`(() => { const E = liftById(${ids.E}); let n = 0; for (const ab of [0, 1, 2, 3]) for (let k = 0; k < 10; k++) { const q = Object.assign(new GuestShape(), guests[0], { id: -5, ab, pref: ab, x: E.b.x, z: E.b.z, seen: {}, th: [], leaving: false, over: undefined, dnL: undefined, leaveAt: 2000, fat: 0, sat: 80, ate: true, st: 'ride', then: null }); const suits = E.departing.some((t) => canSki(t, q) && suitsMe(t, q)); topDecision(q, E, true); if (suits && q.then && q.then.lid === 'bk' + E.id) n++; } return n; })()`);
  eq(plain, 0, 'nobody with a run they can ski rides down instead');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // ---- two bases a hill apart: a two-way gondola between them carries guests over, and home again after the lifts close
  const h = await openGame(browser, url, { mountain: 'ridgeback' });
  await h.click('#startBtn'); await h.wait(300);
  await h.ev(ridgeBuild({ back: false }));
  const k = await h.ev(`(() => { const i = evalLift({ x: -60, z: 51 }, { x: 38, z: 48 }, 'gondola', false, undefined, true); if (i.problems.length) throw new Error(i.problems); const F = commitLift(i, 'gondola'); computeNetwork(); return { id: F.id, xz: F.xz, link: F.link, built: crossBuilt(0, 1), cost: crossCost(0, 1) < walkCost(baseWalk(0, 1) ? baseWalk(0, 1).d : 1e3), note: liftSheet(F).includes('both ways between') }; })()`);
  eq([k.xz, k.link, k.built, k.note], [true, true, true, true], `a link between the two bases (${JSON.stringify(k)})`);
  await h.ev(SETUPS.midwinter); await h.ev(`openDay()`); await until(h, 1000);
  const late = await h.ev(`(() => { const F = liftById(${k.id}), q = guests.filter((x) => !x.gone && x.st !== 'incar' && !x.hotel && !x.bus && carBase(x) === 1 && x.st !== 'ride').slice(0, 3); return { closed: state.time > closeTime(), n: q.length, ids: q.map((x) => { x.T = null; x.x = -58; x.z = 54; x.leaving = true; x.sat = 70; goCar(x); return [x.id, x.then && (x.then.lid || x.then.next && x.then.next.lid)]; }), canLoad: canLoad(F), home: homeOnly(F) }; })()`);
  assert(late.closed && late.n > 0 && late.canLoad && late.home && late.ids.every((x) => x[1] === k.id || x[1] === 'bk' + k.id), `after closing it still takes guests back to their cars (${JSON.stringify(late)})`);
  const e = await h.ev(`(() => { const ids = ${JSON.stringify(late.ids.map((x) => x[0]))}, lost = ids.map((id) => gById.get(id)); while (state.phase === 'open') simStep(1.5); const R = state.lastReport; return { stranded: R.complaints.stranded, guests: R.guests, thru: (today.thru || {})[${k.id}], back: (today.backRiders || {})[${k.id}], told: lost.filter((g) => g.th.some((t) => /wrong base/.test(t))).length }; })()`);
  assert(e.thru > 300 && e.back > 50 && e.stranded === 0 && e.told === 0, `a busy day both ways, and nobody stranded (${JSON.stringify(e)}; about 11 before)`);
  eq(h.errors, [], 'no page errors');
  await h.page.close();
  // ---- the ?twoDemo=1 preview
  const d = await openGame(browser, url, { query: '?twoDemo=1' }); await d.wait(300);
  eq(await d.ev(`(() => { const F = world.lifts.find((L) => L.two); return [!!F, F && F.link, state.phase, NO_SAVE]; })()`), [true, true, 'open', true], 'the preview has a level two-way chair, running');
  for (const v of ['b', 'a', 'b']) { await d.click(`#twoDemo [data-d=follow][data-v=${v}]`); await d.wait(60); eq(await d.ev(`(() => { const F = world.lifts.find((L) => L.two), g = gById.get(follow && follow.id); return !!g && !!g.thru; })()`), true, `follows a rider from end ${v}`); }
  await d.click('#twoDemo [data-d=place]'); eq(await d.ev(`[state.phase, state.tool, draft.two]`), ['closed', 'lift', true], 'ready to place another, overnight');
  eq(d.errors, [], 'no page errors'); await d.page.close();
  return `${both.off} riders from both ends; ${day.thru} rides across one base, ${e.thru} between two, ${e.stranded} stranded`;
}
