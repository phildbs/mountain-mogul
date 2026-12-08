// 4.31: resorts saved to a file and loaded back (Phil, Dec 2), and no more false "hasn't saved online" warnings: 4.30 told
// nearly 100 players in 4 days, a moment before their resort went online, after they'd closed the game mid-day.
import { readFileSync } from 'fs';
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.ev(`__fakeSwitch('user-F', 'f@example.com')`); await g.wait(800);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`window.__told = []; { const rt = toast; toast = (m, b) => { __told.push(m); rt(m, b); }; }`);
  const told = async () => g.ev(`__told.splice(0)`);

  // closed mid-day, back 5 hours later: finishing the day uploads it, with no warning on the way
  const quiet = await g.ev(`(async () => {
    const s = activeSlot(); CLOUD.lastUp = 0; CLOUD.sentJson = ''; await cloudSave(true);
    openDay(); saveNow(); s.pendSince -= 5 * 3600000; CLOUD.lastUp = 0; behindWarned = null; __told = [];
    state.speed = 0; endDay(); saveNow();
    const badge = slotRows().find((r) => r.id === s.id).behind;
    const t0 = Date.now(); while (s.pendSince && Date.now() - t0 < 9000) await new Promise((q) => setTimeout(q, 200));
    return { warned: __told.filter((m) => /hasn’t saved online/.test(m)).length, badge, pend: !!s.pendSince };
  })()`);
  eq(quiet, { warned: 0, badge: false, pend: false }, 'progress waiting since an earlier visit goes online without a warning');

  // 4.43.1: back after a day away, the first upload fails (a laptop just waking) and the next goes up: no warning, though
  // the progress has waited over an hour. About half the reports were this (Dec 8).
  const fail = `async () => { localStorage.setItem('FAKE_OFFLINE', '1'); try { CLOUD.lastUp = 0; CLOUD.sentJson = ''; await cloudSave(false); } finally { localStorage.removeItem('FAKE_OFFLINE'); } clearTimeout(CLOUD.upTimer); }`;
  const waking = await g.ev(`(async () => {
    const s = activeSlot(); state.cash += 1; saveNow(); s.pendSince = Date.now() - 20 * 3600000; behindWarned = null; __told = [];
    await (${fail})(); const err = CLOUD.error; saveNow();
    CLOUD.lastUp = 0; CLOUD.sentJson = ''; await cloudSave(false);
    return { err, warned: __told.filter((m) => /hasn’t saved online/.test(m)).length, pend: !!s.pendSince, streak: upStreak };
  })()`);
  eq(waking, { err: 'Can’t reach the server. Check your connection.', warned: 0, pend: false, streak: null }, 'one failed upload on return, then saved: no warning');

  // uploads still failing on a second try, after progress has waited over an hour: said out loud once, and on the card
  const loud = await g.ev(`(async () => {
    const s = activeSlot(); state.cash += 1; saveNow(); s.pendSince = Date.now() - 2 * 3600000; behindWarned = null; __told = [];
    await (${fail})(); const first = __told.filter((m) => /hasn’t saved online/.test(m)).length;
    await (${fail})(); await (${fail})(); saveNow();
    return { first, warned: __told.filter((m) => /hasn’t saved online/.test(m)).length, badge: slotRows().find((r) => r.id === s.id).behind };
  })()`);
  eq(loud, { first: 0, warned: 1, badge: true }, 'a second failed upload after an hour warns once and marks the card');
  await g.ev(`(async () => { CLOUD.lastUp = 0; CLOUD.sentJson = ''; await cloudSave(true); })()`);

  // Save to a file, from the mountain's ⋯ on the title screen
  const home = await g.ev(`(() => { saveNow(); return { id: slots.active, cash: state.cash, blds: world.buildings.length, lifts: world.lifts.length, name: state.resortName }; })()`);
  await g.ev(`$('mTitle').onclick()`); await g.wait(400);
  await g.click('[data-slot=mine]'); await g.click(`[data-slot=more][data-id="${home.id}"]`);
  eq(await g.ev(`[...document.querySelectorAll('#titleSlots .sc-opts button')].map((b) => b.textContent).join(' | ')`), 'Save to a file | Load a file here | Delete this mountain', 'the ⋯ options');
  const [dl] = await Promise.all([g.page.waitForEvent('download'), g.click(`[data-slot=fileSave][data-id="${home.id}"]`)]);
  const text = readFileSync(await dl.path(), 'utf8'), file = JSON.parse(text);
  assert(dl.suggestedFilename().endsWith('.mogul.json') && dl.suggestedFilename().startsWith(home.name), 'named after the resort: ' + dl.suggestedFilename());
  eq([file.game, file.name, file.save.cash, file.save.world.buildings.length, file.save.world.lifts.length], ['Mountain Mogul', home.name, home.cash, home.blds, home.lifts], 'the file holds the resort');
  assert(/saved to a file/.test((await told()).join(' ')), 'and says where it went');
  const choose = async (sel, name, body) => { const [fc] = await Promise.all([g.page.waitForEvent('filechooser'), g.click(sel)]); await fc.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) }); await g.wait(400); return (await told()).join(' '); };

  // files that can't be loaded say why, and change nothing
  const n0 = await g.ev(`slots.list.length`);
  const edited = text.replace(`"cash":${home.cash},`, `"cash":999999999,`);
  assert(edited !== text, 'test: cash edited');
  assert(/changed after it was saved/.test(await choose('[data-slot=fileNew]', 'x.mogul.json', edited)), 'a file changed by hand is refused');
  assert(/isn’t a Mountain Mogul resort file/.test(await choose('[data-slot=fileNew]', 'notes.json', '{"hello":1}')), 'so is any other file');
  const newer = await g.ev(`(() => { const f = ${text}; f.save.gv = '99.0'; f.check = fileCheck(JSON.stringify(f.save)); return JSON.stringify(f); })()`);
  assert(/newer version of the game \(99\.0\)/.test(await choose('[data-slot=fileNew]', 'n.mogul.json', newer)), 'and one from a newer version');
  eq(await g.ev(`slots.list.length + '/' + slots.active`), `${n0}/${home.id}`, 'nothing changed');

  // into a free slot: a second copy, on this device and online
  await choose('[data-slot=fileNew]', 'a.mogul.json', text);
  const copy = await g.ev(`(async () => {
    const id = slots.active; for (let i = 0; i < 40 && !(JSON.parse(localStorage.getItem('FAKE_DB')).rows.some((r) => r.id === id)); i++) await new Promise((q) => setTimeout(q, 250));
    const row = JSON.parse(localStorage.getItem('FAKE_DB')).rows.find((r) => r.id === id);
    return { n: slots.list.length, fresh: id !== ${JSON.stringify(home.id)}, cash: state.cash, blds: world.buildings.length, name: activeSlot().name, online: row ? row.save.cash : null, open: !$('mtsBox').hidden };
  })()`);
  eq(copy, { n: n0 + 1, fresh: true, cash: home.cash, blds: home.blds, name: home.name, online: home.cash, open: true }, 'loaded into a new slot and saved online');

  // over one of your mountains: asks first, then replaces it here and online
  const copyId = await g.ev(`slots.active`);
  await g.ev(`(async () => { state.cash = 1234; saveNow(); CLOUD.lastUp = 0; CLOUD.sentJson = ''; await cloudSave(true); renderSlots(); })()`);
  await g.click(`[data-slot=more][data-id="${copyId}"]`); await g.click(`[data-slot=fileAsk][data-id="${copyId}"]`);
  assert(/will be gone, on this device and online/.test(await g.ev(`document.querySelector('#titleSlots .scard.ask').textContent`)), 'asks before replacing');
  await choose(`[data-slot=fileLoad][data-id="${copyId}"]`, 'a.mogul.json', text);
  const over = await g.ev(`(async () => {
    const online = () => JSON.parse(localStorage.getItem('FAKE_DB')).rows.find((r) => r.id === ${JSON.stringify(copyId)}).save.cash;
    for (let i = 0; i < 40 && online() !== ${home.cash}; i++) await new Promise((q) => setTimeout(q, 250));
    return { n: slots.list.length, active: slots.active === ${JSON.stringify(copyId)}, cash: state.cash, online: online(), err: CLOUD.error };
  })()`);
  eq(over, { n: n0 + 1, active: true, cash: home.cash, online: home.cash, err: '' }, 'the file replaced it here and online');

  // onto another mountain's slot list: the page reloads onto the file's mountain
  await g.ev(`closeMine()`); await g.click('[data-slot=new]'); await g.wait(100);
  await g.click('[data-slot=pick][data-mt=raven]'); await g.reloaded();
  eq(await g.ev(`MOUNTAIN.id`), 'raven', 'playing Raven Peak');
  await g.ev(`saveNow(); $('mTitle').onclick()`); await g.wait(400);
  await g.click('[data-slot=mine]');
  const [fc] = await Promise.all([g.page.waitForEvent('filechooser'), g.click('[data-slot=fileNew]')]);
  await fc.setFiles({ name: 'a.mogul.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await g.reloaded(); await g.wait(800);
  eq(await g.ev(`MOUNTAIN.id + '/' + activeSlot().name + '/' + slots.list.length + '/' + state.cash`), `juniper/${home.name}/${n0 + 3}/${home.cash}`, 'reloads onto Juniper with the file’s resort');
  assert(/loaded from your file/.test(await g.ev(`$('toast').textContent`)), 'and says so');
  await g.click('#startBtn'); await g.wait(400);
  eq(await g.ev(`world.buildings.length + '/' + world.lifts.length`), `${home.blds}/${home.lifts}`, 'and plays');

  // and from the game's menu
  const [dl2] = await Promise.all([g.page.waitForEvent('download'), g.ev(`$('mFile').onclick()`)]);
  eq(JSON.parse(readFileSync(await dl2.path(), 'utf8')).save.world.buildings.length, home.blds, 'Save resort to a file in the menu');
  assert(!g.errors.length, 'no page errors: ' + g.errors[0]);
  await g.page.close();
}
