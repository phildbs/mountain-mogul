// Feedback can go in the forum too (4.48, Phil, Dec 13): players signed in with a name tick a box, and their idea
// becomes a Feature request (a problem a Bug report) with a title they can change. Only the title and words go there;
// the game snapshot stays in the private feedback, which notes the thread. Guests don't see the box.
import { openGame, eq, assert } from '../harness.mjs';
const until = (g, code) => g.page.waitForFunction((c) => window.__dbg(c), code, { timeout: 15000 }).catch((e) => { throw new Error(`waiting for ${code}: ${e.message.split('\n')[0]}`); });
const db = (g) => g.ev(`JSON.parse(localStorage.getItem('FAKE_DB'))`);
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await until(g, `CLOUD.ready`);
  await g.ev(`openFeedback('idea')`);
  eq(await g.ev(`$('fbPubRow').hidden`), true, 'a guest sends privately only');

  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB')); d.profiles = { 'user-A': { name: 'Sam', public: true } }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); })()`);
  await g.ev(`__fakeSwitch('user-A', 'a@example.com')`); await g.ev('location.reload()').catch(() => {}); await g.reloaded();
  await until(g, `CLOUD.ready && CLOUD.profile && CLOUD.profile.name`);
  await g.ev(`openFeedback('idea')`);
  eq(await g.ev(`[$('fbPubRow').hidden, $('fbPub').checked, $('fbPubMore').hidden, $('fbPubText').textContent]`),
    [false, false, true, 'Also post it in the forum’s Feature requests, so other players can vote for it'], 'a named player sees the box, unticked');
  await g.click('#fbKind [data-k=fb]');
  assert(/Bug reports/.test(await g.ev(`$('fbPubText').textContent`)), 'a problem goes in Bug reports');
  await g.click('#fbKind [data-k=idea]');

  // ticked: a title from the first sentence, which they can change
  await g.page.fill('#fbText', 'Night skiing with floodlights on the blue runs. It would make evenings busy.');
  await g.page.check('#fbPub');
  eq(await g.ev(`[$('fbPubMore').hidden, $('fbPTitle').value]`), [false, 'Night skiing with floodlights on the blue runs.'], 'a title to start from');
  await g.page.fill('#fbPTitle', 'Night skiing');
  await g.click('#fbSend'); await until(g, `$('fbMsg').textContent.includes('forum')`);
  eq(await g.ev(`$('fbMsg').textContent`), 'Thank you! It’s in the forum too. Open it', 'sent and posted');
  const d = await db(g), t = d.forum.threads[d.forum.threads.length - 1];
  eq([t.cat, t.title, t.body, t.name, t.status, t.resort], ['ideas', 'Night skiing', 'Night skiing with floodlights on the blue runs. It would make evenings busy.', 'Sam', 'exploring', null], 'a Feature request with only their words');
  eq([d.feedback.length, d.feedback[0].context.forum, typeof d.feedback[0].context.cash], [1, t.id, 'number'], 'the private note keeps the game details and the thread');
  eq(await g.ev(`[$('fbPub').checked, $('fbText').value]`), [false, ''], 'cleared for the next one');
  await g.click('#fbOpen'); await until(g, `FORUM && FORUM.thread && FORUM.thread.id === ${t.id}`);
  eq(await g.ev(`$('feedbackBox').hidden`), true, 'Open it shows the thread');

  // the forum says no (one thread a minute): still sent privately, and it says why
  await g.ev(`closeForum(); fbSentAt = 0; openFeedback('fb')`);
  await g.page.fill('#fbText', 'The lift line counter shows the wrong number');
  await g.page.check('#fbPub'); await g.click('#fbSend'); await until(g, `$('fbMsg').textContent.includes('privately')`);
  assert(/Sent privately, but it couldn’t go in the forum: Slow down/.test(await g.ev(`$('fbMsg').textContent`)), 'told why');
  const d2 = await db(g);
  eq([d2.feedback.length, d2.feedback[1].context.forum, d2.forum.threads.filter((x) => x.cat === 'bugs').length], [2, 'failed', 0], 'the note is sent, no thread');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
