// Opening day of the next season: January Thaw on the title while First Tracks is over. Joined, saved, scored, a photo in, the cutoff,
// the vote and the results, on whichever mountain won. A First Tracks resort keeps its own standings and results, side by side with the
// new season's (they shared one list each, so the two mixed).
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url), D = 864e5, iso = (d) => new Date(Date.now() + d * D).toISOString();
  const db = (f) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); ${f}; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  const times = (o, l, c) => JSON.stringify({ 'first-tracks': { opens: iso(-30), locks: iso(-12), closes: iso(-9) }, 'january-thaw': { opens: iso(o), locks: iso(l), closes: iso(c), mt: 'horseshoe' } });
  const until = (c) => g.page.waitForFunction((c) => { try { return window.__dbg(c); } catch (e) { return false; } }, c, { timeout: 20000 });
  const card = () => g.ev(`$('seasonCard').textContent.replace(/\\s+/g, ' ')`), again = async () => { await g.page.reload(); await g.reloaded(); };
  // First Tracks is over, with this player's entry second of two; January Thaw opens tomorrow
  const FT = 'aaaaaaaa-0000-4000-8000-000000000001', R = 'aaaaaaaa-0000-4000-8000-000000000002', row = (id, own, s, name, yrs, k, r) => `{ id: '${id}', owner: ${own}, public: true, season: '${s}', season_at: '${iso(-20)}', updated_at: '${iso(-13)}', save: null, summary: { name: '${name}', mt: 'birch', cmp: { id: '${s}', run: 1, rules: ${r}, y: ${k}, d: 9, years: ${JSON.stringify(yrs)}, score: 0, done: false } } }`;
  await db(`d.noPrize = true; d.seasonNow = 'january-thaw'; d.seasons = ${times(1, 31, 36)}; d.rows.push(${row(FT, 'CLOUD.uid', 'first-tracks', 'Old Birch', [500], 2, 1)}, ${row(R, "'rival'", 'first-tracks', 'Birch Rival', [900], 2, 1)});
    d.users.rival = { anon: false }; d.gallery = [{ mountain_id: '${R}', season: 'first-tracks', owner: 'rival', photo: 'data:x', note: '', look: 'day' }]`);
  await again(); let t = await card();
  assert(/Opens/.test(t) && /January Thaw/.test(t) && /First Tracks results/.test(t), `the day before: ${t}`);
  await db(`d.seasons = ${times(-1, 29, 34)}`); await again(); t = await card();
  assert(/29 days left/.test(t) && /Enter/.test(t), `open: ${t}`);
  // In: on the mountain that won, saved online under its own rules
  await g.click('#seasonCard [data-slot=seasonJoin]'); await g.reloaded(); await until(`!$('cmpHi').hidden`); await g.click('#cmpHiGo');
  eq(await g.ev(`[MOUNTAIN.id, state.cmp.id, $('cmpFab').innerText.trim()]`), ['horseshoe', 'january-thaw', 'January Thaw'], 'on Horseshoe Basin');
  await g.ev(`buildStarter()`);
  const save = () => g.ev(`(async () => { saveNow(); CLOUD.lastUp = 0; await cloudSave(true); return CLOUD.error || ''; })()`);
  eq(await save(), '', 'saved online');
  await g.ev(`(() => { for (const p of [2e6, 3e6, 4e6]) { recordSeason({ ...newSeasonStats(), profit: p, satSum: 6500, satN: 100, visitors: 5000, days: 100 }); state.season++; } state.season = 3; state.day = 130; })()`);
  eq(await save(), '', 'three winters saved'); const id = await g.ev(`slots.active`);
  await g.ev(`openManage('season')`); await until(`(standOf('january-thaw').rows || []).length === 1 && /#1 so far of 1/.test($('sheet').textContent)`);
  assert(/All 3 winters are in/.test(await g.ev(`$('sheet').textContent`)), 'the panel says it’s done');
  await g.ev(`pcStart()`); await g.click('#pcBar [data-pc=take]'); await until(`activeSlot().pc && activeSlot().pc.sent && (GAL.rows || []).length === 1`);
  // The two seasons keep their own lists
  await g.ev(`Promise.all([loadStandings(true, 'first-tracks'), loadStandings(true), loadGallery(true, 'first-tracks'), loadGallery(true)])`);
  eq(await g.ev(`[['first-tracks', 'january-thaw'].map((k) => [standOf(k).rows.length, galOf(k).rows.map((r) => r.name).join()]), placeWord(myStand('first-tracks')), placeWord(myStand())]`), [[[2, 'Birch Rival'], [1, await g.ev(`state.resortName`)]], '#2 of 2', '#1 so far of 1'], 'each season its own standings, photos and places');
  await g.ev(`openGallery('first-tracks')`); await until(`/Birch Rival/.test($('galBody').textContent) && /900 points/.test($('galBody').textContent)`);
  eq(await g.ev(`[$('galTitle').textContent, $('galBody').querySelectorAll('.gal-card').length]`), ['First Tracks gallery', 1], 'First Tracks’ results from its resort');
  await g.ev(`openGallery()`); eq(await g.ev(`$('galTitle').textContent`), 'January Thaw gallery', 'and January Thaw’s own'); await g.ev(`closeGallery()`);
  // The cutoff, the vote and the results
  await db(`d.seasons = ${times(-30, -1, 4)}; d.rows.push(${row('aaaaaaaa-0000-4000-8000-000000000003', "'rival'", 'january-thaw', 'Thaw Rival', [100, 100], 3, 2)}); d.gallery.push({ mountain_id: 'aaaaaaaa-0000-4000-8000-000000000003', season: 'january-thaw', owner: 'rival', photo: 'data:x', note: '', look: 'day' }); d.votes = [{ season: 'january-thaw', voter: 'rival', mountain_id: '${id}' }]; d.users[CLOUD.uid] = { anon: false }`);
  await again(); await until(`/2 resorts, you have 3 votes/.test($('seasonCard').textContent)`);
  await g.click('#seasonCard [data-slot=galOpen]'); await until(`document.querySelectorAll('#galBody .gal-card').length === 2`); await g.ev(`CLOUD.guest = false; renderGallery()`);
  await g.click('#galBody [data-gal=vote]'); await until(`GAL.rows.some((r) => r.voted)`); await g.ev(`closeGallery()`);
  await db(`d.seasons = ${times(-36, -5, -0.1)}`); await again(); await g.click('#seasonCard [data-slot=galOpen]'); await until(`/9,000 points/.test($('galBody').textContent) && /1 vote/.test($('galBody').textContent)`); await g.ev(`closeGallery()`);
  await g.click('#seasonCard [data-slot=galPast]'); await until(`/900 points/.test($('galBody').textContent)`); eq(await g.ev(`$('galTitle').textContent`), 'First Tracks gallery', 'First Tracks’ results from the title');
  eq(g.errors, [], 'no errors');
  return 'the new season from opening to results on Horseshoe Basin, First Tracks’ results beside it';
}
