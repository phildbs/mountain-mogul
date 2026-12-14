// 4.50.1 fixes from the Dec 14 simulation audit:
// a load keeps today's wind holds (morning and afternoon wind), the night page takes off night ticket refunds
// (not day guests' refunds), and the day report has its trail count and average base again (lost in 4.46.0).
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const playTo = (t) => `(() => { let n = 0; while (state.phase === 'open' && state.time < ${t} && n++ < 90000) simStep(1.5); return state.time; })()`;
const reload = `(() => { applySave(JSON.parse(JSON.stringify(saveData(true)))); const L = world.lifts[0]; return { phase: state.phase, hold: !!L.windHold, load: canLoadNow(L), pm: !!today.pmDone }; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  // a day with its morning and afternoon wind set, from the start of the day as nextDay sets it
  const day = (am, pm) => `(() => { if (state.phase === 'open') { while (state.phase === 'open') simStep(5); } $('report').hidden = true; state.phase = 'closed';
    Object.assign(state.wx.days[0], { wind: ${am}, windPm: ${pm} }); setWindHolds(${am}); openDay(); return !!world.lifts[0].windHold; })()`;

  // 70 mph all day: held, and still held after a load in the morning and after noon
  eq(await g.ev(day(70, 70)), true, '70 mph: the chair is on wind hold');
  await g.ev(playTo(480));
  eq(await g.ev(reload), { phase: 'open', hold: true, load: false, pm: false }, 'a morning load keeps the hold (it used to clear it)');
  await g.ev(playTo(725));
  eq(await g.ev(reload), { phase: 'open', hold: true, load: false, pm: true }, 'so does a load after noon');
  // windy morning, calm afternoon: after noon a load keeps it running
  eq(await g.ev(day(70, 10)), true, 'a windy morning: held');
  await g.ev(playTo(725));
  eq(await g.ev(reload), { phase: 'open', hold: false, load: true, pm: true }, 'the wind eased at noon: a load keeps it running');
  // calm morning, windy afternoon: a morning load runs, an afternoon load holds
  eq(await g.ev(day(10, 70)), false, 'a calm morning: running');
  await g.ev(playTo(480));
  eq(await g.ev(reload), { phase: 'open', hold: false, load: true, pm: false }, 'a morning load keeps it running before the wind picks up');
  await g.ev(playTo(725));
  eq(await g.ev(reload), { phase: 'open', hold: true, load: false, pm: true }, 'and an afternoon load keeps it held after');
  await g.ev(SETUPS.finishDay);

  // the report's snow line: trails open and the average base, not "undefined" and "NaN"
  await g.ev(`(() => { $('report').hidden = true; nextDay(); Object.assign(state.wx.days[0], { wind: 5, windPm: 5 }); setWindHolds(5); openDay(); })()`);
  await g.ev(SETUPS.finishDay);
  const rep = await g.ev(`(() => { const r = state.lastReport; showReport(r); return { total: r.trailsTotal, open: r.trailsOpen, base: r.base, txt: $('rpBody').textContent }; })()`);
  assert(rep.total === 2 && rep.open === 2 && rep.base > 0, `the report keeps the trail count and the base (${JSON.stringify({ ...rep, txt: undefined })})`);
  assert(!/undefined|NaN/.test(rep.txt), 'no "undefined" or "NaN" on the report');
  assert(/2 of 2 trails were open; average base/.test(rep.txt), 'the weather note names them');
  // a report from 4.46.0–4.50.0 has neither: the weather note leaves the sentence out
  const old = await g.ev(`(() => { const r = { ...state.lastReport }; delete r.trailsTotal; delete r.base; showReport(r); return $('rpBody').textContent; })()`);
  assert(!/undefined|NaN/.test(old) && !/trails were open/.test(old), 'an older report without them shows no broken numbers');

  // night skiing: a night ticket refunded comes off the night page; a day guest's refund does not
  const n = await g.ev(`(() => {
    $('report').hidden = true; nextDay(); Object.assign(state.wx.days[0], { wind: 5, windPm: 5 }); setWindHolds(5);
    for (const t of realTrails()) t.lit = true;
    for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].night = 1200;
    openDay(); today.passShare = 0;
    const L = world.lifts[0], mk = () => { const p = makeGuest({ id: null }, L.a.x + 2, L.a.z); guests.push(p); gById.set(p.id, p); return p; };
    const day = mk(); payTicket(day); refundGuest(day, 'test');          // a day ticket, refunded
    const nt = mk(); nightGuest(nt); payTicket(nt); refundGuest(nt, 'test'); // a night ticket, refunded
    const stay = mk(); payTicket(stay); stay.night = true; stay.stayedNight = true; refundGuest(stay, 'test'); // stayed on from the day
    const r = nightReport();
    return { night: today.nightRefunds, all: today.refunds, nightPrice: svcPrice('night') * AGENT, dayPrice: state.ticket * AGENT,
      profit: r.profit, rev: r.rev, refunds: r.refunds, costs: r.lights + r.staff + r.lifts };
  })()`);
  eq(n.night, n.nightPrice, 'only the night ticket counts as a night refund');
  eq(n.all, n.nightPrice + 2 * n.dayPrice, 'the day total still has all three');
  eq([n.refunds, n.profit], [n.nightPrice, n.rev - n.nightPrice - n.costs], 'night profit takes the night refund off');
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(true)))); return today.nightRefunds; })()`), n.nightPrice, 'a mid-day save keeps it');
  await g.ev(SETUPS.finishDay);
  const page = await g.ev(`(() => { const r = state.lastReport; return { refunds: r.night.refunds, html: nightPageHtml(r) }; })()`);
  assert(page.refunds >= n.nightPrice && /Ticket refunds/.test(page.html), 'the night page lists the refunds');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'wind holds through loads, night refunds on the night page, snow numbers on the report';
}
