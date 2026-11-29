// Supabase warned that too many confirmation emails bounced (mistyped and school addresses, from "Save my resort" by
// email). From 4.21.2 new accounts use Google; an account already saved with email still gets a sign-in link.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.page.waitForFunction(() => !!document.getElementById('cmGoogle'), null, { timeout: 10000 });
  eq(await g.ev(`[!!$('cmGoogle'), !!$('cmProtect'), !!$('cmSignIn'), !!$('cmEmail')]`), [true, false, true, true], 'a guest gets Google, and email only to sign in');
  assert(/Saved your resort with email before\?/.test(await g.ev(`document.querySelector('.cm-more summary').textContent`)), 'the email part says who it is for');
  // a sign-in link: never makes an account, never sends a confirmation to a new address
  await g.ev(`(() => { window.__otp = []; window.__upd = 0; const a = CLOUD.sb.auth; a.signInWithOtp = async (o) => { __otp.push(o); return { error: null }; }; a.updateUser = async () => { __upd++; return { error: null }; }; })()`);
  await g.ev(`(() => { document.querySelector('.cm-more').open = true; $('cmEmail').value = 'skier@example.com'; $('cmSignIn').click(); })()`);
  await g.page.waitForFunction(() => window.__otp.length > 0, null, { timeout: 5000 });
  eq(await g.ev(`[__otp[0].email, __otp[0].options.shouldCreateUser, __upd]`), ['skier@example.com', false, 0], 'it asks for a sign-in link only, no new account');
  await g.page.waitForFunction(() => /Check skier@example\.com/.test(document.body.innerText), null, { timeout: 5000 });
  // an address with no saved resort
  await g.ev(`CLOUD.sb.auth.signInWithOtp = async () => ({ error: { status: 422, message: 'Signups not allowed for otp' } })`);
  await g.ev(`(() => { document.querySelector('.cm-more').open = true; $('cmEmail').value = 'new@example.com'; $('cmSignIn').click(); })()`);
  await g.page.waitForFunction(() => /No resort is saved with that email/.test(document.body.innerText), null, { timeout: 5000 });
  eq(g.errors, [], 'no page errors');
  await g.page.close();
  return 'email only signs in existing accounts; new accounts use Google';
}
