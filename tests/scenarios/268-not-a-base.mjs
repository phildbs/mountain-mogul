// From Cedar Peak's feedback (Ridgeback, Dec 3): "My base area says that there is no trail back to base even though
// it's on bottom of mountain". An area painted on the valley floor behind the ridge isn't base ground (no lot reaches it
// without a climb), and its card asked for a trail back instead of saying a lot would make it a base. Pressing Open with
// every base lift stopped, or every trail closed by hand, also blamed the snow.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { mountain: 'ridgeback' });
  await g.click('#startBtn'); await g.wait(300);
  const conn = await g.ev(`(() => {
    state.welcomed = true; select(null); state.cash = 1e8;
    state.land = PARCELS.filter((p) => p.id !== MOUNTAIN.townParcel).map((p) => ({ id: p.id, own: 'buy', rent: 0, wait: 0, price: 1 })); applyLand(); terrainRev++;
    const low = (x, z) => inProperty(x, z) && trueY(x, z) < MOUNTAIN.baseH + 3.5;
    const pick = (want) => { for (let z = -HALF + 4; z < HALF - 10; z += 2) for (let x = -HALF + 4; x < HALF - 10; x += 2) {
      const cells = []; let near = false;
      for (let dz = -3; dz < 9; dz++) for (let dx = -3; dx < 9; dx++) if (isBase({ x: x + dx, z: z + dz })) near = true; // well clear of base ground
      for (let dz = 0; dz < 6; dz++) for (let dx = 0; dx < 6; dx++) if (low(x + dx, z + dz) === want.low) cells.push(cellKey(x + dx, z + dz));
      if (!near && cells.length === 36) return cells; } };
    const card = (cells) => { const a = { id: world.nextId++, name: 'Test area', kind: 'hub', cells }; addArea(a); computeNetwork(); return hubSheet(a).match(/class="conn">([^<]*)/)[1]; };
    return [card(pick({ low: true })), card(pick({ low: false }))];
  })()`);
  assert(/Not part of a base/.test(conn[0]) && /parking lot/.test(conn[0]), 'an area on the valley floor behind the ridge says a lot would make it a base: ' + conn[0]);
  eq(conn[1], 'Needs a trail or lift leading back to the base.', 'an area up the mountain still asks for a way home');

  // Open with nothing running: the toast names the real reason
  const g2 = await openGame(browser, url);
  await g2.click('#startBtn'); await g2.wait(300);
  await g2.ev(SETUPS.juniperStarter); await g2.ev(SETUPS.midwinter);
  const why = await g2.ev(`(() => { const out = [], msgs = [], ot = toast; toast = (m) => msgs.push(m);
    const tryIt = (f, undo) => { f(); computeNetwork(); msgs.length = 0; openDay(); out.push([state.phase, msgs[0] || '']); undo(); computeNetwork(); };
    tryIt(() => world.lifts.forEach((L) => setOpen('lift', L, false)), () => world.lifts.forEach((L) => setOpen('lift', L, true)));
    tryIt(() => realTrails().forEach((t) => setOpen('trail', t, false)), () => realTrails().forEach((t) => setOpen('trail', t, true)));
    tryIt(() => realTrails().forEach((t) => { t.open = false; t.snowClosed = true; }), () => realTrails().forEach((t) => { t.open = true; t.snowClosed = undefined; }));
    toast = ot; return out; })()`);
  eq(why.map((w) => w[0]), ['closed', 'closed', 'closed'], 'none of them opens');
  assert(/lift from the base is stopped/.test(why[0][1]), 'stopped lifts are named: ' + why[0][1]);
  assert(/trail that leads back to the base is closed/.test(why[1][1]), 'closed trails are named: ' + why[1][1]);
  assert(/enough snow/.test(why[2][1]), 'trails shut for snow still say snow: ' + why[2][1]);
  eq([...g.errors, ...g2.errors], [], 'no page errors');
}
