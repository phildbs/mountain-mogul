// The time bar stays put through the day (Phil, Dec 15): on a 1000 px screen the open day's bar (speed buttons, a
// First Tracks chip, then night skiing) needed its own row while the overnight bar fitted the top row, and it jumped between
// the two every morning, evening and night. It's fitted to its widest, so it keeps one layout from the start.
// Since 4.65.0 (Phil, Dec 16: "that toolbar needs to be on top") that layout at 1000 px is the top row, folded in two
// between the name and the cash (tb-stack); a narrower window still gives it a row of its own.
import { openGame, assert, eq, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1000, height: 625 });
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const top = () => g.ev(`(() => { refreshTimebar(true); $('tbSub').insertAdjacentHTML('beforeend', '<button class="tb-plan tb-ev tb-cmp">First Tracks · Year 1 of 3</button>'); fitTopBar(); return Math.round($('timebar').getBoundingClientRect().top); })()`);
  const low = await top();
  assert(low < 40, `at 1000 px the bar is on the top row from the first night (top ${low})`);
  eq(await g.ev(`document.body.classList.contains('tb-stack')`), true, 'folded in two');
  const clear = await g.ev(`(() => { const t = $('timebar').getBoundingClientRect(), b = $('badge').getBoundingClientRect(), w = $('tipsBtn').getBoundingClientRect(), c = $('cashBox').getBoundingClientRect(), m = $('manage').getBoundingClientRect(), h = $('hint').getBoundingClientRect();
    return [t.left >= Math.max(b.right, w.right, m.right) + 8, t.right <= c.left - 8, !h.height || h.top >= t.bottom]; })()`);
  eq(clear, [true, true, true], 'between the name, What next? and the side bar on the left and the cash on the right, the hint below it');
  await g.ev(`openDay()`);
  eq(await top(), low, 'the open day keeps it');
  await g.ev(`(() => { state.time = closeTime() + 0.5; refreshTimebar(true); })()`);
  eq(await top(), low, 'and so does the evening');
  await g.ev(SETUPS.finishDay); await g.ev(`nextDay()`);
  eq(await top(), low, 'the next night it stays where it was');
  await g.page.setViewportSize({ width: 1000, height: 560 }); // a phone's address bar showing
  eq(await top(), low, 'a shorter window of the same width keeps it');
  await g.page.setViewportSize({ width: 1400, height: 800 });
  assert(await top() < 40, 'a wider window has the top row');
  eq(await g.ev(`document.body.classList.contains('tb-stack')`), false, 'in one row');
  for (const w of [900, 760, 700, 650]) { // folded on top or on a row of its own (a long name tips it), never over anything
    await g.page.setViewportSize({ width: w, height: 800 }); await top();
    const hit = await g.ev(`(() => { const t = $('timebar').getBoundingClientRect(), hit = [];
      for (const id of ['badge', 'tipsBtn', 'cashBox', 'manage', 'cmpFab']) { const r = $(id).getBoundingClientRect(); if (r.height && t.left < r.right && r.left < t.right && t.top < r.bottom && r.top < t.bottom) hit.push(id); }
      return hit; })()`);
    eq(hit, [], `${w} px: the time bar clear of everything`);
  }
  await g.page.setViewportSize({ width: 1000, height: 625 });
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  eq(await top(), low, 'after a reload it remembers');
  assert(g.errors.length === 0, `no page errors (${g.errors})`);
  await g.page.close();
  return 'the time bar keeps its place through day, night and reload; on top, folded, at 1000 px';
}
