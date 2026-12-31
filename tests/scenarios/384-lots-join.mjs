// Lots that nearly touch join up (5.9.1; a guest at Aspen Bowl, Dec 30: "my main lot immediately lost access even though
// it clearly shows access through the other lot"). Ten feet apart, or their end lanes out of line, no car could cross.
// A lot drawn or dragged nearly against another is pulled in; one already built short gets Join to, on its card, in
// Parking and from its No road in tag, as a priced change that spends nothing until Apply.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  // The main lot moved 6 along, away from the road's end, and a lot by the road that stops `gap` short of it.
  const setup = (gap) => g.ev(`(() => { state.cash = 5e7; clearRDraft(); const M = parks()[0]; window.__x ??= M.x; M.x = window.__x + 6; state.parks = [M];
    const n = 6, w = n * PK.sw + 2 * PK.lane; state.parks.push({ id: 2, name: 'Lot 2', x: M.x - parkW(M) / 2 - ${gap} - w / 2, z: M.z, a: 0, n, R: 3, ents: [{ s: 0, t: 1.4 }] });
    gatesByRoads(); netChanged(); buildLot(); styleLot(); return parks().map((P, i) => parkReached(i)); })()`);

  eq(await setup(0), [true, true], 'touching: cars reach the main lot through Lot 2');
  eq(await g.ev(`joinFix(0)`), null, 'and nothing needs joining');
  eq(await setup(0.4), [false, true], 'thirteen feet short: the main lot has no road in');

  // Join to: in Parking, on the card, and from the tag on the map
  assert(await g.ev(`openRoads('parking'), /data-action="lotJoin" data-i="0">Join to Lot 2</.test(roadsToolSheet()) && !/lotJoin" data-i="1"/.test(roadsToolSheet())`), 'Parking offers Join to Lot 2 for the main lot only');
  assert(await g.ev(`/lotJoin/.test(lotSheet(parks()[0])) && /lotConnect/.test(lotSheet(parks()[0])) && !/lotJoin/.test(lotSheet(parks()[1]))`), 'so does its card, with Connect a road still there');
  const draft = await g.ev(`(() => { const cash = state.cash, before = JSON.stringify(parks()); document.querySelector('#sheet [data-action=lotJoin]').click();
    return { draft: !!ldraft && !!ldraft.P, ok: ldraft && !parkCheck(ldraft, parks().indexOf(ldraft.P)).problems.length, apply: /Apply ·/.test(lotDraftHtml()), spent: cash - state.cash, same: JSON.stringify(parks()) === before }; })()`);
  eq(draft, { draft: true, ok: true, apply: true, spent: 0, same: true }, 'it lays the move out with its price, and spends nothing');
  eq(await g.ev(`(() => { commitLot(); return [parks().map((P, i) => parkReached(i)), parkJoins()[0].length]; })()`), [[true, true], 1], 'Apply joins them: both have a way in');
  await g.ev(`undoLast()`);
  eq(await g.ev(`parks().map((P, i) => parkReached(i))`), [false, true], 'and Undo takes it back');
  await g.ev(`(() => { setTool('explore'); updateLabels(); lotWarns.find((el) => el._lot === 'Main lot').onclick(); })()`);
  eq(await g.ev(`[state.tool, roadsTab(), !!ldraft]`), ['roads', 'parking', true], 'the No road in tag lays out the same move');
  await g.ev(`clearRDraft()`);

  // Too far off, or in the day: no Join
  await setup(0.4);
  eq(await g.ev(`(() => { const P = parks()[0]; P.x += 6; netChanged(); return [parkReached(0), joinFix(0)]; })()`), [false, null], 'too far to call nearly joined: only Connect a road');
  await setup(0.4);
  eq(await g.ev(`(() => { const ph = state.phase; state.phase = 'open'; try { joinLot(0); return ldraft; } finally { state.phase = ph; } })()`), null, 'not during the day');

  // Dragged nearly against it by the move handle: pulled in; pulled clear again, it's free and turned as it was
  const drag = await g.ev(`(() => { openRoads('parking'); startLotEdit(0); ldraft.a = 0.08; const h = { k: 'move' }, Q = parks()[1], x = Q.x + parkW(Q) / 2 + parkW(ldraft) / 2;
    handleDrag(h, { x: x + 0.7, z: Q.z + 0.3 }); const near = [Math.abs(ldraft.x - x) < 0.01, ldraft.a];
    handleDrag(h, { x: x + 4, z: Q.z }); const far = [Math.abs(ldraft.x - x - 4) < 0.01, ldraft.a];
    handleDrag(h, { x: x + 0.7, z: Q.z + 0.3 }); commitLot(); return { near, far, reached: parks().map((P, i) => parkReached(i)) }; })()`);
  eq(drag, { near: [true, 0], far: [true, 0.08], reached: [true, true] }, 'the move handle pulls a lot in against another, and lets it go again');

  // Drawn from clear of it, so lined up with the road, ending a few feet away: pulled in and joined too
  const drawn = await g.ev(`(() => { state.parks = [parks()[0]]; parks()[0].x = window.__x; gatesByRoads(); netChanged(); buildLot(); const M = parks()[0], base = JSON.stringify(state.parks), out = { built: 0, cut: 0, offered: 0 };
    openRoads('parking');
    for (let x = -14; x <= 26; x += 2) for (let z = 52; z <= 90; z += 2) for (const [dx, dz] of [[12, 6], [20, 9], [-12, 6], [12, -6], [-20, -9], [20, -9]]) {
      if (rectDist({ x, z }, parkRect(parks()[0])) < 1.6) continue;
      const d = lotFromDrag({ x, z }, { x: x + dx, z: z + dz }); let gap = 99; rectSamples(d, 0.5, (q) => { gap = Math.min(gap, rectDist(q, parkRect(parks()[0]))); });
      if (gap > 0.6 || parkCheck(d).problems.length) continue;
      state.parks.push({ id: 2, name: 'Lot 2', ...d }); netRev++; if (gatesByRoads([parks()[1]]).length) netRev++;
      out.built++; for (const k of [0, 1]) if (!parkReached(k)) { out.cut++; if (joinFix(k)) out.offered++; }
      state.parks = JSON.parse(base); netRev++;
    }
    return out; })()`);
  assert(drawn.built >= 15 && drawn.cut <= 2 && drawn.offered === drawn.cut, `lots drawn within twenty feet of the main lot join it (11 of 29 didn’t), or offer Join to when they’re too far out of line (${JSON.stringify(drawn)})`);
  eq(g.errors, [], 'no page errors');
  return 'Join to, Undo, the tag, pulled in while dragging and drawing';
}
