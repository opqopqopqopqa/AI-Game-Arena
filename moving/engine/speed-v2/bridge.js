import {init,TestArena as A} from '../house/engine/arena.js'
import {TestArena as B} from '../maps/engine/arena.js'
import {circle,maps} from '../maps/maps.js'
import home from '../house/01.json'
import {rollMap} from '../pools.js'
const xyz=p=>p?{x:p.x,y:p.y,z:p.z}:null
const pid=i=>i===0?'P1':i===1?'P2':null
export async function open(level,seed){
 await init()
 const Arena=level===1?A:B
 let tick=0,who=null,phase=null,events=[],prev=[],score=0,g
 function record(type,playerId,objectId,position,reason=null,details={}){
  const gained=g.score-score;score=g.score
  events.push({tick,type,playerId,objectId,reason,position:xyz(position),scoreDelta:gained,...details})
 }
 function notify(k,o,extra){
  if(!tick||k==='drop'||k==='grab')return
  const isPlayer=g.ps.includes(o)
  const id=isPlayer?null:k==='glass'?o.id:k==='junk'?'junk-'+o.id:o?.kind??null
  const role=pid(isPlayer?o.i:g.ps.includes(extra)?extra.i:extra?.player??who)
  const pos=extra?.point??o?.b?.translation()??(o?.x!=null&&o?.z!=null?o:null)??(role?g.ps[Number(role[1])-1].b.translation():null)
  if(k==='slip'||k==='fall'||k==='broken'){
   const last=events.findLast(e=>e.type==='release'&&e.reason==='unknown'&&(!role||e.playerId===role)&&(!id||id===e.objectId))
   if(last)last.reason=k
  }
  record(k,role,id,pos,extra?.reason??null,extra?.cost!=null?{lossDelta:extra.cost}:{})
 }
 g=new Arena(rollMap([home,maps[0],circle,maps[2]][level-1],seed),notify)
 // Rapier's scene-query index is independent of the solver's broad phase.
 // Materialize it before a shape query or any out-of-step collider change.
 const world=g.world,index=world.queryPipeline,update=index.update.bind(index)
 let pending=false
 index.update=()=>{pending=true}
 function flush(){
  if(pending){update(world.colliders);pending=false}
 }
 function guard(obj,key){
  const fn=obj[key]
  obj[key]=function(...args){flush();return fn.apply(this,args)}
 }
 guard(world,'intersectionWithShape')
 guard(world,'propagateModifiedBodyPositionsToColliders')
 for(const {wall} of g.solids)guard(wall,'setEnabled')
 for(const q of [...g.items,...g.clutter])if(q.b)guard(q.b,'setEnabled')
 const attach=g.attach,release=g.release
 g.attach=function(h){
  const before=h.p.grip
  const r=attach.call(this,h)
  if(h.p.grip===h&&before!==h)record('grab',pid(h.p.i),h.o.kind,h.p.b.translation(),phase??'unknown')
  return r
 }
 g.release=function(p,...args){
  const before=p.grip
  const r=release.call(this,p,...args)
  if(before&&p.grip!==before)record('release',pid(p.i),before.o.kind,p.b.translation(),phase??(p.downTicks?'fall':'unknown'))
  return r
 }
 return {map:()=>g.getMapInfo(),state:()=>g.getGameState(),close:()=>g.free(),advance(actions){
  tick++;events=[]
  phase='use'
  for(who=0;who<2;who++)if(actions[who].use)g.toggle(who,actions[who].lock)
  phase='throw'
  for(who=0;who<2;who++)if(prev[who]?.charge&&!actions[who].charge)g.toss(who,actions[who])
  phase=null;who=null
  g.step(actions);prev=actions
  const state=g.observer.internal()
  for(const b of state.events)record(b.type,b.playerId,b.blockerIds.length===1?b.blockerIds[0]:null,b.center,b.reason,{blockerIds:b.blockerIds,startTick:b.startTick,durationSec:b.durationSec,endedBy:b.endedBy})
  return {state,events,finished:g.cargo.length>0&&g.cargo.every(o=>o.state!=='floor')}
 }}
}

