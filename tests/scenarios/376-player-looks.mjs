// A player's look (5.6.0): a banner, a ski patch and a featured resort, picked in Your profile as a draft and saved in one
// go. The featured resort leads the page without changing any total, hides with its resort, and badges sit up top.
import { openGame, eq, assert } from '../harness.mjs';
const LONG = 'W'.repeat(24), BIO = 'm'.repeat(200);
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c) => g.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 }).catch(() => { throw new Error('timed out: ' + c + ' ' + g.errors.join(' / ')); });
  const db = (f) => g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); const r = (${f})(d); localStorage.setItem('FAKE_DB', JSON.stringify(d)); return r; })()`);
  const as = async (id) => { await g.ev(`__fakeSwitch('${id}', '${id}@example.com')`); await until(`CLOUD.uid === '${id}' && CLOUD.ready && !!CLOUD.profile`); await g.wait(300); };
  const row = (id, best, extra) => ({ id, owner: 'pine', public: true, updated_at: new Date(Date.now() - 864e5).toISOString(), summary: { v: 1, mt: 'maple', name: id, creator: 'PinePilot', lifts: 4, trails: 9, bestGuests: best, busy: best, fame: best * 2, ff: 1, stars: 2 }, ...extra });
  const rows = [row('Summit Hollow', 7684), row('Granite Pass', 5325), row('Little Spruce', 1600), row('Secret Bowl', 9000, { public: false }), { ...row('Not Yours', 10), owner: 'other' }];
  await db(`(d) => { d.rows.push(...${JSON.stringify(rows)}); d.users = { ...d.users, pine: { anon: false }, other: { anon: false } }; d.profiles = { pine: { name: 'PinePilot', public: true, bio: 'Tiny villages.' }, other: { name: 'Other', public: true } };
    (d.match = d.match || {}).badges = [{ user_id: 'pine', lobby_id: 'l1', place: 2, title: '2nd in Beta Cup', created_at: '2026-11-01' }];
    d.places = [{ user: 'pine', season: 'first-tracks', name: 'First Tracks', list: 'points', place: 12, of: 31, score: 4000 }]; d.prizes = []; }`);
  await as('pine');
  const form = async () => { await g.ev(`openCommunity('profile')`); await until(`ME.rows.length === 3`); };
  const set = (sel, v) => g.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e.type === 'radio') { e.click(); return; } e.value = ${JSON.stringify(v ?? '')}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const page = async (id = 'pine') => { await g.ev(`openCreator('${id}')`); await until(`CR.st !== 'loading' && !!KOTM_REC['${id}']`); await g.wait(150);
    const r = await g.ev(`(() => { const b = $('plBody'), h = (n) => [...b.querySelectorAll('h4')].map((x) => x.textContent); return { title: $('plTitle').textContent, cap: ($('plHero').querySelector('.pf-cap') || {}).textContent || '', drawn: !!$('plHero').querySelector('svg'), heads: h(),
      feat: [...b.querySelectorAll('.pf-feat .bcard .bc-top b')].map((x) => x.textContent), all: [...b.querySelectorAll('.bcard .bc-top b')].map((x) => x.textContent), stats: [...b.querySelectorAll('.cr-stats dd')].map((x) => x.textContent), visits: b.querySelectorAll('.visitb').length,
      patch: $('plAv').innerHTML === patchSvg(CR.patch, CR.name) + medalSvg(2), badges: [...b.querySelectorAll('.pf-badges li span b')].map((x) => x.textContent), text: b.textContent }; })()`);
    await g.ev(`closeCreator()`); return r; };

  // before: the default look, in best-day order, the biggest resort in the banner
  const was = await page();
  eq([was.cap, was.feat, was.all], ['Summit Hollow', [], ['Summit Hollow', 'Granite Pass', 'Little Spruce']], 'the default look');
  eq([was.badges, was.patch], [['2nd in Beta Cup', 'Season beta: First Tracks'], true], 'every badge, best first, and a medal pinned to the patch');

  // a draft: the preview follows, nothing is saved, and Discard puts it back
  await form();
  eq(await g.ev(`[$('cmMeUndo').hidden, $('cmFeatRow').hidden, [...$('cmFeat').options].map((o) => o.textContent)]`), [true, false, ['None', 'Summit Hollow', 'Granite Pass', 'Little Spruce']], 'only public resorts can be featured');
  await set('[name=mePatch][value=pines]'); await set('#cmFeat', 'Little Spruce'); await set('#cmCreator', 'Zed');
  const prev = () => g.ev(`[$('mePrev').querySelector('.pf-name').textContent, ($('mePrev').querySelector('.pf-cap') || {}).textContent || 'drawn', $('mePrev').querySelector('.pf-patch').innerHTML === patchSvg('pines'), $('meInitial').textContent, $('cmMeUndo').hidden]`);
  eq(await prev(), ['Zed', 'Little Spruce', true, 'Z', false], 'the preview follows the draft');
  await g.ev(`refreshCommunity()`); await g.ev(`openCommunity('profile')`); await g.wait(300);
  eq(await prev(), ['Zed', 'Little Spruce', true, 'Z', false], 'a redraw or a reopened window keeps it');
  eq((await page()).title, 'PinePilot', 'a draft isn’t on the page');
  await g.click('#cmMeUndo');
  eq(await g.ev(`[$('cmCreator').value, $('cmFeat').value, meRead().patch, $('cmMeUndo').hidden]`), ['PinePilot', '', 'initial', true], 'Discard puts back what was saved');

  // refused: nothing of it is saved, and the draft stays
  await set('[name=meBanner][value=dusk]'); await set('#cmBio', 'Total shit.'); await g.ev(`$('cmMeForm').requestSubmit()`); await g.wait(200);
  eq(await g.ev(`[/word the filter/.test($('toast').textContent), meRead().banner, $('cmBio').value]`), [true, 'dusk', 'Total shit.'], 'refused, draft kept');
  eq(await db(`(d) => [d.profiles.pine.banner || 'photo', d.profiles.pine.bio]`), ['photo', 'Tiny villages.'], 'and none of it saved');
  await set('#cmBio', 'Tiny villages.'); await set('[name=meBanner][value=photo]'); await set('[name=mePatch][value=pines]'); await set('#cmFeat', 'Little Spruce');
  await db(`(d) => { d.rows.find((r) => r.id === 'Little Spruce').public = false; }`); await g.ev(`$('cmMeForm').requestSubmit()`); await g.wait(400);
  eq(await g.ev(`[/can’t be featured/.test($('toast').textContent), $('cmFeat').options.length, meRead().patch]`), [true, 3, 'pines'], 'hidden since: it says so and leaves the list');
  await db(`(d) => { d.rows.find((r) => r.id === 'Little Spruce').public = true; }`); await g.ev(`meLoad()`); await until(`ME.rows.length === 3`);
  await set('#cmFeat', 'Little Spruce'); await g.ev(`$('cmMeForm').requestSubmit()`); await until(`!ME.dirty`); await g.wait(200);
  eq(await db(`(d) => [d.profiles.pine.patch, d.rows.filter((r) => r.featured).map((r) => r.id)]`), ['pines', ['Little Spruce']], 'saved, one resort marked');
  eq(await g.ev(`[$('cmMeUndo').hidden, $('cmFeat').value]`), [true, 'Little Spruce'], 'and nothing left to discard');

  // someone else sees it: first and once, with every total as it was
  await as('other');
  const now = await page();
  eq([now.cap, now.feat, now.all, now.patch, now.visits], ['Little Spruce', ['Little Spruce'], ['Little Spruce', 'Summit Hollow', 'Granite Pass'], true, 3], 'featured first, once, with Visit on each');
  eq([now.stats, now.heads], [was.stats, ['Badges', 'Featured resort', 'Other resorts (2)']], 'no total changes');
  eq(await g.ev(`(() => { openCreator('pine'); return 1; })()`), 1); await until(`!!$('plBody').querySelector('.pf-feat .visitb')`);
  eq(await g.ev(`(() => { const w = visitResort; let got; visitResort = (id) => { got = id; }; $('plBody').querySelector('.pf-feat .visitb').click(); visitResort = w; return got; })()`), 'Little Spruce', 'Visit opens the right one');
  await db(`(d) => { d.rows.find((r) => r.id === 'Little Spruce').public = false; }`);
  const hid = await page();
  eq([hid.cap, hid.feat, hid.all], ['Summit Hollow', [], ['Summit Hollow', 'Granite Pass']], 'a hidden resort takes its feature with it'); assert(!/Little Spruce/.test(hid.text), 'and isn’t hinted at');
  await db(`(d) => { d.profiles.pine.banner = 'lava'; d.profiles.pine.patch = 'nope'; }`); await g.ev(`openCreator('pine')`); await until(`CR.st === 'ok'`);
  eq(await g.ev(`[!!$('plHero').querySelector('.pf-cap'), $('plAv').innerHTML.startsWith(patchSvg('initial', 'PinePilot'))]`), [true, true], 'a look it doesn’t know falls back');
  await g.ev(`closeCreator()`);
  await db(`(d) => { d.rows = d.rows.filter((r) => r.owner !== 'pine'); d.profiles.pine.banner = 'photo'; }`); const none = await page();
  eq([none.drawn, none.cap, /No public resorts yet/.test(none.text)], [true, '', true], 'no resorts: the drawn mountains');

  // the longest name and an unbroken About me: nothing runs off the side, and Close stays in view, scrolled or not
  await db(`(d) => { d.rows.push(...${JSON.stringify(rows.slice(0, 3))}); Object.assign(d.profiles.pine, { name: '${LONG}', bio: '${BIO}', banner: 'night' }); }`);
  for (const w of [320, 360, 390, 1280]) {
    await g.page.setViewportSize({ width: w, height: 720 }); await g.ev(`openCreator('pine')`); await until(`CR.st === 'ok' && !!$('plBody').querySelector('.bcard')`);
    const fit = await g.ev(`(() => { const m = document.querySelector('.crmodal'), see = () => { const r = $('plClose').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e === $('plClose') && r.right <= innerWidth; }, a = see(); m.scrollTop = 400; const b = see(); m.scrollTop = 0; return [m.scrollWidth <= m.clientWidth, a, b]; })()`);
    eq(fit, [true, true, true], `the page fits at ${w}`); await g.ev(`closeCreator()`);
  }
  await as('pine'); await g.page.setViewportSize({ width: 320, height: 720 }); await form();
  assert(await g.ev(`(() => { const m = document.querySelector('.cm'); return m.scrollWidth <= m.clientWidth; })()`), 'Your profile fits at 320');

  // before the database has it: pages open, and Your profile leaves the look out
  await db(`(d) => { d.noLooks = true; }`); await g.page.reload(); await g.reloaded(); await until(`CLOUD.ready && !!CLOUD.profile`);
  eq((await page()).all, ['Summit Hollow', 'Granite Pass', 'Little Spruce'], 'the page opens on the older database');
  await form(); eq(await g.ev(`[!!document.querySelector('[name=meBanner]'), !!$('cmFeat'), $('cmCreator').value]`), [false, false, LONG], 'and the form has the name and About me');
  eq(g.errors, [], 'no page errors'); await g.page.close();
  return 'draft, discard, all-or-nothing save, featured first with the same totals, badges on top, fits from 320 up';
}
