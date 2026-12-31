// The vote on Season 1's mountain (Phil, Dec 30): a card on the title in the week before. Guests can vote, one vote each, changed
// but never doubled; the totals show once you've voted; it opens and closes by itself; ?tour= looks round either mountain.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const [g, d, t] = await Promise.all([openGame(browser, url, { width: 820, height: 1180 }), openGame(browser, url, { query: '?mapVoteDemo=1', width: 1280, height: 720 }), openGame(browser, url, { query: '?tour=horseshoe' })]);
  const until = (p, c) => p.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 });
  const times = (o, c) => g.ev(`(() => { MAP_VOTE.opens = new Date(Date.now() + ${o} * 3600e3).toISOString(); MAP_VOTE.closes = new Date(Date.now() + ${c} * 3600e3).toISOString(); SEASONS['january-thaw'].opens = new Date(Date.now() + ${c + 24} * 3600e3).toISOString(); renderMapVote(); })()`);
  const votes = () => g.ev(`(JSON.parse(localStorage.getItem('FAKE_DB') || '{}').votes || []).filter((v) => v.idea === 's1-mountain').map((v) => [v.user_id === CLOUD.uid ? 'me' : v.user_id, v.vote])`);
  const text = (p = g) => p.ev(`$('mapVote').textContent.replace(/\\s+/g, ' ')`);
  await until(g, `CLOUD.ready && !!CLOUD.uid`);
  // The real dates (open as soon as it's published), then a time before one opens: nothing on the title
  eq(await g.ev(`[mapVoteOn(Date.parse('2026-12-31T00:00:00Z')), mapVoteOn(Date.parse('2027-01-07T22:59:00Z')), mapVoteOn(Date.parse('2027-01-07T23:01:00Z')), mapVoteOn(Date.parse('2027-01-08T23:01:00Z'))]`), ['open', 'open', 'closed', null], 'until Thu Jan 7 6 PM Eastern, gone once the season opens');
  await times(1, 48); eq(await g.ev(`$('mapVote').hidden`), true, 'not open yet: no card');
  // Open, with other players' votes in: a guest sees both mountains, and no totals before voting
  await g.ev(`(() => { const d = JSON.parse(localStorage.getItem('FAKE_DB') || '{"rows":[],"users":{}}'); d.votes = [['a', 1], ['b', 1], ['c', -1]].map(([u, v]) => ({ idea: 's1-mountain', user_id: u, vote: v })); localStorage.setItem('FAKE_DB', JSON.stringify(d)); MV.at = 0; })()`);
  await times(-1, 48); await until(g, `!$('mapVote').hidden`);
  let s = await text(); assert(await g.ev(`CLOUD.guest`) && /Goliath/.test(s) && /Horseshoe Basin/.test(s) && /Friendlier/.test(s) && !/%/.test(s), `both mountains, no totals yet (${s})`);
  await g.click('[data-mv="-1"]'); await until(g, `!MV.sending && MV.mine === -1`);
  eq((await votes()).filter((v) => v[0] === 'me'), [['me', -1]], 'a guest’s vote is in');
  s = await text(); assert((s.match(/50%/g) || []).length === 2 && /4 votes so far/.test(s) && /Your vote/.test(s), `the totals, with theirs (${s})`);
  await g.click('[data-mv="1"]'); await until(g, `!MV.sending && MV.mine === 1`);
  eq((await votes()).filter((v) => v[0] === 'me'), [['me', 1]], 'changed, not doubled'); s = await text(); assert(/75%/.test(s) && /25%/.test(s) && /4 votes/.test(s), `and the totals follow (${s})`);
  await g.ev(`MV.mine = 0; MV.at = 0; loadMapVote(true)`); await until(g, `MV.mine === 1 && MV.up === 3 && MV.down === 1`);
  // A vote that can't be saved is put back
  await g.ev(`(() => { window.__from = CLOUD.sb.from; CLOUD.sb.from = () => ({ upsert: () => Promise.reject(new Error('offline')) }); castMapVote(-1); })()`); await until(g, `!MV.sending`);
  eq(await g.ev(`(() => { CLOUD.sb.from = window.__from; return [MV.mine, MV.up, MV.down]; })()`), [1, 3, 1], 'a vote that didn’t go through is put back');
  // Closed: no more votes, no totals; then the winner once it's set
  await times(-48, -1); s = await text(); assert(/The votes are in/.test(s) && !/%/.test(s) && await g.ev(`[...document.querySelectorAll('.mv-pick')].every((b) => b.disabled)`), `closed (${s})`);
  await g.ev(`castMapVote(-1)`); eq((await votes()).filter((v) => v[0] === 'me'), [['me', 1]], 'too late to change it');
  await g.ev(`MAP_VOTE.won = 'horseshoe'; renderMapVote()`); assert(/Horseshoe Basin won the vote/.test(await text()), 'the winner');
  // The preview sends nothing
  await until(d, `!$('mapVote').hidden`);
  // (on all but a tall screen it's a slim row, and the card opens in a window)
  assert(await d.ev(`$('mapVote').getBoundingClientRect().height < 80 && !$('mapVote').querySelector('[data-mv]') && $('mvBox').hidden`), 'a slim row on a computer');
  for (const [w, h] of [[390, 664], [1280, 720]]) { await d.page.setViewportSize({ width: w, height: h }); await d.wait(200); assert(await d.ev(`(() => { const b = $('mapVote').querySelector('[data-mvopen]').getBoundingClientRect(); return $('mapVote').getBoundingClientRect().height < 80 && b.right <= innerWidth && b.bottom < innerHeight; })()`), `${w}: the row fits`); }
  await d.click('#mapVote [data-mvopen]'); await d.click('#mvBody [data-mv="1"]'); await until(d, `MV.mine === 1`); eq(await d.ev(`[NO_SAVE, !!CLOUD.sb, MV.up]`), [true, false, 213], 'the preview: nothing sent');
  assert(await d.ev(`document.querySelector('.mv-pick img').getBoundingClientRect().height < 200`), 'the pictures keep their shape');
  await d.page.keyboard.press('Escape'); eq(await d.ev(`[$('mvBox').hidden, /your vote.*Goliath/.test($('mapVote').textContent)]`), [true, true], 'Escape closes it, and the row has your vote');
  // Both title cards share one look, over nothing too wide; the season's has its votes, its prize and your place (5.10)
  for (const w of [360, 390, 1280]) { await d.page.setViewportSize({ width: w, height: 760 }); await d.wait(150);
    eq(await d.ev(`['mapVote', 'seasonCard'].map((id) => { const c = $(id).querySelector('.vcard'), r = c.getBoundingClientRect(); return [r.right <= innerWidth, [...c.querySelectorAll('.btn, h2, p, .cmp-mine')].every((x) => x.getBoundingClientRect().right <= r.right + 1), c.querySelector('.vc-text > p').getBoundingClientRect().height < 20]; })`), [[true, true, true], [true, true, true]], `${w}: both cards fit, their dates on one line`); }
  assert(/2 of 3 votes left.*each win a sixth mountain slot.*Silver Bowl.*9,237 points.*#21 of 31/.test(await d.ev(`$('seasonCard').textContent.replace(/\\s+/g, ' ')`)), 'the season’s votes, prize and place');
  await d.click('#seasonCard [data-slot=galOpen]'); eq(await d.ev(`$('galBox').hidden`), true, 'and the preview opens nothing');
  // Looking round one: that mountain, nothing kept, and back to the vote
  eq(await t.ev(`[MOUNTAIN.id, NO_SAVE, $('title').hidden, !!$('trBack'), world.lifts.length]`), ['horseshoe', true, true, true, 0], 'a look round Horseshoe Basin');
  await t.ev(`$('trSeason').click()`); eq(await t.ev(`[state.summer, winterView]`), [true, false], 'in summer too');
  for (const x of [g, d, t]) eq(x.errors, [], 'no errors');
  return 'opens and closes by itself, one vote each, changed not doubled, totals after voting, a tour of either';
}
