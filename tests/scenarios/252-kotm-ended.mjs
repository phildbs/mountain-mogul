// King of the Mountain ended on Nov 30, 2026 (Phil: few played it, and its server cost money every month). Its card
// is gone from the title screen, What's new has no King of the Mountain tab, and anything that would still open a
// match or the lobby list says it has ended.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const g = await openGame(browser, url, { width: w, height: h, hasTouch: w < 500 });
    await g.wait(300);
    const t = await g.ev(`({ card: !!document.getElementById('mpCard'), words: /King of the Mountain(?! retired)(?!, the multiplayer mode, has ended)/.test($('title').innerText) })`);
    eq(t, { card: false, words: false }, `no King of the Mountain on the title screen (${w}×${h})`);
    await g.ev(`openWhatsNew()`);
    eq(await g.ev(`[$('wnTabs').hidden, /King of the Mountain:/.test($('wnList').innerText)]`), [true, false], 'What’s new has no King of the Mountain tab, nor its old match-only entries');
    await g.ev(`$('whatsNew').hidden = true`);
    const ended = await g.ev(`(async () => { await openMatch('303e55cc-f99d-4aab-bbdd-1baebf451621'); openMp(); const tt = [...document.querySelectorAll('.toast, #toast, [role=status]')].map((e) => e.textContent).join(' ');
      return { modal: !$('mpModal').hidden, said: /King of the Mountain has ended/.test(tt || document.body.innerText), title: !$('title').hidden }; })()`);
    eq(ended, { modal: false, said: true, title: true }, 'an old way into a match says King of the Mountain has ended');
    eq(g.errors, [], 'no page errors');
    await g.page.close();
  }
  return 'title, What’s new and old match links';
}
