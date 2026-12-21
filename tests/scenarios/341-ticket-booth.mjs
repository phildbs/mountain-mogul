// Forum idea, Dec 18 (4.82): a ticket booth and a ticket machine in the Decor tab, one model in each building theme.
// Their card sets lift ticket and season pass prices, the same as Prices; the theme can be changed overnight.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
const NEW = ['tbooth', 'tmachine'];
export default async function ({ browser, url }) {
  const g = await openGame(browser, url);
  await g.click('#startBtn'); await g.wait(300);
  await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);

  const fit = await g.ev(`(() => ${JSON.stringify(NEW)}.flatMap((type) => Object.keys(THEMES).filter((th) => {
    const s = BTYPES[type], fn = THEMES[th].models[type]; if (!fn) return true;
    const box = new THREE.Box3().setFromObject(fn(0, {}).build());
    const ok = box.min.x >= -s.w / 2 - 0.1 && box.max.x <= s.w / 2 + 0.1 && box.min.z >= -s.d / 2 - 0.1 && box.max.z <= s.d / 2 + 0.1;
    return !(ok && themed(type) && BGROUPS.find((t) => t[0] === 'decor')[2].includes(type) && DOZE_TYPES.includes(type) && isDecor({ type }) && BBLURB[type] && BICON[type]);
  }).map((th) => type + ':' + th)))()`);
  eq(fit, [], 'both come in every theme, fit their footprint, are in the Decor tab with an icon and a blurb, and can be bulldozed');

  const ids = await g.ev(`(() => {
    state.cash = 1e8; setBTheme('retro');
    const L = world.buildings.find((b) => b.type === 'lodge');
    const place = (type) => { for (let r = 4; r < 30; r += 0.5) for (let a = 0; a < 24; a++) {
      const x = L.door.x + Math.cos(a / 24 * 6.283) * r, z = L.door.z + Math.sin(a / 24 * 6.283) * r, i = evalBuilding(type, x, z, 0);
      if (i && !(i.problems || []).length) { const b = commitBuilding(i, type, x, z, 0, styleOf(type, bTheme())); computeNetwork(); return b.id; }
    } return null; };
    return ${JSON.stringify(NEW)}.map(place);
  })()`);
  assert(ids.every(Boolean), `both placed (${ids})`);
  const [booth, machine] = ids;

  // The booth's card: ticket price steppers that change the resort's price, season passes, and a theme switch.
  const card = await g.ev(`(() => {
    const B = bldById(${booth}); select({ kind: 'bld', obj: B }); renderSheet();
    const t0 = state.ticket, txt = $('sheet').textContent;
    document.querySelector('#sheet [data-action=price][data-d="5"]').click();
    return { style: B.style, up: state.ticket - t0, passes: /Season passes/.test(txt), weekend: /Weekends and holidays/.test(txt), theme: !!document.querySelector('#sheet [data-action=bldTheme]'), shown: $('sheet').textContent.includes(money(state.ticket)) };
  })()`);
  eq(card, { style: 'retro', up: 5, passes: true, weekend: true, theme: true, shown: true }, 'the booth card sets ticket prices and shows season passes');
  eq(await g.ev(`(() => { select({ kind: 'bld', obj: bldById(${machine}) }); renderSheet(); return !!document.querySelector('#sheet [data-action=pricePeak]'); })()`), true, 'the machine card has the weekend price too');

  // Kept through a save and reload, in its theme.
  await g.ev('saveNow()');
  await g.page.reload(); await g.reloaded(); await g.click('#startBtn');
  eq(await g.ev(`${JSON.stringify(ids)}.map((id) => { const B = bldById(id); return B && B.style + ':' + B.type; })`), ['retro:tbooth', 'retro:tmachine'], 'both kept their retro look after a reload');
}
