'use strict'
const timer=require('../计时与收卷/timer.cjs')
async function run(){
 const mode=process.argv[2]||'status'
 if(mode!=='next')return timer.main(mode)
 const s=timer.session()
 if(!s)return timer.main('status')
 const start=timer.update(s)
 if(start.done){console.log(start.text);return 0}
 const endAt=timer.nextAt(s)
 await timer.ensure(s)
 while(Date.now()<endAt&&!timer.frozen())await new Promise(r=>setTimeout(r,Math.max(10,Math.min(endAt-Date.now(),1000))))
 return timer.main('status')
}
run().then(r=>{process.exitCode=r||0}).catch(e=>{console.error(e.message);process.exitCode=1})
