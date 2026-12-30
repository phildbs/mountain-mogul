// First Tracks voting (4.94.1): once voting opens, players with an entry or an account are told once, whichever resort they
// play, with a button to the photos; the title card says what the vote is and counts yours; guests get a Sign in button.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c, p = g) => p.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 });
  const db = (f) => g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB')||'{"rows":[],"users":{}}');const t=(n)=>new Date(Date.now()+n*3600e3).toISOString();(${f})(d,t);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  const again = async () => { await g.page.reload(); await g.reloaded(); await g.ev(`startFromTitle()`); await until(`state.started && CLOUD.ready && !!CLOUD.own`); };
  const forget = () => g.ev(`localStorage.removeItem('mm.voteCall.first-tracks')`);
  const up = `!$('crisis').hidden && /Voting is open/.test($('crisis').textContent)`, card = () => g.ev(`$('seasonCard').textContent`);
  // voting is on, with no photos in yet: a guest without an entry isn't told
  await db(`(d,t)=>{d.seasons={'first-tracks':{opens:t(-300),locks:t(-1),closes:t(47)}};}`);
  await again(); await g.wait(3200); eq(await g.ev(up), false, 'a guest without an entry: no popup');
  // a guest's way in from a resort: the gallery's button goes to the sign-in card on the title screen
  await db(`(d,t)=>{for(const k of [2,3,4]){const id='00000000-0000-4000-8000-00000000000'+k;d.rows.push({id,owner:'u'+k,public:true,season:'first-tracks',season_at:t(-30),summary:{name:'Rival '+k,creator:'Player '+k,cmp:{id:'first-tracks',run:1,rules:1,y:2,d:300,years:[k*100],score:k*100}}});(d.gallery=d.gallery||[]).push({mountain_id:id,season:'first-tracks',owner:'u'+k,photo:'data:image/jpeg;base64,/9j/AAAA',note:'',look:'day',updated_at:t(-k)});}}`);
  await g.ev(`openGallery()`); await until(`document.querySelectorAll('#galBody .gal-card').length === 3`);
  eq(await g.ev(`$('galBody').querySelectorAll('[data-gal=vote]').length`), 0, 'a guest has no Vote buttons');
  await g.click('#galBody [data-gal=signin]'); await g.wait(150);
  eq(await g.ev(`[state.started, $('title').hidden, $('galBox').hidden, $('titleAcct').hidden, /press Vote on the First Tracks card/.test($('titleAcct').textContent)]`), [false, false, true, false, true], 'Sign in to vote opens the account card, which says why');
  // signed in, playing an ordinary resort: told once, between days
  await g.page.evaluate(() => { localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id: 'me1', is_anonymous: false, email: 'me1@example.com' } })); const d = JSON.parse(localStorage.getItem('FAKE_DB')); (d.users = d.users || {}).me1 = { anon: false }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); });
  await forget(); await again();
  await g.ev(`(() => {buildStarter(true);for(let k=0;k<NV*NV;k++)NS[k]=50;refreshSnowState(todayWx());openDay();state.speed=0;})()`); eq(await g.ev(`state.phase`), 'open', 'a day is on');
  await g.wait(3200); eq(await g.ev(up), false, 'not during a day');
  await g.ev(SETUPS.finishDay); await g.ev(`nextDay()`); await until(up);
  const t = await g.ev(`$('crisis').textContent`);
  assert(/3 players entered a photo/.test(t) && /three votes/.test(t) && !/need to sign in/.test(t), `the popup (${t})`);
  await g.click('#vcGo'); await until(`!$('galBox').hidden && document.querySelectorAll('#galBody [data-gal=vote]').length === 3`);
  eq(await g.ev(`$('crisis').hidden`), true, 'its button opens the photos');
  await g.click('#galBody [data-gal=vote]'); await until(`/<b>2<\\/b> of 3/.test($('galBody').innerHTML)`);
  await g.ev(`closeGallery()`); await again(); await g.wait(3200); eq(await g.ev(up), false, 'once');
  // the title card
  await g.ev(`$('mTitle').onclick()`); await until(`/2 of 3 votes left/.test($('seasonCard').textContent)`);
  await g.click('#seasonCard [data-slot=galOpen]'); await until(`document.querySelectorAll('#galBody [data-gal=vote]').length === 3`);
  await g.click('#galBody [data-gal=vote].btn:not(.secondary)'); await until(`/<b>3<\\/b> of 3/.test($('galBody').innerHTML)`);
  await g.ev(`closeGallery()`); assert(/3 resorts, you have 3 votes/.test(await card()), `the card says what the vote is (${await card()})`);
  // already voted on another device: no popup; nor once voting is over
  await db(`(d)=>{d.votes=[{season:'first-tracks',voter:'me1',mountain_id:d.gallery[0].mountain_id}];}`);
  await forget(); await again(); await until(`voteSeen()`); eq(await g.ev(up), false, 'voted elsewhere: no popup');
  await db(`(d,t)=>{d.votes=[];d.seasons={'first-tracks':{opens:t(-300),locks:t(-50),closes:t(-1)}};}`);
  await forget(); await again(); await g.wait(3200); eq(await g.ev(up), false, 'not once voting is over');
  eq(g.errors, [], 'no errors');
  // the ?voteDemo=1 preview: votes stay on the page, whatever the date
  for (const [q, n] of [['1', 3], ['guest', 0]]) {
    await g.page.goto(url + '?voteDemo=' + q); await g.page.waitForFunction(() => window.__dbg && !document.getElementById('loading'), null, { timeout: 60000 });
    await until(up); await g.click('#vcGo'); eq(await g.ev(`$('galBody').querySelectorAll('[data-gal=vote]').length`), n, `preview ${q}: vote buttons`);
    if (n) { await g.click('#galBody [data-gal=vote]'); eq(await g.ev(`[GAL.rows.filter((r)=>r.voted).length, JSON.parse(localStorage.getItem('FAKE_DB')).votes.length]`), [1, 0], 'a preview vote goes nowhere'); }
    else await g.click('#galBody [data-gal=signin]');
  }
  eq(g.errors, [], 'no errors in the preview');
  await g.page.close();
  return 'told once, the card counts votes, guests can sign in from the gallery, the preview changes nothing';
}
