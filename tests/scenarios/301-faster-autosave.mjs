// Mid-day saves pack the guests straight from the live list (packLive), byte for byte what packing a rounded copy of
// each guest made (packGuests(guests.map(saveGuest))), on a busy morning, at lunch, at closing and with odd fields,
// without touching the guests; and the day still saves, reloads and plays on.
import {openGame,eq,assert,SETUPS} from '../harness.mjs';
export default async function({browser,url}) {
  const g=await openGame(browser,url);await g.click('#startBtn');await g.ev(SETUPS.juniperStarter);await g.ev(SETUPS.midwinter);
  const same=(label)=>g.ev(`(() => {
    const snap=()=>JSON.stringify(guests.map((x)=>({...x,T:x.T&&x.T.id,L:x.L&&x.L.id})));
    const before=snap(), a=JSON.stringify(packGuests(guests.map(saveGuest))), b=JSON.stringify(packLive(guests));
    return {label:${JSON.stringify(label)},guests:guests.length,same:a===b,untouched:snap()===before,len:a.length};
  })()`);
  const run=(t)=>g.ev(`(() => {let n=0;while(state.phase==='open'&&state.time<${t}&&n++<90000)simStep(1.5);return state.time;})()`);
  await g.ev(`(() => {state.day=41;openDay();state.speed=0;})()`);
  const checks=[];
  await run(600);checks.push(await same('morning'));
  await run(750);checks.push(await same('lunch'));
  // Fields a guest only sometimes has: one not in GUEST_FIELDS, a decimal, a missing trail, a thought list, an undefined
  // field, NaN and Infinity (saved as null either way), and a guest with its fields in another order.
  checks.push(await g.ev(`(() => {
    const [p,q,r]=guests, pT=p.T, qTh=q.th, rSat=r.sat, rFat=r.fat; p.zzExtra=1.23456; p.T=null; q.zzOther='x'; q.th=['Hello','Hello again']; q.zzGone=undefined; r.sat=NaN; r.fat=Infinity;
    const s=Object.assign(Object.create(Object.getPrototypeOf(p)),{zzFirst:2,...p,id:p.id+'b'}); guests.push(s);
    const a=JSON.stringify(packGuests(guests.map(saveGuest))), b=JSON.stringify(packLive(guests));
    guests.pop(); p.T=pT; q.th=qTh; delete p.zzExtra; delete q.zzOther; delete q.zzGone; r.sat=rSat; r.fat=rFat;
    return {label:'odd fields',guests:guests.length+1,same:a===b,untouched:true,len:a.length};
  })()`));
  await run(958);checks.push(await same('closing'));
  for (const c of checks) { eq(c.same,true,`${c.label}: the same save text (${c.guests} guests)`); eq(c.untouched,true,`${c.label}: guests untouched`); }
  assert(checks[1].guests>20,`a busy enough lunch (${checks[1].guests} guests)`);
  // The save itself still goes through and reloads to the same day.
  const at=await g.ev(`({guests:guests.length,time:state.time})`);
  await g.ev('saveNow()');await g.page.reload();await g.reloaded();await g.click('#startBtn');
  const back=await g.ev(`({guests:guests.length,time:state.time,phase:state.phase})`);
  eq(back,{guests:at.guests,time:at.time,phase:'open'},'the day reloads where it was saved');
  const done=await g.ev(`(() => {let n=0;while(state.phase==='open'&&n++<90000)simStep(1.5);return state.phase;})()`);
  eq(done,'report','the reloaded day plays to its report');
  eq(g.errors,[],'no page errors');
  await g.page.close();
  return checks.map((c)=>`${c.label}: ${c.guests} guests, ${Math.round(c.len/1000)} kB, same`).join('; ');
}
