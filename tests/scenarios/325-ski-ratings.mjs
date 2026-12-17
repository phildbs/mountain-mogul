// Trail signs (Plattiiii and Maple Mountain, Dec 17): Settings › Trail signs steps from North American (green circle,
// blue square, black diamond, double black) to the Alps (blue, red, black, two black discs) to France and Nordic
// (green, blue, red, black). Only the look changes: ratings, signs and saves
// stay the same, bike trails keep the North American signs, and the choice is this device's, like units.
import { openGame, eq, assert, SETUPS } from '../harness.mjs';
export default async function ({ browser, url }) {
  for (const width of [1280, 390]) {
    const g = await openGame(browser, url, { width, height: 700 });
    const until = async (expr, msg) => { for (let i = 0; i < 60; i++) { if (await g.ev(expr)) return; await g.wait(100); } throw new Error('timed out: ' + msg); };
    await g.click('#startBtn'); await g.wait(300);
    await g.ev(SETUPS.juniperStarter); await g.ev(SETUPS.midwinter);
    await g.ev(`state.welcomed=true; $('hint').hidden=true; todayWx(); realTrails()[0].sign=2; computeNetwork(); select({kind:'trail',obj:realTrails()[0]}); labelsDirty=true;
      window.__before=JSON.stringify({world:serializeWorld(),cash:state.cash,ops:opsState(),snow:Array.from(NS)});
      window.__col=(t)=>Array.from(t.mesh.geometry.attributes.color.array).join();`);
    eq(await g.ev('units.signs'), 'na', 'North American signs by default');
    const grades = () => g.ev(`[0.25,0.2501,0.4,0.4001,0.6,0.6001,0.9].map(ratingFor)`);
    const gr0 = await grades();
    eq(gr0, [0, 1, 1, 2, 2, 3, 3], 'rating boundaries');
    assert((await g.ev(`ratingSymbol(0)`)).includes('#2c9a55') && (await g.ev(`ratingSymbol(1)`)).includes('<rect'), 'green circle and blue square');
    const na = await g.ev(`({ sheet: $('sheet').innerHTML, edge: __col(realTrails()[0]), edge2: __col(realTrails()[1]), sign1: trailSign(realTrails()[1]) })`);
    await until(`(realTrails()[0].labelEl._src || '').includes('rotate(45')`, 'the label shows a black diamond');
    // switch it on from the Settings card, paused, with a trail panel open
    await g.page.locator('#badge').click(); await g.page.locator('#mSet').click();
    await g.page.locator('#mSigns').click();
    eq(await g.ev(`[units.signs, $('mSigns').getAttribute('aria-label'), $('mSignsV').textContent]`), ['alps', 'Trail signs: Alps', 'Alps'], 'the button shows the choice');
    eq(await g.ev(`[0,1,2,3].map(signWord)`), ['blue', 'red', 'black', 'double black'], 'European sign words');
    eq(await grades(), gr0, 'ratings are measured the same way');
    const eu = await g.ev(`({ sheet: $('sheet').innerHTML, edge: __col(realTrails()[0]), edge2: __col(realTrails()[1]), map: TMAP.sig || '' })`);
    assert(eu.sheet !== na.sheet && eu.sheet.includes('#1a1e26') && eu.sheet.includes('<circle') && !eu.sheet.includes('rotate(45'), 'the open panel shows the black disc at once');
    assert(eu.sheet.includes('aria-label="More difficult (red)"') && eu.sheet.includes('aria-label="Experts only (double black)"'), 'sign buttons name the sign and the difficulty');
    assert(eu.edge === na.edge && eu.edge2 !== na.edge2 && na.sign1 < 2, 'black edges stay black, others change colour');
    await until(`realTrails()[0].labelEl._src.includes('<circle') && !realTrails()[0].labelEl._src.includes('rotate(45')`, 'the map label switches to a disc');
    if (eu.map) assert(eu.map.endsWith('|alps'), 'the trail map board repaints');
    eq(await g.ev(`window.__before===JSON.stringify({world:serializeWorld(),cash:state.cash,ops:opsState(),snow:Array.from(NS)})`), true, 'switching changes nothing about the resort');
    eq(await g.ev(`[realTrails()[0].sign, trailTrue(realTrails()[0]) === realTrails()[0].an.rating]`), [2, true], 'the posted sign and the real terrain are kept');
    // bike trails, goals, school and the steepness map
    assert((await g.ev(`ratingSymbol(0, 14, true)`)).includes('#2c9a55'), 'bike trails keep the green circle');
    const how = await g.ev(`GOALS.juniper.find((G) => G.id === 'mix').how`);
    eq(how, 'Have blue, red and black trails all open on the same day.', 'goals use the chosen signs');
    eq(await g.ev(`CLASS_LV[4].who`), 'intermediates, red to black', 'private lesson levels use the chosen signs');
    await g.ev(`setMapView('slope')`);
    eq(await g.ev(`[diffCol(0) === COL.blue, $('lgSlope').querySelectorAll('circle').length, $('lgSteep').style.background !== 'rgb(184, 64, 47)']`), [true, 5, true], 'the steepness map: blue easiest, discs in the legend, too steep no longer red');
    await g.ev(`setMapView(false)`);
    // France and Nordic: four colours, one disc each
    await g.ev(`closeMenu()`); await g.page.locator('#badge').click(); await g.page.locator('#mSet').click();
    await g.page.locator('#mSigns').click();
    eq(await g.ev(`[units.signs, $('mSignsV').textContent, [0,1,2,3].map(signWord)]`), ['fr', 'France and Nordic', ['green', 'blue', 'red', 'black']], 'France and Nordic words');
    eq(await grades(), gr0, 'ratings still measured the same way');
    const fr = await g.ev(`({ edge: __col(realTrails()[0]), s2: ratingSymbol(2), s3: ratingSymbol(3), how: GOALS.juniper.find((G) => G.id === 'mix').how, raven: GOALS.raven.find((G) => G.id === 'experts').how, who: [CLASS_LV[4].who, CLASS_LV[5].who], green: diffCol(0) === COL.green, sheet: $('sheet').innerHTML })`);
    assert(fr.edge !== eu.edge, 'the red-signed trail gets red edges');
    assert(fr.s2.includes('#cf3732') && fr.s3.includes('<circle') && (fr.s3.match(/<circle/g) || []).length === 1, 'red disc, and one black disc for Experts only');
    eq([fr.how, fr.raven], ['Have green, blue and red or black trails all open on the same day.', 'Have three red or black trails open on the same day.'], 'goals read naturally');
    eq(fr.who, ['intermediates, blue to red', 'advanced and experts, red to black'], 'private lessons');
    assert(fr.green && fr.sheet.includes('aria-label="Experts only (black)"'), 'steepness map and sign buttons');
    eq(await g.ev(`window.__before===JSON.stringify({world:serializeWorld(),cash:state.cash,ops:opsState(),snow:Array.from(NS)})`), true, 'still nothing changed about the resort');
    await g.ev(`setUnits('signs', 'alps')`);
    // choosing the expert sign still saves 3
    await g.ev(`closeMenu(); select({kind:'trail',obj:realTrails()[0]})`);
    await g.page.locator('#sheet [data-action=sign][data-v="3"]').click();
    eq(await g.ev(`realTrails()[0].sign`), 3, 'the two black discs save as Experts only');
    await g.ev(`realTrails()[0].sign=2; labelsDirty=true; renderSheet();`);
    // the setting fits in the menu
    await g.page.locator('#badge').click(); await g.page.locator('#mSet').click();
    const fit = await g.ev(`(() => { const b=$('mSigns').getBoundingClientRect(), v=$('mSignsV').getBoundingClientRect(); return b.right<=innerWidth && v.right<=b.right+1 && v.height<30; })()`);
    assert(fit, `the Trail signs row fits at ${width}px`);
    // edges off: nothing rebuilt, and they stay off
    await g.ev(`setTrailEdges(false)`);
    const off = await g.ev(`__col(realTrails()[0])`);
    await g.page.locator('#mSigns').click();
    eq(await g.ev(`[units.signs, trailEdges, __col(realTrails()[0]) === ${JSON.stringify(off)}]`), ['fr', false, true], 'edges stay off');
    await g.ev(`setUnits('signs', 'alps'); setTrailEdges(true)`);
    eq(await g.ev(`__col(realTrails()[1])`), eu.edge2, 'edges come back in the chosen colours');
    // a device preference, kept apart from units and money
    await g.page.locator('#mUnits').click();
    await g.ev('saveNow()'); await g.page.reload(); await g.reloaded();
    eq(await g.ev('units'), { metric: true, celsius: false, clock24: false, euro: false, signs: 'alps' }, 'the choice survives reload, apart from the other settings');
    assert(!/euSigns|"signs"/.test(JSON.stringify(await g.ev('saveData(false)'))), 'not part of the resort');
    await until(`(realTrails()[0].labelEl._src || '').includes('<circle')`, 'labels use discs after reload');
    await g.ev(`localStorage.setItem('mm.units', JSON.stringify({euSigns: true}))`); await g.page.reload(); await g.reloaded();
    eq(await g.ev('units.signs'), 'alps', '4.72’s European switch carries over as the Alps');
    await g.ev(`localStorage.setItem('mm.units', JSON.stringify({euSigns: 'yes', signs: 'mars'}))`); await g.page.reload(); await g.reloaded();
    eq(await g.ev('units.signs'), 'na', 'anything else is North American');
    const blocked = await g.ev(`(() => { const old=Storage.prototype.setItem; try { Storage.prototype.setItem=()=>{throw Error('blocked')}; setUnits('signs', 'fr'); return signWord(2); } finally { Storage.prototype.setItem=old; } })()`);
    eq(blocked, 'red', 'works for the session when storage is blocked');
    eq(g.errors, [], 'no page errors');
    await g.page.close();
  }
}
