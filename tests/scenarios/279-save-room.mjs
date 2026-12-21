// Saves that fit on a tablet (Dec 4: Phil's tablet kept saying storage is full; an iPad player lost an hour of building).
// Safari counts a text with any letter past Latin-1 at two bytes a letter, so copies are written with \u escapes; a busy
// day's save that still doesn't fit goes in as two pieces (4.83.1), or without the guests when even that won't go in; other mountains' mid-day copies drop their
// guests before anything is deleted; and a save that didn't fit reports what the browser holds, by kind and size.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  // written in plain letters, read back the same
  const plain = await g.ev(`(() => { renameResort('Élan’s Peak ⛷'); const raw = localStorage.getItem(saveKey());
    return [/[^\\x00-\\x7f]/.test(raw), JSON.parse(raw).clock.resortName, loadSave().clock.resortName, /[^\\x00-\\x7f]/.test(localStorage.getItem(SLOTS_KEY))]; })()`);
  eq(plain, [false, 'Élan’s Peak ⛷', 'Élan’s Peak ⛷', false], 'saves and the mountain list are plain letters, and load back the same');
  // a busy day that doesn't fit in one goes in as two pieces, whole; with no room for the second, it's kept without the guests
  const lite = await g.ev(`(() => {
    openDay(); let n = 0; while (state.phase === 'open' && state.time < 720 && n++ < 90000) simStep(1.5);
    const full = JSON.stringify(saveData(true)).length, bare = JSON.stringify(saveData(false)).length, key = saveKey(), real = Storage.prototype.setItem;
    const sent = []; const realNote = noteError; noteError = (m, s, c) => sent.push([m, c]);
    Storage.prototype.setItem = function (k, v) { if (k === key && v.length > (full + bare) / 2) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
    const cash = state.cash, built = world.buildings.length, out = guests.length;
    saveNow(); const two = loadSave(), pieces = [!JSON.parse(localStorage.getItem(key)).sim, !!localStorage.getItem(simKeyOf(key)), JSON.stringify(two.sim) === JSON.stringify(serializeSim()), out > 0];
    Storage.prototype.setItem = function (k, v) { if (k === simKeyOf(key) || (k === key && v.length > (full + bare) / 2)) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
    try { saveNow(); } finally { Storage.prototype.setItem = real; noteError = realNote; }
    const sv = loadSave(); clearTimeout(saveTimer); applySave(sv);
    return { pieces, smaller: bare < full * 0.8, sim: sv.sim, phase: sv.clock.phase, cash: sv.cash === cash, built: sv.world.buildings.length === built, sent, now: [state.phase, state.day] };
  })()`);
  assert(lite.smaller, 'the guests are a good part of a busy day’s save');
  eq(lite.pieces, [true, true, true, true], 'the day in progress went in beside the save, and reads back the same');
  eq([lite.sim, lite.phase, lite.cash, lite.built], [null, 'open', true, true], 'kept without the guests: everything built and earned');
  eq(lite.sent, [], 'it fitted, so nothing to report');
  eq(lite.now, ['closed', 40], 'loaded, that day ends early');
  // another mountain's mid-day copy makes room by dropping its guests, before anything is deleted
  const slim = await g.ev(`(() => {
    openDay(); let n = 0; while (state.phase === 'open' && state.time < 720 && n++ < 90000) simStep(1.5);
    const other = newId(); slots.list.push({ id: other, mountain: 'juniper', name: 'Other', savedAt: Date.now() });
    const big = JSON.stringify(saveData(true)); localStorage.setItem(slotKey(other), big);
    const key = saveKey(), real = Storage.prototype.setItem, sent = [], realNote = noteError; noteError = (m, s, c) => sent.push([m, c]);
    let room = big.length * 0.4; // only fits once the other copy is slimmer
    Storage.prototype.setItem = function (k, v) { if (k === key && (localStorage.getItem(slotKey(other)) || '').length > room) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
    try { clearTimeout(saveTimer); saveNow(); } finally { Storage.prototype.setItem = real; }
    const o = JSON.parse(localStorage.getItem(slotKey(other))), mine = loadSave();
    // nothing fits at all: the player is told, and the stats page hears what the browser holds
    let warned = ''; const realToast = toast; toast = (m) => { warned = m; }; storeWarned = false;
    Storage.prototype.setItem = function (k, v) { if (k === key) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
    try { saveNow(); saveNow(); } finally { Storage.prototype.setItem = real; toast = realToast; noteError = realNote; }
    return { otherSim: o.sim, otherKept: !!(o.world && o.world.buildings.length), mineSim: !!mine.sim, warned: /storage is full/.test(warned), sent };
  })()`);
  eq([slim.otherSim, slim.otherKept, slim.mineSim], [null, true, true], 'the other copy dropped its guests, and this one fitted whole');
  assert(slim.warned, 'nothing fits: the player is told');
  eq(slim.sent.length, 1, 'reported once a page');
  const rep = slim.sent[0];
  assert(/didn’t fit/.test(rep[0]) && rep[1].kinds['this resort'] && rep[1].kinds['other resorts'] && rep[1].triedKB > 0 && rep[1].phase === 'open', `the report says what's stored: ${JSON.stringify(rep)}`);
  eq(g.errors, [], 'no page errors');
  return 'plain-letter saves, busy days kept without guests, other copies slimmed first, a report of what fills storage';
}
