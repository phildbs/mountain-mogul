// Grooming fleet, step 4 (hidden behind ?groom=1): grooming matters to guests. Skiers wear ungroomed trails into moguls,
// beginners and intermediates fall more on moguls and ice, chopped-up snow bothers them, fresh corduroy cheers early
// skiers, and the report counts runs on trails the groomers missed.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { query: '?groom=1' });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e6; for (let k = 0; k < 200; k++) { const x = (k % 14) * 2, z = 50 + Math.floor(k / 14) * 2;
      for (const r of [0, 1, 2, 3]) { const v = evalBuilding('garage', x, z, r, false, null, null, 0);
        if (!v.problems.length) { const B = commitBuilding(v, 'garage', x, z, r); computeNetwork(); buyGroomer(B, 1); return; } } } })()`);

  // wear: powder is skied out, then an ungroomed trail turns to moguls
  const wear = await g.ev(`(() => { const t = realTrails()[0], per = 1 / Math.max(20, groomArea(t)), out = [];
    t.surface = 'powder'; t.bumps = 0; let n = 0;
    while (t.surface === 'powder' && n < 1e5) { wearTrail(t); n++; } out.push(t.surface, Math.round(n * per * 10) / 10);
    while (t.surface === 'variable' && n < 1e5) { wearTrail(t); n++; } out.push(t.surface, Math.round(n * per * 10) / 10);
    t.surface = 'groomed'; for (let i = 0; i < 500; i++) wearTrail(t); out.push(t.surface); return out; })()`);
  eq(wear, ['variable', 2, 'moguls', 4, 'groomed'], 'powder skied out at half the mogul mark, moguls at the mark; groomed snow holds for the day');

  // overnight: a trail left ungroomed with yesterday's bumps opens as moguls; a groomed one is smooth again
  const night = await g.ev(`(() => { const [a, b] = realTrails(); for (const t of [a, b]) { t.bumps = 6; t.sinceSnow = 0; t.icy = false; }
    b.groomed = false; state.wx.days[0] = { ...state.wx.days[0], type: 'sunny', snow: 0, hi: 25, lo: 12 };
    openDay(); state.speed = 0; return { a: [a.surface, a.bumps], b: [b.surface, b.gn] }; })()`);
  eq(night, { a: ['groomed', 0], b: ['moguls', false] }, 'groomed: smooth; missed: moguls from yesterday’s skiing');

  // falls: beginners and intermediates struggle more on ice and moguls
  eq(await g.ev(`[surfRisk('moguls', 0), surfRisk('moguls', 1), surfRisk('moguls', 2), surfRisk('icy', 1), surfRisk('icy', 3), surfRisk('groomed', 0)]`), [2, 1.5, 1, 2.5, 2, 1], 'fall risk by snow and ability');
  eq(await g.ev(`[surfacePref({ surface: 'variable' }, { ab: 0 }), surfacePref({ surface: 'variable' }, { ab: 3 })]`), [-1, 0.3], 'chopped-up snow bothers beginners, not experts');

  // a day: runs on the missed trail are counted for the report; fresh corduroy cheers some early skiers
  const day = await g.ev(`(() => { const said = []; const rt = thought; thought = (gg, txt) => { said.push(txt); return rt(gg, txt); };
    try { while (state.phase === 'open') simStep(1.5); } finally { thought = rt; }
    const r = state.lastReport, b = realTrails()[1]; return { bumpy: (r.bumpy || {})[b.id] || 0, cord: said.filter((x) => /Fresh corduroy/.test(x)).length }; })()`);
  assert(day.bumpy > 0, `runs by beginners and intermediates on the missed trail are counted (${day.bumpy})`);
  assert(day.cord > 0, `fresh corduroy noticed (${day.cord} thoughts)`);
  const html = await g.ev(`(() => { showReport(); const h = $('rpBody').innerHTML; $('report').hidden = true; return h; })()`);
  if (day.bumpy >= 10) assert(/were on moguls, ice or chopped-up snow on trails your groomers didn’t get to/.test(html), 'the report says so');
  eq(await g.ev(`(() => { saveNow(); applySave(loadSave()); return realTrails()[1].bumps > 0; })()`), true, 'bumps are kept in the save');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
