// Day, Dusk or Night (4.25, Phil's choice on Nov 30): your resort's photo, the one other players see in Explore resorts and
// on the leaderboards, is taken in the look picked on its title card. Night is offered once the resort has lights.
// The title shows the resort in the same look; play goes back to the clock.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/$/, '') : '';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url, { width: 1280, height: 860 });
  await g.ev('window.__mmCapturePhotos = true');
  await g.click('#startBtn'); await g.wait(500);
  await g.ev(SETUPS.juniperStarter);
  await g.ev(`select(null); state.welcomed = true; $('hint').hidden = true; saveNow(); $('mTitle').onclick();`);
  await g.page.waitForFunction(() => window.__dbg("!CLOUD.uploading && (CLOUD.own || []).some((r) => r.id === slots.active)"));
  // how bright the card's photo is, 0 to 255
  const bright = () => g.page.locator('.scard.on img').evaluate(async (img) => {
    await img.decode(); const c = document.createElement('canvas'); c.width = 72; c.height = 36;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 72, 36); const d = x.getImageData(0, 0, 72, 36).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; return Math.round(s / (d.length / 4));
  });
  const picker = () => g.ev(`[...document.querySelectorAll('#titleHero .sc-look button')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') + (b.classList.contains('off') ? '-' : ''))`);
  eq(await picker(), ['Day*', 'Dusk', 'Night-'], 'Day, Dusk or Night beside your resort’s name; Day to start, Night waits for lights');
  eq(await g.ev(`[lookNow, saveData(false).clock.look]`), ['day', undefined], 'the title shows Day, and a Day save carries nothing new');
  const day = await bright();
  // Night with no lights: a nudge, nothing changes
  await g.click('#titleHero .sc-look [data-v=night]'); await g.wait(100);
  eq(await g.ev(`[state.look, /light a trail/i.test($('toast').textContent)]`), ['day', true], 'Night without lights says what to do');
  // Dusk: a new, darker photo, saved, on the title and online at once
  const before = await g.ev('activeSlot().photo');
  await g.click('#titleHero .sc-look [data-v=dusk]'); await g.wait(200);
  eq(await picker(), ['Day', 'Dusk*', 'Night-'], 'Dusk chosen');
  const dusk = await bright();
  assert(await g.ev('activeSlot().photo') !== before && dusk < day - 15, `a new photo, darker at dusk (${day} → ${dusk})`);
  eq(await g.ev(`[lookNow, JSON.parse(localStorage.getItem(saveKey())).clock.look]`), ['dusk', 'dusk'], 'the title behind shows dusk, and it is saved');
  await g.page.waitForFunction(() => window.__dbg("!CLOUD.uploading && JSON.parse(localStorage.getItem('FAKE_DB')).rows.find((r) => r.id === slots.active).photo === activeSlot().photo"), null, { timeout: 8000 });
  // lights: a lit trail makes Night possible
  await g.ev(`(() => { realTrails()[0].lit = true; rebuildLights(); renderSlots(); })()`);
  eq(await picker(), ['Day', 'Dusk*', 'Night'], 'a lit trail: Night can be picked');
  await g.click('#titleHero .sc-look [data-v=night]'); await g.wait(200); // (the title's look is applied each frame; tests don't draw, so ask)
  const night = await bright();
  assert(night < dusk, `darker again at night (${dusk} → ${night})`);
  eq(await g.ev(`(() => { updateDusk(); return [state.look, lookNow, duskK, trailLightsShow()]; })()`), ['night', 'night', 1, true], 'Night: dark sky, trail lights on');
  if (SHOTS) await g.page.screenshot({ path: `${SHOTS}/look-night.png` });
  // the lights coming down leave a Night photo at dusk instead of in the dark
  await g.ev(`(() => { realTrails()[0].lit = false; rebuildLights(); renderSlots(); })()`);
  eq(await g.ev(`[photoLook(), lookNow]`), ['dusk', 'dusk'], 'no lights left: dusk');
  await g.ev(`(() => { realTrails()[0].lit = true; rebuildLights(); renderSlots(); })()`);
  // in play the clock rules again; a photo taken mid-game is still at night and leaves the view as it was
  await g.click('#startBtn'); await g.wait(300);
  eq(await g.ev(`(() => { updateDusk(); return [lookNow, duskK, state.phase === 'open' || trailLightsShow()]; })()`), [null, 0, false], 'playing: back to the clock (daytime, lights off)');
  await g.ev(`refreshResortPhoto(true)`);
  eq(await g.ev(`[lookNow, duskK]`), [null, 0], 'taking the photo leaves the view as it was');
  // it loads again after a reload
  await g.ev(`saveNow()`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  eq(await g.ev(`[state.look, lookNow]`), ['night', 'night'], 'the look loads with the resort');
  // older saves: Day
  eq(await g.ev(`SIM_DEFAULTS.look`), 'day', 'saves from before 4.25 are Day');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return `photo brightness day ${day}, dusk ${dusk}, night ${night}`;
}
