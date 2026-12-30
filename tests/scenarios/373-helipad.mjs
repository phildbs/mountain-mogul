// The helipad (5.2): a VIP flies in with three wishes, spends a real day on the mountain, pays for the wishes granted and
// flies home; and with a clinic open, the badly hurt are flown out.
import { openGame, SETUPS, eq, assert } from '../harness.mjs';
const calm = `Object.assign(todayWx(), { type: 'sunny', wind: 8, windPm: 8, snow: 0, hi: 25, lo: 10 }); refreshSnowState(todayWx())`;
const put = (type, tier = 0) => `(() => { const L = world.lifts[0];
  for (let r = 5; r < 70; r += 1.5) for (let a = 0; a < 28; a++) for (let rot = 0; rot < 4; rot++) {
    const x = L.a.x + Math.cos(a / 28 * 6.283) * r, z = L.a.z + Math.sin(a / 28 * 6.283) * r; if (!isBase({ x, z })) continue;
    const v = evalBuilding('${type}', x, z, rot, false, null, null, ${tier}); if (!v.problems.length) { const B = commitBuilding(v, '${type}', x, z, rot); computeNetwork(); return B.id; }
  } return null; })()`;
const due = (key, w) => `(() => { state.vip = { next: 999, met: (state.vip && state.vip.met) || {}, now: { key: '${key}', day: state.day, at: 600, st: 'due', rv: 250000, w: ${JSON.stringify(w)}.map((k) => ({ k })) } }; })()`;
const run = (until) => `(() => { let n = 0; while (state.phase === 'open' && !(${until}) && n++ < 90000) simStep(1.5); return n < 90000; })()`;
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev('state.cash = 5e7');
  // No pad, no VIPs, and nothing extra in the save
  await g.ev(`${calm}; heliMorning()`);
  eq(await g.ev('state.vip'), null, 'no helipad: nobody is invited');
  eq(await g.ev('saveData().clock.vip === undefined'), true, 'and the save says nothing of it');
  for (const t of ['fine', 'cafe', 'store', 'patrol']) assert(await g.ev(put(t)) != null, `${t} placed`);
  const pad = await g.ev(put('helipad')); assert(pad != null, 'helipad placed');
  // Who's coming: only on a day they can fly, and always with a wish this resort can grant
  await g.ev(`todayWx().type = 'heavy'; heliMorning()`); eq(await g.ev('!!(state.vip && state.vip.now)'), false, 'not in a storm');
  await g.ev(`${calm}; heliMorning()`);
  const V = JSON.parse(await g.ev(`JSON.stringify({ ...state.vip.now, can: state.vip.now.w.filter((w) => wishReady(w.k)).length })`));
  eq([V.w.length, new Set(V.w.map((w) => w.k)).size, V.st], [3, 3, 'due'], 'three different wishes');
  assert(V.can >= 1, 'at least one they can have here');
  for (let i = 0; i < 60; i++) assert(await g.ev(`(() => { const p = vipPick(); return p && p.w.length === 3 && new Set(p.w.map((w) => w.k)).size === 3 && p.w.every((w) => VIPS[p.key].wish.includes(w.k)) && p.w.some((w) => wishReady(w.k)); })()`), 'every pick makes sense');
  await g.ev('refreshTimebar(true); windNote()'); assert((await g.ev(`document.getElementById('windNote').textContent`)).includes('VIP today'), 'the morning note says so');
  await g.click('#windNote [data-w=vip]'); assert((await g.ev(`document.getElementById('sheet').textContent`)).includes('Guestbook'), 'and opens the pad');
  await g.click('#sheet [data-action=vipNo]'); eq(await g.ev('state.vip.now'), null, 'not today, thanks'); eq(await g.ev('state.vip.next'), await g.ev('state.day + 2'), 'they come another time');
  // Every VIP and wish is complete: a helicopter, a portrait, three or more wishes, and buildings that exist
  eq(await g.ev(`Object.entries(VIPS).filter(([k, P]) => !HELIS[P.heli] || P.wish.length < 4 || !P.wish.every((w) => WISHES[w]) || !vipFace(k).includes('<svg') || !P.quote).map((x) => x[0])`), [], 'VIPs are complete');
  eq(await g.ev(`Object.entries(WISHES).filter(([k, W]) => (W.at || []).some((t) => !BTYPES[t]) || !W.t() || [0, 1].some((p) => /undefined/.test(wishText({ k, p }) + wishNeed({ k, p })))).map((x) => x[0])`), [], 'wishes are complete');
  eq(await g.ev(`Object.keys(HELIS).filter((m) => !Object.values(VIPS).some((P) => P.heli === m))`), [], 'every helicopter is flown by someone');
  // A whole visit
  const cash = await g.ev('state.cash');
  await g.ev(`${due('colette', ['fine', 'cocoa', 'swim'])}; openDay()`);
  assert(await g.ev(run(`state.vip.now.st === 'in'`)), 'on its way');
  eq(await g.ev('heliPose(heliFl()[0], heliPad()).run'), 1, 'rotors turning');
  assert(await g.ev('heliPose(heliFl()[0], heliPad()).h > 3'), 'and well up in the air');
  // saved and loaded halfway down
  await g.ev('saveNow()'); await g.page.reload(); await g.reloaded(); await g.click('#startBtn');
  eq(await g.ev(`state.vip.now.st + ' ' + heliFl().length`), 'in 1', 'a save mid-flight carries on');
  assert(await g.ev(run('vipGuest()')), 'landed');
  eq(await g.ev('today.rev.vip'), await g.ev('vipAmt(VIP_FEE)'), 'the landing fee');
  await g.ev(`select({ kind: 'guest', obj: vipGuest() })`);
  assert((await g.ev(`document.getElementById('sheet').textContent`)).includes('A meal at a fine dining restaurant'), 'the card lists the wishes');
  assert(await g.ev(run(`vipNow() && vipNow().st === 'gone'`)), 'home again');
  eq(await g.ev(`state.vip.now.w.map((w) => w.s || 0)`), [1, 1, 0], 'two wishes granted, and no pool for the third');
  await g.ev(run('false'));
  const r = JSON.parse(await g.ev('JSON.stringify(state.lastReport)'));
  eq([r.vip.key, r.vip.got], ['colette', 2], 'in the report'); eq(r.vip.paid, r.rev.vip, 'with what they paid'); eq(r.rev.vip, 4000 + 2 * 13000, 'a landing fee and two wishes, at a resort taking $250,000 a day');
  assert(await g.ev(`$('report').textContent.includes('VIP visits') && $('report').textContent.includes('Colette Dubois')`), 'the report says who came');
  eq(await g.ev(`state.vip.met.colette.n + ' ' + state.vip.met.colette.best`), '1 2', 'and so does the guestbook');
  eq(await g.ev('heliFl().filter((f) => f.st !== "end").length'), 0, 'the last helicopter left before the day ended');
  assert(await g.ev('state.cash') > cash, 'cash went up');
  // The pay follows the resort's takings, within reason
  const pays = await g.ev(`(() => { const S = state.vip, k = S.rv, n = S.now, out = []; S.now = null; for (const v of [20000, 250000, 900000, 9e7]) { S.rv = v; out.push(vipSize()); } S.rv = k; S.now = n; return out.map((x) => Math.round(x * 10) / 10); })()`);
  eq(pays, [0.4, 1, 2.8, 4], 'small resorts are paid less, big ones more');
  // Back for more: return visits ask for harder versions, and a line that's too long loses the wish
  eq(await g.ev(`(() => { const S = state.vip, m = S.met; let ok = true; for (const [n, want] of [[0, 0], [1, 1], [5, 3]]) { S.met = Object.fromEntries(Object.keys(VIPS).map((k) => [k, { n, best: 1, last: -99, s: state.season }])); for (let i = 0; i < 20; i++) { const p = vipPick(); if (n === 0) S.met = {}; if (p && p.w.filter((w) => w.p).length > want) ok = false; if (p && want === 3 && p.w.filter((w) => WISHES[w.k].p || WISHES[w.k].q).length !== p.w.filter((w) => w.p).length) ok = false; } } S.met = m; return ok; })()`), true, 'harder with each visit');
  assert((await g.ev(`wishText({ k: 'fine', p: 1 })`)).includes('5 minutes at most'), 'and it says so');
  eq(await g.ev(`(() => { const V = state.vip.now, q = { id: -5, vip: 'colette', bid: world.buildings.find((B) => B.type === 'cafe').id, sat: 80, th: [], runs: 1 }; const go = (vq) => { state.vip.now = { key: 'colette', day: state.day, st: 'here', gid: -5, bid: ${pad}, w: [{ k: 'cocoa', p: 1 }, { k: 'fine' }] }; const t = today; today = today || newToday(); q.vq = vq; const c = state.cash; vipVisit(q, 'warm'); const s = state.vip.now.w[0].s; state.cash = c; today = t; return s; }; const out = [go(9), go(2)]; state.vip.now = V; return out; })()`), [-1, 1], 'nine minutes is too long, two is fine');
  // A closed pad: they can't land, and nothing breaks
  await g.ev(`nextDay(); ${calm}; ${due('greta', ['cruise', 'summit', 'wait'])}; for (const k of Object.keys(opsState().plans)) opsState().plans[k].bld[${pad}] = 'closed'; openDay()`);
  await g.ev(run('false')); eq(await g.ev('state.lastReport.vip === undefined && !today.rev.vip'), true, 'no visit with the pad closed');
  await g.ev(`for (const k of Object.keys(opsState().plans)) delete opsState().plans[k].bld[${pad}]`);
  // Medical flights: only with a clinic; patrol brings them to the pad, and the hospital's helicopter takes them
  const hurt = `(() => { const q = guests.find((q) => q.st === 'ski' && !q.vip); injure(q, q.T || realTrails()[0]); q.severe = true; window.hid = q.id; return !!q; })()`;
  await g.ev(`nextDay(); ${calm}; state.vip.now = null; openDay()`); await g.ev(run('state.time > 640 && guests.some((q) => q.st === "ski")'));
  eq(await g.ev('medOk()'), false, 'no clinic: by road, as before'); await g.ev(run('false'));
  assert(await g.ev(`nextDay(); ${put('clinic')}`) != null, 'clinic placed');
  await g.ev(`${calm}; state.vip.now = null; openDay()`); await g.ev(run('state.time > 640 && guests.some((q) => q.st === "ski")'));
  eq(await g.ev('medOk()'), true, 'with one, they can fly'); assert(await g.ev(hurt), 'someone is hurt');
  assert(await g.ev(run(`(gById.get(hid) || {}).st === 'medq'`)), 'patrol brings them to the pad');
  assert(await g.ev(run(`today.flown > 0`)), 'and they’re flown out');
  eq(await g.ev('heliFl()[0].cols[0] === HELI_RESCUE.cols[0]'), true, 'in the red and white one');
  await g.ev(run('false')); eq(await g.ev('state.phase + " " + (state.lastReport.flown > 0)'), 'report true', 'the day ends as usual');
  eq(await g.ev('guests.length'), 0, 'with nobody left behind');
  // Close to a hotel, the noise costs a few bookings
  const H = await g.ev(`nextDay(); state.cash = 5e7; ${put('hotel')}`); assert(H != null, 'hotel placed');
  const pull = `(() => { const B = bldById(${H}), P = heliPad(), x = P.x, at = (d) => { P.x = B.x + d; const v = P.z; P.z = B.z; const q = hotelPull(B); P.z = v; return JSON.stringify(q); }; const r = [at(8), at(60)]; P.x = x; return r; })()`;
  const [near, far] = await g.ev(pull); assert(near !== far, `closer means fewer guests (${near} against ${far})`);
  eq(g.errors, [], 'no errors');
  // A private lift for a VIP and their friends: only they ride it, everyone else goes elsewhere, and it opens again after
  const h = await openGame(browser, url, { query: '?heliDemo=1' });
  await h.click('#heliDemo [data-d=priv]');
  const opts = JSON.parse(await h.ev('JSON.stringify(privOptions(vipNow()))'));
  assert(opts.length >= 1 && opts.every((o) => o.fee > 0 && o.t.length), 'a lift to spare');
  await h.click('#sheet .priv-o button'); eq(await h.ev('vipNow().ask.pick.l'), opts[0].l, 'booked'); 
  await h.click('#sheet .priv-o.on button'); eq(await h.ev('!!vipNow().ask.pick'), false, 'and canceled, free'); await h.click('#sheet .priv-o button');
  await h.ev('openDay()'); await h.ev(run('state.time > 800'));
  const L = `liftById(${opts[0].l})`;
  eq(await h.ev(`hrsShut(${L}) + ' ' + hrsWord(${L})`), 'true Private until 3:00 PM', 'roped off, and its label says so');
  eq(await h.ev('guests.filter((q) => q.pal).length'), 12, 'their friends are here');
  await h.ev(`window.__n = 0; window.__p = 0`);
  await h.ev(run(`(() => { for (const r of ${L}.riders) for (const id of r) { const q = typeof id === 'object' ? id : gById.get(id); if (!q) continue; if (q.pp) __p++; else if (!q.leaving && !q.swp && state.time > 830) __n++; } return state.time > 895; })()`));
  assert(await h.ev('__p') > 0, 'the party rides it'); eq(await h.ev('__n'), 0, 'and nobody else does');
  await h.ev(run('state.time > 902')); eq(await h.ev(`[vipNow().ask.s, hrsShut(${L}), privNow, hrsMap]`), [1, false, null, null], 'kept, and open to all again');
  await h.ev(run('false')); eq(await h.ev(`[state.lastReport.vip.ask.s, state.lastReport.vip.ask.fee, guests.length]`), [1, opts[0].fee, 0], 'in the report, and all home');
  // booked, but the lift stops: no pay, and it costs reputation
  await h.ev(`document.querySelector('#heliDemo [data-d=priv]').click(); privPick(privOptions(vipNow())[0].l); openDay()`); await h.ev(run('state.time > 790'));
  await h.ev(`liftById(vipNow().ask.pick.l).open = false`); await h.ev(run('state.time > 902')); eq(await h.ev('vipNow().ask.s'), -1, 'a stopped lift breaks the promise');
  await h.ev(run('false')); assert(await h.ev(`state.lastReport.vip.rep`) < 0.016, 'and costs some reputation');
  eq(h.errors, [], 'no errors in the preview');
}
