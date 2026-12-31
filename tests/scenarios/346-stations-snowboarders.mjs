// 4.86.0 and 4.87.0 Lift stations and snowboarders (forum threads 49 and 47). Express lifts get long enclosed stations that stay clear
// of buildings and towers, chairs swing round the wheel in one smooth loop with nobody on them, and about a quarter of
// guests ride a snowboard: never anyone in lessons, the same guests every time, and nothing new in the save.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e7`);

  // every chairlift: a loop with no jumps, and a station no longer than the space kept round it
  const loops = await g.ev(`(() => { const L = world.lifts[0], out = {}, was = L.type;
    for (const type of ['single', 'double', 'triple', 'quad', 'hsq', 'six', 'eight', 'gondola', 'gon12', 'tri', 'village', 'tbar', 'platter']) { L.type = type; rebuildLift(L);
      const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), step = 0.05; let jump = 0, spin = 0, reach = 0, yaw = carrierPose(L, 0, 0, p0);
      for (let p = step; p < L.total + step; p += step) { const y = carrierPose(L, 0, p % L.total, p1); jump = Math.max(jump, p0.distanceTo(p1)); spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)))); yaw = y; p0.copy(p1); }
      for (const top of [false, true]) { const S = stationFit(type, L.lay, top); reach = Math.max(reach, S.back || 0); }
      const q = carrierPose(L, 0, L.upLen - 0.001, p1), end = distXZ(p1, L.b);
      out[type] = { jump, spin, reach, room: stationRoom(type) - 0.35, end: Math.abs(end - L.off), box: new THREE.Box3().setFromObject(L.group).isEmpty() }; }
    L.type = was; rebuildLift(L); return out; })()`);
  for (const [k, o] of Object.entries(loops)) {
    assert(o.jump < 0.2 && o.spin < 0.5, `${k}: chairs go round smoothly (${o.jump.toFixed(2)}, ${o.spin.toFixed(2)})`);
    assert(o.end < 0.01 && o.reach <= Math.max(2.1, o.room), `${k}: guests get off where they did, and the station stays inside its space`);
  }
  eq(await g.ev(`['double','triple','quad','hsq','six','eight','gondola','village','tbar','platter'].map((t) => !!stationSize(t).front)`), [false, false, false, true, true, true, true, true, false, false], 'only lifts that let go of the cable have the long station');
  const fit = await g.ev(`[stationSize('six', 0.1).front, stationSize('six', 1.5).front, stationSize('six', 0.1, 1.5).front]`);
  assert(fit[1] < fit[0] && fit[2] <= 1.151, `it stops short on a steep line and before a close tower (${fit})`);

  // a gondola's colours are baked into its cabins: a new colour repaints them, not the glass
  eq(await g.ev(`(() => { const L = world.lifts[0], was = [L.type, L.color]; L.type = 'gondola'; rebuildLift(L); const cols = () => { const a = L.chairs.geometry.attributes.color.array, set = new Set(); for (let i = 0; i < a.length; i += 3) set.add([a[i], a[i + 1], a[i + 2]].map((v) => v.toFixed(2)).join()); return [...set]; };
    const a = cols(); setLiftColor(L, LIFT_COLORS.find((c) => c !== L.color)); const b = cols(), white = L.chairs.material.color.getHex() === 0xffffff; [L.type, L.color] = was; rebuildLift(L); return [a.filter((c) => b.includes(c)).length, a.length, b.length, white]; })()`), [2, 3, 3, true], 'glass and arm stay, the paint changes');

  // nobody climbs stairs on skis: the line for a gondola waits on snow banked up to its platform, never under it
  const ramp = await g.ev(`(() => { const L = world.lifts[0], was = L.type; L.type = 'gondola'; rebuildLift(L);
    const D = L.decks[0], ys = []; for (let k = 0; k < 96; k += 8) { const s = queueSlot(L, k), y = heightAt(s.x, s.z); ys.push(y + deckUp(s.x, s.z, y)); }
    const far = deckUp(L.a.x + 30, L.a.z, 0), step = Math.max(...ys.slice(1).map((y, i) => Math.abs(y - ys[i]))); const n = L.decks.length; L.type = was; rebuildLift(L);
    return { first: Math.abs(ys[0] - D.y - D.floor), step, far, n, gone: !L.decks }; })()`);
  assert(ramp.first < 0.1 && ramp.step < 0.2 && ramp.far === 0 && ramp.n === 2 && ramp.gone, `a gentle ramp from the platform to the ground (${JSON.stringify(ramp)})`);

  // a day: who rides a board
  const day = await g.ev(`(() => { world.lifts[0].type = 'six'; rebuildLift(world.lifts[0]); computeNetwork(); openDay(); figAll = true; cam.viewH = 60; const all = new Map(); let far = 0, rides = 0, drawn = 0, clash = 0, n = 0;
    while (state.phase === 'open' && state.time < 780 && n++ < 90000) { simStep(1.5);
      if (n % 20) continue;
      for (const q of guests) { const b = onBoard(q); if (all.has(q.id) && all.get(q.id) !== b) clash++; all.set(q.id, b);
        if (q.st === 'ride') { const L = q.L, p = ((L.phase + q.chair * L.total / L.chairCount) % L.total + L.total) % L.total; rides++; if (p > L.upLen + 0.5 && p < L.total - 0.5) far++; } }
      if (n % 200 === 0) { drawPeople(); drawn = Math.max(drawn, boardMesh.count); if (boardMesh.count > figMeshes.skis.count) clash++; } }
    const L = guests.filter((q) => q.wantsLesson || q.lessoned || q.st === 'lesson' || q.sight);
    return { share: [...all.values()].filter(Boolean).length / all.size, n: all.size, far, rides, drawn, clash, lessons: L.length, boardsInLessons: L.filter(onBoard).length,
      saved: JSON.stringify(serializeSim()).includes('"board"'), card: (() => { select({ kind: 'guest', obj: guests.find((q) => onBoard(q) && !q.gone && q.st !== 'incar') }); return $('sheet').innerText; })() }; })()`); // (in the same breath: they may go home; one already in the car has a card that says so)
  console.log('    day', JSON.stringify(day));
  assert(day.n > 100 && day.share > 0.12 && day.share < 0.35, `about a quarter ride a board (${day.share})`);
  eq([day.clash, day.boardsInLessons, day.saved], [0, 0, false], 'nobody switches, lessons are on skis, and saves stay the same');
  assert(day.drawn > 5, `boards are drawn (${day.drawn})`);
  assert(day.rides > 100 && day.far === 0, 'nobody rides round the wheel');
  assert(/snowboarder who likes/.test(day.card), `their card says so (${day.card.slice(0, 300)})`);
  eq(await g.ev(`[...Array(200).keys()].some((id) => ['wantsLesson', 'lessoned', 'first', 'sight'].some((k) => onBoard({ id, [k]: true })))`), false, 'lessons, first-timers and sightseers never do');
  await g.ev(`figAll = false`);
  eq(g.errors, [], 'no errors');
  await g.page.close();

  // the preview page: every kind, both ends
  const d = await openGame(browser, url, { query: '?liftDemo=1' });
  for (const k of ['single', 'end', 'gon12', 'end', 'tri', 'tower', 'tram', 'gondola', 'tbar', 'quad', 'end', 'hsq', 'six', 'end', 'eight', 'bubble', 'board']) { await d.click(`#liftDemo [data-d=${k}]`); await d.wait(50); }
  eq([await d.ev(`world.lifts[0].type`), d.errors], ['eight', []], 'the preview swaps lifts');
  await d.page.close();
}
