// The time bar stays put through the day (Phil, Dec 15): on a 1000 px screen the open day's bar (speed buttons, a
// First Tracks chip, then night skiing) needs its own row while the overnight bar fits the top row, and it jumped between
// the two every morning, evening and night. It's fitted to its widest, so it takes its own row from the start and keeps it.
import { openGame, assert, eq, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1000, height: 625 });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const top = () => g.ev(`(() => { refreshTimebar(true); $('tbSub').insertAdjacentHTML('beforeend', '<button class="tb-plan tb-ev tb-cmp">First Tracks · Year 1 of 3</button>'); fitTopBar(); return Math.round($('timebar').getBoundingClientRect().top); })()`);
  const low = await top();
  assert(low > 60, `at 1000 px the bar is on its own row from the first night (top ${low})`);
  await g.ev(`openDay()`);
  eq(await top(), low, 'the open day keeps it');
  await g.ev(`(() => { state.time = closeTime() + 0.5; refreshTimebar(true); })()`);
  eq(await top(), low, 'and so does the evening');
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
