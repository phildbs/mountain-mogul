// 4.84.1 Tidier build menus: everything you can build is listed once, under a heading, and no label runs into the next.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  for (const size of [{ width: 1300, height: 850 }, { width: 360, height: 740, hasTouch: true }]) {
    const g = await openGame(browser, url, size);
    await g.click('#startBtn'); await g.wait(300);
    await g.ev(SETUPS.juniperStarter);
    // text wider than its own button spills over its neighbour
    const spill = `[...document.querySelectorAll('#sheet .btabs button, #sheet .lifts button, #sheet .lifts b, #sheet .lifts em, #sheet .btiles b, #sheet .bsizes button')].filter((b) => b.offsetParent && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)`;
    await g.ev(`setTool('lift')`); await g.wait(50);
    const shown = [], picked = `[document.querySelector('#sheet .btabs [aria-selected=true]').dataset.v, (document.querySelector('#sheet .lifts [aria-pressed=true]') || { dataset: {} }).dataset.v || null]`;
    eq(await g.ev(picked), ['chairs', 'quad'], 'it opens on the picked lift');
    for (const tab of await g.ev(`LIFT_TABS.map((t) => t[0])`)) {
      await g.click(`#sheet [data-action=liftTab][data-v=${tab}]`); await g.wait(30);
      eq(await g.ev(spill), [], `${tab} lift names fit at ${size.width}`);
      shown.push(...await g.ev(`[...document.querySelectorAll('#sheet [data-action=liftType]')].map((b) => b.dataset.v)`));
    }
    eq(shown.slice().sort(), await g.ev(`Object.keys(LIFT_TYPES).filter((k) => k !== 'village').sort()`), 'every lift is listed once');
    eq(await g.ev(`LIFT_TABS.flatMap((s) => s[2]).sort()`), await g.ev(`Object.keys(LIFT_TYPES).sort()`), 'every lift has a tab, the village gondola too');
    eq(await g.ev(`Object.keys(LIFT_TYPES).filter((k) => !LIFT_BEST[k] || !LIFT_PICS.includes(k))`), [], 'and a picture and what it’s best for');
    // looking through the tabs doesn't change the lift; its own tab has a dot until you're back
    eq(await g.ev(`[draft.liftType, document.querySelector('#sheet .btabs .has').dataset.v]`), ['quad', 'chairs'], 'a tab only shows what’s in it');
    await g.click('#sheet [data-action=liftType][data-v=tri]'); await g.wait(30);
    eq([await g.ev(picked), await g.ev(`!!document.querySelector('#sheet .btabs .has')`)], [['cabins', 'tri'], false], 'picking one keeps its tab open');
    await g.ev(`setTool('bld'); draft.btype = null; renderSheet()`);
    const all = [];
    for (const tab of await g.ev(`BGROUPS.map((b) => b[0])`)) {
      await g.click(`#sheet [data-action=bTab][data-v=${tab}]`); await g.wait(30);
      eq(await g.ev(spill), [], `${tab} labels fit at ${size.width}`);
      const got = await g.ev(`[...new Set([...document.querySelectorAll('#sheet .bpick:not([hidden]) [data-action=pickB]')].map((b) => b.dataset.v))]`);
      eq(got.slice().sort(), await g.ev(`BGROUPS.find((b) => b[0] === '${tab}')[2].slice().sort()`), `${tab} lists all its buildings`);
      all.push(...got);
    }
    eq(all.length, new Set(all).size, 'nothing is listed twice');
    const missing = await g.ev(`BORDER.filter((k) => !['shuttle', 'transit', 'zip'].includes(k))`); // under Roads and Lift
    eq(missing.filter((k) => !all.includes(k)), [], 'nothing is left out');
    // picking a piece of decor still says what it is
    await g.click('#sheet [data-action=bTab][data-v=decor]'); await g.click('#sheet [data-action=pickB][data-v=dome]'); await g.wait(30);
    assert(await g.ev(`$('sheet').textContent.includes(BTYPES.dome.desc)`), 'a picked piece explains itself (phones fold it behind the arrow)');
    eq(g.errors, [], 'no errors'); await g.page.close();
  }
}
