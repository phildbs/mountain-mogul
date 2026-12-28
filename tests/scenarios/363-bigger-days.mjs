// 4.95.0 Bigger days (Zac, forum thread 59): a winter plan can let in up to 8,000 guests instead of 6,500. Off until picked,
// never for a visitor's device or in an open season, and the Full house note says it's there.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const calm = `(() => { if (state.phase === 'report') nextDay(); state.day = 40; const w = todayWx(); w.type = 'sunny'; w.snow = 0; w.wind = w.windPm = 5; setWindHolds(5); })()`;
const cap = (n) => `(() => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].cap = ${n}; })()`;
// Opens a day far more people want than fit, counts who's coming, then sends most of them home so the day is quick to play.
const open = `(() => { openDay(); state.speed = 0; const n = schedule.filter((e) => !e.night && !e.evening).reduce((a, e) => a + e.size, 0) * AGENT; schedule.splice(0, schedule.length - 20); return { n, full: today.full, sold: today.soldOut || 0, hotel: today.hotelN || 0 }; })()`;
const near = (a, b) => Math.abs(a - b) <= 4; // the last carload can go a few over
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`{ window.realDemand = demandForDay; demandForDay = () => { window.realDemand(); dayWant = 20000; return Math.min(dayMost(), dayWant); }; }`);
  const day = async (label, want, full = true) => { await g.ev(calm); const d = await g.ev(open); assert(near(d.n, want) && d.full === full, `${label}: ${want} come (${JSON.stringify(d)})`); await g.ev(SETUPS.finishDay); return g.ev(`({ most: state.lastReport.most, text: $('rpBody').textContent })`); };
  // as before until it's picked, and the note says it can be
  const a = await day('the usual', 6500);
  assert(a.most === undefined && /up to 6,500 day skiers/.test(a.text) && /allow up to 8,000 under Daily guest limit/.test(a.text), 'the full house note points to it');
  // picked in Operations, for that plan only
  await g.ev(calm); await g.ev(`opsEdit = 'weekend'; openManage('ops')`);
  eq(await g.ev(`(() => { const s = $('sheet').querySelector('select[data-cap]'); return [s.selectedOptions[0].textContent, [...s.options].slice(-3).map((o) => o.textContent)]; })()`), ['6,500 (usual)', ['6,000 guests', '6,500 (usual)', '8,000 (bigger days)']], 'the choices go up in order, with the usual one picked');
  await g.page.selectOption('#sheet select[data-cap=weekend]', '8000');
  eq(await g.ev(`['weekday', 'weekend'].map((k) => opsState().plans[k].cap || 0)`), [0, 8000], 'just that plan');
  assert(await g.ev(`$('sheet').querySelector('select[data-cap]').value === '8000' && /runs slower on busy days, most of all on a phone/.test($('sheet').textContent)`), 'it stays picked and says what it costs');
  await g.ev(cap(8000)); const b = await day('bigger days', 8000);
  assert(b.most === 8000 && /up to 8,000 day skiers/.test(b.text) && !/You can also allow/.test(b.text) && !/Sold out/.test(b.text), 'full at 8,000, and nothing more to offer');
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(false)))); return [opsState().plans.weekend.cap, state.lastReport.most]; })()`), [8000, 8000], 'saved with the plan');
  // hotel guests count toward it
  await g.ev(`{ window.realHotels = bookHotels; bookHotels = () => 1000; }`); await day('1,000 of them hotel guests', 7000); await g.ev(`{ bookHotels = window.realHotels; }`);
  // a limit still stops at its number, from the usual 6,500
  await g.ev(cap(3000)); await g.ev(calm); const c = await g.ev(open); eq([c.n, c.sold, c.full], [3000, 3500, false], 'a limit works as it did'); await g.ev(SETUPS.finishDay);
  // someone visiting plays the usual size, summer too
  await g.ev(calm); await g.ev(cap(8000));
  eq(await g.ev(`(() => { startOps(state.day); const own = dayMost(); visiting = { id: 'x', name: 'x' }; const v = dayMost(); visiting = null; const S = opsState().plans.summer; S.cap = 8000; const r = [own, v, bigDay(S)]; S.cap = 0; endOps(); return r; })()`), [8000, 6500, false], 'not on a visit or in summer');
  // an open season keeps everyone at 6,500; it's there once the season is over
  eq(await g.ev(`(() => { const W = opsState().plans.weekend, S = SEASONS['first-tracks'], keep = { ...S }, look = () => [bigDay(W), /bigger days\\)/.test(capHtml(W)), /6,500 \\(usual/.test(capHtml(W))];
    state.cmp = { id: 'first-tracks', run: 1, years: [] }; S.rules = 2; S.closes = S.locks = '2099-01-01T00:00:00Z'; const during = look(); S.closes = S.locks = '2020-01-01T00:00:00Z'; const after = look();
    Object.assign(S, keep); state.cmp = null; return [during, after]; })()`), [[false, false, true], [true, true, true]], 'not in an open season, but once it is over');
  eq(g.errors, [], 'no errors'); await g.page.close();

  // the ?crowdDemo=1 preview
  const d = await openGame(browser, url, { query: '?crowdDemo=1' });
  await d.page.waitForSelector('#crowdDemo [data-d=size]', { state: 'attached' });
  for (const [n, more] of [[8000, 6500], [6500, 0]]) {
    await d.click(`#crowdDemo [data-v="${n}"]`);
    const r = await d.ev(`({ n: schedule.reduce((a, e) => a + e.size, 0) + guests.length, most: today.most, full: today.full})`);
    assert(r.most === n && r.full && r.n > more, `the preview's ${n}-guest day (${JSON.stringify(r)})`);
  }
  await d.click('#crowdDemo [data-d=ops]'); assert(await d.ev(`!!$('sheet').querySelector('select[data-cap=weekend]')`), 'shows the setting');
  eq([d.errors, await d.ev('NO_SAVE')], [[], true], 'no errors, nothing saved');
}
