import {support} from './grip.js'
import {gloveHint} from '../balance.js'

// 以米为单位。每关共用一套，先到者获得。本局归属直接记在模拟里。
const layout={
 1:[[17.08,19.21],[10.36,18.74],[12.04,15.48]],
 2:[[19.58,22.56],[10.42,22.56],[15.14,16.46]],
 3:[[21.98,21.12],[9.36,22.26],[13.88,20.08]],
 4:[[16.53,17.06],[8.51,17.06],[18.87,13.91]]
}
const gear=[
 ['glove','大力手套',gloveHint,0xffae18,'#ffcd53'],
 ['skates','滑板鞋','平地提速，刹车距离变长',0x04dadd,'#61efea'],
 ['wrap','防撞套餐','保护手中或下一件货物，免剐蹭',0xb57aff,'#d6b4ff']
]
export function initEquipment(g){
 const n=g.map.number||1
 g.pickups=gear.map(([kind,name,hint,color,tint],id)=>{
  const [x,z]=layout[n][id]
  return {kind,name,hint,color,tint,x,z,y:0,owner:null,takenAt:null,radius:.56}
 })
}
export function wrapCargo(g,p){
 const o=p.grip?.o
 if(!p.wrap||!o?.deliver||o.padded)return
 p.wrap=false
 o.padded=true
 o.wrappedBy=p.i
 g.notify('wrap',o,p)
}
export function collectEquipment(g){
 for(const gear of g.pickups){
  if(gear.owner!==null)continue
  let p=null,best=gear.radius
  for(const candidate of g.ps){
   if(candidate.downTicks||candidate.air||!candidate.grounded||candidate[gear.kind])continue
   const a=candidate.b.translation(),distance=Math.hypot(a.x-gear.x,a.z-gear.z)
   if(distance>=best||Math.abs(a.y-.62-gear.y)>.19||g.blocked(a,gear))continue
   best=distance;p=candidate
  }
  if(!p)continue
  gear.owner=p.i;gear.takenAt=g.time
  p[gear.kind]=true
  if(gear.kind==='glove'&&p.grip)support(p.grip.o)
  g.notify('equip',gear,p)
  if(gear.kind==='wrap')wrapCargo(g,p)
 }
}
