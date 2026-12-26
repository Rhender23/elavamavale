const{open}=require('./lib');(async()=>{const{b,p}=await open();
console.log(await p.evaluate('UI.err'),await p.evaluate('[UI.font,R&&R.w,R&&R.h,genWorldAsync.worker]'));
await p.evaluate('LOOP.hold=true');const S=process.env.S||'/tmp/s';
await p.evaluate('for(let i=0;i<40;i++)tick(.05)');await p.screenshot({path:S+'1.png'});
await p.evaluate('(async()=>{await begin();centre(true);LOOP.hold=true;for(let i=0;i<40;i++)tick(.05)})()');await p.waitForTimeout(300);await p.screenshot({path:S+'2.png'});
console.log(p.errs.slice(0,6));await b.close()})()
