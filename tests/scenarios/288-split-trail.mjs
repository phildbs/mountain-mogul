// Split a trail in two (James Rothman, Dec 7: "Open only the lower/upper portion of a trail"): the upper part flows
// into the lower one, each keeps the snow, lights and snowmaking, and each opens and closes on its own. It stays one
// trail to the player (his next note: "keep it under one trail"): one name, label, row and panel with Top / Bottom.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter); await g.ev(`state.cash = 5e6`);
  const before = await g.ev(`(() => { const t = realTrails()[0]; t.lit = true; t.litCost = 50000; t.sm = { on: true, mode: 'always', target: 30 }; t.machine = 7; rebuildLights(); computeNetwork();
    window.__old = t.samples.map((s) => ({ x: s.x, z: s.z })); return { id: t.id, name: t.name, len: t.len, n: realTrails().length, old: window.__old }; })()`);

  // The panel offers it overnight; the cut starts mid-trail.
  await g.ev(`(() => { select({ kind: 'trail', obj: realTrails()[0] }); renderSheet(); })()`);
  await g.click('[data-action=splitTrail]');
  const pick = await g.ev(`({ on: !!splitPick, i: splitPick.i, n: splitPick.t.samples.length, mark: splitMark.visible, text: $('sheet').textContent, slider: !!$('sheet').querySelector('[data-split=range]') })`);
  assert(pick.on && pick.mark && pick.slider, 'splitting shows a slider and a mark on the trail');
  assert(Math.abs(pick.i - (pick.n - 1) / 2) < pick.n * 0.2, `the cut starts near the middle (${pick.i} of ${pick.n})`);
  assert(/Top/.test(pick.text) && /Bottom/.test(pick.text), 'the panel shows the two parts');

  // A blueprint on the trail holds the split back; the slider moves the cut and the panel follows.
  const held = await g.ev(`(() => { world.plans.push({ kind: 'shape', trail: splitPick.t.id }); const s = $('sheet').querySelector('[data-split=range]'); s.value = ${pick.i} + 4; s.dispatchEvent(new Event('input', { bubbles: true }));
    const r = { i: splitPick.i, why: splitProblem(splitPick.t, splitPick.i), off: $('sheet').querySelector('[data-action=splitGo]').disabled, shown: /blueprint/.test($('sheet').textContent) }; world.plans.pop(); return r; })()`);
  eq([held.i, held.off, held.shown], [pick.i + 4, true, true], `the slider moves the cut, and a blueprint holds it back (${held.why})`);
  await g.ev(`(() => { const s = $('sheet').querySelector('[data-split=range]'); s.value = ${pick.i}; s.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  eq(await g.ev(`$('sheet').querySelector('[data-action=splitGo]').disabled`), false, 'mid-trail it can be cut');

  // Split.
  const cash0 = await g.ev(`state.cash`);
  await g.click('[data-action=splitGo]');
  const r = await g.ev(`(() => { const up = trailById(${before.id}), lo = mateOf(up);
    const old = window.__old, off = (t) => Math.max(...t.samples.map((s) => Math.min(...old.map((o) => Math.hypot(o.x - s.x, o.z - s.z)))));
    return { n: realTrails().length, up: up.name, lo: lo && lo.name, len: up.len + lo.len, to: up.to && up.to.kind === 'trail' && up.to.obj === lo, from: lo.from && lo.from.kind === 'trail' && lo.from.obj === up,
      ok: [up, lo].every((t) => t.reachable && t.returns), off: Math.max(off(up), off(lo)), cash: state.cash,
      lit: [up.lit, lo.lit], litCost: up.litCost + lo.litCost, sm: [up.sm.mode, lo.sm.mode, up.sm !== lo.sm], machine: [up.machine, lo.machine], split: !!splitPick, mark: splitMark.visible,
      parts: [up.part, lo.part, mateOf(lo) === up], rows: runItems().filter((it) => it.kind === 'trail').length, pair: !!$('sheet').querySelector('[data-action=pairOpen]') }; })()`);
  eq(r.n, before.n + 1, 'one trail becomes two parts underneath');
  eq([r.up, r.lo], [before.name, before.name], 'both parts keep the trail’s name');
  eq([r.parts, r.rows, r.pair], [['up', 'lo', true], before.n, true], 'linked as top and bottom: one row in the Trails list, one panel with Top / Bottom');
  assert(Math.abs(r.len - before.len) < 2, `same length overall (${before.len} → ${r.len.toFixed(1)})`);
  assert(r.off < 0.6, `the parts follow the old line (${r.off.toFixed(2)} at most)`);
  eq([r.to, r.from, r.ok], [true, true, true], 'the upper part flows into the lower; both reach the base');
  eq(r.cash, cash0, 'splitting is free');
  eq([r.lit, r.litCost, r.sm, r.machine], [[true, true], 50000, ['always', 'always', true], [7, 7]], 'both keep the lights, snowmaking and machine snow');
  eq([r.split, r.mark], [false, false], 'the split mark goes away');

  // Bottom only, then top only, from the one panel.
  await g.click('[data-action=pairOpen][data-v=lo]');
  const bo = await g.ev(`(() => { const up = trailById(${before.id}), lo = mateOf(up); labelsDirty = true; updateLabels();
    return { open: [up.open, lo.open], label: up.labelEl.textContent, item: itemStatus(runItems().find((it) => it.t === up))[0] }; })()`);
  eq([bo.open, /Bottom only/.test(bo.label), bo.item], [[false, true], true, 'Bottom only'], 'Bottom: the top closes; the label and Trails list say Bottom only');
  await g.click('[data-action=pairOpen][data-v=up]');
  const note = await g.ev(`$('sheet').textContent`);
  assert(/With the bottom closed/.test(note), 'top only: the panel says skiers keep away without another way off');
  // One part's snow guns: the Bottom tab sets the bottom's own.
  await g.click('[data-action=pairTab][data-v=lo]');
  await g.click('[data-action=smMode][data-v=off]');
  eq(await g.ev(`(() => { const up = trailById(${before.id}), lo = mateOf(up); return [up.sm.mode, lo.sm.mode]; })()`), ['always', 'off'], 'snowmaking set on the bottom only');
  // Close icy and thin closes only the icy part, and Reopen brings back just that part.
  const snow = await g.ev(`(() => { const up = trailById(${before.id}), lo = mateOf(up); setPairOpen(up, 'both'); lo.surface = 'icy';
    setItemsOpen(toCloseBad(), false, true); const a = [up.open, lo.open, !!lo.snowClosed]; lo.surface = 'groomed'; setItemsOpen(toReopen(), true, true); return [a, [up.open, lo.open]]; })()`);
  eq(snow, [[true, false, true], [true, true]], 'Close icy and thin closes only the icy part; Reopen brings it back');
  // A day with the bottom closed: guests keep off it.
  await g.ev(`(() => { setPairOpen(trailById(${before.id}), 'up'); computeNetwork(); })()`);
  await g.ev(`state.day = 40; openDay()`); await g.ev(SETUPS.finishDay);
  const day = await g.ev(`(() => { const r = state.lastReport, runs = (state.dayUse && state.dayUse.runs) || {}; const up = trailById(${before.id}), lo = mateOf(up), other = realTrails().find((t) => t !== up && t !== lo);
    return { up: runs[up.id] || 0, lo: runs[lo.id] || 0, other: runs[other.id] || 0, guests: r.guests }; })()`);
  assert(day.guests > 0 && day.other > 0, `a day ran (${day.guests} guests, ${day.other} runs on the other trail)`);
  assert(day.lo <= day.other * 0.1, `few runs on the closed bottom (${day.lo}, top ${day.up}, other ${day.other})`);
  await g.click('#rpNext'); await g.wait(200);

  // Saved and reloaded: still two parts, joined.
  await g.ev(`saveNow()`); await g.page.reload(); await g.reloaded();
  await g.ev(`$('startBtn').click()`); await g.wait(400);
  const back = await g.ev(`(() => { const up = trailById(${before.id}), lo = mateOf(up);
    return { n: realTrails().length, to: !!lo && up.to && up.to.obj === lo, open: lo ? [up.open, lo.open] : null, rows: runItems().filter((it) => it.kind === 'trail').length }; })()`);
  eq(back, { n: before.n + 1, to: true, open: [true, false], rows: before.n }, 'after a reload: still linked, the bottom still closed, one row');

  // Join it back: one trail along the old line, keeping its lights and snowmaking.
  await g.ev(`(() => { select({ kind: 'trail', obj: trailById(${before.id}) }); renderSheet(); })()`);
  await g.click('[data-action=pairJoin]');
  const joined = await g.ev(`(() => { const t = trailById(${before.id}), old = ${JSON.stringify(before.old)};
    const off = Math.max(...t.samples.map((s) => Math.min(...old.map((o) => Math.hypot(o.x - s.x, o.z - s.z)))));
    return { n: realTrails().length, mate: t.mate, len: t.len, off, lit: t.lit, sm: !!(t.sm && t.sm.on), open: t.open, ok: t.reachable && t.returns }; })()`);
  eq([joined.n, joined.mate, joined.lit, joined.sm, joined.open, joined.ok], [before.n, undefined, true, true, true, true], 'joined back into one trail');
  assert(Math.abs(joined.len - before.len) < 2 && joined.off < 0.6, `along the old line (${joined.len.toFixed(1)} vs ${before.len}, ${joined.off.toFixed(2)} off)`);

  // A cut beside a lift's bottom station: the upper part ends at the lift, and skiers can ride it or carry on.
  const lift = await g.ev(`(() => { state.cash = 5e6; const T = realTrails().find((t) => t.id !== ${before.id}); // the other trail
    for (let k = SPLIT_MIN + 4; k < T.samples.length - SPLIT_MIN - 4; k += 3) for (const side of [1, -1]) {
      const a = T.samples[k], b = T.samples[k + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), off = side * (sampleHW(T, a) + 1.5);
      const p = { x: a.x - dz / L * off, z: a.z + dx / L * off }, q = { x: p.x + side * 4, z: p.z - 20 };
      const i = evalLift(p, q, 'tbar'); if (i.problems.length) continue;
      commitLift(i, 'tbar'); computeNetwork(); return { k, id: T.id, lift: world.lifts.at(-1).name };
    }
    return null; })()`);
  assert(lift, 'a T-bar beside the trail');
  const atLift = await g.ev(`(() => { const T = trailById(${lift ? lift.id : 0}); select({ kind: 'trail', obj: T }); startSplit(T); setSplitAt(${lift ? lift.k : 0});
    const why = splitProblem(T, splitPick.i); renderSheet(); const text = $('sheet').textContent; if (why) return { why };
    const was = T.id; $('sheet').querySelector('[data-action=splitGo]').click(); const up = trailById(was), lo = mateOf(up);
    return { text: /can ride it or carry on down/.test(text), to: up.to && up.to.kind, br: up.branches.some((b) => b.trail === lo), ok: lo.reachable && lo.returns }; })()`);
  eq(atLift, { text: true, to: 'lift', br: true, ok: true }, 'cut at a lift: the upper part ends at the lift and branches onto the lower part');

  // Undo puts the trail back in one piece.
  const n0 = await g.ev(`realTrails().length`);
  await g.ev(`undoLast()`); await g.wait(200);
  eq(await g.ev(`realTrails().length`), n0 - 1, 'undo joins it back');

  // Phone width: the split panel fits.
  await g.page.setViewportSize({ width: 390, height: 844 }); await g.wait(200);
  const fits = await g.ev(`(() => { const t = realTrails()[0]; select({ kind: 'trail', obj: t }); startSplit(t); const s = $('sheet'), a = s.scrollWidth <= s.clientWidth + 1;
    $('sheet').querySelector('[data-action=splitGo]').click(); const b = !!s.querySelector('[data-action=pairOpen]') && s.scrollWidth <= s.clientWidth + 1; return [a, b]; })()`);
  eq(fits, [true, true], 'the split and split-trail panels fit a phone');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
