// Resort files kept from earlier versions (tests/fixtures/files, made by tests/capture-files.mjs) load the way a player
// loads one, on a device that has never seen the resort or its mountain: on Juniper Ridge, a builder mountain and a
// hand-shaped one. Then they play on. Phil, Dec 4: a player who saved a resort and comes back weeks later must get it back.
import { readFileSync, readdirSync } from 'fs';
import { gunzipSync } from 'zlib';
import { openGame, eq, assert } from '../harness.mjs';
const DIR = new URL('../fixtures/files/', import.meta.url);
export default async function ({ browser, url }) {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.mogul.json.gz')).sort();
  assert(files.length >= 6, `old resort files to check (${files.length})`);
  const done = [];
  for (const f of files) {
    const text = gunzipSync(readFileSync(new URL(f, DIR))).toString('utf8'), sv = JSON.parse(text).save, mt = sv.mt || 'juniper';
    const g = await openGame(browser, url);
    await g.click('#startBtn'); await g.wait(300);
    await g.ev(`saveNow(); $('mTitle').onclick()`); await g.wait(300);
    await g.ev(`window.__told = []; { const rt = toast; toast = (m, b) => { __told.push(m); rt(m, b); }; }`);
    await g.click('[data-slot=mine]');
    const [fc] = await Promise.all([g.page.waitForEvent('filechooser'), g.click('[data-slot=fileNew]')]);
    await fc.setFiles({ name: f.replace('.gz', ''), mimeType: 'application/json', buffer: Buffer.from(text) });
    if (mt !== 'juniper') await g.reloaded(); // another mountain: the page reloads onto it
    else { await g.page.waitForFunction(() => window.__told.length > 0); eq(await g.ev(`__told.filter((m) => /loaded from your file/.test(m)).length`), 1, `${f}: loaded (${await g.ev('__told.join(" / ")')})`); await g.ev(`closeMine()`); }
    // checked before Play: a day in progress carries on once it's pressed
    const got = await g.ev(`({ mt: MOUNTAIN.id, slot: activeSlot().mountain, cash: Math.round(state.cash), lifts: world.lifts.length, trails: world.trails.filter((t) => !t.virtual).length, blds: world.buildings.length, phase: state.phase, day: state.day, time: Math.round(state.time), name: activeSlot().name })`);
    const want = { mt, slot: mt, cash: Math.round(sv.cash), lifts: sv.world.lifts.length, trails: sv.world.trails.length, blds: sv.world.buildings.length, phase: sv.clock.phase, day: sv.clock.day, time: Math.round(sv.clock.time), name: sv.clock.resortName || got.name };
    eq(got, want, `${f} loads with everything intact`);
    if (await g.ev(`!!$('startBtn').offsetParent`)) await g.click('#startBtn');
    await g.wait(300);
    if (mt.startsWith('c:m')) assert(await g.ev(`MOUNTAIN.hand && mapIdOf(MOUNTAIN.doc) === MOUNTAIN.id`), `${f}: its hand-shaped mountain came with the file`);
    const played = await g.ev(`(() => { const day = state.day; let k = 0; while (state.phase === 'open' && k < 90000) { simStep(1.5); k++; }
      if (!$('report').hidden && $('rpNext')) $('rpNext').click(); if (state.phase !== 'open') openDay(); k = 0; while (state.phase === 'open' && k < 90000) { simStep(1.5); k++; }
      return { finished: state.phase !== 'open', days: state.day - day, cash: Number.isFinite(state.cash) }; })()`);
    assert(played.finished && played.days >= 1 && played.cash, `${f} finishes its day and plays another (${JSON.stringify(played)})`);
    eq(g.errors, [], `${f}: no page errors`);
    await g.page.close();
    done.push(f.replace('.mogul.json.gz', ''));
  }
  return `${done.length} old resort files load and play: ${done.join(', ')}`;
}
