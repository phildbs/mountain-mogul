// The title screen (4.26): your resort's name with Play and Your mountains, over the resort itself. It fits on desktops
// and tablets with nothing to scroll, the sign-in card at the bottom of the right-hand column; Your mountains opens a
// window with every mountain and New mountain. Phones keep one scrolling column.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1440, height: 900 });
  // 4.63.0: the player's guide is a card in the column; its footer link waits until the card is hidden in Settings
  eq(await g.ev(`[$('title').classList.contains('returning'), $('guideTile').checkVisibility(), !!$('guideTile').closest('.tcards'), $('guideCard').checkVisibility(), $('guideTile').getAttribute('href')]`), [false, true, true, false, 'guide.html'], 'a first visit: the guide is a card, and the footer link waits');
  { const p = await g.ev(`(() => { const b = $('guideTile').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight + 1; })()`); assert(p, 'a first visit: the guide card is in view on a desktop'); }
  await g.ev(SETUPS.juniperStarter); await g.ev(`saveNow()`);
  for (let k = 0; k < 3; k++) { // more mountains
    await g.click('[data-slot=new]'); await g.wait(150);
    eq(await g.ev(`[$('mtsBox').hidden, $('mtsTitle').textContent]`), [false, 'Pick a mountain'], 'New mountain opens the picker in its window');
    await g.click('[data-slot=pick][data-mt=maple]'); await g.wait(500);
    eq(await g.ev(`$('mtsBox').hidden`), true, 'picking one closes it and plays');
    await g.ev(`saveNow(); $('mTitle').onclick()`); await g.wait(400);
  }
  const look = () => g.ev(`(() => {
    const T = $('title'), r = (el) => el.getBoundingClientRect(), on = (el) => { const b = r(el); return b.top >= 0 && b.bottom <= innerHeight + 1 && b.width > 0; };
    return { fits: T.scrollHeight <= T.clientHeight + 1, play: on($('startBtn')), mine: on(document.querySelector('#titleHero [data-slot=mine]')),
      acctRight: !!$('titleAcct').closest('.tside'), acctLast: !$('titleAcct').nextElementSibling, footer: r(document.querySelector('.tfoot')).bottom <= innerHeight + 1 };
  })()`);
  for (const [w, h] of [[1440, 900], [1280, 720], [1024, 768], [820, 1180]]) {
    await g.page.setViewportSize({ width: w, height: h }); await g.wait(300);
    const L = await look();
    eq([L.fits, L.play, L.mine, L.acctRight, L.acctLast, L.footer], [true, true, true, true, true, true], `${w}×${h}: everything in view, Play and Your mountains whole, sign-in last on the right`);
  }
  eq(await g.ev(`[$('mName').textContent, $('startBtn').textContent, document.querySelector('#titleHero [data-slot=mine] i').textContent]`), [await g.ev(`state.resortName`), 'Play', String(await g.ev(`slotRows().length`))], 'your resort, Play, and how many mountains');
  // Your mountains: every one, with stats, and New mountain; Escape closes it
  await g.click('#titleHero [data-slot=mine]'); await g.wait(200);
  eq(await g.ev(`[$('mtsBox').hidden, document.querySelectorAll('#titleSlots .scard:not(.empty)').length, !!document.querySelector('#titleSlots [data-slot=new]'), !!document.querySelector('#titleSlots .scard.on .sc-facts')]`), [false, await g.ev(`slotRows().length`), true, true], 'Your mountains lists them all, with stats, and New mountain');
  eq(await g.ev(`document.querySelectorAll('#startBtn, #mName, #mGoals').length`), 3, 'no doubled ids between the title and the window');
  await g.page.keyboard.press('Escape'); await g.wait(100);
  eq(await g.ev(`$('mtsBox').hidden`), true, 'Escape closes it');
  // Play another mountain from the window
  await g.click('#titleHero [data-slot=mine]'); await g.wait(100);
  const other = await g.ev(`document.querySelector('#titleSlots .scard:not(.on) [data-slot=play]').dataset.id`);
  await g.click(`#titleSlots [data-slot=play][data-id="${other}"]`); await g.reloaded().catch(() => {}); await g.wait(500);
  eq(await g.ev(`[slots.active, $('mtsBox').hidden]`), [other, true], 'Play on another mountain goes there');
  // phones: one column, the sign-in card back under the rest
  await g.ev(`$('mTitle').onclick()`); await g.wait(300);
  await g.page.setViewportSize({ width: 390, height: 844 }); await g.wait(300);
  eq(await g.ev(`[!!$('titleAcct').closest('.tside'), $('title').scrollHeight > $('title').clientHeight]`), [false, true], 'a phone: sign-in in the column, which scrolls as before');
  const order = await g.ev(`[$('titleHero').getBoundingClientRect().bottom, $('exploreCard').getBoundingClientRect().top, $('exploreCard').hidden, $('titleComm').innerHTML.length]`);
  assert(order[0] <= order[1] + 1, `a phone: your resort first, then Explore and the leaderboards (${order})`);
  // 4.48.1: no tagline once you have a resort; the guide, What's new and feedback are footer links
  eq(await g.ev(`[$('title').classList.contains('returning'), document.querySelector('.tagline').checkVisibility(), document.querySelectorAll('.tcards > :not([hidden])').length, ['guideCard', 'fbLink'].every((id) => $(id).closest('.tfoot')), !!$('wnCard').closest('.tcards')]`), [true, false, 7, true, true], 'a returning player: no tagline, seven cards with What’s new (4.49.1), the guide (4.63.0) and Test the app (4.80.0, on computers), feedback in the footer');
  eq(await g.ev(`[$('guideTile').checkVisibility(), $('guideCard').checkVisibility()]`), [true, false], 'a returning player keeps the guide card (4.63.0)');
  // 4.53: the season card (76px) under your resort; with the New bar (43px) the title is about 1,110px; 4.63.0's guide card adds 54px, 4.80.0's beta card another 54px on Android and computers, 5.9.0's vote on the season's mountain up to 90px (until Jan 8, 2027)
  { const h = await g.ev(`$('title').scrollHeight`); assert(h < 1345, `a phone: the title is about one screen and a bit (${h})`); }
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
