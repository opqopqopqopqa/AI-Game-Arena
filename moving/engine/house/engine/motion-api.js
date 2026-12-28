export const thresholds=Object.freeze({hz:60,minInput:.1,windowTicks:120,maxDistance:.25,maxTravel:.5,maxHeight:.15,contactTicks:30,minContactTicks:6,minDot:.16,releaseDistance:.35})
const t=thresholds
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function playerContacts(g,p,registry){
 const result=new Map(),held=p.grip?.o
 function inspect(c,source){
  g.world.contactPairsWith(c,b=>{
   const target=registry.get(b.handle)
   if(!target||target.support||target.id==='P'+(p.i+1)||target.id===held?.kind)return
   if(source==='held'&&held.grips.some(h=>target.id==='P'+(h.p.i+1)))return
   const hit=c.contactCollider(b,.002)
   if(!hit||hit.distance>.0015||Math.abs(hit.normal1.y)>.68)return
   const {x,y,z}=hit.normal1
   const dot=(x*p.dx+z*p.dz)/(Math.hypot(p.dx,p.dz)||1)
   const key=source+target.id
   if(result.has(key)&&result.get(key).dot>=dot)return
   result.set(key,{id:target.id,type:target.type,source,sourceId:source==='held'?held.kind:'P'+(p.i+1),
    normal:{x,y,z},distanceM:hit.distance,dot,opposesMotion:dot>t.minDot})
  })
 }
 inspect(p.b.collider(0),'body')
 if(held)for(const c of held.parts)inspect(c,'held')
 return [...result.values()]
}
export function tracker(start){
 let last=start,window=[],recent=[],travel=0,continuous=0,lastProgressTick=0,progress=start,block=null
 return function update(tick,pos,canMove,contacts,changed,emit){
  const end=why=>{
   if(block)emit('blockedEnd',{...block,endedBy:why,durationSec:(tick-block.tick)/t.hz})
   block=null
  }
  if(!canMove||changed){
   end(changed?'gripChanged':'inactive')
   window=[];recent=[];continuous=0;travel=0;progress=pos
  }
  if(canMove){
   continuous++
   const leg=dist(pos,last)
   window.push({pos:last,leg});travel+=leg
   if(window.length>t.windowTicks)travel-=window.shift().leg
   recent.push(contacts.filter(c=>c.opposesMotion))
   if(recent.length>t.contactTicks)recent.shift()
  }
  const origin=window[0]?.pos??pos
  const deltaY=(a,b)=>a.height==null||b.height==null?0:a.height-b.height
  const displacementM=dist(origin,pos),heightDeltaM=deltaY(pos,origin)
  if(dist(progress,pos)>=t.maxDistance||Math.abs(deltaY(pos,progress))>=t.maxHeight){
   lastProgressTick=tick;progress=pos
  }
  // 刚跨过台阶时，两秒前恰好处于同一高度也不能报卡住。
  const recentClimb=Math.abs(deltaY(pos,window.at(-t.contactTicks)?.pos??pos))>=t.maxHeight
  const eligible=window.length===t.windowTicks&&!recentClimb&&displacementM<t.maxDistance&&travel<t.maxTravel&&Math.abs(heightDeltaM)<t.maxHeight
  if(block&&(!eligible||dist(block.origin,pos)>=t.releaseDistance||Math.abs(deltaY(pos,block.origin))>=t.maxHeight))end('progress')
  else if(eligible&&!block){
   const hits=new Map()
   for(const frame of recent)for(const c of frame){
    const key=c.source+'/'+c.id
    const h=hits.get(key)??{c,count:0}
    h.count++;hits.set(key,h)
   }
   const active=[...hits.values()].filter(h=>h.count>=t.minContactTicks).sort((a,b)=>b.count-a.count).map(h=>h.c)
   const c=active.find(q=>q.source==='held')??active[0]
   const reason=!c?'unknown':c.source==='held'?'heldItem':({truckRail:'guardrail',truckCab:'wall',fixedFurniture:'wall',boundary:'wall',doorFrame:'wall',stairCore:'wall'})[c.type]??c.type
   block={tick,origin:pos,reason,blockerIds:[...new Set(active.map(q=>q.id))]}
   emit('blockedStart',{...block,durationSec:0})
  }
  last=pos
  return {moveInputSec:continuous/t.hz,windowSec:window.length/t.hz,displacementM,travelM:Math.max(0,travel),heightDeltaM,
   blocked:!!block,blockedSec:block?(tick-block.tick)/t.hz:0,reason:block?.reason??null,blockerIds:block?.blockerIds??[],lastProgressTick}
 }
}

