'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const registry=path.join(os.tmpdir(),'cargo-sim-v131-'+(process.getuid?.()??'user'))
// No participant data, script names or paths are stored. Count advertised slots, not CPU load.
function peers(ownPid){
 try{
  const list=fs.readdirSync(registry)
  let batches=0,slots=0
  for(const file of list){
   const match=/^([1-9]\d{0,9})-([1-9]|1[0-6])\.run$/.exec(file)
   if(!match||+match[1]===ownPid)continue
   const name=path.join(registry,file)
   try{
    const st=fs.lstatSync(name)
    if(!st.isFile()||st.isSymbolicLink())continue
    try{process.kill(+match[1],0)}catch(e){
     if(e.code==='ESRCH')fs.unlinkSync(name)
     continue
    }
    if(Date.now()-st.mtimeMs>60000)continue
    batches++;slots+=+match[2]
   }catch{}
  }
  return {batches,slots}
 }catch{return null}
}
function register(jobs){
 const file=path.join(registry,process.pid+'-'+jobs+'.run')
 let active=false,timer,seen=false,fd
 const clear=()=>{
  if(!active)return
  active=false;clearInterval(timer)
  try{fs.closeSync(fd)}catch{}
  try{fs.unlinkSync(file)}catch{}
 }
 const scan=()=>{
  const p=peers(process.pid)
  if(p?.batches&&!seen){
   console.error('[并发提醒] 检测到另有 '+p.batches+' 批模拟，最多 '+p.slots+' 路，本批最多 '+jobs+' 路。建议错开两批 --jobs 4，资源争用可能触发每步 1000 ms 墙钟超时。')
   seen=true
  }
  if(!p?.batches)seen=false
  return p
 }
 try{
  fs.mkdirSync(registry,{recursive:true,mode:0o700})
  if(fs.lstatSync(registry).isSymbolicLink())throw Error()
  fd=fs.openSync(file,'wx',0o600)
  active=true;process.once('exit',clear)
  timer=setInterval(()=>{
   try{const t=new Date();fs.futimesSync(fd,t,t)}catch{}
   scan()
  },2000).unref()
  return {clear,start:scan()}
 }catch{
  clear()
  console.error('[并发提醒] 临时目录不可用，无法检测其他批次。请避免同时运行两批 --jobs 4。')
  return {clear,start:null}
 }
}
function timeoutText(detail){
 if(!detail)return ''
 const ms=k=>detail[k]==null?'未知':detail[k].toFixed(3)+' ms'
 const p=detail.peers
 return '超时诊断 · 预算 '+detail.budgetMs+' ms · 等待 '+ms('waitMs')+' · 计时回调延后 '+ms('timerLagMs')+
  ' · packetMs '+ms('packetMs')+' · IPC 写回调 '+ms('ipcWriteMs')+' · hostMs '+ms('hostMs')+' · otherMs '+ms('otherMs')+
  ' · 本批最多 '+detail.jobs+' 路 · 其他批次 '+(p?p.batches+' 批，最多 '+p.slots+' 路':'未知')+
  '。未收到完整回复，无法区分程序计算、通信与系统调度。'
}
function summarize(events,state){
 const missRuns=[],last=new Map(),missByPlayer={P1:0,P2:0}
 for(const e of events){
  if(e.type!=='miss')continue
  const id=e.playerId
  missByPlayer[id]=(missByPlayer[id]??0)+1
  const old=last.get(id)
  if(old&&old.endTick+1===e.tick){old.endTick=e.tick;old.count++}
  else{
   const row={playerId:id,startTick:e.tick,endTick:e.tick,count:1}
   last.set(id,row);missRuns.push(row)
  }
 }
 const remaining=state.items.filter(q=>q.type==='cargo'&&q.state!=='in'&&q.state!=='broken')
 return {remainingCargo:remaining.length,remainingCargoValue:remaining.reduce((sum,q)=>sum+q.value,0),
  missByPlayer,missRuns,missCount:missRuns.reduce((sum,q)=>sum+q.count,0)}
}
const labels={timeLimit:'时间到',shortTest:'短测到期',cargoSettled:'普通货物全部结算（含报废）',allDelivered:'普通货物全部装车',interrupted:'中断',accountingMismatch:'计分核对异常'}
function outcome(r){return (labels[r.stopReason]??r.stopReason)+' · 剩余普通货物 '+r.remainingCargo+' 件'}
function missText(r){
 const top=r.longestMissRuns.map(q=>q.playerId+' 第 '+q.startTick+'～'+q.endTick+' 步，共 '+q.count+' 次')
 return ['空抓 '+r.missCount+' 次（P1 '+r.missByPlayer.P1+'，P2 '+r.missByPlayer.P2+'），共 '+r.missRunCount+' 段。',...(top.length?['最长连续空抓（最多 5 段）',...top]:[])].join('\n\n')
}
module.exports={register,peers,timeoutText,summarize,outcome,missText}
