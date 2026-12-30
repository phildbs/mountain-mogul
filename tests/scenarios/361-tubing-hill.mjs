// The tubing hill: placed with two taps, the lanes that fit and why no more, the ground shaped to an even slope, lanes and
// tube colours changed on its card, people who drive up just to tube, skiers stopping by, snow and guns, summer, saves,
// blueprints, and no tubing in First Tracks.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
// every hill of `want` lanes that fits around the base, the least digging first: [top, foot, evalTubing's answer]
const FIND = `window.findHills = (want, test = () => true) => { const L = world.lifts[0], out = [];
  for (let x = L.a.x - 50; x <= L.a.x + 50; x += 5) for (let z = L.a.z - 30; z <= L.a.z + 40; z += 5) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, top = { x: x + Math.sin(a) * 14, z: z + Math.cos(a) * 14 };
    if (!inProperty(x, z) || !isBase({ x, z }) || !inProperty(top.x, top.z) || trueY(top.x, top.z) < trueY(x, z) + 1) continue;
    const v = evalTubing(top, { x, z }, want); if (!v.problems.length && test(v)) out.push({ top, foot: { x, z }, v }); }
  return out.sort((p, q) => p.v.grading - q.v.grading); };`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(FIND);
  // the lanes that fit: some spots take all eight, others fewer, always with a reason
  const F = await g.ev(`(() => { const all = findHills(8), n = {}; for (const h of all) n[h.v.max] = (n[h.v.max] || 0) + 1;
    const few = all.find((h) => h.v.max < 8); return { n, few: few && [few.v.fit.left, few.v.fit.right], cost: [2, 4, 8].map((n) => tubeCost(n, 14)) }; })()`);
  assert(F.n[8] > 5 && Object.keys(F.n).length > 2, `spots for all sorts of hills (${JSON.stringify(F.n)})`);
  assert(F.few && F.few.some(Boolean), `and why no more fit (${F.few})`);
  eq(F.cost[1] - F.cost[0], 40000, 'each lane costs $20,000');
  // what's wrong with a bad spot, in words
  const bad = await g.ev(`(() => { const L = world.lifts[0], t = realTrails()[0], s = t.samples[Math.floor(t.samples.length * 0.8)], p = (a, b) => (evalTubing(a, b, 4).problems[0] || ''), flat = { x: L.a.x + 10, z: L.a.z + 8 };
    const lod = world.buildings[0];
    return { flat: p({ x: flat.x + 12, z: flat.z }, flat), trail: evalTubing({ x: s.x, z: s.z - 6 }, { x: s.x, z: s.z + 7 }, 4).fit.left, hut: evalTubing({ x: lod.x, z: lod.z - 7 }, { x: lod.x, z: lod.z + 5 }, 4).fit.left, off: evalTubing({ x: 400, z: 0 }, { x: 412, z: 0 }, 4).fit.left }; })()`);
  eq(bad.flat, '', 'flat ground is built up (scenario 378)'); assert(/property/.test(bad.off), `off the property: ${bad.off}`);
  assert(/crosses here|in the way/.test(bad.trail), `on a trail: ${bad.trail}`); assert(/in the way|crosses/.test(bad.hut), `on the lodge: ${bad.hut}`);
  // placed with two taps, either end first; the sheet and the ground say how many fit
  const D = await g.ev(`(() => { state.cash = 5e6; const h = findHills(8, (v) => v.max >= 3 && v.max <= 7)[0]; setTool('bld'); draft.btype = 'tubing'; renderSheet();
    const s0 = $('sheet').textContent; draftTap(h.foot); const s1 = $('sheet').textContent; draftTap(h.top); const s2 = $('sheet').textContent, v = draft.info;
    draftUndo(); const back = !!draft.info; draftUndo(); draftTap(h.top); draftTap(h.foot); const w = draft.info;
    return { s0: /top of the hill/.test(s0), s1: /where the bottom goes/.test(s1), fits: new RegExp('Up to ' + v.max + ' lanes').test(s2), pips: $('sheet').querySelectorAll('.tub-pips i').length, on: $('sheet').querySelectorAll('.tub-pips .on').length, spare: $('sheet').querySelectorAll('.tub-pips .spare').length,
      tags: tubeTags.map((t) => t.el.textContent), strips: tubeOver.children.length, back, same: [v.tub, w.tub], max: v.max, n: v.tub.n, len: v.len, canT: canTurn('tubing') }; })()`);
  eq([D.s0, D.s1, D.fits, D.back, D.canT], [true, true, true, false, false], 'each step says what to do, and undo steps back');
  eq(D.same[0], D.same[1], 'the higher end is the top, whichever is tapped first');
  eq([D.pips, D.on, D.spare], [8, D.n, D.max - D.n], 'the squares show lanes picked and lanes that would fit');
  assert(D.tags.length >= 1 && D.tags.every((t) => t.length > 5), `the reasons are on the ground too (${D.tags})`);
  // fewer or more lanes, up to what fits
  const S = await g.ev(`(() => { const click = (d) => { const b = $('sheet').querySelector('[data-action=tubLanes][data-d="' + d + '"]'); const off = b.disabled; if (!off) b.click(); return off; };
    let n = 0; while (!click(1) && n++ < 9); const hi = draft.info.tub.n; n = 0; while (!click(-1) && n++ < 9); const lo = draft.info.tub.n; return { hi, lo, max: draft.info.max }; })()`);
  eq([S.hi, S.lo], [S.max, 2], 'from 2 lanes to as many as fit');
  // built, with the ground shaped to it; undone; built again
  const B = await g.ev(`(() => { const cash = state.cash, cost = draft.info.cost, ht = HT.slice(); $('sheet').querySelector('[data-action=build]').click();
    const B = world.buildings.find((B) => B.tub), off = []; for (const z of [-B.tub.len, -B.tub.len / 2, -2, 0, 3]) for (const x of [-0.5, 0, 0.5]) { const w = toWorld(B, x, z); off.push(Math.abs(trueY(w.x, w.z) - tubeProf(B.tub, z))); }
    const box = boxOf(B, 0), door = isBase(B.door), paid = cash - state.cash; undoLast(); const same = HT.every((h, i) => Math.abs(h - ht[i]) < 0.02), gone = !world.buildings.some((B) => B.tub);
    return { paid, cost, off: Math.max(...off), hut: !!box.also, door, same, gone, over: tubeTags.length }; })()`);
  eq([B.paid, B.hut, B.door, B.gone, B.same, B.over], [B.cost, true, true, true, true, 0], 'paid for, then undone with its ground put back');
  assert(B.off < 0.16, `the ground follows the slope (${B.off.toFixed(3)} off at most)`);
  // a wide hill for the rest: near the base, snow guns, and nobody can build over it or its hut
  const W = await g.ev(`(() => { state.cash = 5e6; const L = world.lifts[0], h = findHills(4).filter((h) => h.v.max >= 6).sort((p, q) => distXZ(p.foot, L.a) - distXZ(q.foot, L.a))[0]; const B = commitBuilding(evalTubing(h.top, h.foot, 4), 'tubing'); computeNetwork(); syncLabels();
    const hut = tubeDoor(B), on = (p) => evalBuilding('restroom', p.x, p.z, 0).problems.length > 0; select({ kind: 'bld', obj: B }); renderSheet(); const txt = $('sheet').textContent;
    return { n: B.tub.n, cap: bspec(B).tubers, up: bspec(B).upkeep, hut: on(hut), hill: on(toWorld(B, 0, -5)), lane: /Another lane is/.test(txt), guns: /Add snowmaking/.test(txt), price: /Tubing/.test(txt), hue: !!$('sheet').querySelector('[data-action=decorSet][data-v="5"]') }; })()`);
  eq(W, { n: 4, cap: 48, up: 615, hut: true, hill: true, lane: true, guns: true, price: true, hue: true }, 'its card, and its ground kept clear');
  // lanes change overnight: a new one is paid for, one taken away is free
  const N = await g.ev(`(() => { const B = world.buildings.find((B) => B.tub), c = state.cash, go = (d) => $('sheet').querySelector('[data-action=tubLanes][data-d="' + d + '"]').click();
    go(1); const five = B.tub.n, paid = c - state.cash, c1 = state.cash; go(-1); return { five, paid, back: B.tub.n, free: c1 - state.cash, in: world.buildings.includes(B) }; })()`);
  eq([N.five, N.back, N.in], [5, 4, true], 'a lane more, then one less'); assert(N.paid >= 20000 && N.free < N.paid, `$${N.paid} for the lane, $${N.free} to take it away`);
  // the card of a built hill never offers more than the preview did, though shaping has evened out the ground beside it
  const Q = await g.ev(`(() => { state.cash = 5e7; const out = [], a = world.buildings.find((B) => B.tub); for (const h of findHills(8, (v) => v.max >= 3 && v.max < 8 && v.tub.wall).filter((h) => distXZ(h.foot, a) > 26).slice(0, 4)) { const v = evalTubing(h.top, h.foot, 2); if (v.problems.length) continue;
    const B = commitBuilding(v, 'tubing'); computeNetwork(); const m0 = v.max, m1 = tubeRoom(B, 3).max; doBldMove(B, tubeRoom(B, 3)); out.push([m0, m1, tubeRoom(B, 4).max]); removeBuilding(B); computeNetwork(); } return out; })()`);
  assert(Q.length > 1 && Q.every(([a, b, c]) => b <= a && c <= a && c >= 3), `the same lanes fit once it's built (${JSON.stringify(Q)})`);
  // tube colours: mixed to start, then all blue, then one of your own
  const C = await g.ev(`(() => { const B = world.buildings.find((B) => B.tub), a = tubeCols(B).length; $('sheet').querySelector('[data-action=decorSet][data-v="5"]').click(); const b = tubeCols(B).slice();
    B.cols = [0x123456]; restyleBuilding(B); const c = tubeCols(B).slice(); B.cols = undefined; B.hue = 8; restyleBuilding(B); return { a, b, c, hue: B.hue }; })()`);
  eq([C.a, C.b, C.c], [6, [0x2f7de0], [0x123456]], 'six colours, one colour, and your own');
  // a Saturday: people who came only to tube, skiers on their way home, everyone in a place of their own
  await g.ev(`(() => { state.day = 40; while (dateOf(state.day).getUTCDay() !== 6) state.day++; Object.assign(todayWx(), { hi: 26, lo: 12, type: 'sunny', snow: 0 }); refreshSnowState(todayWx()); state.reputation = 1; openDay(); })()`);
  const V = await g.ev(`(() => { const B = world.buildings.find((B) => B.tub), cols = new Set(); let peak = 0, twice = 0, skis = 0, before10 = 0, late = 0, lost = 0, n = 0;
    while (state.phase === 'open' && n < 90000) { simStep(1.5); n++; if (B.used.tube && state.time < 600) before10++; if (B.used.tube && state.time > LEISURE_END + 12) late++;
      if (n % 40) continue; const on = guests.filter((q) => q.svc === 'tube' && q.st === 'inside' && q.bid === B.id), at = new Set(); peak = Math.max(peak, on.length);
      for (const q of on) { const p = tubePos(q); if (!p || !Number.isFinite(p.x + p.y + p.z)) { lost++; continue; } if (at.has(q.tub)) twice++; at.add(q.tub); cols.add(p.tube.col); if (q.tuber && q.onSkis) skis++; } }
    const y = B.yday, r = state.lastReport; return { peak, twice, skis, before10, late, lost, cols: [...cols], only: y.services.only, all: y.services.tube, rev: r.rev.tubing, price: svcPrice('tube'), tubers: today.tubers, guests: r.guests, left: guests.filter((q) => q.tuber).length, cap: bspec(B).tubers, sheet: (() => { select({ kind: 'bld', obj: B }); renderSheet(); return /came just to tube/.test($('sheet').textContent); })() }; })()`);
  assert(V.only > 15 && V.all > V.only, `people who came just to tube (${V.only}) and skiers (${V.all - V.only})`);
  assert(V.peak > 4 && V.peak <= V.cap, `up to ${V.peak} at once, of ${V.cap}`);
  eq([V.twice, V.skis, V.before10, V.late, V.lost, V.sheet], [0, 0, 0, 0, 0, true], 'a place each, no skis, open 10 to 7');
  eq(V.rev, V.all * V.price, 'every one of them paid'); eq(V.cols.sort(), [0x2f7de0, 0xffc928].sort(), 'in the colours picked');
  assert(V.tubers < V.guests, 'counted among the day\'s guests');
  // short of snow it's shut, and nobody drives up; machine snow opens it
  const M = await g.ev(`(() => { nextDay(); $('report').hidden = true; const B = world.buildings.find((B) => B.tub); NS.fill(3); updateLiftSnow(); const a = [B.snowHold, tubeHills(), bldOpenNow(B)]; B.machine = 12; updateLiftSnow(); const b = [!!B.snowHold, tubeHills()];
    const c = state.cash; select({ kind: 'bld', obj: B }); renderSheet(); $('sheet').querySelector('[data-action=smInstall]').click(); const guns = B.sm && B.sm.on, spots = gunSpots.filter((s) => s.t === B).length, plan = smTubes().length; B.machine = 0; NS.fill(0); updateLiftSnow();
    return { a, b, guns, spots, n: gunCount(B), plan, paid: c - state.cash, mid: snowmakingCost(B) }; })()`);
  eq([M.a, M.b, M.guns, M.spots, M.plan], [[true, false, false], [false, true], true, M.n, 1], 'eight inches to open, natural or made');
  assert(M.paid > 0, 'its guns cost something');
  const K = await g.ev(`(() => { const B = world.buildings.find((B) => B.tub); state.day = 10; Object.assign(state.wx.days[1], { hi: 18, lo: 4, type: 'sunny', snow: 0 }); Object.assign(todayWx(), { hi: 18, lo: 4, type: 'sunny', snow: 0 }); nextDay(); return { m: B.machine, ran: today.smTubes || (today.sm || {}).tubes || 0 }; })()`);
  assert(K.m > 1, `a cold night makes snow on it (${K.m})`);
  // saved, reloaded, as it was
  const key = `(() => { const B = world.buildings.find((B) => B.tub); return [B.tub, B.hue, B.sm && B.sm.on, B.x, B.z, Math.round(B.machine * 10) / 10, bspec(B).tubers]; })()`, k0 = await g.ev(key);
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded(); await g.ev(FIND); await g.ev(`(() => { winterView = false; })()`); // (the title screen always shows winter)
  eq(await g.ev(key), k0, 'the hill is saved as it was');
  // a blueprint placed while open is built overnight
  const P = await g.ev(`(() => { for (let k = 0; k < NV * NV; k++) NS[k] = 50; refreshSnowState(todayWx()); state.cash = 5e6; const h = findHills(3)[0]; openDay(); setTool('bld'); draft.btype = 'tubing'; draftTap(h.top); draftTap(h.foot);
    const info = draft.info, ok = info && !info.problems.length; $('sheet').querySelector('[data-action=build]').click(); return { ok, plans: world.plans.filter((p) => p.tub).length, built: world.buildings.filter((B) => B.tub).length }; })()`);
  eq(P, { ok: true, plans: 1, built: 1 }, 'a blueprint while the resort is open');
  await g.ev(SETUPS.finishDay);
  eq(await g.ev(`(() => { nextDay(); return [world.plans.filter((p) => p.tub).length, world.buildings.filter((B) => B.tub).length]; })()`), [0, 2], 'and built overnight');
  // it moves, keeping its colours, then sells for a quarter of its price and its guns
  const X = await g.ev(`(() => { state.cash = 5e6; const B = world.buildings.find((B) => B.tub && B.sm), h = findHills(4).find((h) => distXZ(h.foot, B) > 25), x0 = B.x; startMove(B); draftTap(h.top); draftTap(h.foot); const why = draft.info && draft.info.problems.join(); $('sheet').querySelector('[data-action=build]').click();
    const moved = B.x !== x0 && world.buildings.includes(B), hue = B.hue, spots = gunSpots.filter((s) => s.t === B).every((s) => distXZ(s, B) < 30); select({ kind: 'bld', obj: B }); renderSheet(); const c = state.cash, due = Math.round((B.spent || 0) * 0.25) + snowOutBack(B); const rm = $('sheet').querySelector('[data-action=remove]'); rm.click(); $('sheet').querySelector('[data-action=removeYes]').click();
    return { why, moved, hue, spots, gone: !world.buildings.includes(B), back: state.cash - c === due, guns: gunSpots.some((s) => s.t === B) }; })()`);
  eq(X, { why: '', moved: true, hue: 8, spots: true, gone: true, back: true, guns: false }, 'moved, then sold');
  // summer: shut, and its made snow gone
  eq(await g.ev(`(() => { const B = world.buildings.find((B) => B.tub); state.summer = true; const a = [offSeason(B), tubeHills()]; styleSnowVisuals(); const v = tubeTop(B).visible; state.summer = false; styleSnowVisuals(); return [...a, v, tubeTop(B).visible]; })()`), [true, false, false, true], 'shut for the summer');
  // First Tracks: not on the menu, not placed, not planned
  const Z = await g.ev(`(() => { const keep = state.cmp, h = findHills(4)[0]; const SS = SEASONS['first-tracks'], k0 = [SS.locks, SS.closes]; SS.locks = SS.closes = '2099-01-01T00:00:00Z'; state.cmp = { id: 'first-tracks', run: 1, y: 1, years: [] }; const on = tubeOk(); setTool('bld'); draft.btype = null; setBTab('leisure'); renderSheet(); const menu = !!$('sheet').querySelector('[data-action=pickB][data-v=tubing]'), rink = !!$('sheet').querySelector('[data-action=pickB][data-v=rink]'), p = evalTubing(h.top, h.foot, 4).problems;
    state.cmp = keep; [SS.locks, SS.closes] = k0; renderSheet(); return { on, menu, rink, p, back: !!$('sheet').querySelector('[data-action=pickB][data-v=tubing]') }; })()`);
  eq([Z.on, Z.menu, Z.rink, Z.back], [false, false, true, true], 'no tubing in a First Tracks entry, and back outside it'); assert(/this season/.test(Z.p.join()), Z.p.join());
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  // the ?tubeDemo=1 preview
  const d = await openGame(browser, url, { query: '?tubeDemo=1' }); await d.wait(300);
  assert(await d.ev(`(() => { const B = world.buildings.find((B) => B.tub); return B && B.tub.n === 8 && B.used.tube > 5; })()`), 'the preview opens with a busy hill');
  for (const k of ['look', 'follow', 'hue']) { await d.click(`#tubeDemo [data-d=${k}]`); await d.wait(60); }
  await d.click('#tubeDemo [data-d=place]'); eq(await d.ev(`[state.phase, draft.btype]`), ['closed', 'tubing'], 'ready to place another, overnight');
  assert(!/undefined/.test(await d.ev(`(() => { draft.btype = null; return BGROUPS.map((q) => { setBTab(q[0]); renderSheet(); return $('sheet').textContent; }).join(); })()`)), 'the building menu reads properly');
  eq(d.errors, [], 'no errors in the preview');
  await d.page.close();
}
