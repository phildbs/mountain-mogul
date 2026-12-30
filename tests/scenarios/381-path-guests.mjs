// Who uses the paths (Dec 30): cross-country skiers and snowshoers buy a trail pass at the Nordic center and go round, hikers
// and walkers go free in summer. Everyone gets back, a save in the middle of the day keeps them where they were, and a
// resort without paths has none of it.
import { openGame, eq, assert } from '../harness.mjs';
const HELP = `window.__D = { fine: () => { Object.assign(todayWx(), { hi: 24, lo: 10, type: 'sunny', snow: 0 }); refreshSnowState(todayWx()); }, sat: () => { while (dateOf(state.day).getUTCDay() !== 6) state.day++; },
  night: () => { while (state.phase === 'open') simStep(1.5); $('report').hidden = true; if (state.phase !== 'closed') nextDay(); },
  run: (t = 2000) => { let most = 0, lost = 0, jumps = 0; const last = new Map(); while (state.phase === 'open' && state.time < t) { simStep(1.5); let n = 0;
    for (const g of guests) { if (g.st !== 'path') { last.delete(g.id); continue; } n++; const p = pathPos(g), q = last.get(g.id); if (!p || !isFinite(p.x + p.y + p.z)) { lost++; continue; } if (q && Math.hypot(p.x - q.x, p.z - q.z) > 0.6) jumps++; last.set(g.id, p); }
    most = Math.max(most, n); } return { most, lost, jumps }; } }; 0`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?pathDemo=1' });
  await g.page.waitForFunction(() => document.getElementById('pathDemo') && !document.getElementById('pathDemo').hidden);
  await g.ev(HELP);

  // a fine Saturday with a Nordic center
  const win = await g.ev(`(() => { __D.night(); __D.sat(); __D.fine(); openDay(); const a = __D.run(), r = state.lastReport;
    return { ...a, late: guests.filter((q) => q.st === 'path').length, rev: r.rev.nordic, text: $('report').textContent, types: world.buildings.map((b) => b.type) }; })()`);
  assert(win.most > 10 && win.rev > 1000, `skiers and snowshoers come and pay (${win.most} at once, $${win.rev})`);
  eq([win.lost, win.jumps, win.late], [0, 0, 0], 'nobody lost, nobody jumps, everyone back by the end');
  assert(/Trail passes and rentals/i.test(win.text), 'the report lists trail passes');
  for (const t of ['nordic', 'viewpoint', 'shelter']) assert(win.types.includes(t), `the preview has a ${t}`);

  // saved at noon and loaded: the same people in the same places, and the day still finishes
  const mid = await g.ev(`(() => { __D.night(); __D.sat(); __D.fine(); openDay(); __D.run(720);
    const who = () => guests.filter((q) => q.st === 'path').map((q) => { const p = pathPos(q); return [q.pth, q.pi, p.x, p.z]; }), A = who();
    applySave(JSON.parse(JSON.stringify(saveData(true)))); afterLoad(); const B = who(); let off = 0;
    for (let i = 0; i < A.length; i++) if (!B[i] || A[i][0] !== B[i][0] || A[i][1] !== B[i][1] || Math.hypot(A[i][2] - B[i][2], A[i][3] - B[i][3]) > 0.1) off++;
    const phase = state.phase, e = __D.run(); return { n: A.length, m: B.length, off, phase, lost: e.lost, end: state.phase !== 'open' }; })()`);
  assert(mid.n > 5, `people were out at noon (${mid.n})`);
  eq([mid.m, mid.off, mid.phase, mid.lost, mid.end], [mid.n, 0, 'open', 0, true], 'a mid-day save keeps everyone on the paths');

  // a day that fills to its limit still has places for them
  const cap = await g.ev(`(() => { __D.night(); __D.sat(); __D.fine(); const lim = (n) => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].cap = n; }; lim(250); openDay(); lim(0); const p = schedule.filter((e) => e.evt === 'xc' || e.evt === 'snow').reduce((a, e) => a + e.size, 0), all = schedule.reduce((a, e) => a + e.size, 0); return { p, all }; })()`);
  assert(cap.p >= 5 && cap.p <= 12, `a full day keeps some places for path guests (${JSON.stringify(cap)})`);

  // too steep a narrow path is only for summer; no Nordic center means no cross-country
  const rule = await g.ev(`(() => { __D.night(); const by = (n) => allPaths().find((b) => b.name === n), o = by('Overlook Path'), h = by('Hermit Path'), w = by('Beaver Meadow'), a = [pathOpen(o, 'snow'), pathOpen(h, 'snow'), pathOpen(w, 'xc'), pathOpen(h, 'xc')];
    select({ kind: 'bld', obj: nordics()[0] }); sheetAct({ dataset: { action: 'removeYes' } }); const left = nordics().length; __D.sat(); __D.fine(); openDay(); const x = __D.run(), r = state.lastReport;
    return { a, left, xc: (r.paths || {}).xc || 0, rev: r.rev.nordic || 0, lost: x.lost }; })()`);
  eq(rule, { a: [false, true, true, false], left: 0, xc: 0, rev: 0, lost: 0 }, 'steep paths wait for summer, and there is no cross-country without a center');

  // First Tracks: not on the menus and not placed until its scores lock
  const ft = await g.ev(`(() => { __D.night(); const keep = state.cmp, C = [{ x: -30, z: 50 }, { x: -50, z: 46 }, { x: -62, z: 50 }], has = (q) => !!$('sheet').querySelector(q);
    const look = () => { const o = []; setTool('trail'); renderSheet(); o.push(has('[data-v=pathw]')); setTool('bld'); draft.btype = null; setBTab('leisure'); renderSheet(); o.push(has('[data-v=nordic]'), has('[data-v=rink]')); setBTab('decor'); renderSheet(); o.push(has('[data-v=viewpoint]'), has('[data-v=bench]'), evalPath(C, 'pathn').problems.some((p) => /this season/.test(p))); setTool('explore'); return o; };
    const S = SEASONS['first-tracks'], k0 = [S.locks, S.closes], far = '2099-01-01T00:00:00Z', past = '2020-01-01T00:00:00Z'; state.cmp = { id: 'first-tracks', run: 1, y: 1, years: [] };
    S.locks = S.closes = far; const during = look(); S.locks = past; const voting = [...look(), tubeOk(), heliOk(), hrsOk(), bigOk(), snwSeason()]; visiting = { id: 'x', name: 'X' }; const visit = [pathsOk(), tubeOk(), heliOk(), hrsOk(), bigOk(), snwSeason()]; visiting = null;
    S.closes = past; const over = look(); [S.locks, S.closes] = k0; state.cmp = keep; return { during, voting, visit, over, not: look() }; })()`);
  const all = [true, true, true, true, true, false];
  eq(ft, { during: [false, false, true, false, true, true], voting: [...all, true, true, true, true, true], visit: [false, false, false, false, false, false], over: all, not: all }, 'no paths in an open season; everything once scores lock, but a visited entry plays as it was entered until the votes are in');

  // summer: hikers and walkers, free; hikers come even with every lift shut
  const sum = await g.ev(`(() => { __D.night(); enterSummer(); openDay(); const a = __D.run(), r = state.lastReport; __D.night(); for (const L of world.lifts) L.open = false; computeNetwork(); openDay(); const opened = state.phase === 'open', b = __D.run(), q = state.lastReport;
    return { ...a, rev: r.rev.nordic || 0, opened, most2: b.most, lost2: b.lost, guests2: q.guests }; })()`);
  assert(sum.most > 3 && sum.most2 > 3 && sum.guests2 > 3, `hikers come in summer, lifts or not (${JSON.stringify(sum)})`);
  eq([sum.lost, sum.jumps, sum.rev, sum.opened, sum.lost2], [0, 0, 0, true, 0], 'hiking is free, and a summer day opens for hikers alone');
  eq(g.errors, [], 'no page errors');

  // a resort without paths: nobody is planned and no dice are rolled, so its days go as they always did
  const p = await openGame(browser, url); await p.click('#startBtn'); await p.wait(200);
  const none = await p.ev(`(() => { const R = Math.random; let n = 0; Math.random = () => { n++; return R(); }; const d = JSON.stringify(pathDemand()), s = pathSchedule(); const rolls = n; Math.random = R; return { d, s: s && s.length, rolls }; })()`);
  eq([none.s || 0, none.rolls], [0, 0], `nothing changes without paths (${JSON.stringify(none)})`);
  eq(p.errors, [], 'no page errors without paths');
}
