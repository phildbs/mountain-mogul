// Ski school classes: students join classes at their school, an instructor leads each class out to the learning
// area and back, classes stay within the school's size, the uniform can be changed and survives a reload, and a
// lesson from an older mid-day save (no class) still draws in the yard.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e6`);
  // a learning area with a magic carpet, and a ski school beside the lodge
  const built = await g.ev(`(() => { setTool('clear'); state.landMode = 'area'; state.brushR = 3.6;
    for (let z = 56; z >= 40; z -= 2) for (const x of [-12, -8, -4, -1]) areaPaintAt({ x, z });
    commitArea();
    const i = evalLift({ x: -6, z: 54 }, { x: -7, z: 44 }, 'carpet'); if (i.problems.length) return i.problems.join('|');
    commitLift(i, 'carpet'); computeNetwork();
    const L = world.buildings.find((b) => b.type === 'lodge');
    for (let r = 4; r < 30; r += 0.5) for (let a = 0; a < 32; a++) {
      const x = L.x + Math.cos(a / 32 * 6.283) * r, z = L.z + Math.sin(a / 32 * 6.283) * r, b = evalBuilding('school', x, z, L.rot);
      if (b && !(b.problems || []).length) { commitBuilding(b, 'school', x, z, L.rot); computeNetwork(); syncLabels(); setTool('explore');
        const S = world.buildings.find((o) => o.type === 'school'); return { carpet: world.lifts.find((l) => l.type === 'carpet').name, area: world.areas[0].name, near: classLift(S) && classLift(S).type, where: classWhere(S) }; }
    }
    return 'no school spot'; })()`);
  assert(typeof built === 'object', `built the area, carpet and school (${JSON.stringify(built)})`);
  eq(built.near, 'carpet', 'the school finds the carpet up its learning area');
  assert(built.where.includes(built.area) && built.where.includes(built.carpet), `the school card says where classes ski (${built.where})`);

  // a busy learn-to-ski morning
  await g.ev(`state.day = 40; openDay()`);
  const at = (t) => g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < ${t} && n < 90000) { simStep(1.5); n++; } return state.time; })()`);
  await at(9 * 60 + 40);
  const cls = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), list = schoolClasses(S), inL = guests.filter((o) => o.st === 'lesson');
    return { students: inL.length, noClass: inL.filter((o) => o.cls == null).length, classes: list.length, instructors: bspec(S).classes, biggest: Math.max(0, ...list.map((c) => c.n)), size: classSize(),
      sameEnd: list.every((c) => c.who.every((o) => o.until === c.who[0].until && o.cT === c.t)), places: list.every((c) => new Set(c.who.map((o) => o.cI)).size === c.n) }; })()`);
  assert(cls.students > 5, `guests are in lessons (${cls.students})`);
  eq(cls.noClass, 0, 'every student is in a class');
  assert(cls.classes >= 1 && cls.classes <= cls.instructors + 2, `classes fit the school's instructors (${cls.classes} of ${cls.instructors})`);
  assert(cls.biggest <= cls.size, `no class is bigger than ${cls.size} (${cls.biggest})`);
  eq([cls.sameEnd, cls.places], [true, true], 'a class starts and ends together, each student with their own place in line');

  // a class out on the snow: its instructor and students are on the learning area, in a line, not in the yard
  const out = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), A = world.areas[0];
    const near = (p) => [...A.set].some((k) => Math.hypot(keyX(k) - p.x, keyZ(k) - p.z) < 3);
    for (const c of schoolClasses(S)) {
      const P = classPlan(S, c.id, c.s), tau = state.time - c.t;
      if (!P || tau < P.out + 8 || tau > P.back - 2) continue;
      const lead = instructorPose(c, S), studs = c.who.map((o) => guestPos(o)), Y = classYard(S, c.s);
      const spread = Math.min(...studs.map((p, i) => Math.min(...studs.filter((q, j) => j !== i).map((q) => Math.hypot(p.x - q.x, p.z - q.z)), 9)));
      return { lead: near(lead), studs: studs.filter(near).length, n: studs.length, away: Math.hypot(lead.x - Y.x, lead.z - Y.z) > 2, spread, laps: P.K.filter((k) => k.m === 'p').length, okY: studs.every((p) => Number.isFinite(p.y) && p.y > -50) };
    }
    return null; })()`);
  assert(out, 'a class is out on the snow mid-morning');
  eq([out.lead, out.away, out.okY], [true, true, true], 'the instructor is out on the learning area, away from the yard');
  assert(out.studs >= out.n - 1, `its students are out there too (${out.studs} of ${out.n})`);
  assert(out.n < 2 || out.spread > 0.05, `students don't stand on top of each other (${out.spread.toFixed(2)})`);
  assert(out.laps >= 2, `a lesson fits a few laps with a stop after each (${out.laps})`);

  // drawing a frame counts one instructor per class
  const drawn = await g.ev(`(() => { drawPeople(); const S = world.buildings.find((o) => o.type === 'school'); return [liveClasses.size, schoolClasses(S).length]; })()`);
  eq(drawn[0], drawn[1], 'one instructor drawn for each class');

  // an older save's lesson (no class) stays in the yard
  const old = await g.ev(`(() => { const o = guests.find((x) => x.st === 'lesson'), keep = o.cls; o.cls = undefined; const S = bldById(o.bid), p = guestPos(o); o.cls = keep;
    return Math.hypot(p.x - S.x, p.z - S.z) < 6; })()`);
  eq(old, true, 'a lesson without a class is drawn in the yard');

  // the uniform: pick on the card, it's saved
  const S0 = await g.ev(`(() => { select({ kind: 'bld', obj: world.buildings.find((o) => o.type === 'school') }); return $('sheet').textContent; })()`);
  assert(/Instructor jackets · Green/.test(S0) && /Instructor helmets · Orange/.test(S0), 'the school card offers jacket and helmet colours, green and orange to start');
  await g.click(`[data-action=schoolJacket][data-v="${0x2a62c9}"]`);
  await g.click(`[data-action=schoolHelmet][data-v="${0xf2f2f2}"]`);
  eq(await g.ev(`[instructorLook().jc, instructorLook().hc, /Instructor jackets · Blue/.test($('sheet').textContent)]`), [0x2a62c9, 0xf2f2f2, true], 'blue jackets and white helmets picked');
  await g.ev(SETUPS.finishDay);
  const done = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'); return [S.today.visits || (S.yday && S.yday.visits) || 0, guests.filter((o) => o.st === 'lesson').length]; })()`);
  assert(done[0] > 0, `lessons were taught (${done[0]})`);
  await g.ev(`(() => { const b = document.querySelector('#rpNext'); if (b) b.click(); })()`);
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  eq(await g.ev(`[instructorLook().jc, instructorLook().hc]`), [0x2a62c9, 0xf2f2f2], 'the uniform survives a reload');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
