// 4.92.0 Daily guest limit (Plattiiii, forum thread 53): a winter plan stops selling tickets at a number of guests. Pass
// holders, hotel guests and condo owners always get in; the rest are turned down before they set out.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const calm = `(() => { if (state.phase === 'report') nextDay(); state.day = 40; const w = todayWx(); w.type = 'sunny'; w.snow = 0; w.wind = w.windPm = 5; setWindHolds(5); })()`;
const cap = (n) => `(() => { for (const k of ['weekday', 'weekend', 'quiet']) opsState().plans[k].cap = ${n}; })()`;
const seed = `(() => { let s = 7; Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })()`;
const open = `(() => { openDay(); state.speed = 0; const day = schedule.filter((e) => !e.night && !e.evening && !e.hotel); return { want: today.expected, cars: day.reduce((a, e) => a + e.size, 0) * AGENT, hotel: schedule.filter((e) => e.hotel).reduce((a, e) => a + e.size, 0) * AGENT, sold: today.soldOut || 0, over: today.cap || 0, share: today.passShare, dayPass: today.dayPass }; })()`;
const finish = `(() => { const T = today; let n = 0; while (state.phase === 'open' && n++ < 90000) simStep(1.5); const r = state.lastReport; return { guests: r.guests, pass: T.passGuests, soldOut: r.soldOut, cap: r.cap, away: r.turnedAway, tickets: r.rev.tickets, note: /Sold out: you reached your limit of/.test(document.body.innerText + reportBody()), still: guests.filter((g) => !g.gone && !g.hotel).length, left: r.leftLines || 0 }; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { state.cash = 5e7; state.reputation = 1.3; window.reportBody = () => $('report').innerText; world.lifts[0].type = 'six'; rebuildLift(world.lifts[0]); computeNetwork(); demandWas = demandForDay; demandForDay = () => { demandWas(); return 900; }; })()`.replace('demandWas = demandForDay;', 'var demandWas = demandForDay;'));
  // no limit: today has nothing new in it, and the same dice give the same day as a limit nobody reaches
  await g.ev(calm); await g.ev(seed); const a = await g.ev(open); eq([a.sold, a.over, a.cars >= 900], [0, 0, true], `an ordinary day (${JSON.stringify(a)})`);
  const sched = await g.ev('JSON.stringify(schedule)'), A = await g.ev(finish); eq([A.soldOut, A.cap, A.note], [undefined, undefined, false], 'nothing in the report');
  await g.ev(calm); await g.ev(cap(6000)); await g.ev(seed); await g.ev(open); eq((await g.ev('JSON.stringify(schedule)')).length > 0 && await g.ev('today.soldOut'), undefined, 'a limit out of reach changes nothing');
  await g.ev(finish);

  // 500 of 900: exactly 500 come, and the report says so
  await g.ev(calm); await g.ev(cap(500)); const b = await g.ev(open); eq([b.cars, b.sold, b.over], [500, 400, 500], `sold out at 500 (${JSON.stringify(b)})`);
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(true)))); return [today.soldOut, today.cap, opsState().plans.weekend.cap]; })()`), [400, 500, 500], 'saved with the day and the plan');
  const B = await g.ev(finish); eq([B.soldOut, B.cap, B.note, B.still, B.guests + B.away <= 500], [400, 500, true, 0, true], `the report (${JSON.stringify(B)})`);
  assert(B.tickets < A.tickets, 'fewer tickets sold');

  // pass holders all get in: 300 of the 900 have one, so 200 tickets are left; and with 600 of them, no tickets at all
  for (const [held, tick] of [[300, 200], [600, 0]]) {
    await g.ev(calm); await g.ev(`{ passShareToday = () => ${held / 900}; }`); const c = await g.ev(open), come = held + tick;
    eq([c.cars, c.sold, Math.round(c.dayPass * come)], [come, 900 - come, held], `${held} pass holders (${JSON.stringify(c)})`);
    const C = await g.ev(finish); assert(Math.abs(C.pass / Math.max(1, C.guests) - held / come) < 0.09, `the passes are used (${JSON.stringify(C)})`);
  }
  await g.ev(`{ passShareToday = () => 0; }`);

  // hotel guests count, and come even past the limit
  for (const [n, room] of [[180, 320], [700, 0]]) {
    await g.ev(calm); await g.ev(`{ bookHotels = () => ${n}; }`); const d = await g.ev(open);
    eq(d.cars, Math.min(room, 900 - n), `${n} hotel guests leave ${room} tickets (${JSON.stringify(d)})`); await g.ev(finish);
  }
  // summer has no limit, nor does the plan list one there
  eq(await g.ev(`(() => { const P = opsState().plans.summer; P.cap = 500; const r = [dayCap(P), capHtml(P)]; P.cap = 0; return r; })()`), [0, ''], 'winter plans only');
  // set in Operations
  await g.ev(calm); await g.ev(cap(0)); await g.ev(`opsEdit = 'weekend'; openManage('ops')`);
  await g.page.selectOption('#sheet select[data-cap=weekend]', '1500');
  eq(await g.ev(`['weekday', 'weekend'].map((k) => opsState().plans[k].cap)`), [0, 1500], 'just that plan');
  eq(g.errors, [], 'no errors');
}
