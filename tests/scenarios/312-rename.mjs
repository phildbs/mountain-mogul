// Naming a resort (Phil, Dec 14: "make it easier to rename resorts"): a name box on the first mountain's card and above
// the mountain picker, a name box at the top of the menu, and one reminder the morning after an open day while the name
// is still one the game made up.
import {openGame,eq,assert} from '../harness.mjs';
export default async function({browser,url}) {
  const g=await openGame(browser,url,{render:true});
  // the first mountain: a name box on its card, with the dice
  eq(await g.ev(`[!!document.querySelector('#titleHero .newname-in'),slots.active]`),[true,null],'a name box on the first mountain’s card');
  const rolled=await g.ev(`(()=>{const a=document.querySelector('.newname-in').value;document.querySelector('[data-slot=newRoll]').click();return [a,document.querySelector('.newname-in').value];})()`);
  assert(rolled[0]&&rolled[1]&&rolled[0]!==rolled[1],`the dice suggests another name: ${rolled}`);
  await g.page.fill('#titleHero .newname-in','Powder Paradise');
  await g.click('#startBtn');await g.page.waitForFunction(()=>window.__dbg('state.started'));
  eq(await g.ev(`[state.resortName,activeSlot().name,$('resortName').textContent]`),['Powder Paradise','Powder Paradise','Powder Paradise'],'the resort starts with the typed name');
  // the menu: a name box at the top
  await g.ev(`select(null)`);await g.click('#badge');
  eq(await g.ev(`[$('menu').hidden,$('mRename').hidden,$('mRenameIn').value]`),[false,false,'Powder Paradise'],'the menu opens with the name in a box');
  await g.page.fill('#mRenameIn','Snow Haven');await g.page.press('#mRenameIn','Enter');
  eq(await g.ev(`[state.resortName,activeSlot().name,$('resortName').textContent,JSON.parse(localStorage.getItem(slotKey(slots.active))).clock.resortName]`),['Snow Haven','Snow Haven','Snow Haven','Snow Haven'],'Enter renames and saves');
  await g.click('#mRenameRoll');
  const r=await g.ev(`[state.resortName,activeSlot().name]`);assert(r[0]!=='Snow Haven'&&r[0]===r[1],`the dice renames: ${r}`);
  await g.ev(`closeMenu()`);
  // the reminder: only for a made-up name, after an open day, once
  await g.ev(`(()=>{state.resortName='Elk Basin';state.records=newRecords();state.records.totalVisitors=0;state.nudges=null;nameNudge();})()`);
  eq(await g.ev(`!!(state.nudges&&state.nudges.name)`),false,'no reminder before an open day');
  await g.ev(`(()=>{state.resortName='Powder Paradise';state.records.totalVisitors=120;nameNudge();})()`);
  eq(await g.ev(`!!(state.nudges&&state.nudges.name)`),false,'no reminder for a name of your own');
  await g.ev(`(()=>{state.resortName='Elk Basin';nameNudge();})()`);
  const t=await g.ev(`({on:!$('toast').hidden,txt:$('toast').textContent,b:!!$('toast').querySelector('button'),n:state.nudges.name})`);
  eq([t.on,t.b,t.n],[true,true,true],'the reminder shows once, with Rename');
  assert(/Elk Basin a name of its own/.test(t.txt),t.txt);
  await g.click('#toast button');
  eq(await g.ev(`[$('menu').hidden,document.activeElement.id]`),[false,'mRenameIn'],'Rename opens the menu on the name box');
  await g.ev(`closeMenu();$('toast').hidden=true;nameNudge()`);
  eq(await g.ev(`$('toast').hidden`),true,'and never again on this resort');
  // a new mountain from the picker: its own name box
  await g.ev(`showTitle()`);await g.ev(`openMine()`);await g.click('[data-slot=new]');
  assert(await g.ev(`!!document.querySelector('#titleSlots .pick-name .newname-in')`),'a name box above the mountain picker');
  await g.page.fill('#titleSlots .pick-name .newname-in','Ridge Runner');
  await g.ev(`renderSlots()`); // a re-render while typing keeps the name
  eq(await g.ev(`document.querySelector('#titleSlots .newname-in').value`),'Ridge Runner','typing survives a re-render');
  await g.click('[data-slot=pick][data-mt=juniper]:not([data-sandbox])');await g.page.waitForFunction(()=>window.__dbg('state.started'));
  eq(await g.ev(`[state.resortName,activeSlot().name]`),['Ridge Runner','Ridge Runner'],'the new mountain takes the typed name');
  eq(g.errors,[],'no errors');
  return 'named on the first card and the picker, renamed from the menu, one reminder for a made-up name';
}
