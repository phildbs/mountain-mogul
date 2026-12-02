// Grooming fleet, step 6: the switch-over. A resort saved before the fleet gets a free garage and groomers sized for its
// trails, and a card saying so; a hired crew grooms as before for a week until it has groomers; the free garage costs
// nothing and comes with free groomers; a free groomer sold goes back to the gift. A new resort gets the hired week only.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  // a resort from before the fleet: saved with it off
  const g = await openGame(browser, url, { query: '?groom=0' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  eq(await g.ev(`(() => { saveNow(); const sv = loadSave(); return ['fleetGift' in sv.clock, 'hired' in sv.clock]; })()`), [false, false], 'with the fleet off, nothing new is saved');

  // opened with the fleet on: the gift, and the card
  await g.page.goto(url + '?groom=1'); await g.reloaded();
  await g.click('#startBtn');
  await g.page.waitForFunction(() => window.__dbg("!$('crisis').hidden"), null, { timeout: 8000 });
  const gift = await g.ev(`({ ...state.fleetGift, hired: state.hired, card: $('crisis').textContent })`);
  assert(gift.cats >= 1 && gift.cats <= 12 && gift.garage === true && gift.tier === (gift.cats <= 2 ? 0 : gift.cats <= 4 ? 1 : 2), `a free garage with groomers for its trails (${gift.cats}, size ${gift.tier})`);
  eq(gift.hired, 7, 'and a week of the hired crew');
  assert(/Groomers of your own/.test(gift.card) && /free/.test(gift.card), 'a card explains it');
  await g.click('#fleetGo');
  eq(await g.ev(`[state.tool, draft.btype, draft.btier, $('crisis').hidden]`), ['bld', 'garage', gift.tier, true], 'Place it starts placing the free garage');
  await g.ev(`setTool('explore')`);
  eq(await g.ev(`(() => { saveNow(); applySave(loadSave()); return [state.fleetGift.seen, state.fleetGift.cats]; })()`), [true, gift.cats], 'the gift is kept, and the card shown once');

  // the hired crew grooms as before, and counts down
  const hired = await g.ev(`(() => { const want = realTrails().filter((t) => t.groomed).reduce((a, t) => a + groomCost(t), 0); openDay(); state.speed = 0;
    const r = { cost: today.exp.grooming, want, gn: realTrails().map((t) => t.gn), left: state.hired, tonight: groomTonightHtml() };
    while (state.phase === 'open') simStep(1.5); $('report').hidden = true; state.phase = 'closed'; showReport(); r.note = /A hired crew groomed your trails last night/.test($('rpBody').innerHTML); $('report').hidden = true; return r; })()`);
  eq([hired.cost, hired.gn, hired.left, hired.note], [hired.want, [true, true], 6, true], 'a hired crew grooms every trail at the old price, for one night fewer');
  assert(/a hired crew grooms every open trail/.test(hired.tonight) && /Place my free garage/.test(hired.tonight), 'the Trails list says so, with a button to place the garage');

  // the free garage: costs nothing, comes with free groomers, and the hired crew stands down
  const placed = await g.ev(`(() => { const c0 = state.cash, G = state.fleetGift; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, G.tier);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); return { build: v.build, site: c0 - state.cash === v.treeSet.size * TREE_COST + v.grading, cats: B.cats, free: B.free, left: G.cats, used: !G.garage, hired: hiredOn() }; } } } })()`);
  eq([placed.build, placed.site, placed.cats, placed.free, placed.used, placed.hired], [0, true, Math.min([2, 4, 8][gift.tier], gift.cats), Math.min([2, 4, 8][gift.tier], gift.cats), true, false], 'the garage is free, filled with free groomers; the hired crew stands down');
  eq(placed.cats + placed.left, gift.cats, 'every free groomer is in it or still to come');
  // a free groomer sold goes back to the gift, no cash; bought again, it's free
  const resale = await g.ev(`(() => { const B = world.buildings.find((b) => b.type === 'garage'), c0 = state.cash, l0 = state.fleetGift.cats;
    buyGroomer(B, -1); const sold = [state.cash - c0, state.fleetGift.cats - l0, B.free]; buyGroomer(B, 1); return { sold, back: [state.cash - c0, state.fleetGift.cats - l0, B.free] }; })()`);
  eq(resale.sold[0], 0, 'selling a free groomer brings no cash');
  eq(resale.sold[1], 1, 'it goes back to the gift');
  eq(resale.back[0], 0, 'and buying it again is free');
  eq(await g.ev(`(() => { saveNow(); applySave(loadSave()); const B = world.buildings.find((b) => b.type === 'garage'); return [B.cats > 0, B.free === B.cats, state.fleetGift.garage]; })()`), [true, true, false], 'all kept in the save');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // a new resort: the hired week, no gift
  const n = await openGame(browser, url, { query: '?groom=1' });
  await n.click('#startBtn'); await n.wait(300);
  await n.ev(SETUPS.juniperStarter);
  eq(await n.ev(`(() => { saveNow(); applySave(loadSave()); return [state.fleetGift, state.hired, hiredOn()]; })()`), [null, 7, true], 'a new resort: no gift, a week of the hired crew');
  assert(/hired crew grooms your trails/.test(await n.ev(`advice().map((a) => a.text).join(' ')`)), 'What next? says to build a garage before they go');
  await n.page.close();
}
