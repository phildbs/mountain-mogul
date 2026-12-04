import { openGame, eq, assert, SETUPS } from '../harness.mjs';

// 4.38: what a food truck sells (B.hue, TRUCK_MENUS) and the three kiosks (hot chocolate hut, waffle hut, slope-side bar).
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const built = await g.ev(`(() => {
    state.cash = 2e7;
    const lodge = world.buildings[0], out = {};
    const place = (type, pick) => {
      if (pick != null) truckPick = pick;
      for (let z = -24; z <= 24; z += 3) for (let x = -28; x <= 28; x += 3) {
        const info = evalBuilding(type, lodge.x + x, lodge.z + z, 0);
        if (!info.problems.length) return commitBuilding(info, type, lodge.x + x, lodge.z + z, 0);
      }
      throw Error('No site for ' + type);
    };
    const trucks = TRUCK_MENUS.map((M, i) => place('truck', i));
    const kiosks = ['cocoa', 'waffle', 'drinkhut'].map((t) => place(t));
    truckPick = 0;
    return {
      hues: trucks.map((B) => B.hue || 0),
      names: trucks.map((B, i) => TRUCK_MENUS[i].names.includes(B.name)),
      offers: trucks.map((B) => offers(B).join('+')),
      counters: trucks.map((B) => bspec(B).counter),
      kioskOffers: kiosks.map((B) => offers(B).join('+')),
      kioskThemes: ['cocoa', 'waffle', 'drinkhut', 'truck'].map(themed),
      models: kiosks.map((B) => B.group.children.length > 0),
      takeaway: kiosks.map(takeaway),
    };
  })()`);
  eq(built.hues, [0, 1, 2, 3, 4], 'each truck keeps the menu picked when placing it');
  eq(built.names, [true, true, true, true, true], 'a new truck is named for what it sells');
  eq(built.offers, ['snack', 'snack', 'snack', 'warm+snack', 'food'], 'what each menu offers');
  eq(built.counters, [3, 4, 3, 3, 2], 'tacos serve fastest, BBQ slowest');
  eq(built.kioskOffers, ['warm', 'snack', 'warm+drinks'], 'what each kiosk offers');
  eq(built.kioskThemes, [false, false, false, false], 'trucks and kiosks keep their own look in every theme');
  eq(built.models, [true, true, true], 'kiosks have models');
  eq(built.takeaway, [true, true, false], 'the hot chocolate and waffle huts serve from a hatch; the bar hut has a deck');

  // Guests: soup warms as well as feeds; BBQ is a lunch at the lodge meal price; a coffee truck and the huts warm guests up.
  const day = await g.ev(`(() => {
    openDay(); state.time = 720; schedule = []; guests = []; gById.clear();
    const T = world.trails[0], by = (t, h) => world.buildings.find((B) => B.type === t && (h == null || (B.hue || 0) === h));
    const guest = (B, svc, extra = {}) => {
      const p = makeGuest({ id: null }, B.door.x, B.door.z);
      Object.assign(p, { fat: 70, stam: 100, sat: 70, warmed: false, ate: false, skipped: false, lunchAt: 680, leaveAt: 1000, leaving: false,
        night: false, apresGuest: false, sight: false, spend: 1000, pat: 100, svc, bid: B.id, resume: { k: 'ski', tid: T.id, s: 5 }, st: 'bq', qT: state.time }, extra);
      guests.push(p); gById.set(p.id, p);
      B.counterFree = 0; B.q[POOL[svc]].push(p); bldStep(B);
      const served = p.st === 'inside', rev = B.today.revenue;
      state.time = p.until; finishVisit(p); state.time = 720;
      return { served, rev, ate: !!p.ate, warmed: !!p.warmed, bl: p.bl };
    };
    const soup = guest(by('truck', 2), 'snack'), plain = guest(by('truck', 0), 'snack');
    const bbq = guest(by('truck', 4), 'food', { bl: 0.5 });
    const coffee = guest(by('truck', 3), 'warm', { bl: 0.5 }), cocoa = guest(by('cocoa'), 'warm', { bl: 0.5 });
    const waffle = guest(by('waffle'), 'snack'), cider = guest(by('drinkhut'), 'warm', { bl: 0.5 });
    // A lunch-seeker standing at the BBQ truck picks it for lunch.
    const B4 = by('truck', 4), lunch = svcFor(B4, 'lunch');
    // Waits at a takeaway hut follow its hatch, not its few standing places.
    const C = by('cocoa'); C.used.seat = 50; C.counterFree = 0;
    const hatchWait = estWait(C, 'warm');
    C.used.seat = 0;
    return { soup, plain, bbq, coffee, cocoa, waffle, cider, lunch, hatchWait, food: svcPrice('food'), warmP: svcPrice('warm'), snackP: svcPrice('snack'), unit: AGENT };
  })()`);
  assert(day.soup.served && day.soup.ate && day.soup.warmed, 'soup and chili feeds and warms');
  assert(day.plain.ate && !day.plain.warmed, 'a snack truck only feeds');
  assert(day.bbq.served && day.bbq.ate, 'BBQ serves a lunch');
  eq(day.bbq.rev, day.food * day.unit, 'BBQ charges the lodge meal price');
  eq(day.bbq.bl, 0.5, 'a truck has no restrooms');
  assert(day.coffee.warmed && day.cocoa.warmed && day.cider.warmed, 'coffee truck, hot chocolate hut and slope-side bar warm guests up');
  eq([day.coffee.bl, day.cocoa.bl, day.cider.bl], [0.5, 0.5, 0.5], 'huts have no restrooms');
  eq(day.cocoa.rev, day.warmP * day.unit, 'hot chocolate at the warm-up price');
  assert(day.waffle.ate, 'waffles are a snack');
  eq(day.lunch, 'food', 'BBQ is chosen for lunch');
  assert(day.hatchWait < 2, `a hatch is not blocked by guests drinking nearby (${day.hatchWait})`);

  // Après: the slope-side bar is an après venue at the base and serves drinks; a coffee truck serves a hot drink.
  const apres = await g.ev(`(() => {
    const H = world.buildings.find((B) => B.type === 'drinkhut'), C = world.buildings.find((B) => B.type === 'truck' && B.hue === 3);
    return { venue: APRES_VENUES.includes('drinkhut'), svc: apresSvc(H), coffee: apresSvc(C), bbq: apresSvc(world.buildings.find((B) => B.type === 'truck' && B.hue === 4)) };
  })()`);
  eq(apres, { venue: true, svc: 'drinks', coffee: 'warm', bbq: 'food' }, 'après services');

  // The card: change the menu overnight; the name follows when it was a given one, and the look is rebuilt.
  const card = await g.ev(`(() => {
    endDay && 0; state.phase = 'closed'; runOps = null;
    const B = world.buildings.find((B) => B.type === 'truck' && !B.hue), name = B.name;
    select({ kind: 'bld', obj: B }); renderSheet();
    const hasPicker = !!document.querySelector('#sheet [data-action="truckMenu"][data-v="1"]');
    document.querySelector('#sheet [data-action="truckMenu"][data-v="1"]').click();
    return { hasPicker, hue: B.hue, renamed: B.name !== name && TRUCK_MENUS[1].names.includes(B.name), offers: offers(B).join('+'), pressed: document.querySelector('#sheet [data-action="truckMenu"][data-v="1"]').getAttribute('aria-pressed') };
  })()`);
  eq(card, { hasPicker: true, hue: 1, renamed: true, offers: 'snack', pressed: 'true' }, 'changing what a truck sells on its card');

  // Saves keep the menu and the kiosks; an old save's truck (no hue) sells snacks.
  const saved = await g.ev(`(() => { const d = serializeWorld(); return d.buildings.filter((b) => ['truck', 'cocoa', 'waffle', 'drinkhut'].includes(b.type)).map((b) => b.type + ':' + (b.hue || 0)).sort().join(','); })()`);
  eq(saved, 'cocoa:0,drinkhut:0,truck:1,truck:1,truck:2,truck:3,truck:4,waffle:0', 'menus and kiosks are saved');
  eq(await g.ev(`truckMenu({ type: 'truck' }).label`), 'Snacks', 'an old truck sells snacks');

  // An event's food truck takes the menu picked while placing it.
  const evTruck = await g.ev(`(() => {
    truckPick = 2;
    const ev = { id: 'e1', type: 'race', size: 1, days: [state.day], items: [] }; evList().push(ev);
    const T = world.buildings.find((B) => B.type === 'lodge');
    for (let z = -30; z <= 30; z += 3) for (let x = -30; x <= 30; x += 3) {
      const v = validateBuilding('truck', 0, T.x + x, T.z + z, 0);
      if (!v.problems.length) { ev.items.push({ k: 'truck', x: T.x + x, z: T.z + z, rot: 0, bid: world.nextId++, hue: truckPick }); x = z = 99; }
    }
    syncEventSetups();
    const B = world.buildings.find((o) => o.temp === 'e1');
    const out = { hue: B && B.hue, name: B && B.name, offers: B && offers(B).join('+') };
    state.events = evList().filter((e) => e !== ev); syncEventSetups(); truckPick = 0;
    return out;
  })()`);
  eq(evTruck, { hue: 2, name: 'Event soup and chili truck', offers: 'snack' }, 'event trucks keep their menu');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
