// First Tracks results (5.4.0): once voting ends, players with an entry or an account are told once who won and how they did,
// from any resort, between days, for two weeks; ties share a place; the ?resultsDemo=1 preview changes nothing.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c) => g.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 });
  const db = (f) => g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB')||'{"rows":[],"users":{}}');const t=(n)=>new Date(Date.now()+n*3600e3).toISOString();(${f})(d,t);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  const again = async () => { await g.page.reload(); await g.reloaded(); await g.ev(`startFromTitle()`); await until(`state.started && CLOUD.ready && !!CLOUD.own`); };
  const forget = () => g.ev(`localStorage.removeItem('mm.resultsCall.first-tracks')`);
  const up = `!$('crisis').hidden && !!$('crisis').querySelector('.szr')`, text = () => g.ev(`$('crisis').textContent.replace(/\\s+/g,' ')`), items = (i, box = 'crisis') => g.ev(`[...$('${box}').querySelectorAll('.gal-podium > div')[${i}].querySelectorAll('li')].map((l)=>l.textContent.replace(/\\s+/g,' ').trim())`);
  // five entries (the last without a finished winter), four photos; votes 2, 1, 1, 0
  await db(`(d,t)=>{d.seasons={'first-tracks':{opens:t(-300),locks:t(-49),closes:t(-1)}};d.gallery=[];d.votes=[];
    for(const k of [2,3,4,5,6]){const id='00000000-0000-4000-8000-00000000000'+k;d.rows.push({id,owner:'u'+k,public:true,season:'first-tracks',season_at:t(-60),summary:{name:'Rival '+k,creator:'Player '+k,cmp:{id:'first-tracks',run:1,rules:1,y:2,d:300,years:k===6?[]:[k*100],score:k*100}}});
      if(k<6)d.gallery.push({mountain_id:id,season:'first-tracks',owner:'u'+k,photo:'data:image/jpeg;base64,/9j/AAA'+k,note:'',look:'day',updated_at:t(-60+k)});}
    for(const [v,k] of [['a',2],['b',2],['a',3],['b',4]])d.votes.push({season:'first-tracks',voter:v,mountain_id:'00000000-0000-4000-8000-00000000000'+k});}`);
  await again(); await g.wait(3200); eq(await g.ev(up), false, 'a guest without an entry: no popup');
  // signed in, without an entry, in an ordinary resort: not during a day, then once
  await g.page.evaluate(() => { localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'me1', is_anonymous: false, email: 'me1@example.com' } })); const d = JSON.parse(localStorage.getItem('FAKE_DB')); (d.users = d.users || {}).me1 = { anon: false }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await again();
  await g.ev(`(() => {buildStarter(true);for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;})()`); eq(await g.ev(`state.phase`), 'open', 'a day is on');
  await forget(); await g.ev(`$('crisis').hidden=true`); await g.wait(3200); eq(await g.ev(up), false, 'not during a day');
  await g.ev(SETUPS.finishDay); await g.ev(`nextDay()`); await until(up);
  let t = await text();
  assert(/The results are in/.test(t) && /5 resorts/.test(t) && !/finished #/.test(t) && !/Copy to your mountains/.test(t), `without an entry: just the winners (${t})`);
  eq((await items(0)).map((x) => x.slice(0, 9)), ['1 Rival 5', '2 Rival 4', '3 Rival 3'], 'the top three on points');
  eq(await items(1), ['1 Rival 2 by Player 2 · 2 votes', '2 Rival 3 by Player 3 · 1 vote', '2 Rival 4 by Player 4 · 1 vote'], 'People’s Choice, with a tie');
  eq(await g.ev(`[...$('crisis').querySelectorAll('.szr-pics img')].map((i)=>i.src.slice(-1))`), ['2'], 'the winning photo');
  await g.click('#rcGo'); await until(`!$('galBox').hidden && document.querySelectorAll('#galBody .gal-podium li').length === 6`);
  eq(await g.ev(`$('crisis').hidden`), true, 'its button opens the results'); eq((await items(1, 'galBody')).length, 3, 'the same winners there');
  await g.ev(`closeGallery()`); await again(); await g.wait(3200); eq(await g.ev(up), false, 'once');
  // with an entry: how it did, by place (an entry of theirs is handed over)
  const own = (k) => db(`(d)=>{const id='00000000-0000-4000-8000-00000000000'+${k};for(const r of [...d.rows,...d.gallery]){if(r.owner==='me1'&&r.season)r.owner='was'+(r.id||r.mountain_id).slice(-1);if((r.id||r.mountain_id)===id)r.owner='me1';}}`);
  for (const [k, want, not] of [[2, /You won People’s Choice!.*Rival 2 finished #4 of 4.*Your photo came #1 in People’s Choice with 2 votes/], [5, /You won First Tracks!.*Rival 5 finished #1 of 4/, /Your photo came/], [4, /You made the top three!.*#2 of 4.*Your photo came #2 .* 1 vote\./], [6, /The results are in.*Rival 6 took part, but no winter was finished/, /Your photo/]]) {
    await own(k); await forget(); await again(); await until(up); t = await text();
    assert(want.test(t) && !(not && not.test(t)) && /Copy to your mountains/.test(t), `with entry ${k} (${t})`);
  }
  // the server hasn't counted yet (this device's clock is ahead): it waits, and comes when the votes are out
  await db(`(d,t)=>{d.seasons['first-tracks'].closes=t(1);}`); await forget(); await again();
  await g.ev(`$('crisis').hidden=true;SEASONS['first-tracks'].closes=new Date(Date.now()-1000).toISOString();maybeResultsCall()`); await g.wait(600);
  eq(await g.ev(`[${up}, resSeen()]`), [false, false], 'no votes yet: not shown, not used up');
  await g.ev(`openGallery()`); await g.wait(400); t = await g.ev(`$('galBody').textContent`); assert(/Counting the votes/.test(t) && !/null/.test(t), `and the results page says so (${t.slice(0, 200)})`);
  // opened the results already, or long after: no popup
  eq(await g.ev(`resSeen()`), true, 'opening the results counts as told');
  await db(`(d,t)=>{d.seasons['first-tracks']={opens:t(-900),locks:t(-500),closes:t(-15*24)};}`); await forget(); await again(); await g.wait(3200); eq(await g.ev(up), false, 'not after two weeks');
  eq(g.errors, [], 'no errors');
  // the preview: samples while voting is on, real votes after; nothing kept
  await db(`(d,t)=>{d.seasons['first-tracks']={opens:t(-300),locks:t(-1),closes:t(30)};}`); await forget();
  for (const [q, want] of [['1', /Your photo came #6|finished #/], ['winner', /You made the top three!/], ['watch', /The results are in/]]) {
    await g.page.goto(url + '?resultsDemo=' + q); await g.page.waitForFunction(() => window.__dbg && !document.getElementById('loading'), null, { timeout: 60000 });
    await until(up); t = await text(); assert(want.test(t) && /samples until voting ends/.test(t) && /Sample resort A/.test(t), `preview ${q} (${t})`);
    await g.click('#rcGo'); eq(await g.ev(`$('galBody').querySelectorAll('.gal-card').length`), 6, 'its results page');
    eq(await g.ev(`localStorage.getItem('mm.resultsCall.first-tracks')`), null, 'nothing kept');
  }
  eq(g.errors, [], 'no errors in the preview');
  await g.page.close();
  return 'told once, with places for entrants, ties shared, waits for the count, the preview changes nothing';
}
