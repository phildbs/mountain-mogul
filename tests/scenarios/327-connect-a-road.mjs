// Easier roads to a lot (4.75; more players asking to fix roads, Dec 17). A lot with no way in gets "Connect a road"
// in Parking and on its card: a priced draft from roads that reach town, and nothing spent until Build. A click on a
// lot's P tag finds a road to that entrance even with no road being drawn (it used to say to drag from a road). A
// painted road takes the spot where the pointer lifts (a last move short of the lot used to leave it short), a quick
// swipe with no moves between still paints, and a cancelled touch adds nothing. A road that stops short offers
// "Finish it to the lot".
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 2e7; setRouteAuto(true)`);
  // Lot 2, away from the roads, with no entrance (as scenario 240 makes it)
  await g.ev(`(() => { openRoads('parking'); const gs = roadsGestureStart({ x: -36, z: 56 }); roadsGestureMove(gs, { x: -24, z: 64 }); roadsGestureEnd(gs, { x: -24, z: 64 }); commitLot(); })()`);
  eq(await g.ev(`[parks().length, parkReached(1), (parks()[1].ents || []).length]`), [2, false, 0], 'Lot 2: no road, no entrance');

  // Connect a road: in the Parking list, and on the lot's card
  assert(await g.ev(`openRoads('parking'), /data-action="lotConnect" data-i="1"/.test(roadsToolSheet())`), 'Parking offers Connect a road for Lot 2');
  assert(await g.ev(`/lotConnect/.test(lotSheet(parks()[1])) && !/lotConnect/.test(lotSheet(parks()[0]))`), 'so does its card, and not the main lot’s');
  const con = await g.ev(`(() => { const cash = state.cash; document.querySelector('#sheet [data-action=lotConnect]').click(); const d = rdraft, info = d && roadCheck(d);
    return { tab: roadsTab(), tool: state.tool, drew: !!d, problems: info ? info.problems : ['none'], door: info && info.door ? info.door.name : '', spent: cash - state.cash, ents: (parks()[1].ents || []).length, build: /Build ·/.test(roadDraftHtml()) }; })()`);
  eq(con, { tab: 'roads', tool: 'roads', drew: true, problems: [], door: 'Lot 2', spent: 0, ents: 0, build: true }, 'Connect a road opens Roads with a priced road to a new entrance, nothing spent');
  eq(await g.ev(`/Ends at <b>Lot 2/.test(roadDraftHtml())`), true, 'the panel says where it ends');
  eq(await g.ev(`(() => { clearRDraft(); return [rdraft, (parks()[1].ents || []).length]; })()`), [null, 0], 'cancelled: no road, no entrance');

  // a P tag clicked with no road being drawn: a road to that exact entrance
  await g.ev(`(() => { const P = parks()[1]; P.ents = [{ s: 3, t: PK.lane / 2 }, { s: 2, t: parkW(P) - PK.lane / 2 }]; netChanged(); buildLot(); openRoads('roads'); updateDoorTags(); })()`);
  const tags = await g.ev(`[...document.querySelectorAll('#roadTags button')].filter((b) => /Lot 2/.test(b.textContent)).length`);
  eq(tags, 2, 'a P tag at each of Lot 2’s entrances');
  for (const k of [0, 1]) {
    const r = await g.ev(`(() => { clearRDraft(); const cash = state.cash; [...document.querySelectorAll('#roadTags button')].filter((b) => /Lot 2/.test(b.textContent))[${k}].click();
      const d = rdraft, e = d && d.pts[d.pts.length - 1], P = parks()[1], want = gateDoor(P, P.ents[${k}]), info = d && roadCheck(d);
      return { drew: !!d, at: e ? Math.round(Math.hypot(e[0] - want.x, e[1] - want.z) * 10) / 10 : -1, door: info && info.door ? info.door.name : '', problems: info ? info.problems.length : -1, spent: cash - state.cash }; })()`);
    eq([r.drew, r.at < 0.5, r.door, r.spent], [true, true, 'Lot 2', 0], `a click on P tag ${k + 1} lays out a road to that entrance (ends ${r.at} away, ${r.problems} problems)`);
  }
  // with a road being drawn, a P tag carries it on to that entrance (as before)
  const on = await g.ev(`(() => { clearRDraft(); const h = roadHit({ x: -20, z: 40 }); roadsTap(h.pt); const n = rdraft.pts.length;
    [...document.querySelectorAll('#roadTags button')].filter((b) => /Lot 2/.test(b.textContent))[0].click(); const d = rdraft, info = roadCheck(d);
    return [n, d.pts.length > 1, info.door ? info.door.name : '', Math.hypot(d.pts[0][0] - h.pt.x, d.pts[0][1] - h.pt.z) < 0.5]; })()`);
  eq(on, [1, true, 'Lot 2', true], 'from a road being drawn, the tag carries it on to the entrance');
  // in the day, a tag doesn't start one: roads are built overnight
  eq(await g.ev(`(() => { clearRDraft(); const ph = state.phase; state.phase = 'open'; const told = [], rt = toast; toast = (m) => told.push(m);
    try { [...document.querySelectorAll('#roadTags button')].filter((b) => /Lot 2/.test(b.textContent))[0].click(); } finally { toast = rt; state.phase = ph; } return [rdraft, /overnight/.test(told.join(' '))]; })()`), [null, true], 'during the day a tag says roads are built overnight');

  // painting by hand: the last move arrives five units short; the release, at the lot's entrance, still counts
  const paint = await g.ev(`(() => { clearRDraft(); setRouteAuto(false); const P = parks()[1], gd = gateDoor(P, P.ents[0]), a = roadPath().filter((p) => inProperty(p.x, p.z)).map((p) => [p, Math.hypot(p.x - gd.x, p.z - gd.z)]).filter(([, d]) => d > 18).sort((x, y) => x[1] - y[1])[0][0];
    const gs = roadsGestureStart({ x: a.x, z: a.z }); const n = 8, at = (t) => ({ x: a.x + (gd.x - a.x) * t, z: a.z + (gd.z - a.z) * t }), L = Math.hypot(gd.x - a.x, gd.z - a.z);
    for (let i = 1; i <= n; i++) roadsGestureMove(gs, at(i / n * (L - 5) / L));
    roadsGestureEnd(gs, { x: gd.x, z: gd.z }); const d = rdraft, e = d.pts[d.pts.length - 1], info = roadCheck(d);
    return { len: Math.round(L), end: Math.round(Math.hypot(e[0] - gd.x, e[1] - gd.z) * 10) / 10, door: info.door ? info.door.name : '' }; })()`);
  assert(paint.len > 10, `a stroke long enough to paint (${paint.len})`);
  eq([paint.end < 0.5, paint.door], [true, 'Lot 2'], `a road painted to where the pointer lifted reaches Lot 2 (ends ${paint.end} from the entrance)`);
  // a quick swipe: down on the road, up near the lot, no move between
  const swipe = await g.ev(`(() => { clearRDraft(); const P = parks()[1], gd = gateDoor(P, P.ents[0]), a = roadHit(gd).pt;
    const gs = roadsGestureStart({ x: a.x, z: a.z }); roadsGestureEnd(gs, { x: gd.x, z: gd.z }); const d = rdraft, info = d && roadCheck(d);
    return [!!d, d ? d.pts.length : 0, info && info.door ? info.door.name : '']; })()`);
  eq([swipe[0], swipe[1] >= 2, swipe[2]], [true, true, 'Lot 2'], 'a swipe with no moves between still paints the road');
  // a cancelled touch (the browser took it over) adds nothing: no draft from a cancelled tap, no end from a cancelled drag
  eq(await g.ev(`(() => { clearRDraft(); const a = roadHit({ x: -20, z: 40 }).pt; const gs = roadsGestureStart({ x: a.x, z: a.z }); roadsGestureEnd(gs, null, true); return rdraft; })()`), null, 'a cancelled tap starts nothing');
  const cx = await g.ev(`(() => { clearRDraft(); const a = roadHit({ x: -20, z: 40 }).pt; const gs = roadsGestureStart({ x: a.x, z: a.z }); for (let i = 1; i <= 6; i++) roadsGestureMove(gs, { x: a.x - i * 1.5, z: a.z + i * 1.5 });
    const n = rdraft.raw.length; roadsGestureEnd(gs, { x: a.x - 30, z: a.z + 30 }, true); const e = rdraft.pts[rdraft.pts.length - 1]; return [n >= 6, Math.hypot(e[0] - (a.x - 30), e[1] - (a.z + 30)) > 10]; })()`);
  eq(cx, [true, true], 'a cancelled drag keeps what was drawn and adds no end');

  // stops short: Finish it to the lot
  const fin = await g.ev(`(() => { clearRDraft(); const P = parks()[1], gd = gateDoor(P, P.ents[0]), a = roadHit(gd).pt, L = Math.hypot(gd.x - a.x, gd.z - a.z), t = (L - 4.5) / L;
    rdraft = { R: null, kind: 'road', pts: [[a.x, a.z], [a.x + (gd.x - a.x) * t, a.z + (gd.z - a.z) * t]], info: null, legs: [] }; endAtLot(rdraft); renderSheet();
    const btn = document.querySelector('#sheet [data-action=rFinish]'), was = !!btn; if (btn) btn.click(); const info = roadCheck(rdraft);
    return [was, info.door ? info.door.name : '', rdraft.legs.length]; })()`);
  eq(fin, [true, 'Lot 2', 1], 'a road stopping short offers Finish it to the lot, which takes it there (and Undo the last part can take it back)');

  // a road cut off from town is not a start for Connect a road; and building says if the lot still has no way in
  const cut = await g.ev(`(() => { clearRDraft(); setRouteAuto(true); const P = parks()[1], r = parkRect(P);
    const at = (u) => [Math.round((r.cx + u * Math.cos(r.a)) * 100) / 100, Math.round((r.cz + u * Math.sin(r.a)) * 100) / 100];
    state.proads = [...proads(), { id: 90, name: 'Stub', kind: 'road', pts: [at(r.hw + 16), at(r.hw + 8)], cost: 0 }]; netChanged();
    connectLot(1); const d = rdraft, h = d && roadHit({ x: d.pts[0][0], z: d.pts[0][1] });
    return { cut: !proadIn(proads().find((R) => R.id === 90)), drew: !!d, fromStub: !!(h && h.road && h.road.id === 90 && h.d < 0.8) }; })()`);
  eq(cut, { cut: true, drew: true, fromStub: false }, 'Connect a road starts from a road that links to town, not the cut-off stub');
  const stuck = await g.ev(`(() => { clearRDraft(); const S = proads().find((R) => R.id === 90), e = S.pts[S.pts.length - 1];
    rdraft = { R: null, kind: 'road', pts: [[e[0], e[1]]], info: null, legs: [], from: 90 }; finishToLot(1);
    const info = roadCheck(rdraft); if (info.problems.length || !info.door) return ['problems', info.problems];
    const told = [], rt = toast; toast = (m, bad) => told.push([m, !!bad]); try { commitRoad(); } finally { toast = rt; }
    return [parkReached(1), told.length && /still has no way in/.test(told[0][0]), told.length && told[0][1]]; })()`);
  eq(stuck, [false, true, true], 'a road from the cut-off stub says Lot 2 still has no way in');

  // and Connect a road, built, brings cars in
  const done = await g.ev(`(() => { state.proads = proads().filter((R) => proadIn(R)); netChanged(); connectLot(1); const cash = state.cash, info = roadCheck(rdraft); commitRoad(); return [parkReached(1), cash - state.cash === info.cost]; })()`);
  eq(done, [true, true], 'built once: cars can reach Lot 2, for the price shown');
  eq(g.errors, [], 'no page errors');
  return 'Connect a road, P tags start a road, the release point counts, swipes paint, cancels add nothing, Finish it';
}
