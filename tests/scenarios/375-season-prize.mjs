// The First Tracks prize (5.5.0): the top three on points and the top three photos get a sixth mountain slot by themselves
// once voting ends; it's announced with the vote and the results; everyone else still has five.
import { openGame, eq, assert } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  const until = (c) => g.page.waitForFunction((c) => window.__dbg(c), c, { timeout: 15000 });
  const db = (f) => g.ev(`(() => {const d=JSON.parse(localStorage.getItem('FAKE_DB')||'{"rows":[],"users":{}}');const t=(n)=>new Date(Date.now()+n*3600e3).toISOString();(${f})(d,t);localStorage.setItem('FAKE_DB',JSON.stringify(d));})()`);
  const as = (id) => g.page.evaluate((id) => { localStorage.setItem('FAKE_SESSION', JSON.stringify({ user: { id, is_anonymous: false, email: id + '@example.com' } })); const d = JSON.parse(localStorage.getItem('FAKE_DB')); (d.users = d.users || {})[id] = { anon: false }; localStorage.setItem('FAKE_DB', JSON.stringify(d)); for (const k of ['mm.slotMax', 'mm.resultsCall.first-tracks', 'mm.voteCall.first-tracks']) localStorage.removeItem(k); }, id);
  const title = async () => { await g.page.reload(); await g.reloaded(); await until(`CLOUD.ready && Array.isArray(CLOUD.own) && !!maxAsked`); await g.wait(200); };
  // u2 leads on points and has five mountains; u7 has a photo with one vote; u8 has a photo and no votes, and five mountains
  await db(`(d,t)=>{d.seasons={'first-tracks':{opens:t(-300),locks:t(-1),closes:t(30)}};d.gallery=[];d.votes=[];
    for(const k of [2,3,4,7,8]){const id='00000000-0000-4000-8000-00000000000'+k;d.rows.push({id,owner:'u'+k,public:true,season:'first-tracks',season_at:t(-60),summary:{name:'Rival '+k,creator:'Player '+k,cmp:{id:'first-tracks',run:1,rules:1,y:2,d:300,years:[(10-k)*100],score:(10-k)*100}}});
      if(k>6)d.gallery.push({mountain_id:id,season:'first-tracks',owner:'u'+k,photo:'data:image/jpeg;base64,/9j/AAAA',note:'',look:'day',updated_at:t(-60)});}
    d.votes.push({season:'first-tracks',voter:'a',mountain_id:'00000000-0000-4000-8000-000000000007'});
    for(const o of ['u2','u8'])for(let i=0;i<5;i++)d.rows.push({id:'00000000-0000-4000-8000-0000000'+o.slice(1)+'000'+i,owner:o,public:true,updated_at:t(-5),summary:{name:o+' '+i,mt:'maple'}});}`);
  // while voting: announced, not handed out
  await as('u2'); await title();
  eq(await g.ev(`[maxMtns(), usedSlots(), /All 5 slots used/.test($('titleSlots').textContent)]`), [5, 5, true], 'five while voting is on');
  assert(/each win a sixth mountain slot/.test(await g.ev(`$('seasonCard').textContent`)), 'the title card says what the prize is');
  await g.ev(`openGallery()`); await until(`document.querySelectorAll('#galBody .gal-card').length === 2`);
  assert(/The prize: the top three on points and the top three photos each get a sixth mountain slot/.test(await g.ev(`$('galBody').textContent`)), 'and so does the gallery'); await g.ev(`closeGallery()`);
  // voting ends: it's there, with room for a new mountain, and the popup says so
  await db(`(d,t)=>{d.seasons['first-tracks'].closes=t(-1);}`); await title(); await until(`maxMtns() === 6`);
  eq(await g.ev(`[usedSlots(), /1 of 6 slot free/.test($('titleSlots').textContent), /slots used/.test($('titleSlots').textContent)]`), [5, true, false], 'a sixth slot, by itself');
  eq(await g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).prizes`), ['u2', 'u3', 'u4', 'u7'], 'the winners: no votes, no prize');
  eq(await g.ev(`newMountain('maple') !== false`), true, 'a sixth mountain starts'); await g.reloaded();
  const six = await g.ev(`usedSlots()`); eq(six, 6, 'six now');
  eq(await g.ev(`newMountain('maple')`), false, 'and no seventh'); assert(/You can keep 6 mountains/.test(await g.ev(`[...document.querySelectorAll('.toast')].map((t)=>t.textContent).join(' ')`)), 'and it says six');
  await g.ev(`(async()=>{state.started=true;$('title').hidden=true;CLOUD.lastUp=0;await cloudSave(true);})()`);
  eq(await g.ev(`JSON.parse(localStorage.getItem('FAKE_DB')).rows.filter((r)=>r.owner==='u2'&&!r.season).length`), 6, 'the sixth saves online');
  await g.ev(`$('crisis').hidden=true;localStorage.removeItem('mm.resultsCall.first-tracks');maybeResultsCall()`); await until(`!$('crisis').hidden && !!$('crisis').querySelector('.szr')`);
  let t = await g.ev(`$('crisis').textContent.replace(/\\s+/g,' ')`);
  assert(/You won First Tracks!/.test(t) && /Your prize: a sixth mountain slot\. You can now keep 6 mountains/.test(t) && /everyone in these two lists gets a sixth mountain slot/.test(t), `the popup (${t})`);
  // an entrant without a place, on the same device: five
  await as('u8'); await title();
  eq(await g.ev(`[maxMtns(), usedSlots(), newMountain('maple')]`), [5, 5, false], 'not placed: five');
  await g.ev(`state.started=true;$('title').hidden=true;$('crisis').hidden=true;maybeResultsCall()`); await until(`!$('crisis').hidden && !!$('crisis').querySelector('.szr')`);
  t = await g.ev(`$('crisis').textContent`); assert(!/Your prize/.test(t) && /The prize:/.test(t), 'the popup says what the prize was, not that it’s theirs');
  // badges on player pages: a place and a People's Choice place, and none without a place in either
  await g.ev(`$('crisis').hidden=true`); await db(`(d)=>{for(const k of ['u2','u7','u8'])(d.profiles=d.profiles||{})[k]={name:'Player '+k,public:true};}`);
  const badges = async (id) => { await g.ev(`openCreator('${id}')`); await until(`CR.st==='ok' && !!SZN_REC['${id}']`); await g.wait(100); const r = await g.ev(`[...$('plBody').querySelectorAll('.pf-badges li')].map((l)=>[l.querySelector('svg').getAttribute('class'),l.querySelector('span').textContent.replace(/\\s+/g,' ').trim()].join(' '))`); await g.ev(`closeCreator()`); return r; };
  eq(await badges('u2'), ['pf-medal m1 Season beta: First Tracks1st place of 5 · 800 points'], 'first place');
  eq(await badges('u7'), ['pf-medal m1 People’s Choice1st place · First Tracks · 1 vote', 'pf-medal Season beta: First Tracks4th place of 5 · 300 points'], 'first photo, then fourth on points: the best leads');
  await db(`(d)=>{d.rows=d.rows.filter((r)=>!(r.owner==='u7'&&r.season));}`); eq((await badges('u7')).length, 2, 'kept when the resort is deleted');
  // before the database has it: five, and nothing breaks
  await db(`(d)=>{d.noPrize=true;delete d.prizes;}`); await as('u2'); await g.page.reload(); await g.reloaded(); await until(`CLOUD.ready && Array.isArray(CLOUD.own)`); await g.wait(300);
  eq(await g.ev(`maxMtns()`), 5, 'five until the database knows');
  eq(g.errors, [], 'no errors');
  await g.page.close();
  return 'announced with the vote, handed out at the close, six online, five for everyone else, badges on player pages';
}
