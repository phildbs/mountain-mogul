// What's new (4.64.1): one list, newest first. The latest big update open on top (the one the title card names), the
// rest of the seven days up to the newest release as closed titles with their fixes in one fold, then older weeks
// folded. The old King of the Mountain-only changes stay out (the mode ended in 4.23).
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 390, height: 844 });
  eq(await g.ev(`new Date(wnWeekOf('Nov 1, 2026') * 86400000).toISOString().slice(0, 10)`), '2026-10-26', 'a Sunday belongs to the week starting Monday');
  eq(await g.ev(`wnWeekOf('Oct 26, 2026') === wnWeekOf('Nov 1, 2026') && wnWeekOf('Oct 25, 2026') !== wnWeekOf('Oct 26, 2026')`), true, 'weeks run Monday to Sunday');

  // The short view first: the latest big update and up to four more with a summary from the last two weeks, a sentence each.
  await g.ev(`$('wnCard').click()`);
  const sh = await g.ev(`(() => { const L = $('wnList'), big = latestBig(), newest = wnDayOf(GENERAL[0].date);
    const want = GENERAL.filter((c) => c !== big && c.sum && newest - wnDayOf(c.date) < 14).slice(0, 4).map((c) => c.v);
    return { lead: L.querySelector('.wn-lead').dataset.v, big: big.v, leadText: L.querySelector('.wn-lead p').textContent, bigText: big.sum || big.items[0],
      tips: [...L.querySelectorAll('.wn-tip')].map((t) => t.dataset.v), want, bullets: L.querySelectorAll('li').length, folds: L.querySelectorAll('details').length,
      button: L.querySelector('[data-wn=full]').getBoundingClientRect().bottom, long: GENERAL.filter((c) => c.sum).some((c) => c.sum.split(/[.!?](\s|$)/).filter((t) => t.trim()).length > 2) }; })()`);
  eq([sh.lead, sh.leadText], [sh.big, sh.bigText], 'the short view leads with the latest big update, in a sentence or two');
  eq(sh.tips, sh.want, 'then up to four more with a summary, newest first');
  assert(sh.tips.length >= 1, 'at least one more is summarised');
  eq([sh.bullets, sh.folds], [0, 0], 'no bullet lists or folds in the short view');
  assert(sh.button <= 844, `the full-list button shows without scrolling on a phone (${Math.round(sh.button)})`);
  eq(sh.long, false, 'each summary is one or two sentences');
  // Every big update from 4.64.0 on carries its own summary, so the short view keeps up with each release (Phil, Dec 16).
  const missing = await g.ev(`GENERAL.filter((c) => !c.small && !newerVer('4.64.0', c.v) && !c.sum).map((c) => c.v)`);
  eq(missing, [], 'each big update has a sum: one or two sentences for the short What’s new (see Every release in CLAUDE.md)');
  await g.page.click('[data-wn=full]');
  assert(await g.ev(`!!$('wnList').querySelector('.wn-older') && !!$('wnList').querySelector('[data-wn=short]')`), 'the button opens the full list, with a way back');
  await g.page.click('[data-wn=short]');
  assert(await g.ev(`!!$('wnList').querySelector('[data-wn=full]') && !$('wnList').querySelector('.wn-older')`), 'and back to the summary');
  await g.ev(`openWhatsNew(true)`);
  const f = await g.ev(`(() => { const L = $('wnList'), lead = L.querySelector('.wn-lead'), rec = L.querySelector('.wn-recent'), old = L.querySelector('.wn-older');
    const newest = wnDayOf(GENERAL[0].date), big = latestBig();
    const want = GENERAL.filter((c) => c !== big && newest - wnDayOf(c.date) < 7);
    const shown = [...L.querySelectorAll('[data-v]')].map((x) => x.dataset.v);
    return { lead: lead.dataset.v, big: big.v, leadTitle: lead.querySelector('h3').textContent, bigTitle: big.title,
      leadItems: lead.querySelectorAll('li').length, bigItems: big.items.length, eyebrow: lead.querySelector('.eyebrow').textContent, bigDate: big.date,
      sections: [...L.querySelectorAll(':scope > section > .eyebrow')].map((e) => e.textContent.split(' · ')[0]),
      recent: [...rec.querySelectorAll('[data-v]')].map((x) => x.dataset.v).sort(), want: want.map((c) => c.v).sort(),
      recentTitles: [...rec.querySelectorAll(':scope > .wn-up:not(.wn-fixes)')].map((d) => d.dataset.v), wantBigs: want.filter((c) => !c.small).map((c) => c.v), wantFixes: want.filter((c) => c.small).length,
      fixFolds: rec.querySelectorAll('.wn-fixes').length, anyOpen: [...L.querySelectorAll('.wn-up:not(.wn-fixes), .wn-week')].some((d) => d.open),
      weeks: old.querySelectorAll('.wn-week').length, wantWeeks: new Set(GENERAL.filter((c) => newest - wnDayOf(c.date) >= 7).map((c) => wnWeekOf(c.date))).size,
      once: shown.length === GENERAL.length && GENERAL.every((c) => shown.filter((v) => v === c.v).length === 1),
      leaks: CHANGES.some((c) => c.kotm && shown.includes(c.v)), firstView: rec.offsetTop < 844,
      overflow: L.scrollWidth > L.clientWidth, years: /, 20\\d\\d/.test(L.innerText) }; })()`);
  eq([f.lead, f.leadTitle, f.leadItems], [f.big, f.bigTitle, f.bigItems], 'the latest big update leads, with all its details');
  eq(f.eyebrow, `Latest · ${f.bigDate.replace(/, \d{4}$/, '')}`, 'the lead says its date');
  eq(f.sections, ['Latest', 'Also new', 'Earlier'], 'three plain sections, no hand-written highlights');
  eq(f.recent, f.want, 'Also new holds every other release of the last seven days');
  eq(f.recentTitles, f.wantBigs, 'its big updates are titles, newest first');
  eq(f.fixFolds, f.wantFixes ? 1 : 0, 'its fixes share one fold');
  eq(f.anyOpen, false, 'everything below the lead starts closed');
  eq(f.weeks, f.wantWeeks, 'Earlier: one fold per week');
  assert(f.once, 'every release is listed exactly once');
  eq(f.leaks, false, 'no match-only changes in it');
  assert(f.firstView, 'Also new starts within the first screen on a phone');
  assert(!f.overflow, 'nothing runs off the side on a phone');
  eq(f.years, false, 'dates read like Dec 15, without the year');
  eq(await g.ev(`$('wnList').querySelector('.wn-recent .wn-fixes summary').textContent`), await g.ev(`(() => { const n = $('wnList').querySelectorAll('.wn-recent .wn-small').length; return n + (n === 1 ? ' fix and small change' : ' fixes and small changes'); })()`), 'the fixes fold counts them');

  // A title opens to its details; the oldest week opens to its titles, so the first releases are still reachable.
  assert(await g.ev(`(() => { const d = $('wnList').querySelector('.wn-recent .wn-up'); d.open = true; return d.querySelector('li').offsetHeight > 0; })()`), 'a title opens to its details');
  await g.ev(`[...$('wnList').querySelectorAll('.wn-week')].at(-1).open = true`);
  assert(await g.ev(`[...$('wnList').querySelectorAll('.wn-week')].at(-1).querySelector('[data-v]').offsetHeight > 0`), 'the oldest week opens to its titles');
  for (const [label, k] of await g.ev(`[...$('wnList').querySelectorAll('.wn-week')].map((w) => [w.querySelector('summary span').textContent, w.querySelectorAll('[data-v]').length])`))
    eq(label, `${k} ${k === 1 ? 'update' : 'updates'}`, 'each week counts its releases');

  // When the newest release is a fix, the latest big update still leads and the fix sits under Also new.
  const fx = await g.ev(`(() => { const list = [{ v: '9.0.1', date: GENERAL[0].date, title: 'A fix', small: true, items: ['x'] }, ...GENERAL]; const d = document.createElement('div'); d.innerHTML = wnTop(list);
    return [d.querySelector('.wn-lead').dataset.v, !!d.querySelector('.wn-recent [data-v="9.0.1"]')]; })()`);
  eq(fx, [await g.ev('latestBig().v'), true], 'a newer fix doesn’t take the lead');
  eq(await g.ev(`!!$('wnTabs')`), false, 'no King of the Mountain tab');
  assert(!(await g.ev('latestBig().kotm')), 'a match-only change never headlines');
  // The title card names the same update the panel leads with.
  eq(await g.ev(`$('wnCardShort').textContent`), `Latest: ${f.bigTitle}`, 'the title card and the panel agree');
  eq(await g.ev(`$('newBar').querySelector('span').textContent`), f.bigTitle, 'the title screen keeps the update’s own title');
  return `lead ${f.big}; ${f.recent.length} more this week (${f.recentTitles.length} titles); ${f.weeks} older weeks; ${await g.ev('GENERAL.length')} releases, each once`;
}
