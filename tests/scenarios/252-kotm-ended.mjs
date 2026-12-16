// King of the Mountain ended on Nov 30, 2026 (Phil: few played it, and its server cost money every month). Its card
// is gone from the title screen, What's new has no King of the Mountain tab, and its code and windows are gone (4.23.1).
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const g = await openGame(browser, url, { width: w, height: h, hasTouch: w < 500 });
    await g.wait(300);
    const t = await g.ev(`({ card: !!document.getElementById('mpCard'), words: /King of the Mountain(?! retired)(?!, the multiplayer mode, has ended)/.test($('title').innerText) })`);
    eq(t, { card: false, words: false }, `no King of the Mountain on the title screen (${w}×${h})`);
    await g.ev(`openWhatsNew(true)`);
    eq(await g.ev(`[!!$('wnTabs'), /King of the Mountain:/.test($('wnList').innerText)]`), [false, false], 'What’s new has no King of the Mountain tab, nor its old match-only entries');
    await g.ev(`$('whatsNew').hidden = true`);
    eq(await g.ev(`['openMatch', 'openMp', 'matchView', 'matchPlay', 'MATCH_MAPS', 'drawRivals'].filter((k) => new Function("try { return typeof " + k + "; } catch (e) { return 'tdz'; }")() !== 'undefined')`), [], 'its code is gone (4.23.1)');
    eq(await g.ev(`['mpModal', 'mpDone', 'mMatches', 'visitLeague', 'visitChat', 'visitWatch'].filter((id) => document.getElementById(id))`), [], 'and so are its windows and buttons');
    eq(g.errors, [], 'no page errors');
    await g.page.close();
  }
  return 'title, What’s new, no match code left';
}
