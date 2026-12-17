// Decor pack (4.76): entrance arch, flagpoles, banner poles, snowman, ice sculpture, fountain, warming hut and skier
// statue. Each fits its footprint, sits in the Decor tab and can be bulldozed; colours and shapes are picked on the
// card (your own colours for flags, banners and the statue) and kept through a reload; the snowman, ice sculpture
// and fountain change with the season; spotlights and the hut's lights come on at dusk; guests rest and warm up in
// the warming hut for free, like at a fire pit.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const NEW = ['gate', 'flags', 'banners', 'snowman', 'icesculpt', 'fountain', 'dome', 'statue'];
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  const fit = await g.ev(`(() => ${JSON.stringify(NEW)}.filter((type) => {
    const s = BTYPES[type], ok = [false, true].every((summer) => { const box = new THREE.Box3().setFromObject(MODELS[type](0, { summer, hue: 1 }).build());
      return box.min.x >= -s.w / 2 - 0.1 && box.max.x <= s.w / 2 + 0.1 && box.min.z >= -s.d / 2 - 0.1 && box.max.z <= s.d / 2 + 0.1; });
    return !(ok && BGROUPS.find((t) => t[0] === 'decor')[2].includes(type) && DOZE_TYPES.includes(type) && isDecor({ type }) && BBLURB[type] && BICON[type]);
  }))()`);
  eq(fit, [], 'every new piece fits its footprint in winter and summer, is in the Decor tab, has an icon and can be bulldozed');

  // Put one of each by the base.
  const ids = await g.ev(`(() => {
    state.cash = 1e8;
    const L = world.buildings.find((b) => b.type === 'lodge'), taken = [];
    const place = (type) => { for (let r = 4; r < 30; r += 0.5) for (let a = 0; a < 24; a++) {
      const x = L.door.x + Math.cos(a / 24 * 6.283) * r, z = L.door.z + Math.sin(a / 24 * 6.283) * r, i = evalBuilding(type, x, z, 0);
      if (i && !(i.problems || []).length) { const b = commitBuilding(i, type, x, z, 0); computeNetwork(); return b.id; }
    } return null; };
    return ${JSON.stringify(NEW)}.map(place);
  })()`);
  assert(ids.every(Boolean), `all eight placed (${ids})`);
  const id = Object.fromEntries(NEW.map((t, i) => [t, ids[i]]));

  // Every card opens; the ones with choices offer them.
  const cards = await g.ev(`(() => ${JSON.stringify(ids)}.map((id) => { const B = bldById(id); select({ kind: 'bld', obj: B }); renderSheet();
    return [B.type, document.querySelectorAll('#sheet [data-action=decorSet]').length, document.querySelectorAll('#sheet [data-own]').length]; }))()`);
  eq(cards, [['gate', 3, 0], ['flags', 3, 3], ['banners', 3, 3], ['snowman', 3, 0], ['icesculpt', 2, 0], ['fountain', 0, 0], ['dome', 0, 0], ['statue', 3, 1]], 'cards offer a set or shape, and your own colours where they apply');

  // A set, then a colour of your own for the middle flag; a red sign; the bear.
  const picked = await g.ev(`(() => {
    const F = bldById(${id.flags}); select({ kind: 'bld', obj: F }); renderSheet();
    document.querySelector('#sheet [data-action=decorSet][data-v="2"]').click();
    const inp = document.querySelector('#sheet [data-own="1"]'); inp.value = '#123456'; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    const cloth = new Set(); F.group.traverse((o) => { if (o.isMesh && o.material.side === THREE.DoubleSide) cloth.add(o.material.color.getHex()); });
    const G = bldById(${id.gate}); select({ kind: 'bld', obj: G }); renderSheet(); document.querySelector('#sheet [data-action=decorSet][data-v="1"]').click();
    const I = bldById(${id.icesculpt}); select({ kind: 'bld', obj: I }); renderSheet(); document.querySelector('#sheet [data-action=decorSet][data-v="1"]').click();
    return { hue: F.hue, cols: F.cols, cloth: cloth.has(0x123456) && cloth.has(FLAG_SETS[2].cols[0]), gate: G.hue, ice: I.hue };
  })()`);
  eq(picked, { hue: 2, cols: [FLAG_BRIGHT[0], 0x123456, FLAG_BRIGHT[2]], cloth: true, gate: 1, ice: 1 }, 'a set, then your own middle flag; a red sign; the bear');

  // The arch shows the resort's name, and follows a rename.
  const named = await g.ev(`(() => { renameResort('Juniper Peak'); const G = bldById(${id.gate}); let ok = false;
    G.group.traverse((o) => { if (o.isMesh && o.material.map && gateSigns.get('JUNIPER PEAK|Red')) ok = ok || o.material === gateSigns.get('JUNIPER PEAK|Red').mat; }); return ok; })()`);
  assert(named, 'the arch’s sign shows the new name');

  // Summer: the snowman and ice melt and the fountain runs; winter brings them back.
  const seasons = await g.ev(`(() => {
    const look = () => ['snowman', 'icesculpt', 'fountain'].map((t) => world.buildings.find((b) => b.type === t).packedLook);
    const w = look(); state.summer = true; pavSeason(); const s = look(); state.summer = false; pavSeason();
    return [w, s, look()];
  })()`);
  eq(seasons, [[true, true, true], [false, false, false], [true, true, true]], 'melted in summer, back in winter');

  // Guests rest and warm up in the warming hut, for free.
  const hut = await g.ev(`(() => {
    const D = bldById(${id.dome});
    let seed = 7; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    demandForDay = () => 1500; state.reputation = 1.3; state.day = 41; state.phase = 'closed'; state.time = DAY_OPEN; openDay(); state.speed = 0;
    let n = 0; while (state.phase === 'open' && state.time < closeTime() && n++ < 99999) simStep(1.5);
    const sv = (D.today && D.today.services) || {};
    return { seats: D.seatsW.length, offers: offers(D), visits: (D.today && D.today.visits) || 0, warm: sv.warm || 0, rest: sv.rest || 0, rev: (D.today && D.today.revenue) || 0 };
  })()`);
  eq([hut.seats, hut.offers, hut.rev], [6, ['warm', 'rest'], 0], 'six seats, rests and warm-ups, free');
  assert(hut.visits > 0 && hut.warm + hut.rest > 0, `guests stopped in the warming hut (${JSON.stringify(hut)})`);

  // Lights: spotlights, the hut, the arch's lanterns and the ice come on at dusk; their beams show.
  const lights = await g.ev(`withLook('night', () => ({ lit: ${JSON.stringify(ids)}.filter((id) => bldLitNow(bldById(id))).map((id) => bldById(id).type), beams: DECOR_BEAM.visible }))`); // as in a Night photo
  const day = await g.ev(`(() => { state.phase = 'closed'; state.time = DAY_OPEN + 60; lookNow = null; updateDusk(); updateEveningGlow(); return DECOR_BEAM.visible; })()`);
  eq(day, false, 'no beams by day');
  eq(lights, { lit: NEW, beams: true }, 'everything is lit at night, spotlight beams too');

  // Saved and reloaded: everything, with its colours, shape and sign.
  await g.ev(`saveNow()`);
  await g.page.reload(); await g.reloaded();
  const back = await g.ev(`${JSON.stringify(ids)}.map((id) => { const b = bldById(id); return b && [b.type, b.hue || 0, b.cols || null]; })`);
  eq(back, [['gate', 1, null], ['flags', 2, [FLAG_BRIGHT[0], 0x123456, FLAG_BRIGHT[2]]], ['banners', 0, null], ['snowman', 0, null], ['icesculpt', 1, null], ['fountain', 0, null], ['dome', 0, null], ['statue', 0, null]], 'decor, colours and shapes survive a reload');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `hut: ${hut.visits} visits (${hut.warm} warm-ups, ${hut.rest} rests)`;
}
const FLAG_BRIGHT = [0xf2c230, 0x2f9e6a, 0x8a4fd1];
