// A closed trail's lights stay off (James Rothman, Dec 7), and learning areas get snow guns and an Open/Close switch
// (his ideas, Dec 4 and Dec 7).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e6`);

  // Lights: two lit trails at night, then close one of them.
  const lights = await g.ev(`(() => {
    const [a, b] = realTrails(); a.lit = b.lit = true; rebuildLights(); computeNetwork();
    return withLook('night', () => { updateNightLights();
    const all = lampSpots.length, onA = lampSpots.filter((p) => p.t === a).length, glow0 = lampGlow.geometry.drawRange.count;
    setOpen('trail', a, false); updateNightLights();
    const glow1 = lampGlow.geometry.drawRange.count, onlyOpen = lampsOn.every((p) => p.t.open), sig1 = lampOnSig;
    setOpen('trail', a, true); updateNightLights();
    return { all, onA, glow0, glow1, onlyOpen, sig1, glow2: lampGlow.geometry.drawRange.count, sig2: lampOnSig }; });
  })()`);
  assert(lights.onA > 0 && lights.all > lights.onA, `both trails have lamps (${lights.onA} of ${lights.all})`);
  eq([lights.glow0, lights.glow1, lights.onlyOpen], [lights.all, lights.all - lights.onA, true], 'closing a lit trail turns its lamps off; the other trail stays lit');
  eq(lights.glow2, lights.all, 'reopening it turns them back on');
  assert(lights.sig1 !== lights.sig2, 'the night light map repaints when a lit trail closes or opens');
  await g.ev(`(() => { for (const t of realTrails()) t.lit = false; rebuildLights(); })()`);

  // A learning area with a magic carpet, as in scenario 28.
  const built = await g.ev(`(() => { setTool('clear'); state.landMode = 'area'; state.brushR = 3.6;
    for (let z = 56; z >= 40; z -= 2) for (const x of [-12, -8, -4, -1]) areaPaintAt({ x, z });
    commitArea(); const i = evalLift({ x: -6, z: 54 }, { x: -7, z: 44 }, 'carpet'); if (i.problems.length) return i.problems.join('|');
    commitLift(i, 'carpet'); computeNetwork(); syncLabels(); setTool('explore');
    return world.trails.filter((t) => t.virtual && !t.glade).length; })()`);
  eq(built, 4, 'a learning area with a carpet and its four lines');

  // Bare ground: the area can't run, and its card says so.
  const bare = await g.ev(`(() => { const A = world.areas[0]; for (const k of A.cells) NS[Math.round(keyZ(k) + HALF) * NV + Math.round(keyX(k) + HALF)] = 2;
    NS.fill(2); refreshSnowState(todayWx()); loReset(); select({ kind: 'area', obj: A }); renderSheet();
    return { open: learningOpen(), text: $('sheet').textContent }; })()`);
  eq(bare.open, false, 'bare learning area: nobody can learn on it');
  assert(/Not enough snow to learn on/.test(bare.text) && /Add snowmaking/.test(bare.text), 'the card says it is bare and offers snowmaking');

  // Add snowmaking from its card.
  const cost = await g.ev(`snowmakingCost(world.areas[0])`), cash0 = await g.ev(`state.cash`), aCost0 = await g.ev(`world.areas[0].cost`);
  await g.page.locator('[data-action=smInstall]').click();
  const sm = await g.ev(`(() => { const A = world.areas[0], mine = gunSpots.filter((s) => s.t === A);
    const edge = (k) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !A.set.has(cellKey(keyX(k) + dx, keyZ(k) + dz)));
    return { sm: A.sm, guns: mine.length, want: gunCount(A), onEdge: mine.every((s) => edge(cellKey(s.x, s.z))), spent: state.cash, cost: A.cost,
      all: smAll().includes(A.sm), installed: smGunsInstalled(), baseSkip: baseGunZone().every((k) => !A.cells.some((c) => Math.round(keyZ(c) + HALF) * NV + Math.round(keyX(c) + HALF) === k)) }; })()`);
  eq(sm.sm, { on: true, mode: 'auto', target: 24 }, 'snowmaking added, on Auto to 24 inches');
  eq([cash0 - sm.spent, sm.cost - aCost0], [cost, cost], 'it costs what the card said, and counts toward the area (for its refund)');
  assert(sm.guns === sm.want && sm.guns >= 1, `its guns stand on the map (${sm.guns} of ${sm.want})`);
  eq(sm.onEdge, true, 'the guns stand round the edge of the area, out of the beginners’ way');
  eq(sm.all, true, 'All snow guns includes the learning area');
  eq(sm.baseSkip, true, 'base snowmaking doesn’t count the learning area’s ground twice');

  // Cold nights make snow until the area opens.
  const made = await g.ev(`(() => { const A = world.areas[0], d0 = hubDepth(A); let nights = 0, cost = 0;
    while (nights < 8 && hubDepth(A) < A.sm.target) { const r = runSnowmaking(5); cost += r.cost; nights++; }
    refreshSnowState(todayWx()); loReset();
    return { d0, d1: hubDepth(A), nights, cost, ran: A.smRanTonight, open: learningOpen(), lines: world.trails.filter((t) => t.virtual && !t.glade).every((t) => t.snowOk) }; })()`);
  assert(made.d1 >= 24 && made.cost > 0 && made.ran, `cold nights make snow on the area (${made.d0.toFixed(1)} → ${made.d1.toFixed(1)} in ${made.nights} nights, $${made.cost})`);
  eq([made.lines, made.open], [true, true], 'with snow made, the learning area opens');
  const again = await g.ev(`runSnowmaking(5), world.areas[0].smRanTonight`);
  eq(again, false, 'on Auto the guns rest once the area has enough');

  // Close and reopen it from its card.
  await g.ev(`(() => { select({ kind: 'area', obj: world.areas[0] }); renderSheet(); })()`);
  await g.click('[data-action=learnOpen]');
  const shut = await g.ev(`(() => { loReset(); syncLabels(); labelsDirty = true; updateLabels && updateLabels(); const A = world.areas[0];
    return { closed: A.closed, lines: world.trails.filter((t) => t.virtual && !t.glade).every((t) => !t.open), open: learningOpen(), text: $('sheet').textContent, label: A.labelEl ? A.labelEl.textContent : '' }; })()`);
  eq([shut.closed, shut.lines, shut.open], [true, true, false], 'closing the learning area closes its lines');
  assert(/Open learning area/.test(shut.text) && /Closed: first-timers start/.test(shut.text), 'the card shows it closed');
  assert(/Closed/.test(shut.label), `the map label says Closed (${shut.label})`);

  // Survives a reload, closed and with its guns.
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  const back = await g.ev(`(() => { const A = world.areas[0]; loReset(); return { closed: A.closed, sm: A.sm, lines: world.trails.filter((t) => t.virtual && !t.glade).every((t) => !t.open), guns: gunSpots.filter((s) => s.t === A).length, open: learningOpen() }; })()`);
  eq([back.closed, back.sm.on, back.lines, back.guns, back.open], [true, true, true, sm.guns, false], 'closed with its guns after a reload');
  await g.ev(`(() => { select({ kind: 'area', obj: world.areas[0] }); renderSheet(); })()`);
  await g.click('[data-action=learnOpen]');
  eq(await g.ev(`(() => { loReset(); return [world.areas[0].closed, learningOpen()]; })()`), [undefined, true], 'reopened');

  // Phone width: the card fits.
  await g.page.setViewportSize({ width: 390, height: 844 }); await g.wait(200);
  eq(await g.ev(`(() => { const s = $('sheet'); return s.scrollWidth <= s.clientWidth + 1; })()`), true, 'the learning area card fits a phone');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
