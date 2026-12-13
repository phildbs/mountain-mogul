// Fixes from the Dec 13 game audit (4.47.2): a save that can't be made says so (not "storage is full") and is reported;
// B asks about a drawn trail like the other tool keys; a warning isn't hidden by the last message's fade; going
// private mid-day goes online at once; Share tells a guest the truth; a quick first click doesn't use up the welcome.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn');
  // the welcome: a click before it shows doesn't use it up
  await g.ev(`setTool('trail')`); await g.wait(2200);
  eq(await g.ev(`[state.welcomed, selected && selected.obj]`), [false, null], 'a quick first click: the welcome waits for next time');
  await g.ev(`setTool('explore')`);
  await g.ev(SETUPS.juniperStarter); await g.ev(`select(null)`);
  // a save that can't be made: an honest message, reported, and the slot keeps its last save
  const before = await g.ev(`activeSlot().localAt || 0`);
  await g.ev(`(() => { window.__sd = saveData; saveData = () => { throw new Error('test fault'); }; try { saveNow(); } finally { saveData = window.__sd; } })()`);
  const t = await g.ev(`$('toast').textContent`);
  assert(/problem on our side/.test(t) && !/storage is full/.test(t), `says it's the game, not storage (${t})`);
  assert(await g.ev(`errSeen.has('A save couldn’t be made: test fault')`), 'and reports the fault');
  eq(await g.ev(`activeSlot().localAt || 0`), before, 'the slot still lists the last save that went in');
  await g.ev(`saveNow()`); assert(await g.ev(`activeSlot().localAt > ${before}`), 'and the next save goes in');
  // B with a drawn trail: asked first, drawing kept
  await g.ev(`(() => { setTool('trail'); draft.pts = [[14, -8], [18, 20], [16, 50]].map(([x, z]) => ({ x, z })); draft.dirty = true; recomputeDraft(); })()`); // (as 129 draws one)
  const n = await g.ev(`draft.pts.length`);
  await g.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' }))`);
  eq(await g.ev(`[!$('crisis').hidden, /Build this trail/.test($('crTitle').textContent), draft.pts.length, state.tool]`), [true, true, n, 'trail'], 'B asks first and keeps the drawing');
  await g.click('#crKeep');
  await g.ev(`(() => { resetDraft(); setTool('explore'); })()`);
  // a warning arriving as the last message fades stays up
  await g.ev(`(() => { toast('first'); const t = $('toast'); t.style.opacity = '0'; toastFade = setTimeout(() => { t.hidden = true; }, 260); toast('second', true); })()`);
  await g.wait(400);
  eq(await g.ev(`[$('toast').hidden, $('toast').textContent]`), [false, 'second'], 'the warning isn’t hidden by the fade');
  // private during an open day: online at once, and only then said
  await g.ev(SETUPS.midwinter);
  await g.ev(`(() => { saveNow(); CLOUD.lastUp = 0; return cloudSave(false); })()`); await g.wait(500);
  const row = () => g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).rows.find((x) => x.id === slots.active).public`);
  eq(await row(), true, 'online and public to start');
  await g.ev(`openDay()`); eq(await g.ev(`state.phase`), 'open', 'open for the day');
  await g.ev(`(() => { warnUntil = 0; fillProfile(); $('cmPublic').checked = false; $('cmProfile').requestSubmit(); })()`);
  await g.page.waitForFunction(() => /now private/.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
  eq(await row(), false, 'private online straight away, mid-day');
  // Share as a guest: the resort is public unless made so, and Share says which
  await g.ev(`(() => { state.isPublic = true; shareResort(); })()`); await g.wait(200);
  assert(/still shows on the leaderboards/.test(await g.ev(`$('toast').textContent`)), 'Share tells a guest their public resort is on the leaderboards');
  eq(g.errors, [], 'no page errors');
}
