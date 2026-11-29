// Phil couldn't reach the Stats link on his tablet: it sat in the title's footer, below a landscape tablet's screen.
// The owner now gets a Stats card in the title's right column and a Stats item in the menu. The roadmap is retired
// (Nov 29): its card and menu item are gone, and roadmap.html sends old links to the game.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1024, height: 768, hasTouch: true });
  const shown = () => g.ev(`['statsLink', 'statsCard', 'mStats'].map((id) => !$(id).hidden)`);
  eq(await shown(), [false, false, false], 'a guest sees no Stats links');
  eq(await g.ev(`[!!$('roadmapCard'), !!$('mRoadmap'), !!$('roadmapNew')]`), [false, false, false], 'the roadmap card and menu item are gone');
  await g.ev(`__fakeSwitch('user-B', 'b@example.com')`); await g.wait(800);
  eq(await shown(), [false, false, false], 'another player sees none either');
  await g.ev(`__fakeSwitch('owner', 'phildbs@gmail.com')`); await g.wait(800);
  eq(await shown(), [true, true, true], 'the owner sees the card, the menu item and the footer link');
  // the card is on screen on a landscape tablet, and nothing covers it
  const c = await g.ev(`(() => { const b = $('statsCard').getBoundingClientRect(), at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { b: [b.top, b.bottom], vh: innerHeight, hit: !!at && !!at.closest('#statsCard') }; })()`);
  assert(c.b[0] >= 0 && c.b[1] <= c.vh && c.hit, `the Stats card is on a 1024×768 screen (${JSON.stringify(c)})`);
  eq(await g.ev(`[$('statsCard').getAttribute('href'), $('mStats').getAttribute('href')]`), ['stats.html', 'stats.html'], 'both open the stats page');
  eq(g.errors, [], 'no page errors');
  // old roadmap links go to the game
  await g.page.goto(url + 'roadmap.html'); await g.page.waitForURL((u) => !/roadmap/.test(u.pathname), { timeout: 5000 });
  assert(!/roadmap/.test(new URL(g.page.url()).pathname), `roadmap.html sends you to the game (${g.page.url()})`);
  await g.page.close();
  return 'owner Stats card and menu item, on screen on a landscape tablet; roadmap retired';
}
