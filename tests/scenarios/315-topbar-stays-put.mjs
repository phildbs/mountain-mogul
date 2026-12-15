// The time bar stays put through the day (Phil, Dec 15): on a 1000 px screen the open day's bar (speed buttons, a
// First Tracks chip) needs its own row while the overnight bar fits the top row, and it jumped between the two every
// morning and night. Once a width needs the lower row it keeps it, through the night and after a reload.
import { openGame, assert, eq, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1000, height: 625 });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const top = () => g.ev(`(() => { refreshTimebar(true); $('tbSub').insertAdjacentHTML('beforeend', '<button class="tb-plan tb-ev tb-cmp">First Tracks · Year 1 of 3</button>'); fitTopBar(); return Math.round($('timebar').getBoundingClientRect().top); })()`);
  assert(await top() < 40, 'overnight the bar starts on the top row');
  await g.ev(`openDay()`);
  const low = await top();
  assert(low > 60, `the open day's bar needs its own row at 1000 px (top ${low})`);
  await g.ev(SETUPS.finishDay); await g.ev(`nextDay()`);
  eq(await top(), low, 'the next night it stays on its own row');
  await g.page.setViewportSize({ width: 1000, height: 560 }); // a phone's address bar showing
  eq(await top(), low, 'a shorter window of the same width keeps it');
  await g.page.setViewportSize({ width: 1400, height: 800 });
  assert(await top() < 40, 'a wider window has the top row');
  await g.page.setViewportSize({ width: 1000, height: 625 });
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  eq(await top(), low, 'after a reload it remembers');
  assert(g.errors.length === 0, `no page errors (${g.errors})`);
  await g.page.close();
  return 'the time bar keeps one row through day, night and reload';
}
