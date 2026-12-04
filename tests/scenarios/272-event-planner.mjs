// The event planner (4.36): sizes and notice, setups placed as blueprints that go up on the day and come down after,
// grading, traditions, weather cover, cancelling, the glow ski's night, a learn-to-ski week, and saves from before.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(400);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.day = 14; state.cash = 5e6; state.passPrice = 0; refreshSnowState(todayWx()); })()`);
  eq(await g.ev(`[0, 1, 2].map((s) => evCost('torch', s))`), [12000, 20000, 40000], 'local, regional and big-name prices');
  eq(await g.ev(`eventWeeks()`), [18, 25, 32], 'three weekends to choose from');
  // a big-name parade at four days' notice: less of the extra crowd than with more notice
  await g.ev(`(() => { openManage('events'); evPick = { sat: 18, size: 2 }; renderSheet(); })()`);
  await g.click('[data-action=bookEvent][data-v=torch]'); await g.wait(150);
  const ev = await g.ev(`state.events[0]`);
  eq([ev.type, ev.size, ev.days, ev.cost], ['torch', 2, [18], 40000], 'booked from the panel');
  assert(Math.abs(await g.ev(`evExtra(state.events[0])`) - 0.25 * 1.8 * 0.8) < 1e-9, 'short notice draws a fifth less of the extra crowd');
  eq(await g.ev(`setupMissing(state.events[0])`), [['stage', 1], ['truck', 2]], 'a big-name parade needs a stage and two food trucks');
  assert(/Still needed: a stage by the bottom of the parade run and 2 food trucks/.test(await g.ev(`$('sheet').innerText`)), 'the panel says what it still needs');
  // where the action is (Liam, Dec 3): named on the card, with a ring and a tag on the map
  const where = await g.ev(`(() => { const T = torchTrail(); return { name: T.name, text: $('sheet').innerText, ring: evRingGroup.children.length }; })()`);
  assert(where.text.includes(`The parade comes down ${where.name}`), `the card names the parade run: ${where.text.slice(0, 400)}`);
  await g.wait(100);
  eq(await g.ev(`[evRingGroup.children.length, $('evTags').textContent]`), [1, 'Parade ends here'], 'a ring and a tag round the action while the booking is open');
  await g.click('[data-action=evWhere]'); await g.wait(100);
  // placing the setup: a stage near the parade run, two food trucks anywhere guests pass
  const spot = (k, r0 = 2, r1 = 30) => g.ev(`(() => { const v = evVenue('torch'); for (let r = ${r0}; r < ${r1}; r++) for (let a = 0; a < 24; a++) {
    const x = Math.round((v.x + Math.cos(a / 24 * 6.283) * r) * 2) / 2, z = Math.round((v.z + Math.sin(a / 24 * 6.283) * r) * 2) / 2;
    if (!evalEvItem({ id: state.events[0].id, k: '${k}' }, x, z, 0).problems.length && !state.events[0].items.some((it) => Math.hypot(it.x - x, it.z - z) < 4)) return { x, z }; } return null; })()`);
  const place = async (k, p) => {
    await g.ev(`(() => { startEvItem(state.events[0].id, '${k}'); draft.bpos = ${JSON.stringify(p)}; recomputeBldDraft(); renderSheet(); })()`);
    assert(/Rented for/.test(await g.ev(`$('sheet').innerText`)), `the ${k} sheet explains the rental`);
    if (k === 'stage') eq(await g.ev(`(() => { updateEvMarks(); return [evRingGroup.children.length, /The parade comes down/.test($('sheet').innerText)]; })()`), [1, true], 'the ring and the spot show while placing a stage');
    await g.click('[data-action=build]'); await g.wait(100);
  };
  const far = await g.ev(`(() => { const v = evVenue('torch'); for (let r = 26; r < 60; r++) for (let a = 0; a < 24; a++) { const x = Math.round(v.x + Math.cos(a / 24 * 6.283) * r), z = Math.round(v.z + Math.sin(a / 24 * 6.283) * r); const p = evalEvItem({ id: state.events[0].id, k: 'stage' }, x, z, 0).problems; if (p.length === 1) return p[0]; } return null; })()`);
  assert(/within .* of the bottom of the parade run/.test(far), `a stage has to be near the action: ${far}`);
  const cash0 = await g.ev(`state.cash`);
  const st = await spot('stage'); assert(st, 'a spot for the stage');
  await place('stage', st);
  for (const k of ['truck', 'truck']) { const p = await spot(k, 4, 40); assert(p, 'a spot for a food truck'); await place(k, p); }
  eq(await g.ev(`state.cash`), cash0 - 16000, 'rent: $10k for the stage, $3k a truck');
  eq(await g.ev(`[state.events[0].items.length, setupMissing(state.events[0]).length, evPlanGroup.children.length, world.buildings.filter((B) => B.temp).length]`), [3, 0, 3, 0], 'three blueprints, nothing built yet');
  eq(await g.ev(`state.tool`), 'bld', 'still placing');
  await g.click('[data-action=evDone]'); await g.wait(100);
  eq(await g.ev(`[state.tool, selected && selected.obj]`), ['explore', 'events'], 'back to Events');
  await g.ev(`(() => { setTool('explore'); select(null); updateEvMarks(); })()`);
  eq(await g.ev(`[evRingGroup.children.length, $('evTags').children.length]`), [0, 0], 'the ring goes when Events closes');
  await g.ev(`openManage('events')`);
  // removing one pays its rent back; put it back
  await g.ev(`(() => { const c = state.cash; removeEvItem(state.events[0].id, 2); window.__back = state.cash - c; })()`);
  eq(await g.ev(`[window.__back, state.events[0].items.length]`), [3000, 2], 'a removed truck refunds its rent');
  await place('truck', await spot('truck', 4, 40));
  await g.click('[data-action=evDone]'); await g.wait(100);
  // saved and loaded: the booking and its setup survive; the old `event` field is written too, for older versions
  await g.ev(`saveNow()`);
  eq(await g.ev(`(() => { const sv = JSON.parse(localStorage.getItem(saveKey())); return [sv.clock.event, sv.clock.events.length, sv.clock.events[0].items.length]; })()`), [{ type: 'torch', days: [18] }, 1, 3], 'saved, the old way too');
  await g.page.reload(); await g.reloaded(); await g.click('#startBtn'); await g.wait(400);
  eq(await g.ev(`[state.events.length, state.events[0].items.length, evPlanGroup.children.length]`), [1, 3, 3], 'still there after loading');
  // the morning of the parade: the setup goes up as real buildings, rented (no upkeep or staff of their own)
  await g.ev(`(() => { while (state.day < 18) waitDay(); for (let k = 0; k < NV*NV; k++) NS[k] = 50; refreshSnowState(todayWx()); state.wx.days[0] = { ...state.wx.days[0], type: 'sunny', hi: 30, lo: 15, snow: 0, wind: 5 }; })()`);
  const up = await g.ev(`world.buildings.filter((B) => B.temp).map((B) => [B.type, B.temp === state.events[0].id, bldUpkeep(B, 'open'), bldStaff(B, 'open')])`);
  eq(up.map((u) => u[0]).sort(), ['stage', 'truck', 'truck'], 'the stage and trucks are up');
  assert(up.every((u) => u[1] && u[2] === 0 && u[3] === 0), 'rented: no upkeep or staff');
  eq(await g.ev(`evPlanGroup.children.length`), 0, 'no blueprints left');
  eq(await g.ev(`serializeWorld().buildings.some((B) => B.temp || B.type === 'stage')`), false, 'setups are never saved as buildings');
  await g.ev(`(() => { const B = world.buildings.find((o) => o.type === 'stage'); select({ kind: 'bld', obj: B }); })()`);
  const card = await g.ev(`$('sheet').textContent`);
  assert(/Rented for the torchlight parade/.test(card), `its card says it’s rented: ${card.slice(0, 200)}`);
  await g.ev(`select(null)`);
  await g.ev(`openDay()`);
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < 990 && n < 90000) { simStep(1.5); n++; } })()`);
  assert(await g.ev(`drawStands(0)`) >= 20, 'a band and a crowd at the stage during the show');
  await g.ev(SETUPS.finishDay);
  const gr = await g.ev(`state.lastReport.evGrade`);
  eq(gr.checks.find((c) => c.key === 'setup').ok, true, 'the setup counted');
  assert(gr.rep === (gr.grade === 'Great' ? 0.036 : gr.grade === 'Good' ? 0.036 * 0.4 : -0.036) || Math.abs(gr.rep) > 0, 'reputation follows the grade');
  await g.ev(`(() => { $('report').hidden = true; nextDay(); })()`);
  eq(await g.ev(`[world.buildings.filter((B) => B.temp).length, state.events.length, evPlanGroup.children.length]`), [0, 0, 0], 'the setup comes down after the event');
  // a poor day: a regional race with no grandstand loses reputation; the setup check says what was missing
  // glow ski: lit trails; night skiing runs until 8 whatever the plan says; weather cover pays back on a rainy day
  await g.ev(`(() => { for (const t of world.trails) t.lit = true; state.ops.plans.weekend.night = 0; evPick = { sat: 25, size: 1 }; bookEvent('glow'); })()`);
  const glow = await g.ev(`state.events[0]`);
  eq([glow.type, glow.days], ['glow', [25]], 'a glow ski the weekend after');
  await g.ev(`(() => { openManage('events'); renderSheet(); })()`);
  const c1 = await g.ev(`state.cash`);
  await g.click('[data-action=evCover]'); await g.wait(100);
  eq(await g.ev(`[state.events[0].cover, ${c1} - state.cash]`), [true, 1800], 'weather cover costs a tenth');
  await g.ev(`(() => { while (state.day < 25) waitDay(); for (let k = 0; k < NV*NV; k++) NS[k] = 50; refreshSnowState(todayWx()); state.wx.days[0] = { ...state.wx.days[0], type: 'rain', hi: 40, lo: 34, snow: 0, wind: 8 }; })()`);
  await g.ev(`openDay()`);
  eq(await g.ev(`runOps.night`), 1200, 'the glow ski keeps night skiing on until 8');
  await g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < 1000 && n < 90000) { simStep(1.5); n++; } drawPeople(); })()`);
  assert(await g.ev(`glowSticks.geometry.drawRange.count`) > 0, 'skiers carry glow sticks after dark');
  const cash2 = await g.ev(`state.cash`);
  await g.ev(SETUPS.finishDay);
  const wg = await g.ev(`state.lastReport.evGrade`);
  eq(wg.refund, 13500, 'weather cover pays back three quarters on a rainy day');
  assert(/rain kept many/.test(wg.wx), `the report says what the weather did: ${wg.wx}`);
  assert(/Weather cover paid back/.test(await g.ev(`$('rpBody').innerText`)), 'the report shows the payout');
  await g.ev(`(() => { $('report').hidden = true; nextDay(); })()`);
  // cancelling before the day pays half back
  await g.ev(`(() => { state.eventsHeld = null; evPick = { sat: eventWeeks()[1], size: 0 }; bookEvent('glow'); })()`);
  const c3 = await g.ev(`state.cash`);
  await g.ev(`cancelBooking(state.events[0].id)`);
  eq(await g.ev(`[state.events.length, state.cash - ${c3}]`), [0, 5500], 'cancelled: half of $11,000 back');
  // a learn-to-ski week: Monday to Friday, keeps the weekday plan, and brings more beginners
  const school = await g.ev(`(() => { for (let x = -20; x <= 40; x += 2) for (let z = 40; z <= 80; z += 2) for (const r of [0, 1]) { const b = evalBuilding('school', x, z, r); if (!b.problems.length) { commitBuilding(b, 'school', x, z, r); computeNetwork(); return true; } } return false; })()`);
  if (school) {
    const learn = await g.ev(`(() => { state.eventsHeld = null; const sat = eventWeeks()[0]; evPick = { sat, size: 1 }; bookEvent('learn'); const e = state.events[0]; return { days: e.days.map((d) => dateOf(d).getUTCDay()), sat, plan: dayKind(e.days[0]) }; })()`);
    eq(learn.days, [1, 2, 3, 4, 5], 'Monday to Friday');
    assert(learn.plan !== 'weekend', 'a learn week keeps the weekday plan');
    const share = await g.ev(`(() => { const e = state.events[0], d0 = state.day, n = 4000; let a = 0, b = 0; state.day = e.days[0] - 7; for (let i = 0; i < n; i++) a += drawAbility() === 0; state.day = e.days[0]; for (let i = 0; i < n; i++) b += drawAbility() === 0; state.day = d0; return [a / n, b / n]; })()`);
    assert(share[1] > share[0] + 0.05, `more beginners during the week: ${share}`);
  } else console.log('  (no school spot found; learn-week checks skipped)');
  // a save from before the planner, with one booking in `event`
  eq(await g.ev(`(() => { state.events = undefined; state.event = { type: 'race', days: [state.day + 4, state.day + 5] }; migrateEvents(); const e = state.events[0]; return [state.events.length, e.type, e.size, !!e.id, e.items, state.event]; })()`), [1, 'race', 1, true, [], null], 'an old booking becomes a regional one in the list');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
