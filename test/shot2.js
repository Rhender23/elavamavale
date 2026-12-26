const{open}=require('./lib'),bot=require('./bot');(async()=>{const S='/tmp/';const phone=process.argv[2]==='phone';const{b,p}=phone?await open(390,844,{touch:1,dpr:2}):await open();await p.evaluate(bot);
await p.evaluate('(async()=>{LOOP.hold=true;await makeWorld(42,false);begin2=1;centre(true);enter();botRun(3,17.6);})()');
const T=(n)=>p.evaluate(`HOOK.event=()=>{G.ev=null};for(let i=0;i<${n||30};i++)tick(.05);refresh(true)`);let k=0;const shot=async n=>{await p.screenshot({path:S+(phone?'p':'d')+n+'.png'})};
await T();await shot('dusk');
await p.evaluate('botRun(3,22.5);CAM.tdist=48');await T();await shot('night');
await p.evaluate('{const e=G.e.find(e=>!e.home&&e.rise<=0);if(e){console.log(e.k);UI.target=e.id;CAM.tx=e.x;CAM.tz=e.z;CAM.tdist=22}}');await T(20);await shot('foe');
await p.evaluate('CAM.mode="top"');await T(40);await shot('top');
await p.evaluate('botRun(1,10);CAM.set("follow")');await T(60);await shot('follow');
await p.evaluate('CAM.mode="iso";centre();UI.panel="build"');await T(30);await shot('build');
await p.evaluate('G.rooms[0]={k:"bunks",dig:0};G.rooms[1]={k:"shrine",dig:0};G.rooms[2]={k:"larder",dig:9};G.alarm=true;for(const v of G.v)resetAI(v);for(let i=0;i<400;i++)step();select([],G.hall.id);UI.panel="bld"');await T(3);await shot('hall');
await p.evaluate('G.alarm=false;select([G.v[2].id]);UI.panel="who"');await T(3);await shot('who');
await p.evaluate('startBuild("farm");moveGhost(CAM.x+9,CAM.z+3)');await T(3);await shot('ghost');
await p.evaluate('stopBuild();UI.panel="guards";select(G.v.filter(v=>v.guard).map(v=>v.id))');await T(3);await shot('guards');
await p.evaluate('modal(`<h2>${EVENTS.knockB.title}</h2><p>${EVENTS.knockB.text}</p><button>${EVENTS.knockB.opts[0][0]}</button><button>Keep the door shut</button>`)');await shot('event');
console.log(p.errs.filter(e=>!/ReadPixels/.test(e)).slice(0,6));await b.close()})()
