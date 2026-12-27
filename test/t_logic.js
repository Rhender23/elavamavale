// rules: placement, storage, depletion, pathfinding, save/load, taken/rescue, bell, win/lose
const{open}=require('./lib'),bot=require('./bot');(async()=>{const{b,p}=await open(640,360);await p.evaluate(bot);
const r=await p.evaluate(`(async()=>{LOOP.hold=true;const out=[],ok=(n,c,x='')=>out.push((c?'PASS ':'FAIL ')+n+(x!==''?' ['+x+']':''));HOOK.event=()=>{G.ev=null};
await makeWorld(42,false);enter();const H=G.hall;G.auto=false;const runS=s=>{for(let i=0;i<s/DT;i++)step()};
ok('worldgen ran in a worker',genWorldAsync.worker===true);
ok('512x512 grid, twice as wide and long',W.occ.length===262144);
const n0=G.b.length,res0=JSON.stringify(G.res);
ok('reject overlap',!place('cottage',H.x+1,H.z+1,0).ok&&G.b.length===n0);
let water=-1;for(let c=0;c<NN;c++)if(hCell(c)<-1&&c%N>20&&c%N<230&&(c/N|0)>20&&(c/N|0)<230){water=c;break}
ok('reject water',place('cottage',water%N,water/N|0).why==='Cannot build on water');
let st=-1;for(let z=20;z<230&&st<0;z++)for(let x=20;x<230;x++){const q=canPlace('cottage',x,z);if(q.why==='Too steep'){st=1;break}}
ok('reject slope',st===1);ok('reject map edge',!canPlace('cottage',0,0).ok&&!canPlace('cottage',N-2,N-2).ok&&!canPlace('cottage',NaN,3).ok);
ok('reject haunted ground',!canPlace('cottage',G.barrows[0].x+4|0,G.barrows[0].z|0).ok);
ok('mine needs ore',canPlace('mine',H.x-12,H.z-2).ok===false);
ok('rejections cost nothing',JSON.stringify(G.res)===res0);
const free=(k,r=0)=>{const H=G.hall;for(let R=7;R<50;R++)for(let a=0;a<24;a++){const x=Math.round(H.x+2+Math.cos(a/24*TAU)*R),z=Math.round(H.z+2+Math.sin(a/24*TAU)*R);if(canPlace(k,x,z,r).ok)return[x,z]}};
G.res.wood=0;let f=free('cottage'),q=place('cottage',f[0],f[1]);ok('reject when resources run out',!q.ok&&/Need/.test(q.why),q.why);
G.res.wood=100;q=place('cottage',f[0],f[1]);ok('placement charges cost',q.ok&&G.res.wood===80);const bb=q.b;ok('starts as a site, not finished',!bb.done&&bb.prog===0);let mid=false;for(let i=0;i<120/DT&&!bb.done;i++){step();if(bb.prog>.2&&bb.prog<.8)mid=true}ok('site, scaffold, finished',bb.done&&mid);
// every villager path is walkable and avoids buildings
let bad=0,cnt=0;for(let i=0;i<40;i++){const v=pick(G.v),c=cellOf(H.x+rnd(-30,30),H.z+rnd(-30,30));if(!W.pass[c])continue;const s=doorCell(H),pp=findPath(s[0],s[1],{c});if(!pp)continue;cnt++;for(let k=1;k<pp.length;k++){const a=pp[k-1],d=pp[k];if(!W.pass[d])bad++;const dx=Math.abs(a%N-d%N),dz=Math.abs((a/N|0)-(d/N|0));if(dx>1||dz>1)bad++;if(dx&&dz&&(!W.pass[(a/N|0)*N+d%N]||!W.pass[(d/N|0)*N+a%N]))bad++;}}
ok('paths avoid obstacles and corners',bad===0&&cnt>10,cnt+' paths');
// ring a villager in with walls, then open a gate
{let o=null;for(let R=14;R<40&&!o;R++)for(let a=0;a<30&&!o;a++){const x=Math.round(H.x+Math.cos(a/30*TAU)*R),z=Math.round(H.z+Math.sin(a/30*TAU)*R);let g=true;for(let i=0;i<5;i++)for(let j=0;j<5;j++)if(!canPlace('wall',x+i,z+j).ok||W.nodeAt[(z+j)*N+x+i]>=0)g=false;if(g&&findPath(x+2.5,z+2.5,{b:H.id}))o=[x,z]}
const w=[];for(let i=0;i<5;i++)for(let j=0;j<5;j++)if(i%4===0||j%4===0)w.push(addB('wall',o[0]+i,o[1]+j,0,true));const c=[o[0]+2.5,o[1]+2.5];ok('sealed walls block paths',findPath(c[0],c[1],{b:H.id})===null);const g0=G.bm.get(W.occ[(o[1])*N+o[0]+2]);removeB(g0);addB('gate',o[0]+2,o[1],0,true);const pp=findPath(c[0],c[1],{b:H.id});ok('gate opens the route for folk',!!pp&&pp.includes(o[1]*N+o[0]+2));for(const b of [...G.b])if(b.k==='wall'||b.k==='gate')removeB(b);}
{const a=findPath(H.x+2.5,H.z+5.5,{c:cellOf(H.x+2,H.z+20)});ok('roads cost less',W.pass[W.road.indexOf(1)]===6&&W.pass[W.road.indexOf(1)]<10)}
// storage limit
G.res.wood=G.cap.wood;const L=G.b.find(b=>b.k==='lodge');L.out.wood=12;const cw=G.cap.wood;let over=0,full=false;for(let i=0;i<30/DT;i++){step();if(G.res.wood>G.cap.wood+.01)over++;if(L.st==='full')full=true;if(i%20===0){G.res.wood=G.cap.wood}}ok('storage limit is never passed',over===0);ok('full storage blocks the woodcutter and shows it',full&&total(L.out)<=OUTCAP+BT.lodge.job*5,total(L.out));
G.res.wood=20;const lv=total(L.out);runS(40);ok('work resumes once there is room',L.st!=='full'&&G.res.wood>20,G.res.wood|0);
// depletion
const qf=free('quarry');G.res.wood=200;const qb=addB('quarry',qf[0],qf[1],0,true);recount();for(let i=0;i<W.nn;i++)if(nk(i)===4&&hyp(nx(i)-qb.x,nz(i)-qb.z)<22)killNode(i,true);assign(bestFor(qb)||(()=>{const v=G.v.find(v=>v.job);assign(v,null);return v})(),qb);G.t=DAY+5;for(const v of G.v)v.hunger=0;const s0=G.res.stone+(qb.out.stone||0);runS(60);ok('a quarry without boulders digs underground, slowly',qb.st==='ok'&&G.res.stone+(qb.out.stone||0)>s0,qb.st);
G.res.food=0;for(const v of G.v)v.hunger=80;runS(20);ok('empty larder does not crash or go negative',G.res.food>=0);G.res.food=80;runS(20);
// demolition returns half, frees land
{const w=G.res.wood=50;const s=G.b.find(b=>b.k==='cottage');const o=s.id;raze(s.x,s.z);ok('demolish refunds half',G.res.wood===60);ok('demolish frees land and homes',!W.occ.includes(o)&&G.v.every(v=>v.home!==o&&v.inside!==o))}ok('the hall cannot be demolished',(raze(H.x,H.z),G.b.includes(H)));
// bridge
{let c=-1;for(let i=0;i<NN;i++)if(hCell(i)<-1.2&&i%N>30&&i%N<220){c=i;break}const p0=W.pass[c];place('road',c%N,c/N|0);ok('road over water becomes a bridge',p0===0&&W.road[c]===2&&W.pass[c]>0)}
// save / load round trip
botRun(2);const s1=serialize(),snap=()=>JSON.stringify([G.b.map(b=>[b.id,b.k,b.x,b.z,b.done,+b.hp.toFixed(3)]),G.v.map(v=>[v.id,v.n,v.job,v.home,v.s,v.lv,v.guard]),G.res,G.goal,+G.t.toFixed(4),G.rooms,G.taken,[...W.pass].reduce((a,x,i)=>(a*31+x*(i+1))%1e9,7),[...W.road].reduce((a,x)=>a+x,0),W.amt.reduce((a,x,i)=>(a*31+x*(i+1))%1e9,7),[...W.H].reduce((a,x)=>a+x,0).toFixed(0)]);const a1=snap();const kb=(s1.length/1024)|0;save();ok('save written to localStorage',localStorage.getItem(SAVEKEY)===serialize());await loadSaved();const a2=snap();ok('save and load give the same village',a1===a2,kb+' KB');if(a1!==a2){for(let i=0;i<a1.length;i++)if(a1[i]!==a2[i]){out.push('  diff '+a1.slice(i-60,i+60)+' <> '+a2.slice(i-60,i+60));break}}
runS(60);ok('loaded village keeps running',!G.over&&G.v.length>0);localStorage.setItem(SAVEKEY,'{broken');UI.busy=false;await loadSaved();ok('a damaged save is handled',!UI.busy&&!!G);
// bell, guards, taken and rescue
await makeWorld(7,false);enter();G.b.length&&0;G.res.wood=G.res.stone=G.res.gold=500;const wf=(()=>{const H=G.hall;for(let R=7;R<50;R++)for(let a=0;a<24;a++){const x=Math.round(H.x+2+Math.cos(a/24*TAU)*R),z=Math.round(H.z+2+Math.sin(a/24*TAU)*R);if(canPlace('watch',x,z).ok)return[x,z]}})();addB('watch',wf[0],wf[1],0,true);recount();const t1=train(),t2=train(),t3=train(),t4=train();ok('guards train',t1.ok&&t4.ok&&G.v.filter(v=>v.guard).length===4);
G.alarm=true;for(const v of G.v)if(!v.guard)resetAI(v);runS(25);ok('bell brings everyone inside',G.v.filter(v=>!v.guard).every(v=>v.inside));G.alarm=false;runS(3);
const gu=G.v.filter(v=>v.guard);order(gu,'move',G.hall.x+2,G.hall.z+12);runS(14);ok('guards obey a move order',gu.every(v=>hyp(v.x-G.hall.x-2,v.z-G.hall.z-12)<5));
const vic=G.v.find(v=>!v.guard),B=G.barrows[0];takeV(vic);const at=G.taken[0].at;const Bt=G.barrows.find(b=>b.id===at);ok('a fallen villager is taken, not deleted',G.taken.length===1&&!G.v.includes(vic));for(const v of gu){v.x=v.px=Bt.x+rnd(-1,1);v.z=v.pz=Bt.z+5;v.hp=400;resetAI(v)}Bt.hp=60;order(gu,'attack',Bt.x,Bt.z,Bt.id);runS(30);ok('breaking a barrow frees them',Bt.hp<=0&&G.v.some(v=>v.n===vic.n)&&G.taken.length===0);
let won='';const ho=HOOK.over;HOOK.over=()=>{won='loss'};for(const b of G.barrows)if(b.hp>0)breakBarrow(b);{const t=G.t;runS(2);ok('breaking all barrows does not end the game',!won&&!G.over&&G.t>t);planNight();ok('and nights still come',G.spawn.length>0);const n0=G.barrows[0].need;G.t+=DAY*7;refill();ok('broken barrows fill again, by luck',G.barrows.every(b=>b.hp>0)&&G.barrows.every(b=>b.need>=2&&b.rich))}destroyB(G.hall);ok('losing the hall ends the game',won==='loss'&&!!G.over);HOOK.over=ho;
// every event option
await makeWorld(9,false);enter();let ev=0;for(const k in EVENTS)EVENTS[k].opts.forEach((o,i)=>{for(const r of RES)G.res[r]=50;G.ev=k;const r=answer(i);if(typeof r==='string'&&r)ev++;runS(1)});ok('all event choices resolve',ev===Object.values(EVENTS).reduce((a,e)=>a+e.opts.length,0),ev);
for(let i=0;i<12;i++){G.rooms[i]=null}for(const r of RES)G.res[r]=900;ok('cannot dig deep first',!dig(4,'bunks').ok);let k=0;for(const n in ROOMS){for(const r of RES)G.res[r]=900;if(dig(k,n).ok)k++;}for(let i=0;i<6;i++)runS(5);ok('undercroft rooms dig out',G.rooms.filter(r=>r&&!r.dig).length>=3);
{await makeWorld(5,false);enter();G.auto=true;const f=free('quarry');G.res.wood=90;const b=place('quarry',f[0],f[1]).b;const r0=W.roads.size;for(let i=0;i<90/DT&&!b.done;i++)step();step();ok('new building staffs itself',workersOf(b).length>0);const d=doorCell(b);ok('and lays its own path',W.roads.size>r0&&W.road[cellOf(d[0],d[1])]>0)}
{const o=genWorld(42,256);initWorld(o);G=null;newGame(true);G.goal=5;G.v2=0;delete G.v2;addB('bakery',G.hall.x+9,G.hall.z+9,0,true);G.res.flour=9;const s=JSON.parse(serialize());delete s.size;localStorage.setItem(SAVEKEY,JSON.stringify(s));await loadSaved();ok('version 1 saves load on their own map',N===256&&G.goal===6&&!G.b.some(b=>b.k==='bakery')&&G.res.flour===0);runS(20);tick(.05);modal(null);await makeWorld(3,false);ok('and new vales are big again',N===512)}
return out})()`);
console.log(r.join('\n'));const e=p.errs.filter(e=>!/ReadPixels/.test(e));console.log('page errors:',e.length,e.slice(0,4));await b.close()})()
