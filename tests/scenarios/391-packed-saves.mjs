// Resorts with thousands of planted trees or big painted areas save small (Granite Pass, Dec 31: 5,678 trees were over half
// of a save 5% off the online limit). Everything has to come back exactly, in order; older saves still load; and a page
// from before 5.11.1 has to see a part it can't build, so it reloads rather than saving over the resort.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  // the written form on its own: every odd case comes back the same, in the same order
  const pure = await g.ev(`(() => {
    const tree = (i, o) => ({ id: 100 + i, type: 'tree', tier: 0, x: r3(-60 + (i % 50) * 1.237), z: r3(90 - i * 0.0713), rot: 0, name: i ? 'Tree ' + (i + 1) : undefined, spent: 400, yday: 0, ...o });
    const cells = []; for (let x = -20; x < 40; x++) for (let z = -10; z < 30; z++) cells.push(cellKey(x, z));
    const mixed = cells.slice().sort((a, b) => (a * 7919) % 1013 - (b * 7919) % 1013);
    const w = { nextId: 9999, trails: [], lifts: [], plans: [], buildings: [
      { id: 1, type: 'lodge', tier: 1, x: 1.23456789, z: 2, rot: 1.8111111111111111, spent: 5, yday: { visits: 1 } },
      ...Array.from({ length: 900 }, (_, i) => tree(i)),
      tree(901, { name: 'Grandpa’s pine' }), tree(902, { name: 'Tree 007' }), tree(903, { x: 1.23456 }), tree(904, { hue: 2 }), tree(905, { rot: -0 }),
      ...Array.from({ length: 40 }, (_, i) => tree(1000 + i, { rot: i * 0.017453292519943295, id: 5000 - i * 3, name: i % 3 ? 'Tree ' + (90 - i) : undefined })),
      ...Array.from({ length: 5 }, (_, i) => tree(2000 + i, { spent: 500 })),
      ...Array.from({ length: 20 }, (_, i) => tree(3000 + i, { yday: undefined })),
    ], areas: [{ id: 5, kind: 'learn', name: 'Small', cells: cells.slice(0, 50) }, { id: 6, kind: 'hub', name: 'Big', cells }, { id: 7, kind: 'glade', name: 'Mid', cells: cells.slice(3, 9) }, { id: 8, kind: 'learn', name: 'Brushed', cells: mixed }],
      ponds: [{ id: 9, name: 'Pond', cells: mixed.slice(0, 300), lv: 4 }] };
    const J = JSON.stringify, was = J(w), p = J(packWorld(w)), q = unpackWorld(JSON.parse(p));
    const sorted = (o) => J(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
    const older = JSON.parse(was);
    return { same: sorted(q) === sorted(older), untouched: J(w) === was, was: was.length, now: p.length, negZero: JSON.parse(p).buildings.filter((b) => b.type === 'tree').length,
      old: unpackWorld(older) === older, odd: [...unknownParts(q)], raw: [...unknownParts(JSON.parse(p))], future: [...unknownParts(unpackWorld({ buildings: [{ type: 'packed', f: 2 }] }))] };
  })()`);
  assert(pure.same, 'trees, areas and ponds come back exactly, in order');
  assert(pure.untouched, 'packing leaves the original alone');
  assert(pure.now < pure.was * 0.35, `and take far less room (${pure.was} → ${pure.now})`);
  eq(pure.old, true, 'a save with nothing packed passes straight through');
  eq([pure.odd, pure.raw, pure.future], [[], ['packed'], ['packed']], 'unpacked it has no unknown parts; a page that can’t unpack it sees one');

  // in the game: plant a forest, save, reload the page
  const before = await g.ev(`(() => {
    for (let i = 0; i < 600; i++) addBuilding({ id: world.nextId++, type: 'tree', tier: 0, x: -30 + (i % 30) * 1.1, z: 60 + Math.floor(i / 30) * 1.1, rot: 0, name: 'Tree ' + (i + 1), spent: 400, padY: null, yday: { visits: 0, services: {}, revenue: 0, profit: 0 } });
    window.__look = () => JSON.stringify([serializeWorld().buildings, serializeWorld().areas]);
    saveNow(); return { look: __look(), n: world.buildings.length, raw: JSON.stringify(serializeWorld().buildings).length, saved: JSON.stringify(JSON.parse(localStorage.getItem(saveKey())).world.buildings).length };
  })()`);
  assert(before.saved < before.raw / 4, `600 planted trees save small (${before.raw} → ${before.saved})`);
  await g.page.reload(); await g.reloaded(); await g.click('#startBtn'); await g.wait(300);
  eq(await g.ev(`world.buildings.length`), before.n, 'every building is back after a reload');
  assert((await g.ev(`JSON.stringify([serializeWorld().buildings, serializeWorld().areas])`)) === before.look, 'and exactly as it was');
  eq(await g.ev(`staleFor`), '', 'nothing thinks the save is from a newer version');
  eq(g.errors, [], 'no page errors');
  return `packed saves: ${pure.was} → ${pure.now} characters, all intact`;
}
