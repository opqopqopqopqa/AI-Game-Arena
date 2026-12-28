'use strict'
const fs=require('node:fs'),path=require('node:path')
const {annotate}=require('./reporting.cjs')
const {csv}=require('../input.cjs')

// Both entry points expose facts only after an engine step has completed.
function advance(g,map,moves){
 const f=g.advance(moves)
 annotate(f.events,map,f.state)
 return {...f,state:{...f.state,gameEvents:f.events}}
}
function groupLoops(stats){
 const raw=stats.anomalies,groups=[],last=new Map()
 for(const [index,a] of raw.entries()){
  const loop=a.type==='LOCAL_LOOP'||a.type==='INPUT_LOOP'
  if(!loop){groups.push(a);continue}
  const key=a.type+':'+a.playerId,old=last.get(key)
  const p=a.evidence.from,q=old?.evidence.from
  if(old&&a.startTick<old.endTick&&Math.abs(p.y-q.y)<=1&&Math.hypot(p.x-q.x,p.z-q.z)<=2){
   old.rawLines.push(index+1)
   old.count++
   if(a.endTick>=old.endTick){
    old.endTick=a.endTick;old.endReason=a.endReason
    old.durationSec=(old.endTick-old.startTick)/60
   }
  }else{
   const row={...a,count:1,rawLines:[index+1]}
   groups.push(row);last.set(key,row)
  }
 }
 const counts={}
 for(const r of groups)counts[r.type]=(counts[r.type]||0)+1
 stats.rawAnomalyCounts=stats.anomalyCounts
 stats.anomalies=groups;stats.anomalyCounts=counts
 return raw
}
const num=x=>+x.toFixed(3)
function timings(samples){
 const ok=samples.filter(x=>x.ok),sorted=ok.slice().sort((a,b)=>a.totalMs-b.totalMs)
 const pick=p=>sorted.length?num(sorted[Math.ceil(p*sorted.length)-1].totalMs):null
 const avg=k=>ok.length?num(ok.reduce((s,x)=>s+x[k],0)/ok.length):null
 const clean=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='number'?num(v):v]))
 return {attempts:samples.length,completed:ok.length,avgMs:avg('totalMs'),maxMs:pick(1),p95Ms:pick(.95),p99Ms:pick(.99),
  avgHostMs:avg('hostMs'),avgPacketMs:avg('packetMs'),avgOtherMs:avg('otherMs'),
  slowest:sorted.slice(-10).reverse().map(clean),recent:samples.slice(-10).map(clean)}
}
function atomic(file,text){
 const tmp=file+'.'+process.pid+'.tmp'
 fs.writeFileSync(tmp,text)
 try{fs.renameSync(tmp,file)}finally{try{fs.unlinkSync(tmp)}catch{}}
}
// The manifest is the commit point. Readers ignore any uncommitted suffix.
function journal(o,rows,events){
 const dir=path.join(o.dir,'partial'),file=name=>path.join(dir,name)
 let step=0,count=0,last=0,ib=0,eb=0
 const progress=file('progress.json')
 fs.mkdirSync(dir)
 function flush(state,sha256){
  const t=performance.now()
  if(step&&rows.length-step<300&&t-last<2000)return 0
  const inputs=csv(rows.slice(step),step,true)
  const index=step?inputs.indexOf('\n')+1:0
  const block=Buffer.from(inputs.slice(index))
  const ev=Buffer.from(events.slice(count).map(e=>JSON.stringify(e)+'\n').join(''))
  fs.appendFileSync(file('inputs.csv'),block)
  fs.appendFileSync(file('events.jsonl'),ev)
  ib+=block.length;eb+=ev.length
  const info={tool:'1.5.1',status:'checkpoint',seed:o.seed,level:o.level,mode:o.mode,sha256,
   ticks:rows.length,requestedTicks:o.ticks,gameSec:num(rows.length/60),score:state.score,loss:state.loss,
   delivered:state.delivered,broken:state.broken,events:events.length,inputBytes:ib,eventBytes:eb,updated:new Date().toISOString()}
  try{atomic(progress,JSON.stringify(info)+'\n')}catch(e){
   if(!['EPERM','EBUSY','EACCES'].includes(e.code))throw e
   if(process.connected)process.send({kind:'warning',text:'检查点暂时无法更新 '+e.code+' '+o.rel})
  }
  step=rows.length;count=events.length;last=t
  return performance.now()-t
 }
 function clear(){
  // Only remove our three files, after successfully publishing the final report.
  try{for(const n of ['progress.json','inputs.csv','events.jsonl'])if(fs.existsSync(file(n)))fs.unlinkSync(file(n))
   fs.rmdirSync(dir)
  }catch{} // a viewer can keep files open on Windows
 }
 return {flush,clear,due:()=>!step||rows.length+1-step>=300||performance.now()-last>=1990}
}
function replayText(o,parseText){
 const src=o.src,meta=path.join(path.dirname(src),'progress.json')
 if(path.basename(src)!=='inputs.csv'||path.basename(path.dirname(src))!=='partial'||!fs.existsSync(meta))return null
 const p=JSON.parse(fs.readFileSync(meta,'utf8'))
 if(p.status!=='checkpoint'||p.level!==o.level||p.seed!==o.seed||p.ticks<o.ticks||!Number.isSafeInteger(p.inputBytes)||p.inputBytes<1)
  throw Error('检查点与关卡、种子或步数不符。请使用 --ticks 指定不超过 progress.json 中 ticks 的步数')
 const bytes=fs.readFileSync(src)
 if(bytes.length<p.inputBytes)throw Error('检查点输入不完整')
 const data=bytes.subarray(0,p.inputBytes),moves=parseText(data.toString('utf8'),o.ticks)
 if(moves.length!==p.ticks)throw Error('检查点输入步数不符')
 return {data,moves}
}
module.exports={advance,groupLoops,timings,journal,replayText,atomic,num}
