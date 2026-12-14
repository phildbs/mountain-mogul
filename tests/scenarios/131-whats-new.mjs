// What's new: up to three hand-written highlights for the week, then two closed folds: More this week and the full
// history. The history is folded by day for the last week and by week before, newest group and update open, smaller
// updates folded together, and the old King of the Mountain-only changes left out (the mode ended in 4.23).
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 390, height: 844 });
  eq(await g.ev(`new Date(wnWeekOf('Nov 1, 2026') * 86400000).toISOString().slice(0, 10)`), '2026-10-26', 'a Sunday belongs to the week starting Monday');
  eq(await g.ev(`wnWeekOf('Oct 26, 2026') === wnWeekOf('Nov 1, 2026') && wnWeekOf('Oct 25, 2026') !== wnWeekOf('Oct 26, 2026')`), true, 'weeks run Monday to Sunday');
  const n = await g.ev(`wnDayOf('Nov 1, 2026')`);
  eq(await g.ev(`[wnGroupOf('Oct 26, 2026', ${n}), wnGroupOf('Oct 25, 2026', ${n})].map((k) => wnGroupLabel(k))`), ['Mon, Oct 26', 'Week of Oct 19'], 'last 7 days by day, older by week');

  // Highlights: each names releases in the list, all within the seven days the heading shows.
  const h = await g.ev(`(() => { const H = WN_HIGHLIGHTS, all = [...H.top, ...H.more], day = (v) => wnDayOf(GENERAL.find((c) => c.v === v).date);
    const days = all.flatMap((x) => x.v.map(day));
    return { range: wnHlRange(), top: H.top.length, known: all.every((x) => x.v.length && x.v.every((v) => GENERAL.some((c) => c.v === v))),
      spread: Math.max(...days) - Math.min(...days), short: all.every((x) => x.text.split(/[.!?](\\s|$)/).filter((t) => t.trim()).length <= 2),
      stale: wnHlRange({ top: [{ v: ['4.0.0'] }], more: [] }), wide: wnHlRange({ top: [{ v: ['4.49.0'] }, { v: GENERAL.find((c) => wnDayOf(c.date) <= wnDayOf('Dec 7, 2026')).v }], more: [] }),
      none: wnHlRange({ top: [{ v: ['9.9.9'] }], more: [] }) }; })()`);
  assert(h.range, 'the highlights are current');
  assert(h.top >= 1 && h.top <= 3, `one to three highlights (${h.top})`);
  assert(h.known, 'each highlight names releases in the list');
  assert(h.spread <= 6, `highlights come from one week (${h.spread} days apart)`);
  assert(h.short, 'each highlight is one or two sentences');
  eq([h.stale, h.wide, h.none], [null, null, null], 'old, too spread out or unknown releases hide the highlights');
  // 4.49.0 shipped on Mon, Dec 14: the week ending then, until the game is two weeks past it.
  eq(await g.ev(`wnHlRange({ top: [{ v: ['4.49.0'] }], more: [] })`), await g.ev(`wnDayOf(GENERAL[0].date) - wnDayOf('Dec 14, 2026') < 14 ? 'Dec 8–14' : null`), 'the range is the week ending on the newest release covered');

  await g.ev(`openWhatsNew()`);
  const f = await g.ev(`(() => { const L = $('wnList'), secs = [...L.querySelectorAll(':scope > .wn-sec')];
    return { eyebrow: L.querySelector('.wn-hl .eyebrow').textContent, tips: L.querySelectorAll('.wn-hl .wn-tip').length,
      secs: secs.map((s) => s.querySelector('summary').textContent), open: secs.map((s) => s.open),
      bold: !!L.querySelector('.wn-tip p b') && !L.textContent.includes('**'), height: L.scrollHeight, overflow: L.scrollWidth > L.clientWidth }; })()`);
  eq(f.eyebrow, `Highlights · ${h.range}`, 'the highlights show their dates');
  eq(f.tips, h.top, 'every highlight shows');
  eq(f.secs.map((t) => t.replace(/([a-z])([A-Z])/, '$1|$2').split('|')[0]), ['More this week', 'All updates and fixes'], 'two folds under the highlights');
  eq(f.open, [false, false], 'both start closed');
  assert(f.bold, 'button names are bold, with no stray asterisks');
  assert(!f.overflow, 'nothing runs off the side on a phone');
  assert(f.height < 900, `the first view is short (${f.height}px)`);
  // More this week opens to its tips; the history keeps its own folds.
  eq(await g.ev(`(() => { const m = $('wnList').querySelector('.wn-more'); m.open = true; return [...m.querySelectorAll('.wn-tip')].filter((t) => t.offsetHeight > 0).length; })()`),
    await g.ev(`WN_HIGHLIGHTS.more.length`), 'More this week opens to its tips');

  await g.ev(`$('wnList').querySelector('.wn-all').open = true`);
  const r = await g.ev(`(() => { const L = $('wnList'), weeks = [...L.querySelectorAll('.wn-week')];
    const shown = [...L.querySelectorAll('.wn-arch [data-v]')].map((x) => x.dataset.v);
    return { weeks: weeks.length, want: new Set(GENERAL.map((c) => wnGroupOf(c.date, wnDayOf(GENERAL[0].date)))).size,
      once: shown.length === GENERAL.length && GENERAL.every((c) => shown.filter((v) => v === c.v).length === 1),
      leaks: CHANGES.some((c) => c.kotm && shown.includes(c.v)),
      open: weeks.map((w) => w.open), firstOpen: [...L.querySelectorAll('.wn-up:not(.wn-fixes)')].map((d) => d.open).indexOf(true),
      shownOpen: [...L.querySelectorAll('.wn-up:not(.wn-fixes)')].filter((d) => d.open).length,
      counts: weeks.map((w) => [w.querySelector('summary span').textContent, w.querySelectorAll('[data-v]').length]),
      fixLabels: [...L.querySelectorAll('.wn-fixes > summary')].map((s) => s.textContent),
      labels: weeks.map((w) => w.querySelector('summary').firstChild.textContent),
      top: L.querySelector('.wn-up summary').textContent, firstTitle: latestBig().title,
      onlyFixes: !weeks[0].querySelector('.wn-up:not(.wn-fixes)'), fixesOpen: !!weeks[0].querySelector('.wn-fixes[open]'),
      foldsPerWeek: weeks.every((w) => w.querySelectorAll(':scope > div > .wn-fixes').length <= 1) }; })()`);
  eq(r.weeks, r.want, 'one fold per group');
  eq(r.open, r.open.map((_, i) => i === 0), 'only the newest group is open');
  if (r.onlyFixes) eq([r.fixesOpen, r.shownOpen], [true, 0], 'the newest group has only smaller updates: that fold is open, no update');
  else eq([r.firstOpen, r.shownOpen], [0, 1], 'only the newest update is open');
  assert(r.once, 'every release is listed exactly once');
  eq(r.leaks, false, 'no match-only changes in it');
  eq(await g.ev(`[!!$('wnTabs'), CHANGES.some((c) => c.kotm) && !GENERAL.some((c) => c.kotm)]`), [false, true], 'no King of the Mountain tab, and its match-only changes stay out');
  assert(!(await g.ev('latestBig().kotm')), 'a match-only change never headlines');
  for (const [label, k] of r.counts) eq(label, `${k} ${k === 1 ? 'update' : 'updates'}`, 'each group counts its releases');
  assert(r.fixLabels.every((t) => /^\d+ smaller updates?$/.test(t)), `smaller updates fold: ${r.fixLabels[0]}`);
  assert(r.labels.some((t) => t.startsWith('Week of')) && !r.labels[0].startsWith('Week of'), 'recent days, then weeks');
  assert(r.onlyFixes ? /smaller update/.test(r.top) : r.top.startsWith(r.firstTitle), `newest update first: ${r.top}`);
  assert(r.foldsPerWeek, 'one smaller-updates fold per group at most');
  // the oldest week opens to its titles, so the first releases are still reachable
  await g.ev(`[...$('wnList').querySelectorAll('.wn-week')].at(-1).open = true`);
  assert(await g.ev(`[...$('wnList').querySelectorAll('.wn-week')].at(-1).querySelector('[data-v]').offsetHeight > 0`), 'the oldest week opens to its titles');

  // Out-of-date highlights step aside: the history shows on its own, as before.
  const plain = await g.ev(`(() => { const t = WN_HIGHLIGHTS.top; WN_HIGHLIGHTS.top = [{ v: ['4.0.0'], title: 'x', text: 'x' }]; openWhatsNew();
    const L = $('wnList'), o = { hl: !!L.querySelector('.wn-hl'), secs: L.querySelectorAll('.wn-sec').length, first: L.firstElementChild.className, open: L.querySelector('.wn-week').open };
    WN_HIGHLIGHTS.top = t; return o; })()`);
  eq(plain, { hl: false, secs: 0, first: 'wn-week', open: true }, 'without current highlights, the history shows straight away');
  // The title screen and the update card still use the CHANGES titles.
  eq(await g.ev(`$('newBar').querySelector('span').textContent`), await g.ev(`latestBig().title`), 'the title screen keeps the update’s own title');
  return `${h.range}: ${h.top} highlights; ${r.weeks} groups, ${await g.ev('GENERAL.length')} releases, each once`;
}
