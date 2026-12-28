import R from '@dimforge/rapier3d-deterministic-compat'
import {trip} from './fall.js'
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h))
const dist=Math.hypot
const north=[0,18,21.5,0,16]
function sample(q){
 let s=q.rng
 s^=s<<13;s^=s>>>17;s^=s<<5
 q.rng=s>>>0
 return q.rng/4294967296
}
export function initAnimals(g){
 const stage=g.map.number||1
 g.caught=0;g.animalScore=0
 g.animals=(g.map.wildlife||[]).map((spec,i)=>{
  const [x,z]=spec.path[0],[u,v]=spec.path[1],r=spec.r
  const h=spec.kind==='crab'?.22:spec.kind==='turtle'?.34:spec.kind==='cow'?1.22:spec.kind==='ram'?.86:r*2
  const b=g.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,h/2,z)
   .enabledRotations(false,true,false).setCanSleep(false).setCcdEnabled(true))
  const c=g.world.createCollider(R.ColliderDesc.cylinder(h/2,r).setCollisionGroups(0x8ffff).setMass(spec.kg).setFriction(.12).setRestitution(.035),b)
  return {...spec,b,c,stage,animal:true,species:spec.kind,kind:spec.id,
   parts:[c],boxes:[[r,r,2*r,2*r]],com:b.localCom(),w:2*r,d:2*r,h,mass:spec.kg,heavy:spec.kg>55,grips:[],
   ground:0,groundGrip:1,clearance:0,restFriction:.12,state:'floor',locked:0,deliver:false,price:spec.value,value:spec.value,lastHit:-1,lastDamage:-1,
   next:1,waiting:0,clock:0,mode:'walk',timer:0,phase:i*1.4,heading:Math.atan2(u-x,v-z),cool:135,tries:0,
   rng:((g.map.pool.seed^Math.imul(stage+1,0x9e3779b9)^Math.imul(i+11,0x85ebca77))>>>0)||113}
 })
 // The same body stays in the grip solver, but animals never enter the cargo manifest.
 g.items.push(...g.animals)
}
export function holdAnimal(q){
 q.mode='held';q.timer=0;q.cool=180
 q.handled=true;q.readyForTruck=false
}
export function freeAnimal(g,q){
 q.mode='rest';q.timer=90;q.clock=0;q.waiting=0
 q.readyForTruck=true
 const p=q.b.translation()
 let best=Infinity
 q.path.forEach(([x,z],i)=>{
  const d=dist(x-p.x,z-p.z)
  if(d<best){q.next=i;best=d}
 })
}
export function boardAnimal(g,q,p,v){
 if(q.state!=='floor'||!q.readyForTruck||q.grips.length||q.clearance>.025||Math.abs(v.y)>1.2)return
 const {L,U,B,V}=g.bed,r=q.r
 if(p.x-r<L||p.x+r>B||p.z-r<U||p.z+r>V)return
 q.state='in';q.mode='caught';q.readyForTruck=false;q.b.setEnabled(false);g.caught++
 g.score+=q.value;g.animalScore+=q.value
 g.notify('caught',q,{count:g.caught,total:g.animals.length})
}
function lane(g,q,p){
 const r=q.r,stage=q.stage
 const {L,U,B}=g.bed
 const x0=[0,5,3,2,3][stage]+r,x1=[0,25.7,27,24,22.2][stage]-r
 let x=clamp(p.x,x0,x1),z=clamp(p.z,north[stage]+r+.025,[0,23.6,26.1,27,20.75][stage]-r)
 if(stage===3){
  const k=g.animals.indexOf(q)
  const box=[[2.28,9.99,22.86,26.38],[4.56,9.42,20.52,26.29],[17.51,23.98,21.36,26.4],[2.11,9.35,17.56,20.36]][k]
  x=clamp(x,box[0]+r,box[1]-r);z=clamp(z,box[2]+r,box[3]-r)
 }
 const l=L-.2-r,right=B+2.05+r,back=U-.12-r
 if(x>l&&x<right&&z>back){
  const m=Math.min(x-l,right-x,z-back)
  if(m===z-back)z=back
  else x=x-l<right-x?l:right
 }
 if(x!==p.x||z!==p.z){
  q.b.setTranslation({x,y:p.y,z},true)
  const v=q.b.linvel()
  q.b.setLinvel({x:p.x===x?v.x:0,y:v.y,z:p.z===z?v.z:0},true)
 }
}
function alert(g,q,p){
 let target=null,near=3.001
 for(const a of g.ps){
  const t=a.b.translation(),d=dist(t.x-p.x,t.z-p.z)
  if(a.downTicks||a.guard||t.y>1.45||t.z<north[q.stage]||d>3||d>=near)continue
  if(g.blocked({x:p.x,z:p.z,y:.6},t))continue
  target=t;near=d
 }
 if(!target)return
 q.tries++;q.cool=128
 if(sample(q)>=.44)return
 q.mode='warn';q.timer=39;q.cool=286
 const f=near>.02?Math.atan2(target.x-p.x,target.z-p.z):q.heading
 q.nx=Math.sin(f);q.nz=Math.cos(f);q.heading=f
 g.notify('bleat',q)
}
export function walkAnimals(g){
 for(const q of g.animals){
  if(q.state!=='floor')continue
  const p=q.b.translation(),v=q.b.linvel()
  if(q.grips.length){
   const a=q.grips[0].p.b.translation()
   const face=Math.atan2(p.x-a.x,p.z-a.z)
   q.heading+=clamp(Math.atan2(Math.sin(face-q.heading),Math.cos(face-q.heading)),-.17,.17)
   // A led animal still takes steps. Its feet can help it climb the loading ramp.
   if(!q.canLift&&q.clearance<.10){
    let x=0,z=0
    for(const {p} of q.grips){x+=p.dx;z+=p.dz}
    const stride=(q.grips.length===2?1.04:.73)/Math.max(1,dist(x,z))
    const dx=x*stride-v.x,dz=z*stride-v.z,k=Math.min(.18,.095/Math.max(.001,dist(dx,dz)))
    q.b.applyImpulse({x:q.mass*k*dx,y:0,z:q.mass*k*dz},true)
   }
   continue
  }
  if(q.clearance>.075&&q.supportImpulse<=0)continue
  if(q.cool>0)q.cool--
  if(q.species==='ram'&&q.mode==='walk'&&!q.cool&&p.y<1.3)alert(g,q,p)
  let x=0,z=0
  if(q.mode==='walk'){
   const [u,w]=q.path[q.next],dx=u-p.x,dz=w-p.z,d=dist(dx,dz)
   if(q.waiting>0)q.waiting--
   else if(d<.235||++q.clock>Math.max(200,840/q.speed)){
    q.next=(q.next+1)%q.path.length;q.clock=0;q.waiting=8+Math.floor(22*sample(q))
   }else{
    const fast=q.species==='gull'&&g.ps.some(o=>{const a=o.b.translation();return dist(a.x-p.x,a.z-p.z)<2&&a.y<1.4})
    let speed=q.speed*(fast?1.84:1)*Math.min(1,.48+d)
    x=dx*speed/d;z=dz*speed/d
    const face=Math.atan2(x,z)
    q.heading+=clamp(Math.atan2(Math.sin(face-q.heading),Math.cos(face-q.heading)),-.16,.16)
   }
  }else if(q.mode==='warn'){
   if(--q.timer<=0){q.mode='charge';q.timer=34}
  }else if(q.mode==='charge'){
   x=6.7*q.nx;z=6.7*q.nz
   if(--q.timer<=0){q.mode='rest';q.timer=61}
  }else if(--q.timer<=0){q.mode='walk';q.readyForTruck=false}
  const k=q.mode==='charge'?.64:q.mode==='warn'?.47:q.species==='cow'?.10:.155
  q.b.setLinvel({x:v.x+(x-v.x)*k,z:v.z+(z-v.z)*k,y:v.y},true)
 }
}
export function animalContacts(g){
 for(const q of g.animals){
  if(q.state!=='floor')continue
  const p=q.b.translation(),v=q.b.linvel()
  if(!q.handled)lane(g,q,p)
  q.phase+=Math.min(.49,dist(v.x,v.z)*.133/Math.max(.57,q.r*2))
  if(q.mode!=='charge')continue
  for(const a of g.ps){
   const t=a.b.translation(),dx=t.x-p.x,dz=t.z-p.z
   if(a.downTicks||a.guard||t.y>1.42||dist(dx,dz)>q.r+.431||dx*q.nx+dz*q.nz<.13)continue
   const u={x:4.9*q.nx,y:0,z:4.9*q.nz}
   trip(g,a,u,'被绵羊顶翻')
   a.b.setLinvel(u,true)
   q.b.setLinvel({x:-q.nx,y:0,z:-q.nz},true)
   q.mode='rest';q.timer=69;break
  }
 }
}
