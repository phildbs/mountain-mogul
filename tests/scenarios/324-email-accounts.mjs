// Email accounts (4.71): a guest adds an email and a password to the account they have (the resort stays theirs) and
// activates it from an emailed link; typos, made-up and school addresses are caught before anything is sent. Sign in
// with a password, Forgot your password, and a password for signed-in (Google) players, also from a recovery link.
import { openGame, eq, assert } from '../harness.mjs';
const text = (g) => g.ev(`$('titleAcct').innerText`);
const until = (g, re) => g.page.waitForFunction((s) => new RegExp(s).test(document.getElementById('titleAcct').innerText), re.source, { timeout: 8000 });
const fill = (g, email, pw) => g.ev(`(() => { document.querySelector('.cm-more').open = true; $('cmEmail').value = ${JSON.stringify(email)}; $('cmPw').value = ${JSON.stringify(pw)}; })()`);
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.page.waitForFunction(() => !!document.getElementById('cmGoogle'), null, { timeout: 10000 });
  assert(/No Google\? Use email and a password/.test(await g.ev(`document.querySelector('.cm-more summary').textContent`)), 'email sits under Google');
  eq(await g.ev(`[!!$('cmSignUp'), !!$('cmSignIn'), $('cmPw').type]`), [true, false, 'password'], 'a guest starts on New account');
  const uid = await g.ev(`CLOUD.uid`);
  // updateUser on the guest's own account: Supabase sets the password and holds the email until the link is opened
  await g.ev(`(() => { window.__upd = []; CLOUD.sb.auth.updateUser = async (o, opt) => { __upd.push([o, opt]);
    const s = JSON.parse(localStorage.getItem('FAKE_SESSION')); if (o.email) s.user.new_email = o.email; localStorage.setItem('FAKE_SESSION', JSON.stringify(s)); return { data: { user: s.user }, error: null }; }; })()`);

  await fill(g, 'skier@gmail.com', 'short'); await g.click('#cmSignUp');
  await until(g, /at least 8/);
  await fill(g, 'skier@example.com', 'longenough1'); await g.click('#cmSignUp');
  await until(g, /isn’t a real mailbox/);
  await g.click('#cmSignUp'); await until(g, /isn’t a real mailbox/);
  eq(await g.ev(`__upd.length`), 0, 'a made-up address is never sent, even twice');

  // a typo: offered the fix, which sends to the right address
  await fill(g, 'skier@gmial.com', 'longenough1'); await g.click('#cmSignUp');
  await until(g, /Did you mean skier@gmail\.com\?/);
  eq(await g.ev(`__upd.length`), 0, 'nothing sent to the typo');
  await g.click('#cmUseFix');
  await until(g, /Almost done!/);
  eq(await g.ev(`[__upd[0][0].email, __upd[0][0].password, !!__upd[0][1].emailRedirectTo, CLOUD.guest, CLOUD.uid === ${JSON.stringify(uid)}]`),
    ['skier@gmail.com', 'longenough1', true, true, true], 'email and password go on the guest’s own account, still a guest until activated');
  assert(/skier@gmail\.com/.test(await text(g)), 'the waiting card names the address');

  // Send again, and Use a different email (a school one: warned once, sent the second time)
  await g.ev(`(() => { window.__res = []; CLOUD.sb.auth.resend = async (o) => { __res.push(o); return { error: null }; }; })()`);
  await g.click('#cmResend'); await until(g, /Sent again/);
  eq(await g.ev(`[__res[0].type, __res[0].email]`), ['email_change', 'skier@gmail.com'], 'Send again resends the activation link');
  await g.click('#cmOtherEmail');
  await fill(g, 'j.smith@students.lincoln.k12.mi.us', 'longenough1'); await g.click('#cmSignUp');
  await until(g, /School email often blocks/);
  eq(await g.ev(`__upd.length`), 1, 'warned before sending to a school address');
  await g.click('#cmSignUp'); await until(g, /Almost done!/);
  eq(await g.ev(`__upd[1][0].email`), 'j.smith@students.lincoln.k12.mi.us', 'pressed again, it sends');

  // the link opened on a phone: back here, the same account is active and no longer a guest
  await g.ev(`(() => { const s = JSON.parse(localStorage.getItem('FAKE_SESSION')); Object.assign(s.user, { is_anonymous: false, email: s.user.new_email, new_email: '', identities: [{ provider: 'email', identity_data: { email: s.user.new_email } }] }); localStorage.setItem('FAKE_SESSION', JSON.stringify(s)); })()`);
  await g.click('#cmChecked');
  await g.page.waitForFunction(() => window.__dbg('!CLOUD.guest'), null, { timeout: 8000 });
  eq(await g.ev(`[CLOUD.uid === ${JSON.stringify(uid)}, CLOUD.email, CLOUD.pendingEmail]`), [true, 'j.smith@students.lincoln.k12.mi.us', ''], 'the same account, now with its email');
  await until(g, /Signed in as/);

  // signed in: Change password
  await g.click('#cmPwOpen');
  await g.ev(`$('cmNewPw').value = 'abc'`); await g.click('#cmPwSave'); await until(g, /at least 8/);
  await g.ev(`$('cmNewPw').value = 'newpassword9'`); await g.click('#cmPwSave');
  await g.page.waitForFunction(() => window.__dbg('!CLOUD.pwForm'), null, { timeout: 8000 });
  eq(await g.ev(`__upd[2][0]`), { password: 'newpassword9' }, 'only the password changes');

  // a Google player is offered a password to sign in without Google
  await g.ev(`__fakeSwitch('user-G', 'g@gmail.com')`);
  await g.page.waitForFunction(() => window.__dbg('CLOUD.uid === "user-G" && CLOUD.viaGoogle'), null, { timeout: 8000 });
  await until(g, /Sign in without Google: set a password/);

  // a guest again: Sign in with a password, and Forgot your password
  await g.ev(`CLOUD.sb.auth.signOut().then(() => CLOUD.sb.auth.signInAnonymously()).then((r) => { setSession(r.data.session); accountCache = ''; refreshCommunity(); })`);
  await g.page.waitForFunction(() => !!document.getElementById('cmModeIn'), null, { timeout: 8000 });
  await g.click('#cmModeIn');
  eq(await g.ev(`[!!$('cmSignIn'), !!$('cmSignUp'), !!$('cmForgot')]`), [true, false, true], 'Sign in tab');
  await fill(g, 'g@gmail.com', 'wrongpass'); await g.click('#cmSignIn');
  await until(g, /don’t match/);
  await g.ev(`(() => { window.__rp = []; CLOUD.sb.auth.resetPasswordForEmail = async (e, o) => { __rp.push([e, o]); return { data: {}, error: null }; }; })()`);
  await g.click('#cmForgot'); await until(g, /If g@gmail\.com has an account/);
  eq(await g.ev(`[__rp[0][0], !!__rp[0][1].redirectTo]`), ['g@gmail.com', true], 'Forgot your password sends a link');
  await g.ev(`(() => { CLOUD.sb.auth.signInWithPassword = async (o) => { window.__fakeSwitch('user-G', o.email); return { data: {}, error: null }; }; })()`);
  await fill(g, 'g@gmail.com', 'rightpass1'); await g.click('#cmSignIn');
  await g.page.waitForFunction(() => window.__dbg('CLOUD.uid === "user-G"'), null, { timeout: 8000 });
  eq(g.errors, [], 'no page errors');
  await g.page.close();

  // a recovery link (#type=recovery) opens on Choose a new password
  const h = await openGame(browser, url, { query: '#type=recovery', keepStorage: false });
  await h.ev(`__fakeSwitch('user-R', 'r@gmail.com')`);
  await h.page.goto(url + '#type=recovery'); await h.page.reload();
  await h.page.waitForFunction(() => !!document.getElementById('cmNewPw'), null, { timeout: 15000 });
  assert(/Choose a new password for r@gmail\.com/.test(await text(h)), 'asks for a new password');
  eq(h.errors, [], 'no page errors (recovery)');
  await h.page.close();
  return 'sign up with activation, typo and school checks, sign in, forgot and change password';
}
