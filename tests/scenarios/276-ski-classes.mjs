// Ski school classes: students join classes by level at their school; an instructor leads each class to its lift, where
// they take real chair seats (waiting their turn, or skipping the line in a lesson lane), ski down together and come
// back. Level 1 uses the learning area's carpet, Level 3 a chairlift with a blue run. Private lessons take one strong
// skier and an instructor on a tour, lift to lift. Instructors can be hired on the school's card. Classes survive a
// mid-day reload, the uniform can be changed, and a lesson from an older mid-day save (no class) still draws in the yard.
// A learning area or carpet can be kept for lessons only; ski school decor makes lessons more fun.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e6`);
  // a learning area with a magic carpet, and a ski school beside the lodge (the starter's chairlift has blue runs)
  const built = await g.ev(`(() => { setTool('clear'); state.landMode = 'area'; state.brushR = 3.6;
    for (let z = 56; z >= 40; z -= 2) for (const x of [-12, -8, -4, -1]) areaPaintAt({ x, z });
    commitArea();
    const i = evalLift({ x: -6, z: 54 }, { x: -7, z: 44 }, 'carpet'); if (i.problems.length) return i.problems.join('|');
    commitLift(i, 'carpet'); computeNetwork();
    const L = world.buildings.find((b) => b.type === 'lodge');
    for (let r = 4; r < 30; r += 0.5) for (let a = 0; a < 32; a++) {
      const x = L.x + Math.cos(a / 32 * 6.283) * r, z = L.z + Math.sin(a / 32 * 6.283) * r, b = evalBuilding('school', x, z, L.rot);
      if (b && !(b.problems || []).length) { commitBuilding(b, 'school', x, z, L.rot); computeNetwork(); syncLabels(); setTool('explore'); return 'ok'; }
    }
    return 'no school spot'; })()`);
  eq(built, 'ok', 'built the area, carpet and school');

  // overnight, while you build, the card already says where tomorrow's classes go; a carpet on a plain trail is named
  const night = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), w = classWhere(S).split('<br>'), keep = world.areas;
    world.areas = []; const yard = yardWhy(S); world.areas = keep; return { phase: state.phase, l1: w[0], l3: w[2], yard, area: keep[0].name }; })()`);
  assert(night.phase !== 'open' && night.l1.includes(night.area) && /, then /.test(night.l3), `the card shows the routes overnight (${night.l1} / ${night.l3})`);
  assert(/is close by, but it serves a trail/.test(night.yard), `a carpet by the school without a learning area is named (${night.yard})`);

  // more private lessons than usual today, so the test sees some
  await g.ev(`window.keepPrivWant = privWant; privWant = (ab) => (ab >= 1 ? 0.25 : 0); state.day = 40; openDay()`);
  const routes = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), r = [1, 2, 3].map((lv) => classRoute(S, lv));
    return { r1: r[0] && liftById(r[0].lid).type, r2: !!r[1], r3: r[2] && liftById(r[2].lid).type, where: classWhere(S), area: world.areas[0].name,
      blues: realTrails().every((t) => trailSign(t) === 1) }; })()`);
  eq(routes.r1, 'carpet', 'Level 1 classes use the carpet up the learning area');
  if (routes.blues) eq([routes.r2, routes.r3], [false, 'double'], 'with only blue runs, no Level 2 but Level 3 on the chairlift');
  assert(routes.where.includes(routes.area) && /Level 3/.test(routes.where), `the school card says where each level skis (${routes.where})`);

  // a busy morning
  const at = (t) => g.ev(`(() => { let n = 0; while (state.phase === 'open' && state.time < ${t} && n < 90000) { simStep(1.5); n++; } return state.time; })()`);
  const seen = { ride: 0, go: 0, line: 0, stop: 0 };
  let lv3 = 0, chairOk = true, onSnow = true, maxOver = 0, privs = new Map();
  for (let t = 520; t <= 640; t += 4) {
    await at(t);
    const s = await g.ev(`(() => { const A = world.areas[0], out = { st: {}, lv3: 0, chairOk: true, onSnow: true, over: 0, missing: guests.filter((o) => o.st === 'lesson' && !classById.has(o.cls)).length };
      const nearArea = (p) => [...A.set].some((k) => Math.hypot(keyX(k) - p.x, keyZ(k) - p.z) < 3);
      for (const c of classes) {
        out.st[c.st] = (out.st[c.st] || 0) + 1; out.over = Math.max(out.over, c.m.length - classSize(c.lv)); if (c.lv === 3 && classIn(c)) out.lv3++;
        const L = liftById(c.lid);
        if (c.st === 'ride' || c.st === 'line') for (const r of c.rides) if (!r[3]) { // seats on a chair are never shared, with guests or each other
          const guestSeats = L.riders[r[1]].map((id) => gById.get(id).seat);
          if (guestSeats.includes(r[2]) || c.rides.filter((o) => !o[3] && o[1] === r[1] && o[2] === r[2]).length > 1) out.chairOk = false;
        }
        if (c.lv === 1 && c.st === 'go' && c.leg.k === 'ski') for (const id of c.m) { const p = guestPos(gById.get(id)); if (!nearArea(p) || !Number.isFinite(p.y)) out.onSnow = false; }
      }
      out.priv = classes.filter((c) => c.lv > 3).map((c) => [c.id, c.m.length, c.tour ? c.tour.length : 0, c.lid, c.st]);
      return out; })()`);
    for (const [id, n, steps, lid, st] of s.priv) { const p = privs.get(id) || { n, steps, lifts: new Set(), sts: new Set() }; p.lifts.add(lid); p.sts.add(st); p.steps = Math.max(p.steps, steps); p.n = Math.max(p.n, n); privs.set(id, p); }
    for (const k in seen) seen[k] += s.st[k] || 0;
    lv3 += s.lv3; chairOk &&= s.chairOk; onSnow &&= s.onSnow; maxOver = Math.max(maxOver, s.over);
    eq(s.missing, 0, `every student is in a class (${t})`);
  }
  assert(seen.ride && seen.go && seen.stop, `classes ride, ski and stop for tips (${JSON.stringify(seen)})`);
  assert(chairOk, 'class members and guests never share a seat');
  assert(onSnow, 'Level 1 classes ski down the learning area');
  assert(maxOver <= 3, `classes stay about their size (${maxOver} over)`);
  if (routes.blues) assert(lv3 > 0, 'intermediates take Level 3 classes on the chairlift');
  const P = [...privs.values()];
  assert(P.length > 0, `strong skiers book private lessons (${P.length})`);
  assert(P.every((p) => p.n === 1 && (p.steps >= 1 || [...p.sts].every((x) => x === 'meet' || x === 'warm'))), 'a private lesson is one student and an instructor, on a tour');
  assert(P.some((p) => p.sts.has('ride')) && P.some((p) => p.sts.has('go')), 'private lessons ride and ski');
  await g.ev(`privWant = window.keepPrivWant`);

  // a green run makes Level 2 classes: beginners who aren't first-timers ride the chairlift with an instructor
  const lv2 = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), T = realTrails()[0], keep = T.sign; T.sign = 0; routeAt = -1;
    const R = classRoute(S, 2), out = [!!R && liftById(R.lid).type, classLevel({ ab: 0, first: false }, S), classLevel({ ab: 0, first: true, lessoned: false }, S), classWhere(S).split('<br>')[1].includes(', then ')];
    T.sign = keep; routeAt = -1; return out; })()`);
  eq(lv2, ['double', 2, 1, true], 'a green run back to the chairlift gives Level 2 classes for beginners; first-timers still start on the carpet');

  // the lesson lane: a class takes every other belt slat on a carpet with a line, and waits its turn without the lane
  const lane = await g.ev(`(() => { const L = world.lifts.find((l) => l.type === 'carpet'), keepQ = L.queue, S = world.buildings.find((o) => o.type === 'school');
    L.queue = guests.filter((o) => o.st === 'ski').slice(0, 8);
    const c = { id: -99, bid: S.id, lv: 1, s: 0, t: state.time, end: state.time + 80, m: [-1, -2, -3], st: 'line', rides: [], lid: L.id, ahead: 0, laps: 0, from: liftSpot(L) };
    const keepC = classes; classes = [c]; classById.set(c.id, c); // only this class at the carpet
    L.lane = true; L.laneK = 0; const withLane = []; for (let i = 0; i < 6; i++) withLane.push(classBoard(L, i, 0, 1));
    c.rides = []; c.st = 'line'; L.lane = undefined; c.ahead = 3; const noLane = [];
    for (let i = 0; i < 6; i++) { const n = classBoard(L, i, 0, 1); noLane.push(n); if (!n) classMoveUp(L, 1); }
    classes = keepC; classById.delete(c.id); L.queue = keepQ;
    return { withLane, noLane }; })()`);
  eq(lane.withLane, [0, 1, 0, 1, 0, 1], 'with a lesson lane and a line, a class boards every other carpet slat');
  eq(lane.noLane, [0, 0, 0, 1, 1, 1], 'without one, it waits for the three ahead of it');

  // the lane switch on a lift's card
  const sw = await g.ev(`(() => { const L = world.lifts.find((l) => l.type !== 'carpet'); select({ kind: 'lift', obj: L }); return /Lesson lane/.test($('sheet').textContent); })()`);
  eq(sw, true, 'a lift card has a Lesson lane switch');
  await g.click('[data-action=laneLift]');
  eq(await g.ev(`world.lifts.find((l) => l.type !== 'carpet').lane`), true, 'the switch turns the lane on');
  await g.ev(`select(null)`);

  // hiring instructors on the school's card: more lesson places, and $200 a day each
  const hire = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'); select({ kind: 'bld', obj: S });
    return { n: instructors(S), max: instrMax(S), up: bldUpkeep(S, 'open'), slots: poolSlots(S, 'lesson'), card: /Instructors/.test($('sheet').textContent) }; })()`);
  eq([hire.n, hire.max, hire.card], [8, 16, true], 'a small school comes with 8 instructors, and can hire up to 16');
  await g.click('[data-action=schoolInstr][data-d="1"]'); await g.click('[data-action=schoolInstr][data-d="1"]');
  const hired = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'); return { n: instructors(S), up: bldUpkeep(S, 'open'), slots: poolSlots(S, 'lesson'), text: /2 more than the 8/.test($('sheet').textContent) }; })()`);
  eq([hired.n, hired.up - hire.up, hired.slots > hire.slots, hired.text], [10, 400, true, true], 'hiring two more costs $400 a day and takes more students');
  await g.ev(`select(null)`);

  // Lessons only: the learning area kept for classes. Guests on their own stop riding its carpet; classes still do.
  const lo = await g.ev(`(() => { const A = world.areas[0], C = world.lifts.find((l) => l.type === 'carpet'); select({ kind: 'area', obj: A });
    return { sw: !!$('sheet').querySelector('[data-action=areaLessons]'), before: lessonsOnly(C) }; })()`);
  eq(lo, { sw: true, before: false }, 'a learning area has a Lessons only switch, off to start');
  await g.click('[data-action=areaLessons]');
  const lo2 = await g.ev(`(() => { const A = world.areas[0], C = world.lifts.find((l) => l.type === 'carpet'), g0 = { ab: 0, first: true };
    return { on: !!A.lessons, only: lessonsOnly(C), ride: canRide(C, g0), pub: publicLearning(), route: !!classRoute(world.buildings.find((o) => o.type === 'school'), 1) }; })()`);
  eq(lo2, { on: true, only: true, ride: false, pub: false, route: true }, 'its carpet is then for classes only, and Level 1 classes still use it');
  const solo = await g.ev(`(() => { const C = world.lifts.find((l) => l.type === 'carpet'), t = state.time + 20, was = new Set([...C.queue.map((o) => o.id), ...C.riders.flat()]); let n = 0;
    const late = new Set(); // anyone in its line or on it who wasn't already there when the switch went on
    while (state.phase === 'open' && state.time < t && n < 90000) { simStep(1.5); n++; for (const id of [...C.queue.map((o) => o.id), ...C.riders.flat()]) if (!was.has(id)) late.add(id); }
    return late.size; })()`);
  eq(solo, 0, 'after the switch, nobody on their own joins the carpet’s line (those already in it ride up)');
  await g.click('[data-action=areaLessons]'); await g.ev(`select(null)`);
  // the Who rides it choice on a carpet
  await g.ev(`select({ kind: 'lift', obj: world.lifts.find((l) => l.type === 'carpet') })`);
  await g.click('[data-action=liftWho][data-v=lessons]');
  eq(await g.ev(`(() => { const C = world.lifts.find((l) => l.type === 'carpet'); return [!!C.lessons, !C.learn, lessonsOnly(C)]; })()`), [true, true, true], 'Lessons only on a carpet');
  await g.click('[data-action=liftWho][data-v=all]'); await g.ev(`select(null)`);

  // ski school decor: each kind near the school makes lessons more fun, up to 3
  const fun = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'), f0 = learnFun(S), keep = state.cash, out = [];
    for (const type of ['cutout', 'cones', 'pizza', 'meet']) for (let r = 4; r < 20; r += 0.5) { let done = false;
      for (let a = 0; a < 16 && !done; a++) { const x = S.door.x + Math.cos(a / 16 * 6.283) * r, z = S.door.z + Math.sin(a / 16 * 6.283) * r, b = evalBuilding(type, x, z, 0);
        if (b && !(b.problems || []).length) { commitBuilding(b, type, x, z, 0); out.push(type); done = true; } }
      if (done) break; }
    state.cash = keep; return { f0, f1: learnFun(S), out, card: (() => { select({ kind: 'bld', obj: world.buildings.find((o) => o.type === 'cutout') }); return /Animal/.test($('sheet').textContent); })() }; })()`);
  eq([fun.f0, fun.f1, fun.out.length, fun.card], [0, 3, 4, true], 'four kinds of ski school decor by the school: lessons more fun, capped at 3; a cutout picks its animal');
  await g.click('[data-action=bulbHue][data-v="2"]');
  eq(await g.ev(`world.buildings.find((o) => o.type === 'cutout').hue`), 2, 'the cutout becomes a moose');
  await g.ev(`select(null)`);

  // an older save's lesson (no class) stays in the yard; drawing a frame with classes runs
  const old = await g.ev(`(() => { drawPeople(); const o = guests.find((x) => x.st === 'lesson'); if (!o) return true; const keep = o.cls; o.cls = undefined; const S = bldById(o.bid), p = guestPos(o); o.cls = keep;
    return Math.hypot(p.x - S.x, p.z - S.z) < 6; })()`);
  eq(old, true, 'a lesson without a class is drawn in the yard');

  // a mid-day reload keeps the classes
  await g.ev(`state.speed = 0`); // paused, so no class finishes between the snapshot and the save
  const before = await g.ev(`JSON.stringify(classes.map((c) => [c.id, c.lv, c.m.join()]))`);
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  eq(await g.ev(`JSON.stringify(classes.map((c) => [c.id, c.lv, c.m.join()]))`), before, 'classes come back after a mid-day reload');
  await g.ev(`state.speed = 0`);
  await g.ev(`(() => { const t = state.time + 30; let n = 0; while (state.phase === 'open' && state.time < t && n < 90000) { simStep(1.5); n++; } })()`);
  eq(await g.ev(`guests.filter((o) => o.st === 'lesson' && !classById.has(o.cls)).length`), 0, 'and carry on');

  // the uniform: pick on the card, it's saved
  const S0 = await g.ev(`(() => { select({ kind: 'bld', obj: world.buildings.find((o) => o.type === 'school') }); return $('sheet').textContent; })()`);
  assert(/Instructor jackets · Green/.test(S0) && /Instructor helmets · Orange/.test(S0), 'the school card offers jacket and helmet colours, green and orange to start');
  await g.click(`[data-action=schoolJacket][data-v="${0x2a62c9}"]`);
  await g.click(`[data-action=schoolHelmet][data-v="${0xf2f2f2}"]`);
  eq(await g.ev(`[instructorLook().jc, instructorLook().hc, /Instructor jackets · Blue/.test($('sheet').textContent)]`), [0x2a62c9, 0xf2f2f2, true], 'blue jackets and white helmets picked');
  await g.ev(SETUPS.finishDay);
  const done = await g.ev(`(() => { const S = world.buildings.find((o) => o.type === 'school'); return [(S.yday && S.yday.visits) || S.today.visits || 0, classes.length]; })()`);
  assert(done[0] > 0, `lessons were taught (${done[0]})`);
  eq(done[1], 0, 'no classes left at the end of the day');
  await g.ev(`(() => { const b = document.querySelector('#rpNext'); if (b) b.click(); })()`);
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  eq(await g.ev(`[instructorLook().jc, instructorLook().hc, world.lifts.find((l) => l.type !== 'carpet').lane, instructors(world.buildings.find((o) => o.type === 'school')), world.buildings.find((o) => o.type === 'cutout').hue]`), [0x2a62c9, 0xf2f2f2, true, 10, 2], 'the uniform, the lane, the instructors and the moose survive a reload');
  // the extra large brush shows only for learning areas
  eq(await g.ev(`(() => { setTool('clear'); state.landMode = 'area'; syncSizes(); const a = !$('sizeXL').hidden; state.landMode = 'trees'; syncSizes(); const b = $('sizeXL').hidden; setTool('explore'); return [a, b]; })()`), [true, true], 'an extra large brush for learning areas only');
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // the ?schoolDemo=1 preview: a learning area, carpet, school and blue run, with classes out by 9:05 and nothing saved
  const d = await openGame(browser, url, { query: '?schoolDemo=1' });
  const demo = await d.ev(`(() => { const S = world.buildings.find((b) => b.type === 'school');
    return { save: NO_SAVE, open: state.phase, carpet: world.lifts.some((L) => L.type === 'carpet'), lanes: world.lifts.every((L) => L.lane), areas: world.areas.length,
      levels: [1, 2, 3].map((lv) => !!(S && classRoute(S, lv))), out: classes.filter(classIn).length, card: !!document.querySelector('#schoolDemo [data-d=watch]'),
      tour: new Set(((S && classRoute(S, 4)) || { tour: [] }).tour.map((t) => t[0])).size }; })()`);
  eq([demo.save, demo.open, demo.carpet, demo.lanes, demo.areas, demo.levels, demo.card, demo.tour], [true, 'open', true, true, 1, [true, true, true], true, 2], 'the school preview builds every level of lesson, and a private tour of two lifts');
  assert(demo.out > 0, `classes are out on the snow in the preview (${demo.out})`);
  await d.click('#schoolDemo [data-d=watch][data-v="1"]');
  eq(await d.ev(`!!follow && follow.st === "lesson"`), true, 'following a class from the preview card');
  eq(d.errors, [], 'no page errors in the preview');
  await d.page.close();
}
