// Grooming fleet, step 2 (hidden behind ?groom=1): a groomer garage goes where its groomers can reach your trails, its
// card says which trails it reaches, and groomers are bought and sold on it overnight and kept in the save.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const off = await openGame(browser, url, { query: '?groom=0' });
  await off.click('#startBtn'); await off.wait(200);
  eq(await off.ev(`(() => { setTool('bld'); setBTab('services'); renderSheet(); const on = !!document.querySelector('#sheet [data-v=garage]'); setTool('explore'); return on; })()`), false, 'hidden with ?groom=0');
  await off.page.close();

  const g = await openGame(browser, url, { query: '?groom=1' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter);
  eq(await g.ev(`(() => { setTool('bld'); setBTab('services'); renderSheet(); const on = !!document.querySelector('#sheet [data-v=garage]'); setTool('explore'); return on; })()`), true, 'under Build › Services');

  // a spot beside the trails reaches them all; one far from them is refused
  const placed = await g.ev(`(() => { state.cash = 5e6; const ids = realTrails().map((t) => t.id).sort().join();
    for (let k = 0; k < 200; k++) { const x = 0 + (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 0);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); return { reach: [...v.reach].sort().join(), ids, id: B.id, cats: B.cats || 0 }; } } }
    return null; })()`);
  assert(placed, 'found a spot by the base');
  eq(placed.reach, placed.ids, 'a garage by the base reaches both trails (joined at the top station)');
  eq(placed.cats, 0, 'it comes with no groomers');
  const far = await g.ev(`(() => { for (let x = -60; x <= 60; x += 10) for (let z = -50; z <= 50; z += 10) { const v = evalBuilding('garage', x, z, 0, false, null, null, 0);
    if (v.problems.some((p) => /couldn’t reach any of your trails/.test(p))) return v.problems.find((p) => /reach/.test(p)); } return ''; })()`);
  assert(/couldn’t reach any of your trails/.test(far), 'far from every trail: refused');
  // a spot being placed has no id: checking a far spot first mustn't make every later spot look out of reach (Liam, Dec 2)
  eq(await g.ev(`(() => { const B = world.buildings.find((b) => b.type === 'garage'); garageReach({ x: -60, z: -50, rot: 0, tier: 0 }); return garageReach({ x: B.x, z: B.z, rot: B.rot, tier: 0 }).size; })()`), placed.reach.split(',').length, 'each spot checked on its own');

  // a trail on its own, joined to nothing, is out of reach, and the card names it
  // a trail ending in the base away from the others is reached across the base (Phil, Dec 2); one up on the mountain,
  // touching nothing, is out of reach and named on the card
  const lone = await g.ev(`(() => { const make = (path) => { const pts = path.map(([x, z]) => ({ x, z, y: heightAt(x, z) })); commitTrail(evalTrail(pts, 'medium'), pts, 'medium'); computeNetwork();
      return realTrails().find((q) => Math.hypot(q.samples[0].x - path[0][0], q.samples[0].z - path[0][1]) < 2); };
    const base = make([[-40, 5], [-42, 30], [-40, 52]]), hi = make([[40, -30], [42, -5], [44, 15]]); base.name = 'Base Run'; hi.name = 'Lonely Run';
    const B = world.buildings.find((b) => b.type === 'garage'), r = garageReach(B); return { base: r.has(base.id), hi: r.has(hi.id), text: reachText(r) }; })()`);
  eq([lone.base, lone.hi], [true, false], 'a trail ending in the base is reached; one joined to nothing is not');
  assert(/^3 of 4 trails\. Its groomers can’t get to Lonely Run/.test(lone.text), 'and named: ' + lone.text);

  // groomers: bought and sold overnight, up to the bays, kept in the save; not during the day
  const buy = await g.ev(`(() => { const B = world.buildings.find((b) => b.type === 'garage'), c0 = state.cash;
    buyGroomer(B, 1); buyGroomer(B, 1); buyGroomer(B, 1); const full = B.cats, paid = c0 - state.cash;
    buyGroomer(B, -1); const back = state.cash - (c0 - paid);
    select({ kind: 'bld', obj: B }); renderSheet(); const card = document.getElementById('sheet').textContent;
    return { full, paid, back, cats: B.cats, card: card.includes('Groomers · 1 of 2 bays') && card.includes('3 of 4 trails. Its groomers can’t get to Lonely Run') }; })()`);
  eq(buy, { full: 2, paid: 360000, back: 90000, cats: 1, card: true }, 'two fit a small garage; one sells back for half; the card shows them and its reach');
  eq(await g.ev(`(() => { const B = world.buildings.find((b) => b.type === 'garage'); saveNow(); applySave(loadSave()); return world.buildings.find((b) => b.type === 'garage').cats; })()`), 1, 'kept in the save');
  eq(await g.ev(`(() => { const B = world.buildings.find((b) => b.type === 'garage'); return [planBlds(opsState().plans[planFor(state.day)]).includes(B), bldStaff(B, 'open')]; })()`), [false, 0], 'no opening hours and no day staff: its drivers are paid with the grooming');
  eq(await g.ev(`(() => { openDay(); state.speed = 0; const B = world.buildings.find((b) => b.type === 'garage'), c = state.cash; buyGroomer(B, 1); return [B.cats, state.cash === c]; })()`), [1, true], 'no buying while the resort is open');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
