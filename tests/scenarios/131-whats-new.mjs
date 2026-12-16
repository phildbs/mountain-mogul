// What's new (4.64.1): one list, newest first. The latest big update open on top (the one the title card names), the
// rest of the seven days up to the newest release as closed titles with their fixes in one fold, then older weeks
// folded. The old King of the Mountain-only changes stay out (the mode ended in 4.23).
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 390, height: 844 });
  eq(await g.ev(`new Date(wnWeekOf('Nov 1, 2026') * 86400000).toISOString().slice(0, 10)`), '2026-10-26', 'a Sunday belongs to the week starting Monday');
  eq(await g.ev(`wnWeekOf('Oct 26, 2026') === wnWeekOf('Nov 1, 2026') && wnWeekOf('Oct 25, 2026') !== wnWeekOf('Oct 26, 2026')`), true, 'weeks run Monday to Sunday');

  await g.ev(`openWhatsNew()`);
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
