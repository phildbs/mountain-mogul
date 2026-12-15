// Bowls (Evan's forum idea, Dec 15): a glade without the forest. Painted over open ground with Trail › Bowl, stored as a
// glade with thin: 'bowl'. Only trees on its ski lines go; it rates by terrain (at least blue); a fall there is an
// ordinary fall (no tree multiplier, never serious from trees) and patrol reaches it at full speed.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter);
  // the slope beside the lift, as in 81-glades: first painted over forest in Bowl mode, which says to make it a glade
  const forest = await g.ev(`(() => { state.cash = 1e8; const L = world.lifts[0];
    const dx = L.b.x - L.a.x, dz = L.b.z - L.a.z, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    window.bowlSpots = []; for (let f = 0.98; f > 0.02; f -= 0.04) bowlSpots.push({ x: L.a.x + dx * f + nx * 12, z: L.a.z + dz * f + nz * 12 });
    openGladeTool('bowl'); clearAreaDraft(); state.brushR = 4;
    for (const p of bowlSpots) areaPaintAt(p);
    const i = areaDraftInfo(); return { swap: i.swap, problems: i.problems.length, n: i.n, trees0: i.trees0, sheet: landSheet().includes('data-v="glade">Make it a glade') }; })()`);
  eq([forest.swap, forest.problems > 0, forest.sheet], ['glade', true, true], `forest is no bowl, and the sheet offers a glade (${forest.trees0} trees on ${forest.n} squares)`);
  // clear the slope, then paint again in Glade mode: open ground offers a bowl; switching keeps the painting
  const open = await g.ev(`(() => { clearAreaDraft(); const gone = new Set(); for (const p of bowlSpots) treesInBrush(p, 6, (t) => gone.add(t)); clearTreeSet(gone);
    openGladeTool('glade'); clearAreaDraft(); for (const p of bowlSpots) areaPaintAt(p);
    const a = areaDraftInfo(), n = areaDraft.cells.size;
    document.querySelector('[data-action="trailMode"][data-v="bowl"]').click();
    const b = areaDraftInfo();
    return { swapA: a.swap, n, kept: areaDraft.cells.size, kind: state.gladeKind, problems: b.problems, swapB: b.swap, lines: b.lines, rating: b.rating, trees: b.treeSet.size, cost: b.cost, prep: b.prep, title: document.querySelector('#sheet h3')?.textContent }; })()`);
  eq(open.swapA, 'bowl', 'open ground in Glade mode offers a bowl');
  eq([open.kept, open.kind, open.title], [open.n, 'bowl', 'New bowl'], 'switching to Bowl keeps what was painted');
  eq([open.problems, open.swapB], [[], null], 'the bowl can be marked');
  assert(open.lines > 0 && open.rating >= 1, `it has ski lines and rates at least blue: ${JSON.stringify(open)}`);
  eq(open.cost, open.prep + open.trees * 120, 'price is marking plus each tree cleared');
  // the density line, with trees planted on the painted ground (they count as forest too): just under 0.35 a square
  // is a bowl, from 0.35 a glade
  eq(await g.ev(`(() => { const cells = [...areaDraft.cells], n = cells.length, need = Math.ceil(n * GLADE_MIN_TREES), add = [];
    let k = 0; const plant = () => { const c = cells[k++], b = bldShell({ id: world.nextId++, type: 'tree', tier: 0, x: keyX(c) + 0.2, z: keyZ(c) + 0.1, rot: 0, spent: 0, yday: null, padY: null }); b.name = 'Tree'; addBuilding(b); add.push(b); };
    while (gladeTreeCount(cells) < need - 1) plant();
    const under = [gladeTreeCount(cells), areaDraftInfo().swap]; plant(); const at = [gladeTreeCount(cells), areaDraftInfo().swap];
    for (const b of add) removeBuilding(b); return [under[0] === need - 1, under[1], at[0] === need, at[1], areaDraftInfo().swap]; })()`), [true, null, true, 'glade', null], 'under 0.35 trees a square is a bowl, from 0.35 a glade, planted trees included');
  // mark it: cash, trees on the lines only, a bowl's settings on every line
  const A = await g.ev(`(() => { const cash = state.cash, i = areaDraftInfo(), alive0 = trees.alive.reduce((a, b) => a + b, 0); commitArea();
    const A = world.areas.find(isBowl), lines = world.trails.filter((t) => t.glade === A.id);
    return { paid: cash - state.cash, cost: i.cost, cleared: alive0 - trees.alive.reduce((a, b) => a + b, 0), trees: i.treeSet.size, thin: A.thin, kind: A.kind, name: A.name,
      lines: lines.map((t) => [t.reachable, t.returns, t.bowl, t.gladeRisk, t.gladeSevere, trailSign(t) >= Math.max(1, t.an.rating)]), learn: isLearn(A), sm: smArea(A) }; })()`);
  eq([A.kind, A.thin, A.learn, A.sm], ['glade', 'bowl', false, false], 'a bowl is a glade with thin: bowl, not a learning area and no snow guns');
  eq(A.paid, A.cost, 'it costs what the sheet said');
  assert(A.cleared <= A.trees, `only trees on the lines went (${A.cleared} of ${A.trees} quoted)`);
  assert(A.lines.length && A.lines.every((l) => l[0] && l[1] && l[2] === true && l[3] === 1 && l[4] === 0 && l[5]), `every line is reachable, returns, and skis as a bowl: ${JSON.stringify(A.lines)}`);
  // undo puts it all back
  eq(await g.ev(`(() => { const cash = state.cash; undoLast(); const back = !world.areas.some(isBowl) && !world.trails.some((t) => t.glade) && state.cash > cash; window.redoBowl = () => { openGladeTool('bowl'); clearAreaDraft(); for (const p of bowlSpots) areaPaintAt(p); commitArea(); return world.areas.find(isBowl); }; return back && !!redoBowl(); })()`), true, 'undo removes the bowl and refunds it');
  // a bowl stays open ground: no replanting in it
  eq(await g.ev(`(() => { const A = world.areas.find(isBowl), k = A.cells[Math.floor(A.cells.length / 2)]; return replantBlocks().get(k); })()`), 'in a bowl, which stays open', 'trees can’t be planted in a bowl');
  // a midwinter day: guests ski it, and it is never groomed or charged for grooming
  await g.ev(SETUPS.midwinter);
  const day = await g.ev(`(() => { state.reputation = 1.2; openDay(); let n = 0; while (state.time < 840 && n < 190000) { simStep(1.5); n++; }
    const lines = world.trails.filter((t) => t.bowl), runs = lines.reduce((m, t) => m + (today.trailRuns[t.id] || 0), 0), by = lines.map((t) => today.trailRuns[t.id] || 0);
    while (state.phase === 'open' && n < 190000) { simStep(1.5); n++; } if (state.phase === 'report') nextDay(); return { runs, by, open: lines.every((t) => t.open && t.snowOk !== false) }; })()`);
  assert(day.open && day.runs > 0, `guests ski the bowl (${day.runs} runs by 2 PM, by line ${day.by})`);
  // the fall risk, compared directly: the same line as a bowl and as an Open glade, in powder
  const risk = await g.ev(`(() => { state.phase = 'closed'; openDay(); state.speed = 0;
    const t = world.trails.find((o) => o.bowl), p = makeGuest({ id: null }, t.samples[0].x, t.samples[0].z); Object.assign(p, { ab: 3, pref: 3, fs: false, ate: true, lunchAt: 2000, leaveAt: 2000 });
    const at = (bowl, x) => { const q = { ...p, T: t, s: 2, st: 'ski', seen: {} }, sv = [t.bowl, t.gladeRisk, t.surface, t.crowd], rnd = Math.random; let first = true;
      Object.assign(t, { bowl, gladeRisk: bowl ? 1 : GLADE_THIN.open.risk, surface: 'powder', crowd: 0 });
      Math.random = () => (first ? ((first = false), x) : 0.999);
      try { updateSki(q, 1); } finally { Math.random = rnd; [t.bowl, t.gladeRisk, t.surface, t.crowd] = sv; }
      return q.st === 'hurt'; };
    const edge = (bowl) => { let lo = 0, hi = 1e-2; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (at(bowl, m)) lo = m; else hi = m; } return lo; };
    return edge(false) / edge(true); })()`);
  assert(Math.abs(risk - 15) < 0.01, `an Open glade in powder is 12 × 1.25 = 15 times as risky as the same bowl (${risk.toFixed(3)})`);
  // a fall in the bowl: counted once against it, never serious, no tree; patrol at full speed
  const fall = await g.ev(`(() => { state.cash = 1e8; const base = world.buildings[0]; let B;
    for (let dz = -12; dz <= 16 && !B; dz += 4) for (let dx = -20; dx <= 20 && !B; dx += 4) { const x = base.x + dx, z = base.z + dz, i = evalBuilding('patrol', x, z, 0); if (!i.problems.length) B = commitBuilding(i, 'patrol', x, z, 0); }
    state.phase = 'closed'; openDay(); state.speed = 0; state.time = 600; schedule = []; guests = []; gById.clear(); today.injuries = 0;
    const A = world.areas.find(isBowl), t = world.trails.find((o) => o.glade === A.id), sm = t.samples[Math.floor(t.samples.length / 2)];
    const p = makeGuest({ id: null }, sm.x, sm.z); Object.assign(p, { ate: true, lunchAt: 2000, leaveAt: 2000, ab: 2 }); guests.push(p); gById.set(p.id, p);
    p.T = t; p.s = Math.floor(t.samples.length / 2) * 0.5; const rnd = Math.random; Math.random = () => 0; try { injure(p, t); } finally { Math.random = rnd; }
    const th = JSON.stringify(p.th);
    for (const c of B.crew) Object.assign(c, { st: 'idle', target: null, x: p.x + 40, z: p.z });
    patrolStep(0); const c = B.crew.find((o) => o.target === p.id), x0 = c.x; patrolStep(1); const moved = Math.abs(c.x - x0);
    window.bowlGuest = p.id; window.bowlHut = B.id;
    return { st: p.st, severe: p.severe, glade: p.glade === A.id, day: today.glades[A.id], injuries: today.injuries, tree: /tree/i.test(th), th, moved, full: PATROL_SPEED }; })()`);
  eq([fall.st, fall.severe, fall.glade, fall.injuries], ['hurt', false, true, 1], 'one ordinary fall, counted against the bowl');
  eq([fall.day.n, fall.day.severe, fall.tree], [1, 0, false], `no serious tree injury, and no tree in the thought (${fall.th})`);
  assert(Math.abs(fall.moved - fall.full) < 1e-6, `patrol heads there at full speed (${fall.moved} of ${fall.full})`);
  // saves: mid-rescue, the bowl and its injured guest come back as they were
  const saved = await g.ev(`(() => { const s = JSON.parse(JSON.stringify(saveData(true))); applySave(s); const A = world.areas.find(isBowl), p = gById.get(bowlGuest);
    return { bowl: !!A && A.thin === 'bowl', lines: world.trails.filter((t) => t.glade === A.id).every((t) => t.bowl && t.gladeRisk === 1 && t.gladeSevere === 0 && trailSign(t) >= 1), guest: !!p && p.glade === A.id && !p.severe }; })()`);
  eq(saved, { bowl: true, lines: true, guest: true }, 'a bowl, its lines and its injured guest survive a reload');
  // the day report: falls, not tree collisions, even after a rename
  const rep = await g.ev(`(() => { const A = world.areas.find(isBowl); for (const k of Object.keys(today.exp)) today.exp[k] = 0; endDay(); const r = state.lastReport, G = r.glades.find((o) => o.bowl);
    A.name = 'Renamed Bowl'; showReport(r); const html = $('rpBody').innerHTML; return { G, falls: /1 fall in <b>/.test(html), tree: html.includes('tree collision') }; })()`);
  assert(rep.G && rep.G.n >= 1 && rep.G.bowl, `the report keeps the bowl and its falls: ${JSON.stringify(rep.G)}`);
  eq([rep.falls, rep.tree], [true, false], 'the report says falls, not tree collisions');
  eq(await g.ev(`(() => { const r = { ...state.lastReport, glades: [{ name: 'Old Glade', n: 2, severe: 1, resp: 0, reached: 0, unhelped: 0 }] }; showReport(r); return $('rpBody').innerHTML.includes('2 tree collisions in <b>Old Glade</b>'); })()`), true, 'older reports without the marker still read as glades');
  // the Trails list and sheet name it a bowl; no grooming bill
  const ui = await g.ev(`(() => { if (state.phase === 'report') nextDay(); const A = world.areas.find(isBowl); select({ kind: 'area', obj: A }); const sheet = areaSheet(A);
    listView.trails.filter = 'all'; const list = trailsList();
    const want = realTrails().filter((t) => runnable(t) && t.groomed).reduce((a, t) => a + groomCost(t), 0);
    return { sheet: sheet.includes('Bowl ·') && sheet.includes('Warning signs') && !sheet.includes('Tree collisions'), list: list.includes('<span class="muted">Bowl</span>') && list.includes('Bowls 1'), groom: finishNight() === want }; })()`);
  eq(ui, { sheet: true, list: true, groom: true }, 'the sheet and Trails list say bowl, and it is never groomed');
  // an older glade cleared bare stays a glade (tree risk and all) until the player makes it a bowl
  const old = await g.ev(`(() => { state.phase = 'closed'; const L = world.lifts[0], dx = L.b.x - L.a.x, dz = L.b.z - L.a.z, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    const spots = []; for (let f = 0.98; f > 0.02; f -= 0.04) spots.push({ x: L.a.x + dx * f - nx * 12, z: L.a.z + dz * f - nz * 12 });
    state.gladeThin = 'open'; openGladeTool(); clearAreaDraft(); for (const p of spots) areaPaintAt(p); const i = areaDraftInfo(); if (i.problems.length) return { problems: i.problems };
    commitArea(); const A = world.areas.find((o) => isGlade(o) && !isBowl(o));
    const gone = new Set(); for (const k of A.cells) treesInBrush({ x: keyX(k), z: keyZ(k) }, 0.8, (t) => gone.add(t)); clearTreeSet(gone);
    const s = JSON.parse(JSON.stringify(saveData(false))); applySave(s); const B = world.areas.find((o) => isGlade(o) && !isBowl(o)), t = world.trails.find((o) => o.glade === B.id);
    const before = [isBowl(B), t.bowl, t.gladeRisk], offer = areaSheet(B).includes('data-action="gladeBowl"');
    select({ kind: 'area', obj: B }); const btn = document.createElement('button'); btn.dataset.action = 'gladeBowl'; sheetAct(btn);
    const t2 = world.trails.find((o) => o.glade === B.id);
    return { problems: [], before, offer, after: [isBowl(B), t2.bowl, t2.gladeRisk] }; })()`);
  eq(old.problems, [], 'a second, open glade can be cut');
  eq(old.before, [false, false, GLADE_THIN_OPEN_RISK], 'a cleared glade is still a glade');
  eq([old.offer, old.after], [true, [true, true, 1]], 'and can be made a bowl');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `bowl ${A.name}: ${A.lines.length} lines (runs by 2 PM ${day.by.join("/")}), ${A.cleared} trees cleared; Open glade is ${risk.toFixed(1)}× as risky in powder`;
}
const GLADE_THIN_OPEN_RISK = 12;
