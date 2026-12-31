// Exercise the game's network and route functions without graphics or a live database.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const fn=name=>{const a=src.indexOf('function '+name+'(');if(a<0)return '';return src.slice(a,src.indexOf('\n}',a)+2);};
const types=runInNewContext(src.slice(src.indexOf('const LIFT_TYPES ='),src.indexOf('const isVillage ='))+'\nLIFT_TYPES');
const noop=()=>{};
const world={lifts:[],trails:[],buildings:[],areas:[]};
const state={started:false,phase:'open',time:600};
const ctx={world,state,netGen:0,terrainRev:0,nightLightsOn:()=>false,lastCallGone:()=>false,// 4.81.1: mid-morning here, so never last call
 hubNear:new WeakMap(),hubNearGen:-1,startHubs:new WeakMap(),startHubsGen:-1,STATION_R:6,TRANSFER_R:22,PACE:4,SLOW:{speed:0.65},
 LIFT_TYPES:types,
 distXZ:(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),trueY:()=>0,inProperty:()=>true,lerp:(a,b,f)=>a+(b-a)*f,
 isVillage:()=>false,cabinLift:L=>!!L&&(L.type==='gondola'||L.type==='tram'),isTram:L=>!!L&&L.type==='tram',isBase:p=>p.z>50,TRAIL_WIDTHS:{medium:{hw:2}},trailHW:t=>2,sampleHW:()=>2,
 syncAreaLines:noop,syncLinks:noop,syncPaths:noop,condoHomes:noop,upRoutes:noop,rebuildPads:noop,surfaceIndex:noop,refreshTrailMesh:noop,refreshTrailMeshes:noop,rebuildGuns:noop,rebuildLights:noop,drawTrailMap:noop,layingOut:false,aimFlood:noop,faceTrail:noop,
 offers:()=>[],liftById:id=>world.lifts.find(L=>L.id===id),
 hrsMap:null,hrsShut:()=>false,hrsPass:()=>false,canSki:t=>t.open!==false,// 4.91: no opening hours set here
 canLoad:L=>L.open&&!L.windHold,runnable:t=>t.open!==false,lessonsOnly:L=>!!L.lessons,
 liftWait:L=>(L.queue.length+L.incoming)/10,liftMode:L=>L.mode||'normal',
 todayWx:()=>({hi:35}),trailFit:t=>t.fit,lotCount:()=>1,baseCount:()=>1,baseOf:()=>0,crossCost:()=>Infinity,crossSites:()=>({base:world.lifts.filter(L=>L.fromBase).map(L=>({L,z:0}))}),cars:[],stalls:[],
 baseLoading:()=>world.lifts.filter(L=>L.fromBase&&L.open&&!L.windHold).map(L=>({L,z:0})), // the base lifts loading this step (4.45.1)
};
const funcs=['trailBox','liftTransferMode','liftTrailMode','trailNear','dryEnd','connAt','flowSets','skiHomeSets','computeNetwork','vTrail','vRest','vEnd','vLoad','nearLoads','vLift','vBase','vBaseNow','hubFrom','startHub','hubStations','cacheHubs','refreshHubEdges','hubFlood','hubDistance','hubChoices','vHub','midParts','exitsV','vkOf','vLiftNow','noteOf','departSplit','hubBest'];
// Expressions shared with the game (the prior build has no ride-time helper).
// Since 4.81 the walk cost is kept per pair (liftTransferCostNow works it out); older builds have the expression alone.
const transfer=src.match(/^const liftTransferCost = .*;$/m)?.[0]||[/^const liftTransferCostNow = .*;$/m,/^let xferCosts = .*;$/m].map(re=>src.match(re)[0]).join('\n')+'\n'+fn('liftTransferCost');
const ride=src.match(/^const liftRideMinutes = .*;$/m)?.[0]||'';
const learn=src.match(/^const canRide = .*;$/m)?.[0]||'const canRide=(L)=>canLoad(L);'; // learners-only lifts (4.7)
const hubShared=['cellKey','isHub','hubAt','HUB_STEPS'].map(name=>src.match(new RegExp('^const '+name+' = .*;$','m'))[0]).join('\n');
// The look-ahead's notes on lifts and trails (Dec 5); an older build has none.
// 4.83.1: the box round each trail. 4.81: the depth floor, one base's notes, learning-line fit and the kept lift-top splits.
const notes=['lookGen','lookOf','VN','LOOK_FLOOR','vbG','learnFit','dsEpoch','trailBoxes','trailFar'].map(name=>src.match(new RegExp('^(let|const) '+name+' = .*$','m'))?.[0]||'').join('\n');
const api=runInNewContext(hubShared+'\n'+notes+'\n'+transfer+'\n'+ride+'\n'+learn+'\n'+funcs.map(fn).join('\n')+'\n({computeNetwork,vLift,vEnd'+(fn('liftTrailMode')?',liftTrailMode':'')+(ride?',liftRideMinutes':'')+'})',ctx);
const lift=(id,type,a,b,len)=>({id,type,a,b,upLen:len,open:true,windHold:false,queue:[],incoming:0,stats:{cap:1200},departing:[],transfers:[]});
const lower=lift(1,'double',{x:0,z:60},{x:0,z:0},60),upper=lift(2,'double',{x:10,z:0},{x:10,z:-30},30),express=lift(3,'hsq',{x:8,z:60},{x:15,z:-30},90);
const trail=(id,samples,fit)=>({id,samples,fit,width:'medium',open:true,an:{rating:1},branches:[]});
const summit=trail(10,[{x:13,z:-28},{x:18,z:20},{x:3,z:60}],6),mid=trail(11,[{x:2,z:2},{x:0,z:30},{x:-3,z:60}],1);
world.lifts.push(lower,upper,express);world.trails.push(summit,mid);api.computeNetwork();
const g={x:0,z:60,ab:2,pref:2,seen:{},seenLift:{1:true,2:true,3:true},explore:0,leaving:false,qh:0.7};
console.log('Shared summit access:',{canonical:summit.from.obj.id,upper:upper.departing.includes(summit),express:express.departing.includes(summit)});
assert(upper.departing.includes(summit)&&express.departing.includes(summit),'nearby summit lifts both serve the same trail entrance');
const values=()=>({direct:api.vLift(express,g,0,new Map()),transfer:api.vLift(lower,g,0,new Map())});
const initial=values();console.log('Uncongested routes:',initial);assert(initial.direct>initial.transfer,'faster direct summit route beats two slow lifts');
const oldRide=express.upLen;express.upLen*=2;
assert(api.vLift(express,g,0,new Map())<initial.direct,'longer ride lowers route value');express.upLen=oldRide;
const regular=api.liftRideMinutes(express);express.mode='slow';assert(api.liftRideMinutes(express)>regular,'slow operating plan increases ride estimate');express.mode='normal';
express.queue=Array(500).fill(null);const busy=values();assert(busy.transfer>busy.direct,'long express queue can make the transfer route better');express.queue=[];
// Returning to the base must compare base lifts even if a trail endpoint names the old lift.
const viaOld=api.vEnd(summit,g,0,new Map()),viaBase=api.vEnd({...summit,to:{kind:'base'}},g,0,new Map());
assert.equal(viaOld,viaBase,'base endpoint does not force the originally linked lift');
upper.open=false;lower.open=false;api.computeNetwork();assert(summit.reachable&&express.returns,'shared trail remains reachable through direct lift');
const oldTop=express.b;express.b={x:30,z:-30};api.computeNetwork();assert(!express.departing.includes(summit),'distant summit cannot borrow a trail');express.b=oldTop;
// A steep uphill connection is not added merely because two trailheads look close on a map.
ctx.trueY=(x,z)=>x>14&&z<0?-10:0;api.computeNetwork();assert(!express.departing.includes(summit),'unsafe uphill summit connection is excluded');ctx.trueY=()=>0;
world.lifts.reverse();api.computeNetwork();assert(upper.departing.includes(summit)&&express.departing.includes(summit),'shared summit access does not depend on construction order');
// Two lifts loading side by side up the mountain (Jump Mountain, Dec 10): a trail ends at the nearest bottom station, not the
// lift built first, and reaching one reaches the other.
world.lifts.reverse();
const hidden=lift(4,'six',{x:-40,z:20},{x:-40,z:-20},40),pinnacle=lift(5,'six',{x:-35,z:20},{x:-35,z:-25},45);
const feed=trail(12,[{x:-2,z:2},{x:-20,z:12},{x:-35.2,z:19.6}],2);
world.lifts.push(hidden,pinnacle);world.trails.push(feed);api.computeNetwork();
assert.equal(feed.to.obj,pinnacle,'a trail ends at the nearest bottom station, not the first lift built');
assert(pinnacle.reachable&&hidden.reachable&&pinnacle.beside.includes(hidden),'a lift loading beside a reached one is reachable too');
// A run down to them is worth the better of the two, not only the one it ends at (Cedar Crest, Dec 31).
{const h=trail(13,[{x:-44,z:-18},{x:-46,z:0},{x:-41,z:20}],2);world.trails.push(h);api.computeNetwork();
 const v=()=>api.vEnd(feed,g,0,new Map()),both=v();hidden.open=false;const alone=v();hidden.open=true;world.trails.pop();
 assert(both>alone+1,`a trail's end counts the lift beside its own (${both} with it, ${alone} without)`);}
world.lifts.splice(-2);world.trails.pop();api.computeNetwork();
console.log('PASS shared summit entrances, ride time, congestion, operating speed, base reconsideration, reachability and geometry limits');
