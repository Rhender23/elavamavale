const fs=require('fs'),vm=require('vm'),p=__dirname+'/../src/';
const src=['01_util','02_worldgen','03_defs','04_sim','04b_craft','04c_sites','04d_more','04e_heroes','04f_events','04g_rooms','04h_people','04i_lives'].map(f=>fs.readFileSync(p+f+'.js','utf8')).join('\n');
const mode=process.argv[2]||'bot',seeds=(process.argv[3]||'1,7,42').split(',').map(Number);
vm.runInThisContext(src+`
;globalThis.run=function(seed,mode,days){
  initWorld(genWorld(seed,512));newGame();const log=[];HOOK.say=(t,k)=>{if(mode==='v')console.log(dayNo()+':'+hour().toFixed(1),t)};HOOK.event=()=>{answer(EVENTS[G.ev].opts.length-1)};HOOK.over=(t,w)=>log.push((w?'WIN ':'LOSS ')+dayNo()+' '+t);
  const near=(k,R0)=>{const H=G.hall;for(let R=R0||6;R<40;R++)for(let a=0;a<20;a++){const x=Math.round(H.x+2+Math.cos(a/20*TAU+R)*R),z=Math.round(H.z+2+Math.sin(a/20*TAU+R)*R);if(canPlace(k,x,z,0).ok){return place(k,x,z,0)}}return{ok:false,why:'nowhere'}};
  const order=['quarry','cottage','lodge','lantern','lantern','cottage','chandler','lantern','watch','farm','lantern','tower','tower','watch','farm','mill','well','store','cottage','lantern','cottage','mine','smithy','tower','lantern','farm','cottage','market','tower','cottage','store','lantern','lantern','tower','cottage','watch','cottage','lantern','tower','cottage'];let oi=0;const snap=[];let worst=0;
  for(let i=0;G.t<days*DAY&&!(G.over&&!G.won);i++){const t=performance.now();step();worst=Math.max(worst,performance.now()-t);
   if(mode!=='idle'&&i%40===0){for(const b of G.b)if(ready(b))collect(b);const k=order[oi];if(k&&G.b.filter(b=>!b.done).length<3&&afford(BT[k].cost)){const r=near(k);if(r.ok)oi++;else if(r.why==='nowhere')oi++;}
    for(const b of G.b)if(b.done&&BT[b.k].job){const f=G.v.filter(v=>!v.guard&&!v.job).length;if(workersOf(b).length<BT[b.k].job&&f>1)assign(bestFor(b),b)}
    if(G.posts&&G.v.filter(v=>v.guard).length<Math.min(G.posts,G.v.length*.35)&&afford({gold:10}))train();
    if(G.e.filter(e=>!e.home).length>2&&!G.alarm&&isNight()){G.alarm=true}}
   if(dayNo()!==globalThis.ld)globalThis.ld=dayNo(),snap.push('d'+dayNo()+' pop'+G.v.length+'/'+G.beds+' g'+G.v.filter(v=>v.guard).length+' m'+Math.round(G.morale)+' '+RES.map(k=>k[0]+k[1]+Math.floor(G.res[k])).join(' ')+' b'+G.b.length+' lost'+G.stat.lost+' slain'+G.stat.slain+' goal'+G.goal);}
  return{log,snap,worst}}`);
for(const s of seeds){const t=Date.now(),r=run(s,mode,+process.argv[4]||11);console.log('--- seed',s,mode,(Date.now()-t)+'ms worst step',r.worst.toFixed(1)+'ms',r.log.join('|'));console.log(r.snap.join('\n'));}
