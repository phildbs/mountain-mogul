// Giants were full every weekend at the $300 top price, and past about 2.2 times the usual price a higher ticket turned
// nobody away (Zac). From 4.21 tickets go to $500 ($600 on busy days), and above $300 each $300 more keeps about one in six.
// Prices up to $300 work exactly as before; matches keep the old limits.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  // demand at a few prices on a Saturday, with the dice fixed
  const d = await g.ev(`(() => {
    while (dateOf(state.day).getUTCDay() !== 6) state.day++;
    const rnd = Math.random; Math.random = () => 0.5;
    const want = (p) => { state.ticket = p; state.ticketPeak = null; demandForDay(); return dayWant; };
    const fair = fairTicket(), old = (p) => clamp(Math.exp(-(p - fair) / fair * 1.8), 0.12, 1.6);
    const out = { fair, w100: want(100), w250: want(250), w300: want(300), w450: want(450), w600: want(600), r100: old(100) / old(250) };
    Math.random = rnd; return out;
  })()`);
  assert(Math.abs(d.w100 / d.w250 / d.r100 - 1) < 0.03, `up to $300, demand is as before (${JSON.stringify(d)})`);
  eq(d.w250, d.w300, 'past the floor, $250 and $300 draw the same crowd, as before');
  assert(Math.abs(d.w450 / d.w300 / Math.exp(-0.9) - 1) < 0.05 && Math.abs(d.w600 / d.w300 / Math.exp(-1.8) - 1) < 0.08, `above $300, fewer come (${d.w300} at $300, ${d.w450} at $450, ${d.w600} at $600)`);
  // the price buttons: $5 steps up to $300, $25 above, stopping at $500 and $600
  await g.ev(`(() => { state.ticket = 295; state.ticketPeak = 295; openManage('prices'); })()`); await g.wait(100);
  const click = (a, n) => g.ev(`(() => { for (let i = 0; i < ${Math.abs(n)}; i++) $('sheet').querySelector('[data-action=${a}][data-d="${n > 0 ? 5 : -5}"]').click(); return [state.ticket, state.ticketPeak]; })()`);
  eq(await click('price', 1), [300, 295], '$295 up to $300');
  eq(await click('price', 1), [325, 295], 'then $25 at a time');
  eq(await click('price', -1), [300, 295], 'and back down to $300');
  eq(await click('price', -1), [295, 295], 'then $5 at a time again');
  eq(await click('price', 40), [500, 295], 'weekday tickets stop at $500');
  eq(await click('pricePeak', 40), [500, 600], 'busy-day tickets stop at $600');
  assert(/\$600/.test(await g.ev(`$('sheet').innerText`)), 'the Prices panel shows $600');
  // a match keeps the old limits
  eq(await g.ev(`(() => { const m = matchPlay; matchPlay = { lobby: 0, slot: 0 }; const r = [ticketMax(false), ticketMax(true)]; matchPlay = m; return r; })()`), [250, 300], 'matches keep $250 and $300');
  // a high price saves and loads
  eq(await g.ev(`(() => { applySave(JSON.parse(JSON.stringify(saveData(false)))); return [state.ticket, state.ticketPeak]; })()`), [500, 600], 'high prices save and load');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'ticket prices to $500/$600, fewer guests above $300, old prices unchanged, matches unchanged';
}
