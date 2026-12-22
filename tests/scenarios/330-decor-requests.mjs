// Player requests, Dec 18–19 (4.78): a chairlift bench (an old lift chair guests rest on, in a picked colour) and
// spare T-bars in the Decor tab; a mesh fence can be winter only (taken down to post bases in summer); building and
// lot tags step aside while a lift is placed or moved.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const NEW = ['chairbench', 'tbars', 'platters']; // spare platters: 4.84.2
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  const fit = await g.ev(`(() => ${JSON.stringify(NEW)}.filter((type) => {
    const s = BTYPES[type], box = new THREE.Box3().setFromObject(MODELS[type](0, { hue: 1 }).build());
    const ok = box.min.x >= -s.w / 2 - 0.1 && box.max.x <= s.w / 2 + 0.1 && box.min.z >= -s.d / 2 - 0.1 && box.max.z <= s.d / 2 + 0.1;
    return !(ok && BGROUPS.find((t) => t[0] === 'decor')[2].includes(type) && DOZE_TYPES.includes(type) && isDecor({ type }) && BBLURB[type] && BICON[type]);
  }))()`);
  eq(fit, [], 'all fit their footprint, are in the Decor tab, have an icon and a blurb, and can be bulldozed');

  const ids = await g.ev(`(() => {
    state.cash = 1e8;
    const L = world.buildings.find((b) => b.type === 'lodge');
    const place = (type) => { for (let r = 4; r < 30; r += 0.5) for (let a = 0; a < 24; a++) {
      const x = L.door.x + Math.cos(a / 24 * 6.283) * r, z = L.door.z + Math.sin(a / 24 * 6.283) * r, i = evalBuilding(type, x, z, 0);
      if (i && !(i.problems || []).length) { const b = commitBuilding(i, type, x, z, 0); computeNetwork(); return b.id; }
    } return null; };
    return ${JSON.stringify(NEW)}.map(place);
  })()`);
  assert(ids.every(Boolean), `all placed (${ids})`);
  const [chair, tbars, platters] = ids;

  // The chair seats two and rests skiers like a bench; its colour is picked on the card and kept.
  const bench = await g.ev(`(() => { const B = bldById(${chair}); select({ kind: 'bld', obj: B }); renderSheet();
    const swatches = document.querySelectorAll('#sheet [data-action=bulbHue]').length;
    document.querySelector('#sheet [data-action=bulbHue][data-v="2"]').click();
    let red = false; B.group.traverse((o) => { if (o.isMesh && o.material.color && o.material.color.getHex() === FENCE_COLS[2].hex) red = true; });
    return { seats: bspec(B).seats, offers: OFFERS.chairbench, swatches, hue: B.hue, red, label: /Colour · Red/.test($('sheet').textContent) }; })()`);
  eq(bench, { seats: 2, offers: ['rest'], swatches: 5, hue: 2, red: true, label: true }, 'two seats, a rest stop, and a colour picked on its card');
  // Guests rest on it during a busy day, for free.
  const rest = await g.ev(`(() => {
    const B = bldById(${chair});
    let seed = 7; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    demandForDay = () => 1500; state.reputation = 1.3; state.day = 41; state.phase = 'closed'; state.time = DAY_OPEN; openDay(); state.speed = 0;
    let n = 0; while (state.phase === 'open' && state.time < closeTime() && n++ < 99999) simStep(1.5);
    const sv = (B.today && B.today.services) || {}, r = { seats: B.seatsW.length, rest: sv.rest || 0, rev: (B.today && B.today.revenue) || 0 };
    while (state.phase === 'open') simStep(1.5);
    nextDay(); return r;
  })()`);
  assert(rest.seats === 2 && rest.rest > 0 && rest.rev === 0, `guests rested on the chairlift bench for free (${JSON.stringify(rest)})`);
  eq(await g.ev(`(() => { const B = bldById(${tbars}); select({ kind: 'bld', obj: B }); renderSheet(); return /Spare T-bars/.test($('sheet').textContent); })()`), true, 'the T-bars card opens');

  // A winter-only fence: taken down to post bases in summer, back in winter, kept through a reload.
  const F = await g.ev(`(() => {
    const L = world.buildings.find((b) => b.type === 'lodge');
    for (let r = 4; r < 16; r += 0.5) for (let a = 0; a < 16; a++) {
      const o = { x: L.door.x + Math.cos(a / 16 * 6.283) * r, z: L.door.z + Math.sin(a / 16 * 6.283) * r };
      pickBuilding('mfence'); chainTap(o); chainTap({ x: o.x + 2, z: o.z }); chainTap({ x: o.x + 4, z: o.z });
      if (!draft.info || draft.info.problems.length) continue;
      buildBuildingDraft(); setTool('explore');
      return world.buildings.find((b) => b.type === 'mfence').id;
    }
    return null;
  })()`);
  assert(F, 'a fence fits by the lodge');
  const mesh = `(() => { const B = bldById(${F}); return B.group.children.some((m) => m.material && m.material.map === FENCE_TEX); })()`;
  await g.ev(`select({ kind: 'bld', obj: bldById(${F}) }); renderSheet()`);
  eq(await g.ev(`document.querySelector('#sheet [data-action=fenceWinter][data-v="0"]').getAttribute('aria-pressed')`), 'true', 'a new fence stands all year');
  await g.click('#sheet [data-action=fenceWinter][data-v="1"]');
  eq(await g.ev(`[bldById(${F}).winter, ${mesh}]`), [true, true], 'winter only: still up in winter');
  eq(await g.ev(`(() => { state.summer = true; pavSeason(); const B = bldById(${F}); return [${mesh}, B.group.children.length > 0, !!pickBldAt]; })()`), [false, true, true], 'in summer the mesh comes down, leaving post bases to tap');
  eq(await g.ev(`(() => { state.summer = false; pavSeason(); return ${mesh}; })()`), true, 'back up in winter');
  // An all-year fence keeps its mesh in summer.
  await g.ev(`select({ kind: 'bld', obj: bldById(${F}) }); renderSheet()`);
  await g.click('#sheet [data-action=fenceWinter][data-v="0"]');
  eq(await g.ev(`(() => { state.summer = true; pavSeason(); const r = [bldById(${F}).winter, ${mesh}]; state.summer = false; pavSeason(); return r; })()`), [undefined, true], 'all year: up in summer too');
  await g.ev(`select({ kind: 'bld', obj: bldById(${F}) }); renderSheet()`);
  await g.click('#sheet [data-action=fenceWinter][data-v="1"]');
  await g.ev('saveNow()'); await g.page.reload(); await g.reloaded(); await g.click('#startBtn');
  eq(await g.ev(`[bldById(${F}).winter, bldById(${chair}).hue, !!bldById(${tbars}), bldById(${platters}).type]`), [true, 2, true, 'platters'], 'winter only, the chair’s colour, the T-bars and the platters survive a reload');

  // Building tags step aside while a lift is placed, and come back after.
  const tags = await g.ev(`(() => {
    const L = world.buildings.find((b) => b.type === 'lodge'), seen = [], pl = placeLabel;
    placeLabel = (el, x, y, z, v) => { if (el === L.labelEl) seen.push(v); return pl(el, x, y, z, v); };
    cam.viewH = 60; labelsOn.bld = true;
    const look = () => { seen.length = 0; updateLabels(); return seen[0]; };
    const before = look(); setTool('lift'); const placing = look(); setTool('explore'); const after = look();
    placeLabel = pl;
    return [!!before, !!placing, !!after];
  })()`);
  eq(tags, [true, false, true], 'the lodge’s tag hides while placing a lift');

  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `chairlift bench: ${rest.rest} rests`;
}
