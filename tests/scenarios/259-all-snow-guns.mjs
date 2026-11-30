// Adum888's idea (Nov 30): one switch for every snow gun, trails, guest areas and the base, plus one for the guest areas.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
  const set = await g.ev(`(() => { state.cash = 1e8; state.landMode = 'hub';
    const blocks = hubBlocks(null), ok = (k) => !hubCellProblem(keyX(k), keyZ(k), blocks) && !hubSteep(k);
    const out = [cellKey(-60, 60)], seen = new Set(out);
    for (let i = 0; i < out.length && out.length < 120; i++) for (const d of HUB_STEPS) { const k = out[i] + d; if (seen.has(k) || !ok(k)) continue; seen.add(k); out.push(k); if (out.length >= 120) break; }
    areaDraft = { cells: new Set(out), erase: false, editId: null }; commitHub(areaDraftInfo()); setTool('explore'); computeNetwork();
    const A = world.areas.find(isHub); if (!A) return 'no guest area';
    for (const t of realTrails()) t.sm = { on: true, mode: 'auto', target: 30 };
    realTrails()[0].sm.mode = 'off';
    A.sm = { on: true, mode: 'auto', target: 18 }; state.baseSm = { mode: 'auto', target: 18 };
    select({ kind: 'manage', obj: 'snow' }); renderSheet();
    const sheet = document.querySelector('#sheet');
    return { all: !!sheet.querySelector('[data-action=smAll]'), hubs: !!sheet.querySelector('[data-action=smHubs]'), mixed: sheet.textContent.includes('right now they’re mixed'),
      pressed: [...sheet.querySelectorAll('[data-action=smAll][aria-pressed=true]')].length }; })()`);
  assert(typeof set === 'object', `set up (${set})`);
  eq(set, { all: true, hubs: true, mixed: true, pressed: 0 }, 'Manage › Snow has All snow guns (mixed, nothing picked) and a guest area switch');
  await g.click('#sheet [data-action=smAll][data-v=always]');
  const always = await g.ev(`({ modes: [...new Set(smAll().map((m) => m.mode))], pressed: document.querySelector('#sheet [data-action=smAll][aria-pressed=true]').dataset.v,
    deep: (() => { for (let k = 0; k < NS.length; k++) NS[k] = 200; for (const t of world.trails) t.machine = 200; refreshSnowState(todayWx()); const r = runSnowmaking(0); return { trails: r.trails, base: r.base, hub: world.areas.find(isHub).smRanTonight }; })() })`);
  eq(always.modes, ['always'], 'Always sets every trail, the guest area and the base');
  eq(always.pressed, 'always', 'and shows as picked');
  eq(always.deep, { trails: 2, base: true, hub: true }, 'on a cold night with deep snow, every gun still runs');
  await g.click('#sheet [data-action=smHubs][data-v=off]');
  const hubOff = await g.ev(`({ hub: world.areas.find(isHub).sm.mode, others: [...new Set([...realTrails().map((t) => t.sm.mode), state.baseSm.mode])] })`);
  eq(hubOff, { hub: 'off', others: ['always'] }, 'the guest area switch changes only guest areas');
  await g.click('#sheet [data-action=smAll][data-v=auto]');
  eq(await g.ev(`[...new Set(smAll().map((m) => m.mode))]`), ['auto'], 'Auto puts them all back on their targets');
  const trailBtns = await g.ev(`(() => { select({ kind: 'manage', obj: 'trails' }); renderSheet(); document.querySelector('#sheet [data-action=bulkSm][data-v=always]').click(); return [...new Set(realTrails().map((t) => t.sm.mode))].concat(world.areas.find(isHub).sm.mode); })()`);
  eq(trailBtns, ['always', 'auto'], 'the Trails list’s All trail guns Always changes trails only');
  eq(await g.ev(`(() => { const sv = JSON.parse(JSON.stringify(saveData(false))); applySave(sv); return [realTrails()[0].sm.mode, world.areas.find(isHub).sm.mode, state.baseSm.mode]; })()`), ['always', 'auto', 'auto'], 'modes are kept in the save');
  eq(g.errors, [], 'no page errors');
  await g.page.close();
}
