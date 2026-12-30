// Mid-stations while placing a lift, and lifts that turn at one (ColdBird's idea, Dec 28): the + on the line, the marker
// dragged along it and off it, prices, limits, a day's riding round the turn, saving, blueprints, moving and removing.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const A = '{ x: -12, z: 50 }', B = '{ x: -15, z: -10 }', M = '{ x: -36, z: 16 }';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(200);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7; NS.fill(50); state.simOnly = true`);
  // ---- placing: the + appears once both stations are down, and the marker bends the line
  await g.ev(`setTool('lift'); draft.liftType = 'hsq'; draft.pts = [${A}, ${B}]; draft.dirty = true; syncHandles(); recomputeLiftDraft(); renderSheet();
    camTween = null; glide = null; cam.target.set(-10, heightAt(-10, 14), 14); cam.viewH = 100; cam.viewGoal = null; updateCamera()`);
  await g.page.waitForSelector('.midadd');
  const p0 = await g.ev(`({ cost: draft.info.cost, mid: draft.info.mid || null, row: !!document.querySelector('[data-mid] [data-action=draftMid]') })`);
  assert(!p0.mid && p0.row, `a new lift has none until it's asked for: ${JSON.stringify(p0)}`);
  await g.click('.midadd'); await g.page.waitForSelector('.midh');
  const p1 = await g.ev(`({ cost: draft.info.cost, mid: draft.info.mid, price: draft.info.midBuild, want: midCost('hsq'), bad: draft.info.problems, on: document.querySelector('[data-action=draftMid]').getAttribute('aria-checked'), says: $('sheet').textContent.includes('Mid-station') })`);
  assert(p1.mid && p1.mid.x == null && p1.price === p1.want && p1.on === 'true' && p1.cost > p0.cost + p1.want - 1, `it's added and paid for: ${JSON.stringify([p0, p1])}`);
  eq(p1.bad, [], 'where it goes by itself is fine');
  const at = (x, z) => g.ev(`(() => { const p = project(${x}, heightAt(${x}, ${z}), ${z}); return [p.x, p.y]; })()`);
  const drag = async (x, z) => {
    await g.wait(120); const r = await g.ev(`(() => { const r = document.querySelector('.midh').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), q = await at(x, z);
    await g.page.mouse.move(...r); await g.page.mouse.down();
    for (let k = 1; k <= 5; k++) await g.page.mouse.move(r[0] + (q[0] - r[0]) * k / 5, r[1] + (q[1] - r[1]) * k / 5);
    await g.page.mouse.up(); await g.ev(`recomputeLiftDraft(); renderSheet()`);
  };
  await drag(-36, 16);
  const p2 = await g.ev(`({ m: draft.info.mid, turn: Math.round(draft.info.lay.bend.turn * 57.3), tag: document.querySelector('.midh').textContent, bad: draft.info.problems, link: !!document.querySelector('[data-action=midStraight]') })`);
  assert(Math.abs(p2.m.x + 36) < 1.5 && Math.abs(p2.m.z - 16) < 1.5 && p2.turn < -60 && /^Turns \d+° right$/.test(p2.tag) && p2.link && !p2.bad.length, `dragged off the line, the lift turns: ${JSON.stringify(p2)}`);
  await drag(-13.7, 16);
  eq(await g.ev(`[draft.mid.x == null, !!draft.info.lay.bend]`), [true, false], 'back near the line, it snaps straight');
  // limits: too sharp, and too close to an end
  const lim = await g.ev(`(() => { const e = (m) => evalLift(${A}, ${B}, 'hsq', false, undefined, false, m).problems.join(' '); return [e({ x: -60, z: 20 }), e({ x: -14, z: 45 }), evalLift(${A}, ${B}, 'tbar', false, undefined, false, ${M}).mid || null]; })()`);
  assert(/too sharp/.test(lim[0]) && /Mid-station/.test(lim[1]) && lim[2] === null, `bad turns say why, and a T-bar has none: ${JSON.stringify(lim)}`);
  // drawn from the top down, it is the same lift
  const same = await g.ev(`(() => { const f = (a, b, m) => { const i = evalLift(a, b, 'hsq', false, undefined, false, m); return [i.a.z, Math.round(i.mid.s * 1000), Math.round(i.lay.hlen * 100), Math.round(i.cost)]; };
    return [f(${A}, ${B}, ${M}), f(${B}, ${A}, ${M}), f(${A}, ${B}, { s: 0.4 }), f(${B}, ${A}, { s: 0.6 })]; })()`);
  eq(same[0], same[1], 'the same either way round'); eq(same[2], same[3], 'and straight ones too');
  // a blueprint keeps it, through a reload of the plan, and its drawing turns
  const bp = await g.ev(`(() => { draft.mid = ${M}; planMode = true; recomputeLiftDraft(); buildDraft(); planMode = false; const p = world.plans[world.plans.length - 1], d = JSON.parse(JSON.stringify(planData(p))), t = planTitle(p); return { mid: p.mid, d: d && d.mid, t }; })()`);
  assert(bp.mid.x === -36 && bp.d.x === -36 && /mid-station/.test(bp.t), `a blueprint keeps the turn: ${JSON.stringify(bp)}`);
  const cash0 = await g.ev(`state.cash`);
  await g.ev(`buildPlanNow(world.plans[world.plans.length - 1])`); await g.wait(50);
  const bl = await g.ev(`(() => { const L = world.lifts[1]; return L ? { mid: L.mid, up: !!L.midUp, plans: world.plans.length, paid: L.cost, at: L.bendAt.every(Number.isFinite) } : null; })()`);
  assert(bl && bl.mid.x === -36 && bl.up && !bl.plans && cash0 - await g.ev(`state.cash`) === bl.paid, `building it makes the turning lift: ${JSON.stringify(bl)}`);
  // ---- a day: riders get off at the turn, get on there, and everyone stays on the bent line
  const n = await g.ev(`(() => { const L = world.lifts[1]; const run = (pts) => { const p = pts.map(([x, z]) => ({ x, z, y: heightAt(x, z) })), t = evalTrail(p, 'medium'); if (t.an.problems.length) return t.an.problems; commitTrail(t, p, 'medium'); computeNetwork(); return 1; };
    return [run([[-34, 18], [-26, 27], [-24, 39], [-14, 49]]), run([[-13, -8], [-12, 8], [-6, 24], [-12, 38], [-11, 49]]), (() => { for (const x of [-34, -30, -26, -22, -18]) for (const z of [-4, 0, 4]) for (const e of [[-34, 14], [-37, 13], [-33, 17]]) if (run([[-17, -8], [x, z], e]) === 1) return L.midUp.feeders.length; return 0; })(), L.midLo.departing.length, L.departing.length > 0]; })()`);
  eq(n, [1, 1, 1, 1, true], 'trails start from the turn and from the top, and one ends at the turn');
  const d = await g.ev(`(() => { openDay(); const L = world.lifts[1], c = new THREE.Vector3(); let k = 0, off = 0, legs = [0, 0], bad = 0;
    while (state.time < 780 && k < 90000) { simStep(1.5); k++; if (k % 40) continue;
      for (const g of guests) if (g.st === 'ride' && g.L === L) { const p = ((L.phase + g.chair * L.total / L.chairCount) % L.total + L.total) % L.total, q = carrierPose(L, g.chair, p, c), s = p < L.midP ? 0 : 1; legs[s]++;
        const { x, z } = c; if (![x, z, c.y].every(Number.isFinite)) bad++; else if (liftDist({ x, z }, L) > 1.6) off++; } }
    return { legs, off, bad, got: (today.midOff || {})[L.id] || 0, on: (today.midOn || {})[L.id] || 0 }; })()`);
  assert(d.legs[0] > 20 && d.legs[1] > 20 && !d.off && !d.bad && d.got > 5 && d.on > 5, `guests ride both legs, on the line, and use the mid-station: ${JSON.stringify(d)}`);
  // ---- a lift line at the mid-station: on the boarding side, clear of the chairs, and guests stand in it
  const ml = await g.ev(`(() => { const L = world.lifts[1], S = L.midUp; openLineTool(S); const says = $('sheet').textContent; lineDraft.line.shape = 'lanes'; setLineAng(3); const top = lineDraft.line.ang, bad = lineDraft.info.problems; showLineGhost(); const P = lineDraft.info.P; saveLine();
    let near = 9; for (let i = 0; i <= 6; i++) for (const a of [-P.hw, 0, P.hw]) near = Math.min(near, liftDist(penWorld(P, P.len * i / 6, a), L)); const q = queueSlot(S, 5), [o, a] = penLocal(S.pen, q);
    return { says: says.includes('beside the mid-station'), top, bad, near, line: L.midLine, bottom: L.line || null, inPen: o > 0 && o < P.len && Math.abs(a) < P.hw, fence: !!S.lineG && S.lineG.parent === L.group, picked: selected && selected.obj === L, btn: $('sheet').textContent.includes('Change the mid-station line') }; })()`);
  assert(ml.says && ml.top <= 0.7 && !ml.bad.length && ml.near > 0.75 && ml.line && ml.line.shape === 'lanes' && !ml.bottom && ml.inPen && ml.fence && ml.picked && ml.btn, `a mid-station has its own line: ${JSON.stringify(ml)}`);
  // ---- a mid-day save and reload
  const s0 = await g.ev(`(() => { saveNow(); const L = world.lifts[1]; return [L.mid, Math.round(L.lay.hlen * 100), Math.round(L.total * 100), L.midLine]; })()`);
  await g.reloaded(() => g.page.reload());
  eq(await g.ev(`(() => { const L = world.lifts[1]; return [L.mid, Math.round(L.lay.hlen * 100), Math.round(L.total * 100), L.midLine]; })()`), s0, 'it comes back just the same');
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && n < 90000) { simStep(1.5); n++; } if (state.phase !== 'closed') nextDay(); })()`);
  // ---- moving: a station leaves the turn where it is, and the marker moves or straightens it
  const mv = await g.ev(`(() => { const L = world.lifts[1]; startLiftMove(L); const none = evalLiftMove(L, L.a, L.b).moved;
    const i = evalLiftMove(L, L.a, { x: -13, z: -12 }), j = evalLiftMove(L, L.a, L.b, { x: -34, z: 14 }), st = evalLiftMove(L, L.a, L.b, { s: 0.5 }); setTool('explore');
    return { none, i: [i.moved, i.mid.x, i.mid.z], j: [j.moved, j.mid.x], st: [st.moved, !!st.lay.bend], shown: L.group.visible }; })()`);
  eq(mv, { none: false, i: [true, -36, 16], j: [true, -34], st: [true, false], shown: true }, 'moving a lift that turns');
  const up = await g.ev(`liftUpgrades(world.lifts[1]).map((u) => [u.type, Number.isFinite(u.cost), u.stats.cap > 0])`);
  assert(up.length && up.every((u) => u[1] && u[2]), `it can be upgraded: ${JSON.stringify(up)}`);
  // ---- removing it strings the lift straight, for the price it says; undo brings the turn back
  const rm = await g.ev(`(() => { const L = world.lifts[1], o = midOut(L), c = state.cash; removeMid(L); const r = { bad: o.problems, paid: c - state.cash === o.cost, fee: o.cost > 0, mid: !!L.mid, bend: !!L.lay.bend, up: !!L.midUp, line: !!L.midLine }; undoLast(); return { ...r, back: world.lifts[1].mid && world.lifts[1].mid.x }; })()`);
  eq(rm, { bad: [], paid: true, fee: true, mid: false, bend: false, up: false, line: false, back: -36 }, 'removing it');
  // ---- turning a lift that's already up, from its card: the price covers the new line
  const ad = await g.ev(`(() => { const L = world.lifts[0]; openMidTool(L); const st = midInfoNow().cost; setMidAt({ x: midPos(L.a, L.b, midDraft.m).x + 13, z: midPos(L.a, L.b, midDraft.m).z + 2 }); const i = midInfoNow(), c = state.cash, hid = !L.group.visible; buildMid();
    return { st, bad: i.problems, more: i.cost > st, fee: i.fee > 0, hid, paid: c - state.cash === i.cost, turned: !!L.lay.bend, shown: L.group.visible, card: $('sheet').textContent.includes('turning') }; })()`);
  assert(!ad.bad.length && ad.more && ad.fee && ad.hid && ad.paid && ad.turned && ad.shown, `a mid-station that turns the lift, added later: ${JSON.stringify(ad)}`);
  // ---- every kind of chairlift and gondola, both ways and at the sharpest turn, is drawn with real numbers
  const all = await g.ev(`(() => { const L = world.lifts[1], bad = []; for (const type of Object.keys(LIFT_TYPES).filter(canMid)) for (const two of [false, true]) for (const m of [${M}, { x: 8, z: 16 }, { x: -43, z: 20 }, { x: -11, z: 14 }]) {
      L.type = type; L.two = two || undefined; L.mid = midFit(L.a, L.b, m); rebuildLift(L);
      if (!L.lay.bend || Math.abs(L.lay.bend.turn) > 1.7) bad.push([type, m.x, 'turn', L.lay.bend && L.lay.bend.turn]);
      if (![L.total, L.midP, L.upLen, ...L.bendAt].every(Number.isFinite) || L.midP >= L.upLen) bad.push([type, m.x, 'length']);
      L.group.traverse((o) => { const a = o.geometry && o.geometry.attributes.position; if (a) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { bad.push([type, m.x, 'mesh']); break; } });
      const c = new THREE.Vector3(); for (let p = 0; p < L.total; p += 0.7) { carrierPose(L, 0, p, c); if (![c.x, c.y, c.z].every(Number.isFinite) || (Math.hypot(c.x - m.x, c.z - m.z) < 5 && c.y < heightAt(c.x, c.z) - 0.1)) { bad.push([type, two, m.x, 'pose', p, c.y - heightAt(c.x, c.z)]); break; } } }
    return bad; })()`);
  eq(all, [], 'every type turns');
  // a broken spot in an old or edited save never stops it loading
  eq(await g.ev(`[{ s: 0.5, x: 'a', z: 1 }, { s: 9 }, { s: 0.4 }, null, 7].map((m) => { const c = cleanMid(m, ${A}, ${B}); return !c || (c.s > 0 && c.s < 1 && (c.x == null || Number.isFinite(c.x))); })`), [true, true, true, true, true], 'mid-stations read from a save are checked');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  // ---- the ?turnDemo=1 preview
  const t = await openGame(browser, url, { query: '?turnDemo=1' });
  eq(await t.ev(`[world.lifts.length, !!world.lifts[1].lay.bend, world.trails.length]`), [2, true, 5], 'the preview has its lift and trails');
  await t.click('#turnDemo [data-v=gondola]'); eq(await t.ev(`[world.lifts[1].type, state.phase, !!world.lifts[1].midUp.lineG]`), ['gondola', 'open', true], 'it can be seen as a gondola, with its line');
  await t.click('#turnDemo [data-d=follow]'); await t.click('#turnDemo [data-d=bend]'); eq(await t.ev(`[state.phase, !!draft.movingLift]`), ['closed', true], 'ready to bend it');
  await t.click('#turnDemo [data-d=place]'); eq(await t.ev(`[state.phase, state.tool]`), ['closed', 'lift'], 'ready to place another');
  eq(t.errors, [], 'no errors in the preview');
  await t.page.close();
  return `${d.got * 10} got off and ${d.on * 10} got on at the turn by 1 pm`;
}
