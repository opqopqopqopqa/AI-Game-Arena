import {geometryMap,xyz} from './geometry-api.js'
import {tracker,thresholds,playerContacts} from './motion-api.js'
import {capacityKg} from '../balance.js'
import {truckSurface} from './loading.js'
import {angle,extent} from './mechanics.js'
let round=0
const pid=i=>'P'+(i+1)
const floorAt=(g,y)=>Math.max(1,Math.min(g.map.floors.length,Math.floor((y+.08)/g.level)+1))
const seconds=n=>n/60
function playerSupport(g,p,b,lookup){
 const a=xyz(p.b.translation()),stage=p.tread&&lookup.get(p.tread.handle)
 const grounded=!!p.grounded&&!p.air
 const feet=a.y-.62
 let h=null
 if(grounded){
  const deck=truckSurface(g,a.x,a.z)
  h=stage&&Math.abs(feet-stage.height)<.17?stage.height:deck&&Math.abs(feet-deck)<.09?deck:Math.abs(feet-Math.round(feet/g.level)*g.level)<.025?Math.round(feet/g.level)*g.level:feet
 }
 const con=grounded?stage?.con:null
 if(grounded&&!con)b.last=floorAt(g,h)
 return {pos:{...a,height:h},height:h,grounded,floor:con||!grounded?null:b.last,lastFloor:b.last,connectionId:con?.id??null,fromFloor:con?.fromFloor??null,toFloor:con?.toFloor??null}
}
function itemInfo(g,o,last,lookup){
 const center=xyz(o.b.translation()),bottomY=center.y-extent(o).y
 const off=o.state!=='floor'
 const support=!off&&(o.supportImpulse>0||o.clearance<.024&&Math.abs(bottomY-o.ground)<.04)
 let ground=o.state==='in'?truckSurface(g,center.x,center.z):support?(Math.abs(bottomY-o.ground)<.02?o.ground:bottomY):null
 let connection=null
 if(support&&g.stairs.length&&bottomY>.02){
  for(const c of o.parts)g.world.contactPairsWith(c,b=>{
   const link=lookup.get(b.handle)
   if(link&&c.contactCollider(b,.004))connection=link.con
  })
 }

 if(ground!==null&&!connection)last.set(o.kind,floorAt(g,ground))
 return {id:o.kind,shapeId:o.kind,type:o.animal?'animal':o.deliver?'cargo':'movable',name:o.name,kg:o.mass,center,velocity:xyz(o.b.linvel()),
  yaw:o.animal?o.heading+(o.species==='crab'?Math.PI/2:0):angle(o.b),rotation:xyzW(o.b.rotation()),angularVelocity:xyz(o.b.angvel()),
  bottomY,groundY:ground,floor:connection||ground==null?null:floorAt(g,ground),lastFloor:last.get(o.kind)??null,connectionId:connection?.id??null,
  fromFloor:connection?.fromFloor??null,toFloor:connection?.toFloor??null,initialValue:o.price,value:o.value,fragile:!!o.fragile,padded:!!o.padded,
  holders:o.grips.map(a=>pid(a.p.i)),state:off?o.state:o.grips.length?'held':o.animal?o.mode:support?'floor':'airborne',species:o.species??null}
}
const xyzW=({x,y,z,w})=>({x,y,z,w})
export function observe(g){
 const ids={apiVersion:'1.0',levelId:g.map.number??1,seed:g.map.pool?.seed??null,roundId:'round-'+Math.trunc(performance.timeOrigin)+'-'+(g.map.number??1)+'-'+(++round)}
 const registry=new Map(),{map,lookup}=geometryMap(g,ids,registry)
 let tick=0,events=[],players=[],cached=null,contacts={},history=[],changed=[false,false]
 const last=new Map(g.items.map(q=>[q.kind,floorAt(g,q.ground)]))
 const states=g.ps.map(p=>({last:floorAt(g,p.b.translation().y-.62),track:tracker({...xyz(p.b.translation()),height:p.b.translation().y-.62})}))
 function sample(p,i){
  const id=pid(i),info=playerSupport(g,p,states[i],lookup)
  const {pos,height,...where}=info
  const canControl=!p.downTicks&&!p.stumble
  const active=canControl&&where.grounded&&Math.hypot(p.dx,p.dz)>thresholds.minInput
  const rows=contacts[id]=tick?playerContacts(g,p,registry):[]
  const motion=states[i].track(tick,pos,active,rows,changed[i],(type,b)=>{
   const event={...ids,tick,type,playerId:id,center:xyz(pos),startTick:b.tick,durationSec:b.durationSec,reason:b.reason,blockerIds:b.blockerIds,endedBy:b.endedBy??null}
   events.push(event);history.push(event)
  })
  const held=p.grip?.o
  return {id,center:xyz(pos),velocity:xyz(p.b.linvel()),yaw:p.face,groundY:height,...where,
   downSec:seconds(p.downTicks||0),falls:p.falls,canControl,airborne:!where.grounded,
   moveInput:{x:p.dx,z:p.dz},heldItemId:held?.kind??null,carryStyle:held?.style??null,pace:held?.pace??1,
   equipment:{glove:!!p.glove,skates:!!p.skates,wrap:!!p.wrap},capacityKg:p.glove?capacityKg.glove:capacityKg.normal,
   grip:p.traction,groundLimit:p.groundLimit,friction:p.floorFriction,snowDepth:g.snow?.depth(pos.x,pos.z)??0,charge:p.charge,
   ...motion}
 }
 players=g.ps.map(sample)
 function snapshot(){
  if(cached)return cached
  const brokenGlass=[...g.glass].filter(([,x])=>x.broken).map(([id])=>id)
  const changes={brokenGlass,disabledObstacleIds:map.obstacles.filter(o=>o.breakable&&brokenGlass.includes(o.glassId)).map(o=>o.id),
   pickups:g.pickups.map(o=>({id:o.kind,name:o.name,center:xyz(o),radius:o.radius,owner:o.owner==null?null:pid(o.owner),active:o.owner==null})),
   clutter:g.clutter.map(o=>({id:'junk-'+o.id,name:o.name,type:o.kind,center:o.b?xyz(o.b.translation()):xyz(o),radius:o.r,active:!o.spent&&g.time>=o.ready,spent:!!o.spent}))}
  const items=[],animals=[]
  for(const q of g.items)(q.animal?animals:items).push(itemInfo(g,q,last,lookup))
  return cached={...ids,tick,timeSec:seconds(tick),score:g.score,loss:g.loss,fullScore:g.map.total,delivered:g.done,broken:g.broken,animalScore:g.animalScore,
   players,items,animals,contacts,changes,events}
 }
 snapshot()
 return {
  map:()=>structuredClone(map),state:()=>structuredClone(snapshot()),
  events:()=>structuredClone(history),
  gripChange(i){changed[i]=true},
  finish(){
   tick++;events=[];contacts={};cached=null
   players=g.ps.map(sample)
   changed.fill(false)
   snapshot()
  }
 }
}

