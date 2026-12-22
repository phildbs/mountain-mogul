// 4.84.1 Tidier build menus: everything you can build is listed once, under a heading, and no label runs into the next.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  for (const size of [{ width: 1300, height: 850 }, { width: 360, height: 740, hasTouch: true }]) {
    const g = await openGame(browser, url, size);
    await g.click('#startBtn'); await g.wait(300);
    await g.ev(SETUPS.juniperStarter);
    // text wider than its own button spills over its neighbour
    const spill = `[...document.querySelectorAll('#sheet .btabs button, #sheet .lpick button, #sheet .btiles b, #sheet .bsizes button')].filter((b) => b.offsetParent && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)`;
    await g.ev(`setTool('lift')`); await g.wait(50);
    eq(await g.ev(`[...document.querySelectorAll('#sheet [data-action=liftType]')].map((b) => b.dataset.v).sort()`), await g.ev(`Object.keys(LIFT_TYPES).filter((k) => k !== 'village').sort()`), 'every lift is listed once');
    eq(await g.ev(spill), [], `lift names fit at ${size.width}`);
    eq(await g.ev(`LIFT_SECS.flatMap((s) => s[1]).sort()`), await g.ev(`Object.keys(LIFT_TYPES).sort()`), 'every lift has a heading, the village gondola too');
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
