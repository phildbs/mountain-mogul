// A guest whose sign-in disappears while they play (Jan 1: one guest had 120 saves refused over 9 hours and was never
// told): they get a new one, the resort moves to it and saves online, and the Health tab hears about it. A guest whose
// saves keep failing for another reason is warned after an hour, and a good sign-in is never replaced.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter);
  await g.ev(`(() => { state.resortName = 'Guest Peak'; window.__told = []; const real = toast; toast = (m, ...a) => { __told.push(m); return real(m, ...a); }; saveNow(); CLOUD.lastUp = 0; })()`);
  await g.ev(`cloudSave(false)`);
  const fake = `JSON.parse(localStorage.getItem('FAKE_DB'))`;
  const A = await g.ev(`({ uid: CLOUD.uid, id: slots.active, guest: CLOUD.guest, row: ${fake}.rows.some((r) => r.id === slots.active && r.owner === CLOUD.uid) })`);
  eq([A.guest, A.row], [true, true], 'a guest’s resort is online');

  // 1. the server can't be reached to check: the sign-in may still be good, so it isn't replaced
  const K = await g.ev(`(async () => { const au = CLOUD.sb.auth, gs = au.getSession; au.getSession = async () => ({ data: { session: null }, error: { message: 'Failed to fetch' } });
    const r = await newGuestSignIn(CLOUD.uid); au.getSession = gs; return [r, await newGuestSignIn(CLOUD.uid), CLOUD.uid]; })()`);
  eq(K, [false, false, A.uid], 'a sign-in that may be good, or is, is kept');

  // 2. a guest is warned when saves keep failing
  const W = await g.ev(`(() => { const s = activeSlot(); state.cash += 1; saveNow(); const pend = !!s.pendSince; s.pendSince = Date.now() - 2 * 3600000; s.upFail = Date.now();
    upStreak = { id: s.id, at: Date.now(), n: 2 }; behindWarned = null; warnBehind(s); const m = __told.filter((x) => /hasn’t saved online/.test(x)); __told = []; return { pend, m }; })()`);
  eq([W.pend, W.m.length], [true, 1], 'the guest is told once');
  assert(!/sign out/.test(W.m[0]), 'in words that fit a guest: ' + W.m[0]);

  // 3. the sign-in goes: the next save gets a new one and goes up
  await g.ev(`localStorage.removeItem('FAKE_SESSION'); state.cash = 1234567; saveNow(); CLOUD.lastUp = 0`);
  await g.ev(`cloudSave(false)`);
  const moved = await g.ev(`(async () => { const t0 = Date.now(); for (;;) { const s = activeSlot();
    if (s && s.owner === CLOUD.uid && CLOUD.uid !== ${JSON.stringify(A.uid)} && !s.pendSince && ${fake}.rows.some((r) => r.id === s.id && r.owner === CLOUD.uid)) return true;
    if (Date.now() - t0 > 20000) return false; await new Promise((q) => setTimeout(q, 100)); } })()`);
  eq(moved, true, 'the resort saves online under a new sign-in');
  const B = await g.ev(`(() => { const d = ${fake}, r = d.rows.find((x) => x.id === slots.active); return { same: slots.active === ${JSON.stringify(A.id)}, n: slots.list.length, cash: r.save.clock ? r.save.clock.cash : null, now: state.cash,
    name: r.summary.name, old: localStorage.getItem(slotKey(${JSON.stringify(A.id)})), here: !!localStorage.getItem(saveKey()), err: CLOUD.error, pend: !!activeSlot().pendSince,
    told: __told.filter((m) => /lost your guest sign-in/.test(m)).length, said: [...errSeen].some((m) => /lost sign-in was replaced/.test(m)), kept: d.rows.some((x) => x.id === ${JSON.stringify(A.id)} && x.owner === ${JSON.stringify(A.uid)}) }; })()`);
  eq([B.same, B.n, B.old, B.here, B.err, B.pend, B.told, B.said, B.kept], [false, 1, null, true, '', false, 1, true, true], 'one resort, moved to the new sign-in and saved online');
  eq(B.name, 'Guest Peak', 'the same resort');
  eq(B.now, 1234567, 'nothing lost on screen');

  // 4. it opens again after a reload
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.click('#startBtn'); await g.wait(300);
  eq(await g.ev(`[state.resortName, state.cash, activeSlot().owner === CLOUD.uid, slots.list.length]`), ['Guest Peak', 1234567, true, 1], 'and is there next time');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
