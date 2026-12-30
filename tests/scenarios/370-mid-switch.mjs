// The Mid-station switch in the lift tool, pressed with both stations down (Dec 28, a player on 5.0.0): the panel was
// drawn from the line measured before the switch, and threw "undefined (reading 's')" in midSwitch every time. So did
// going from a lift that can't have a mid-station to one that can, with the switch already on.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(`state.cash = 2e7`);
  await g.ev(`(() => { const L = world.lifts[0]; setTool('lift'); draft.liftType = 'quad'; draft.pts = [{ x: L.a.x + 9, z: L.a.z }, { x: L.b.x + 9, z: L.b.z }]; draft.dirty = true; })()`);
  const settled = (on) => g.page.waitForFunction((on) => window.__dbg(`!draft.dirty && !!draft.info && !!draft.info.mid === ${on} && document.querySelector('[data-action=draftMid]').getAttribute('aria-checked') === '${on}'`), on);
  await settled(false);
  const press = () => g.ev(`document.querySelector('[data-action=draftMid]').click()`);

  await press(); await settled(true);
  assert(/50% of the way up/.test(await g.ev(`document.querySelector('[data-mid]').textContent`)), 'on: it says where the mid-station goes');
  eq(g.errors, [], 'turning it on throws nothing');
  await press(); await settled(false);
  await press(); await settled(true);
  eq(g.errors, [], 'nor off and on again');

  // a lift that can't have one, then back, with the switch still on
  const none = await g.ev(`Object.keys(LIFT_TYPES).find((t) => !canMid(t) && !LIFT_TYPES[t].village)`);
  assert(none, 'a lift type without mid-stations');
  await g.ev(`draft.liftType = '${none}'; draft.dirty = true`); await g.page.waitForFunction(() => window.__dbg(`!draft.dirty && !!draft.info && !draft.info.mid`));
  const back = await g.ev(`(() => { let err = ''; draft.liftType = 'quad'; draft.dirty = true; try { renderSheet(); } catch (e) { err = e.message; } return err; })()`);
  eq(back, '', 'changing the lift type back throws nothing');
  await settled(true);
  eq(g.errors, [], 'no page errors');
}
