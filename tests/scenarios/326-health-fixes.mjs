// Fixes from the Health tab (Dec 17): a save with buildings or lifts from a newer version fetches the newest game once,
// then opens without them and saves nothing over it (4.69 stopped loading part-way on a rink); a trail whose two points
// are on top of each other is refused instead of stopping the game; a launch that never finishes says how far it got;
// a save the server turns away as signed out says so in plain words, and a mountain over the five-online limit says so
// on its card.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(`state.resortName = 'Future Resort'; saveNow()`);
  const look = `[world.lifts.length, world.trails.length, world.buildings.length]`;
  const before = await g.ev(look);

  // 1. a trail with both points in one place: no exception, nothing to build, and the game keeps running
  const T = await g.ev(`(() => { setTool('trail'); const L = world.lifts[0], p = { x: L.b.x + 3, z: L.b.z + 3 };
    const out = [];
    for (const d of [0, 0.01]) { draft.pts = [{ ...p }, { x: p.x + d, z: p.z }]; draft.dirty = true; recomputeTrailDraft();
      out.push([draft.info.samples.length < 2, draft.info.an.problems.some((m) => /too short/.test(m)), draft.info.cost]); }
    const n = world.trails.length; buildDraft(); out.push(world.trails.length === n);
    draft.pts = [{ ...p }, { x: p.x, z: p.z + 30 }]; draft.dirty = true; recomputeTrailDraft(); out.push(draft.info.samples.length > 2);
    const t = world.trails[0], moved = evalTrailMove(t, [{ ...t.pts[0] }, { ...t.pts[0] }], t.width, false, null); out.push(moved.an.problems.length > 0);
    setTool('explore'); return out; })()`);
  eq(T, [[true, true, 0], [true, true, 0], true, true, true], 'a too-short trail is refused, then a real one is judged again');

  // 2. a launch that didn't finish says how far it got
  await g.ev(`(() => { leaving = true; localStorage.setItem('mm.booting', JSON.stringify({ t: Date.now() - 5000, stage: 'mountain', away: true })); })()`);
  await g.page.reload(); await g.reloaded();
  const B = await g.ev(`(() => { const sent = (JSON.parse(localStorage.getItem('FAKE_DB')).errors || []).map((x) => ({ message: x.message, ctx: x.context })), r = errQueue.concat(sent).find((x) => /didn’t finish loading/.test(x.message)); return { seen: [...errSeen].some((m) => /didn’t finish loading/.test(m)), mark: localStorage.getItem('mm.booting'), stage: (r && r.ctx && r.ctx.stage) || null }; })()`);
  assert(B.seen, 'the unfinished launch is reported');
  eq(B.stage, 'mountain', 'with how far it got');
  eq(B.mark, null, 'this launch finished and cleared its note');
  await g.click('#startBtn'); await g.wait(300);
  eq(await g.ev(look), before, 'the resort is back');

  // 3. a newer version's building and lift: the page fetches the newest game once, then opens without them, saving nothing
  const raw = await g.ev(`(() => { leaving = true; const sv = JSON.parse(localStorage.getItem(saveKey())); const B = sv.world.buildings[0];
    sv.world.buildings.push({ ...B, id: 9001, type: 'zamboni', x: B.x + 20 }); sv.world.lifts.push({ ...sv.world.lifts[0], id: 9002, type: 'funicular' });
    const s = JSON.stringify(sv); localStorage.setItem(saveKey(), s); return s; })()`);
  await g.page.reload();
  await g.page.waitForURL(/[?&]u=\d+/, { timeout: 15000 }); await g.reloaded();
  const N = await g.ev(`({ stale: !!staleFor, bar: !document.getElementById('updateBar').hidden, text: document.querySelector('#updateBar span').textContent,
    reported: [...errSeen].some((m) => /parts this version can’t build/.test(m)), name: state.resortName })`);
  eq([N.stale, N.bar, N.reported, N.name], [true, true, true, 'Future Resort'], 'opened read-only with a note to reload');
  assert(/newer version/.test(N.text), 'the bar says why: ' + N.text);
  await g.click('#startBtn'); await g.wait(300);
  eq(await g.ev(look), before, 'shown without the parts it can’t build');
  await g.ev(`state.cash -= 1000; saveNow(); CLOUD.lastUp = 0; cloudSave(false)`); await g.wait(300);
  eq(await g.ev(`localStorage.getItem(saveKey())`), raw, 'and the save keeps them, untouched');

  // 4. visiting a resort with parts this page can't build: shown without them, nothing reloads
  eq(await g.ev(`(() => { const odd = unknownParts(JSON.parse(${JSON.stringify(raw)}).world); return [...odd].sort(); })()`), ['funicular', 'zamboni'], 'both parts found');
  eq(await g.ev(`unknownParts({ buildings: [{ type: 'parking' }, { type: 'lodge' }], lifts: [{ type: 'double' }] }).size`), 0, 'old satellite lots and known parts pass');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // 5. saves turned away online: as signed out (a lost sign-in) and over the five-mountain limit
  const h = await openGame(browser, url);
  await h.ev(`__fakeSwitch('player-1', 'p@example.com')`); await h.wait(500);
  await h.click('#startBtn'); await h.wait(300);
  await h.ev(SETUPS.juniperStarter); await h.ev(`saveNow()`);
  await h.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.rows = d.rows.filter((r) => r.id !== slots.active);
    d.rows.push({ id: slots.active, owner: 'someone-else', public: false, summary: { name: 'X' }, save: null, updated_at: new Date(0).toISOString() }); localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await h.ev(`CLOUD.lastUp = 0; CLOUD.sentJson = ''; cloudSave(true)`); await h.wait(600);
  const P = await h.ev(`CLOUD.error`);
  assert(/lost its sign-in/.test(P) && !/schema\.sql/.test(P), 'plain words for a save turned away: ' + P);
  await h.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.rows = d.rows.filter((r) => r.id !== slots.active);
    for (let k = 0; k < 5; k++) d.rows.push({ id: 'other-' + k, owner: CLOUD.uid, public: false, summary: { name: 'Other ' + k }, save: null, updated_at: new Date().toISOString() });
    localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await h.ev(`CLOUD.lastUp = 0; CLOUD.sentJson = ''; cloudSave(true)`); await h.wait(600);
  eq(await h.ev(`[/5 mountains online/.test(CLOUD.error), !!activeSlot().full]`), [true, true], 'over the limit: said, and noted on the mountain');
  eq(await h.ev(`slotRows().find((r) => r.id === slots.active).full`), true, 'its card says it is only in this browser');
  await h.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.rows = d.rows.filter((r) => r.id !== 'other-0'); localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await h.ev(`CLOUD.lastUp = 0; CLOUD.sentJson = ''; cloudSave(true)`); await h.wait(600);
  eq(await h.ev(`[CLOUD.error, !!activeSlot().full]`), ['', false], 'room made: it saves online and the note goes');
  eq(h.errors, [], 'no page errors');
  await h.page.close();
  return 'newer saves, short trails, unfinished launches and turned-away saves are all handled';
}
