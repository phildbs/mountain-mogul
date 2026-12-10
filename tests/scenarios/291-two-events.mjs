// Two events booked at once (Adum888's feedback at Granite Ridge, Dec 10): the Events sheet shows a ring for each one's
// spot, setups for different days can stand in the same place (each event's go up for its own days), and the event
// day's food check counts guests who gave up on food lines, not every line (a lesson line given up isn't hunger).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(400);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.day = 14; state.cash = 5e6; state.passPrice = 0; refreshSnowState(todayWx()); for (const t of realTrails()) t.lit = true; })()`);
  // a regional parade on the 18th and a regional glow ski the weekend after
  await g.ev(`(() => { openManage('events'); evPick = { sat: 18, size: 1 }; renderSheet(); })()`);
  await g.click('[data-action=bookEvent][data-v=torch]'); await g.wait(150);
  await g.ev(`(() => { evPick = { sat: 25, size: 1 }; renderSheet(); })()`);
  await g.click('[data-action=bookEvent][data-v=glow]'); await g.wait(150);
  eq(await g.ev(`state.events.map((e) => [e.type, e.days])`), [['torch', [18]], ['glow', [25]]], 'two events booked');
  const spots = await g.ev(`(() => { updateEvMarks(); const a = evVenue('torch'), b = evVenue('glow'); return { apart: Math.hypot(a.x - b.x, a.z - b.z) >= 1, rings: evRingGroup.children.length, tags: [...$('evTags').children].map((e) => e.textContent) }; })()`);
  if (spots.apart) eq([spots.rings, spots.tags.sort()], [2, ['Parade ends here', 'The base']], 'a ring and a tag for each booked event while Events is open');
  else eq([spots.rings, spots.tags], [1, ['Parade ends here · The base']], 'two events at one spot share a ring, with both names');
  // placing the parade's stage shows only the parade's ring
  await g.ev(`(() => { startEvItem(state.events[0].id, 'stage'); updateEvMarks(); })()`);
  eq(await g.ev(`[evRingGroup.children.length, $('evTags').textContent]`), [1, 'Parade ends here'], 'placing a setup shows its own event’s ring');
  await g.click('[data-action=evDone]'); await g.wait(100);

  // a food truck for the parade; the glow ski's truck can stand on the same spot (a week apart), a second parade truck can't
  const p = await g.ev(`(() => { const v = evVenue('torch'); for (let r = 6; r < 40; r++) for (let a = 0; a < 24; a++) {
    const x = Math.round((v.x + Math.cos(a / 24 * 6.283) * r) * 2) / 2, z = Math.round((v.z + Math.sin(a / 24 * 6.283) * r) * 2) / 2;
    if (!evalEvItem({ id: state.events[0].id, k: 'truck' }, x, z, 0).problems.length) return { x, z }; } return null; })()`);
  assert(p, 'a spot for a food truck');
  await g.ev(`(() => { startEvItem(state.events[0].id, 'truck'); draft.bpos = ${JSON.stringify(p)}; recomputeBldDraft(); renderSheet(); })()`);
  await g.click('[data-action=build]'); await g.wait(100);
  eq(await g.ev(`state.events[0].items.length`), 1, 'the parade truck is placed');
  const probs = await g.ev(`[evalEvItem({ id: state.events[1].id, k: 'truck' }, ${p.x}, ${p.z}, 0).problems, evalEvItem({ id: state.events[0].id, k: 'truck' }, ${p.x}, ${p.z}, 0).problems]`);
  eq(probs[0], [], 'the glow ski’s truck can go where the parade’s stands, a week earlier');
  assert(probs[1].includes('That overlaps another setup for the same days.'), `a second parade truck there overlaps (${probs[1]})`);

  // the event day's food check: lines given up at the ski school or rental shop aren't hunger; food lines are
  const food = await g.ev(`(() => { state.day = 18; openDay(); let n = 0; while (state.phase === 'open' && state.time < 700 && n++ < 90000) simStep(1.5);
    const c = today.complaints, keep = { ...c }, ev = state.events[0], G = today.guests, check = () => gradeEvent(ev, 80).checks.find((x) => x.key === 'food');
    c.food = 0; c.fline = 0; c.lines = Math.ceil(G / AGENT * 0.2); const lessons = check();
    c.fline = c.lines; const lunch = check();
    Object.assign(c, keep); return { lessons: [lessons.ok, lessons.pen], lunch: [lunch.ok, lunch.pen > 0, lunch.text] }; })()`);
  eq(food.lessons, [true, 0], 'a fifth of guests giving up on other lines doesn’t count as hungry');
  eq(food.lunch.slice(0, 2), [false, true], `giving up on food lines does (${food.lunch[2]})`);
  eq(g.errors, [], 'no errors');
}
