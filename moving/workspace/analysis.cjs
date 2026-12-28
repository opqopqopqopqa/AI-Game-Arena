'use strict'
const {Mechanics}=require('./internal/mechanics.cjs')
const names={LONG_BLOCK:'持续受阻',REPEATED_BLOCK:'同一区域重复受阻',LOCAL_LOOP:'局部往返',INPUT_LOOP:'重复反向输入',REGRAB:'重复抓放',IDLE:'可控无输入',TEAM_BLOCK:'队友阻挡',SCORE_GAP:'全队无得分'}
const limits=Object.freeze({version:'1.1',teamGrace:5,hz:60,long:300,repeatWindow:1200,repeatMin:3,repeatRadius:1.5,repeatHeight:1,loopWindow:600,activeMin:480,moveMin:.1,travel:6,radius:2,net:.75,height:.3,reversals:8,dot:-.8,inputNet:.5,grabWindow:600,pairs:5,idle:900,team:180,gap:1800})
const L=limits,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function gap(a,b){return {startTick:a,endTick:b,durationSec:(b-a)/60}}
function blank(){return {falls:0,fallReasons:{},downTicks:0,blockStarts:0,blockedTicks:0,longestBlockTicks:0,idleTicks:0,grabs:0,releases:0,heldTicks:0}}
const ground=p=>p.groundY??p.center.y-.62
const pack=p=>({center:p.center,floor:p.floor??p.lastFloor,height:ground(p)})
class Analyzer{
 constructor(s,on=true){
  this.mechanics=new Mechanics();this.on=on;this.groups=new Map();this.eventCounts={};this.open=new Map();this.rows=[];this.prev=s;this.events=0;this.snapshots=[];this.audit={checks:0,firstMismatch:null}
  this.data={P1:blank(),P2:blank()}
  this.mem=s.players.map(()=>({idle:null,block:null,team:null,starts:[],ring:[],pairs:new Map(),held:null}))
  this.lastScore=null;this.scores=[];this.longest=gap(0,0)
 }
 interval(type,id,yes,start,t,evidence,key=''){
  const k=type+':'+id+':'+key,old=this.open.get(k)
  if(!yes){if(old)this.end(k,t-1,'recovered');return}
  if(old)return
  this.open.set(k,{type,name:names[type],scope:id?'player':'team',playerId:id,startTick:start,triggerTick:t,evidence:typeof evidence==='function'?evidence():evidence})
 }
 end(k,t,reason){
  const old=this.open.get(k);if(!old)return
  this.rows.push({...old,...gap(old.startTick,t),endReason:reason});this.open.delete(k)
 }
 // Repeated discrete events span evidence, never the entire lookback timeout.
 repeat(type,id,events,first,last,field,key=''){
  const k=type+':'+id+':'+key
  const previous=this.groups.get(k)
  if(previous&&events.some(e=>(e.releaseTick??e.tick)===previous.endTick)){
   Object.assign(previous,gap(previous.startTick,last))
   return
  }
  const row={type,name:names[type],scope:'player',playerId:id,...gap(first-1,last),triggerTick:last,evidence:field,endReason:'lastEvent'}
  this.rows.push(row);this.groups.set(k,row)
 }
 check(s){
  if(this.lastChecked===s.tick)return
  this.lastChecked=s.tick
  const remaining=[...s.items,...s.animals].filter(v=>v.state!=='in'&&v.state!=='broken').reduce((a,v)=>a+v.value,0)
  const delta=s.score+s.loss+remaining-s.fullScore
  this.audit.checks++
  if(delta!==0&&!this.audit.firstMismatch)this.audit.firstMismatch={tick:s.tick,score:s.score,loss:s.loss,remaining,fullScore:s.fullScore,delta}
 }
 loop(p,b,m,t){
  const id=p.id,prev=this.prev.players[id==='P1'?0:1]
  const a=p.moveInput,len=Math.hypot(a.x,a.z)
  const dir=p.canControl&&p.grounded&&len>L.moveMin?[a.x/len,a.z/len]:null
  const before=pack(prev),after=pack(p)
  const frame={before,after,dir,bad:!p.canControl||p.downSec>0||!p.grounded||!prev.grounded,travel:dist(before.center,after.center)}
  const w=m.ring;w.push(frame);if(w.length>L.loopWindow)w.shift()
  if(w.length<L.loopWindow)return
  let active=0,travel=0,maxDist=0,rev=0,prior=null,bad=false
  const first=w[0].before
  let lo=first.height,hi=lo
  for(const f of w){
   const q=f.after
   bad ||= f.bad||q.floor!==first.floor
   lo=Math.min(lo,q.height);hi=Math.max(hi,q.height)
   travel+=f.travel;maxDist=Math.max(maxDist,dist(first.center,q.center))
   if(f.dir){
    active++
    if(prior&&prior[0]*f.dir[0]+prior[1]*f.dir[1]<L.dot)rev++
    prior=f.dir
   }
  }
  const net=dist(first.center,p.center),span=hi-lo
  const common=!!dir&&!bad&&active>=L.activeMin&&span<L.height
  const ev=()=>({from:first.center,to:p.center,activeTicks:active,travelM:travel,netM:net,radiusM:maxDist,heightRangeM:span,reversals:rev,windowEndTick:t})
  this.interval('LOCAL_LOOP',id,common&&net<L.net&&travel>=L.travel&&maxDist<=L.radius,t-L.loopWindow,t,ev)
  this.interval('INPUT_LOOP',id,common&&net<L.inputNet&&rev>=L.reversals,t-L.loopWindow,t,ev)
 }
 step(s,cmd,ev){
  const t=s.tick
  if(t!==this.prev.tick+1)throw Error('物理步不连续')
  this.mechanics.step(s,this.prev)
  this.events+=ev.length
  for(const e of ev)this.eventCounts[e.type]=(this.eventCounts[e.type]||0)+1
  if(t%60===0){
   this.check(s)
   this.snapshots.push([t/60,s.score,s.loss,s.delivered,s.animals.filter(a=>a.state==='in').length,...s.players.map(p=>[...['x','y','z'].map(k=>Math.round(p.center[k]*100)/100),p.heldItemId??'-',p.falls])])
  }
  if(t%1800===0)this.scores.push({tick:t,score:s.score})
  const base=this.lastScore??0,gain=s.score>this.prev.score
  if(t-base>this.longest.endTick-this.longest.startTick)this.longest=gap(base,t)
  if(this.on){
   if(gain)this.end('SCORE_GAP:null:',t-1,'score')
   else this.interval('SCORE_GAP',null,t-base>=L.gap,base,t,{scoreAtStart:this.prev.score,lastScoreTick:this.lastScore})
  }
  if(gain)this.lastScore=t
  for(let i=0;i<2;i++){
   const p=s.players[i],id=p.id,m=this.mem[i],stats=this.data[id],input=cmd[i],before=this.prev.players[i]
   const idle=p.canControl&&p.grounded&&!p.downSec&&!input.x&&!input.z&&!input.spin&&!input.use&&!input.jump&&!input.charge&&!input.lock&&!before.charge
   if(idle){stats.idleTicks++;m.idle??=t-1}else m.idle=null
   if(p.downSec>0)stats.downTicks++
   if(p.heldItemId)stats.heldTicks++
   for(const e of ev){
    if(e.playerId!==id)continue
    if(e.type==='fall'){stats.falls++;const k=e.reason||'unknown';stats.fallReasons[k]=(stats.fallReasons[k]||0)+1}
    if(e.type==='grab'){stats.grabs++;m.held={id:e.objectId,tick:t}}
    if(e.type==='release'){
     stats.releases++
     if(this.on&&m.held?.id===e.objectId){
      const arr=m.pairs.get(e.objectId)??[]
      arr.push({grabTick:m.held.tick,releaseTick:t,releaseReason:e.reason});m.pairs.set(e.objectId,arr)
     }
     m.held=null
    }
   }
   const contacts=s.contacts[id]||[]
   if(p.blocked){
    if(!m.block){
     stats.blockStarts++
     m.block={tick:t,center:p.center,reason:p.reason,blockerIds:p.blockerIds,contacts:contacts.filter(c=>p.blockerIds.includes(c.id))}
     if(this.on)m.starts.push(m.block)
    }
    stats.blockedTicks++;stats.longestBlockTicks=Math.max(stats.longestBlockTicks,t-m.block.tick+1)
   }else m.block=null
   if(!this.on)continue
   this.interval('IDLE',id,idle&&t-m.idle>=L.idle,m.idle,t,()=>({center:p.center,input:'none',grounded:true,canControl:true}))
   this.interval('LONG_BLOCK',id,!!m.block&&t-m.block.tick+1>=L.long,m.block?m.block.tick-1:0,t,m.block)
   const other=i?'P1':'P2',hit=contacts.find(c=>c.id===other&&c.opposesMotion)
   // blockerIds is a snapshot taken on entry. Only current contacts establish team evidence.
   const teamKey='TEAM_BLOCK:'+id+':'
   if(m.team&&(!p.blocked||t-m.team.last>L.teamGrace+(hit?1:0))){
    this.end(teamKey,m.team.last,'recovered')
    m.team=null
   }
   if(p.blocked&&hit){
    m.team??={teammateId:other,tick:t,contact:hit,moveInput:p.moveInput,center:p.center}
    m.team.last=t
    if(t-m.team.tick+1>=L.team)this.interval('TEAM_BLOCK',id,true,m.team.tick-1,t,{...m.team})
   }
   while(m.starts.length&&t-m.starts[0].tick>=L.repeatWindow)m.starts.shift()
   if(m.block?.tick===t&&m.starts.length>=L.repeatMin){
    for(let k=0;k<=m.starts.length-L.repeatMin;k++){
     const x=m.starts[k],near=y=>dist(x.center,y.center)<=L.repeatRadius&&Math.abs(x.center.y-y.center.y)<L.repeatHeight
     if(!near(m.block))continue
     const rows=m.starts.slice(k).filter(near)
     if(rows.length>=L.repeatMin){
      this.repeat('REPEATED_BLOCK',id,rows,x.tick,t,{starts:rows})
      break
     }
    }
   }
   for(const [obj,pairs] of m.pairs){
    while(pairs.length&&pairs[0].grabTick<=t-L.grabWindow)pairs.shift()
    if(pairs.length>=L.pairs&&pairs.at(-1).releaseTick===t){
     this.repeat('REGRAB',id,pairs,pairs[0].grabTick,t,{objectId:obj,count:pairs.length,pairs:pairs.slice()},obj)
    }
    if(!pairs.length)m.pairs.delete(obj)
   }
   this.loop(p,input,m,t)
  }
  this.prev=s
 }
 finish(interrupted){
  const s=this.prev,t=s.tick
  this.check(s)
  for(const [i,m] of this.mem.entries())if(m.team&&m.team.last<t)this.end('TEAM_BLOCK:P'+(i+1)+':',m.team.last,'recovered')
  for(const k of this.open.keys())this.end(k,t,interrupted?'interrupted':'roundEnd')
  this.rows.sort((a,b)=>a.startTick-b.startTick||a.triggerTick-b.triggerTick)
  const counts={}
  for(const r of this.rows)counts[r.type]=(counts[r.type]||0)+1
  for(const p of Object.values(this.data))for(const key of Object.keys(p))if(key.endsWith('Ticks'))p[key.slice(0,-5)+'Sec']=p[key]/60
  return {ticks:t,gameSec:t/60,score:s.score,fullScore:s.fullScore,delivered:s.delivered,caught:s.animals.filter(q=>q.state==='in').length,animalScore:s.animalScore,loss:s.loss,broken:s.broken,mechanics:this.mechanics.finish(s,this.eventCounts,this.lastScore),scoreEvery30s:this.scores,lastScoreTick:this.lastScore,lastScoreSec:this.lastScore==null?null:this.lastScore/60,longestScoreGap:this.longest,players:this.data,accounting:this.audit,eventCount:this.events,eventCounts:this.eventCounts,remainingAnimals:s.animals.filter(q=>q.state!=='in').length,remainingAnimalValue:s.animals.reduce((v,q)=>v+(q.state==='in'?0:q.value),0),anomalyCounts:counts,anomalies:this.rows,snapshotColumns:['sec','score','loss','delivered','caught','P1','P2'],playerColumns:['x','y','z','heldItemIdOrDash','falls'],snapshots:this.snapshots,finalPlayers:s.players.map(p=>({id:p.id,center:p.center,velocity:p.velocity,heldItemId:p.heldItemId,falls:p.falls}))}
 }
}
module.exports={Analyzer,names,limits}
