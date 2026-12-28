import {installTruck,truckSurface,truckFloor} from './loading.js'
import R from '@dimforge/rapier3d-deterministic-compat'
import {v,clamp} from './mechanics.js'
import {edges,hit} from '../model.js'
import {all,grounds,limits,getTruck} from '../rules.js'
import {sampleFeet} from './locomotion.js'

// 编辑器坐标用格，模拟用米。把相邻格合并成矩形，同一个物块的各部分只创建一个刚体。
export function rectangles(set){
 const left=new Set(set),out=[]
 for(const key of set){
 if(!left.has(key))continue
 const [x,y]=key.split(',').map(Number)
 let w=1,h=1
 while(left.has([x+w,y].join()))w++
 outer:while(true){
 for(let i=0;i<w;i++)if(!left.has([x+i,y+h].join()))break outer
 h++
 }
 for(let i=0;i<w;i++)for(let j=0;j<h;j++)left.delete([x+i,y+j].join())
 out.push([(x+w/2)/4,(y+h/2)/4,w/4,h/4])
 }
 return out
}
export function segments(f){
 const arr=[...edges(f).values()].sort((a,b)=>a.o.id.localeCompare(b.o.id)||a.i-b.i),out=[]
 for(const {o,i} of arr){
 const last=out.at(-1)
 if(last?.o===o&&last.i+last.n===i)last.n++
 else out.push({o,i,n:1})
 }
 return out
}
export function construct(g,m){
 const world=g.world,objs=all(m),zone=limits(m)
 g.zone=zone;g.apertures=[];g.fixedTags=new Map();g.truck=getTruck(m);g.level=m.storyHeight*.25
 g.inside=(x,z)=>x>=zone.x*.25&&x<(zone.x+zone.w)*.25&&z>=zone.y*.25&&z<(zone.y+zone.d)*.25
 g.glass=new Map();g.wallHandles=new Set()
 const fixed=(x,z,w,d,h,base=0,isWall=true)=>{
 if(h<=0)return
 const y=base+h/2
 const wall=world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z).setFriction(.37).setRestitution(.035).setCollisionGroups(0x1000e))
 if(isWall)g.wallHandles.add(wall.handle)
 g.walls.push([x,z,w/2,d/2,base,base+h]);g.solids.push({wall,x,z,h,w:w/2,d:d/2});return wall
 }
 const x=zone.x/4,z=zone.y/4,W=zone.w/4,D=zone.d/4
 for(const u of [x-.07,x+W+.07])fixed(u,z+D/2,.14,D,22)
 for(const u of [z-.07,z+D+.07])fixed(x+W/2,u,W,.14,22)
 g.tiles=m.floors.map((f,i)=>grounds(m,i))
 g.rooms=m.floors.map(f=>f.objects.filter(o=>o.type==='room').reverse())
 g.room=(x,z,index=0)=>g.rooms[index]?.find(o=>hit(o,x*4,z*4))
 g.friction=(x,z,base)=>(g.room(x,z,Math.round(base/g.level))?.friction??100)*.01
 for(const [index,f] of m.floors.entries()){
 const base=index*g.level,tiles=g.tiles[index]
 const surfaces=new Map()
 for(const k of tiles){
 const [x,z]=k.split(',').map(Number),mu=g.friction((x+.5)/4,(z+.5)/4,base)
 if(!surfaces.has(mu))surfaces.set(mu,new Set())
 surfaces.get(mu).add(k)
 }
 for(const [mu,set] of surfaces)for(const [x,z,w,d] of rectangles(set)){
 const slab=R.ColliderDesc.cuboid(w/2,.067,d/2).setTranslation(x,base-.067,z).setFriction(mu).setFrictionCombineRule(R.CoefficientCombineRule.Multiply).setCollisionGroups(0x1000e)
 g.floors.push(world.createCollider(slab))
 }
 if(!index){
 const voids=new Set()
 for(let i=zone.x;i<zone.x+zone.w;i++)for(let j=zone.y;j<zone.y+zone.d;j++)if(!tiles.has([i,j].join()))voids.add([i,j].join())
 for(const [x,z,w,d] of rectangles(voids))fixed(x,z,w,d,g.level-.12)
 }
 for(const {o,i,n} of segments(f)){
 const across=o.axis==='x',x=(o.x+(across?i+n/2:0))*.25,z=(o.y+(across?0:i+n/2))*.25
 if(o.type==='door'||o.type==='window'&&o.mode!=='sealed')g.apertures.push({o,index,x,z,length:n*.25,yaw:across?0:-Math.PI/2})
 const panel=(y1,y2)=>fixed(x,z,across?n*.25:.084,across?.084:n*.25,y2-y1,base+y1)
 if(o.type==='door')panel(o.height*.25,g.level)
 else if(o.type==='window'&&o.mode!=='sealed'){
 panel(0,o.sill*.25);panel((o.sill+o.height)*.25,g.level)
 if(o.mode==='glass'){
 const wall=panel(o.sill*.25,(o.sill+o.height)*.25)
 g.glass.set(o.id,{o,wall,block:g.walls.at(-1),broken:false})
 }
 }else panel(0,g.level)
 }
 }
 const truckStart=g.solids.length
 installTruck(g,g.truck,fixed)
 g.solids.slice(truckStart).forEach(({wall},i)=>g.fixedTags.set(wall.handle,{type:i?'truckRail':'truckCab'}))
 truckFloor(g,R)
 g.stairs=objs.filter(o=>o.type==='stair')
 for(const s of g.stairs){
 s.base=(s.baseHeight??0)*.25
 s.total=(s.riseHeight??m.storyHeight)*.25
 s.rise=s.total/s.steps;s.parts=[]
 const cross=s.dir%2
 // 用鞋底探针跨过楼板侧边，窄平台只支撑脚，不改变货物碰撞与楼梯洞。
 if(s.base+s.total===g.level)s.landing=world.createCollider(R.ColliderDesc.cuboid(s.w/8,.04,.223).setTranslation((s.x+s.w/2)/4,g.level-.04,s.y/4+.223).setCollisionGroups(0x1000020))
 if(s.slide){
 // 人仍踩实体台阶，货物只与一整张低摩擦斜面接触。碰撞组 128 只接收货物组 8。
 const length=(cross?s.w:s.d)*.25,width=(cross?s.d:s.w)*.25
 const [dx,dz]=[[0,1],[-1,0],[0,-1],[1,0]][s.dir]
 const angle=Math.atan2(g.level,length),sn=Math.sin(angle/2),th=.04
 const track=R.ColliderDesc.cuboid(cross?Math.hypot(g.level,length)/2:width/2,th,cross?width/2:Math.hypot(g.level,length)/2)
 .setRotation({x:dz*sn,y:0,z:-dx*sn,w:Math.cos(angle/2)})
 .setTranslation((s.x+s.w/2)*.25-dx*th*Math.sin(angle),g.level/2-.024-th*Math.cos(angle),(s.y+s.d/2)*.25-dz*th*Math.sin(angle))
 .setCollisionGroups(0x800008).setFriction(.012).setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
 s.ramp=world.createCollider(track)
 }
 for(let i=0;i<s.steps;i++){
 const k=(i+.5)/s.steps,h=s.base+(i+1)*s.rise
 const x=(s.x+s.w*(cross?(s.dir===1?k:1-k):.5))*.25
 const z=(s.y+s.d*(cross?.5:(s.dir===2?k:1-k)))*.25
 const tile=R.ColliderDesc.cuboid(.125*s.w/(cross?s.steps:1),h/2,.125*s.d/(cross?1:s.steps)).setTranslation(x,h/2,z)
 .setCollisionGroups((s.platform?0x2000000:i%2?0x400000:0x100000)|(s.slide?32:40)).setFriction(.7)
 s.parts.push(world.createCollider(tile))
 // 踏板下方的实体阻止从侧面钻入楼梯。保留鞋底单独触阶的空间。
 const core=h-1.03
 if(core>0)world.createCollider(R.ColliderDesc.cuboid(.125*s.w/(cross?s.steps:1),core/2,.125*s.d/(cross?1:s.steps)).setTranslation(x,core/2,z).setCollisionGroups(0x10006))
 }
 }
 // Low wooden rails share the flight dimensions. Keep both ends of the turn open.
 const platform=g.stairs.find(s=>s.platform)
 if(platform){
  const hi=g.stairs.find(s=>s.landing),lo=g.stairs.find(s=>s.dir===1)
  g.railStart=g.solids.length
 const guard=(x,z,X,Z,y,height=.79)=>fixed((x+X)/2,(z+Z)/2,Math.abs(X-x)||.061,Math.abs(Z-z)||.061,height,y)
  const left=lo.x/4,right=(hi.x+hi.w)/4,top=hi.y/4,bottom=(lo.y+lo.d)/4,inner=hi.x/4,turn=lo.y/4
  for(const edge of [[inner,top,inner,turn],[inner,turn,left,turn],[left,turn,left,bottom],[left,bottom,right,bottom],[right,bottom,right,top]])guard(...edge,g.level)
  guard(right-.05,turn,right-.05,bottom-.05,platform.base)
  guard(inner,bottom-.05,right-.05,bottom-.05,platform.base)
  for(const s of [hi,lo]){
   const run=(s.dir?s.w:s.d)/4/s.steps
   for(let j=0;j<s.steps;j++){
    const h=s.base+s.rise*(j+1)
    const a=s.dir?left+j*run:turn-(j+1)*run
    if(s.dir)for(const z of (j>=s.steps-s.innerGap?[bottom-.05]:[turn+.05,bottom-.05]))guard(a,z,a+run,z,h-.063)
    else for(const x of (j<s.innerGap?[right-.05]:[inner+.05,right-.05]))guard(x,a,x,a+run,h-.063)
   }
  }
 }
 if(platform)for(const {wall} of g.solids.slice(g.railStart))g.fixedTags.set(wall.handle,{type:'guardrail'})
 g.ps=['p1','p2'].map((k,i)=>{
 const o=objs.find(q=>q.type===k)
 const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation((o.x+o.w/2)/4,.62+o.index*g.level,(o.y+o.d/2)/4).lockRotations().setCcdEnabled(true))
 world.createCollider(R.ColliderDesc.capsule(.27,.35).setFriction(0).setMass(75).setCollisionGroups(((2<<i)<<16)|65535),b)
 // 鞋底探针只承担支撑，切向抓地与负重阻力由 walk 计算。默认取均值会给脚底额外加上 0.35 的摩擦。
 const foot=world.createCollider(R.ColliderDesc.cuboid(.046,.085,.046).setTranslation(0,-.535,0).setMass(0).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Multiply).setCollisionGroups(0x200000),b)
 return {i,b,foot,glove:!!o.glove,skates:!!o.skates,falls:0,downTicks:0,guard:0,grounded:false,load:0,normal:v(0,1,0),floorFriction:1,traction:1,turnRate:0,peakSpeed:0,coasting:false,coastDistance:0,mass:75,grip:null,face:0,walk:0,speed:0,brace:0,charge:0,dx:0,dz:0,spin:0}
 })
 g.items=[];g.tables=[]
 for(const o of objs.filter(o=>o.type==='block')){
 const base=o.index*g.level,w=o.w/4,h=o.height/4,d=o.d/4,mass=o.kg
 const boxes=rectangles(o.mask.map(String))
 if(!o.movable){for(const [x,z,a,b] of boxes){const c=fixed(o.x/4+x,o.y/4+z,a,b,h,base,false);if(c)g.fixedTags.set(c.handle,{type:'fixedFurniture',sourceId:o.id,name:o.name})}if(o.surface)g.tables.push({x:o.x/4+w/2,z:o.y/4+d/2,w,d,top:base+h});continue}
 const heavy=mass>55||w>=2.5||d>=2.5||boxes.length>1
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x/4+w/2,base+(o.lift||0)/4+h/2+.006,o.y/4+d/2).enabledRotations(false,true,false).setLinearDamping(.64).setAngularDamping(2.9).setCcdEnabled(true))
 const restFriction=heavy?5.8:.55
 const parts=boxes.map(([x,z,a,b])=>world.createCollider(R.ColliderDesc.cuboid(a/2,h/2,b/2).setTranslation(x-w/2,0,z-d/2).setFriction(restFriction).setMass(mass*a*b*16/o.mask.length).setCollisionGroups(0x8ffff).setRestitution(.06),body))
 const price=o.deliver?o.value:0
 g.items.push({b:body,c:parts[0],parts,boxes,w,h,d,mass,surface:!!o.surface,startTop:(o.lift||0)/4,padded:!!o.padded,kind:o.id,name:o.name,deliver:o.deliver,groundGrip:1,terrain:null,ground:base,clearance:0,restFriction,heavy,price,value:price,fragile:o.fragile?6:0,state:'floor',grips:[],lastHit:-1,lastDamage:-1,locked:0})
 }
 g.cargo=g.items.filter(o=>o.deliver)
 world.propagateModifiedBodyPositionsToColliders()
 for(const p of g.ps)sampleFeet(p,g.floors)
}
function tread(g,a){
 const s=g.stairs.find(o=>hit(o,4*a.x,4*a.z))
 if(!s)return null
 const u=(4*a.x-s.x)/s.w,v=(4*a.z-s.y)/s.d
 const progress=[1-v,u,v,1-u][s.dir]
 const i=clamp(Math.floor(progress*s.steps),0,s.steps-1)
 return {i,y:s.base+(i+1)*s.rise,s,remaining:(1-progress)*(s.dir%2?s.w:s.d)*.25}
}
export function stepFeet(g,p){
 const a=p.b.translation(),u=p.b.linvel(),t=tread(g,a)
 // 鞋底只在踏板上方承重。上升时不启用薄板，以免探针顶住板底。
 const feet=a.y-.62
 // 接地探测带有容差，尚未站稳时不能提前换到更高的出口板。
 const walking=!p.air&&p.grounded&&Math.abs(u.y)<=2
 const rising=!walking&&u.y>0
 const topStep=t&&t.s.landing&&t.remaining<.45&&feet>=g.level-(walking?3*t.s.rise+.04:.024)
 const surface=topStep?g.level:t?t.y:(feet>g.level-.4?g.level:0)
 const dy=surface-feet
 const mask=!t||rising?0:topStep?256:t.s.platform?512:t.i%2?64:16
 if(mask!==p.soleMask){p.foot.setCollisionGroups(0x200000|mask);p.soleMask=mask}
 p.tread=!mask?null:topStep?t.s.landing:t.s.parts[t.i]
 p.floorFriction=p.traction=g.friction(a.x,a.z,feet)
 const was=p.onStairs
 p.onStairs=!!t
 const near=t||tread(g,{x:a.x+p.dx*.42,z:a.z+p.dz*.42})
 p.stairAxis=near?.s.dir??0
 p.stairEffort=near?(near.s.total/((near.s.dir%2?near.s.w:near.s.d)*.25)):0
 // 下降中跨越台阶边缘，脚底可能在一个物理步内低于新踏面。
 // 以当前一级为准落地，不能等待已经失去的接地信号。
 if(t&&!walking&&!rising&&dy>=-.003&&dy<1.14){
  const target=v(a.x,surface+.62-.001,a.z)
  const body=p.b.collider(0)
  if(dy>.04&&g.world.intersectionWithShape(target,p.b.rotation(),body.shape,undefined,body.collisionGroups(),undefined,p.b))return false
  p.b.setTranslation(target,true)
  p.b.setLinvel(v(u.x,0,u.z),true)
  return true
 }
 if(!t&&!was||!p.grounded||Math.abs(u.y)>2||Math.abs(dy)<.015||Math.abs(dy)>(t?(topStep?3:1)*t.s.rise+.14:.5))return false
 p.b.setTranslation(v(a.x,a.y+dy-.001,a.z),true)
 return true
}
// 以当前关卡的真实踏步取样，和脚底支撑共用同一套尺寸。只读取楼梯洞内的台阶。
export function stairCarry(g,o,e){
 const p=o.grips[0].p,at=o.b.translation()
 // Find the highest tread under the leading edge, including both flights at a bend.
 let height=-1,forward=0,steer=0,steerZ=0
 for(const s of g.stairs){
  const across=s.dir%2,sign=s.dir===0?-1:1
  const mid=(across?s.y+s.d/2:s.x+s.w/2)/4,half=(across?s.d:s.w)/8
  const start=sign*(across?s.x:s.y+s.d)/4,run=(across?s.w:s.d)/4
  const offset=(across?at.z:at.x)-mid,span=across?e.z:e.x
  const center=sign*(across?at.x:at.z)-start,reach=across?e.x:e.z
  const acrossSpeed=across?p.dz:p.dx,walk=sign*(across?p.dx:p.dz)
  const climb=s.platform?0:Math.max(0,walk)
  const lead=climb*Math.min(.48,.25+Math.abs(across?p.b.linvel().x:p.b.linvel().z)*.12)
  if(Math.abs(offset)>=half+span-.001||center+reach+lead<=0||center-reach>=run+.06)continue
  const step=clamp(Math.ceil((center+reach+lead)*s.steps/run),1,s.steps)
  const y=s.base+step*s.rise
  if(y>height){height=y;forward=climb}
  const margin=half-span,over=Math.abs(offset)-Math.max(0,margin-.065)
  if(!s.platform&&margin>=-.002&&over>0&&over<.34&&Math.abs(acrossSpeed)<.03&&Math.abs(walk)>.9&&!p.spin&&center>0&&center<run){
   const adjust=-Math.sign(offset)*Math.min(.28,over*2.9)
   if(across)steerZ=adjust;else steer=adjust
  }
 }
 return height<0?null:{height,forward,steer,steerZ}
}
export function groundHeight(g,o){
 const a=o.b.translation(),t=tread(g,a)
 if(t)return t.y
 const deck=truckSurface(g,a.x,a.z)
 if(deck>0)return deck
 return a.y-o.h/2>g.level-.07&&g.tiles[1].has([Math.floor(a.x*4),Math.floor(a.z*4)].join())?g.level:0
}
export function arrived(g,o,p,v,rx,rz){
 if(!o.deliver||o.grips.length||p.y>truckSurface(g,p.x,p.z)+o.h/2+.07||Math.abs(v.y)>1.2||o.clearance>.018)return false
 const {L,U,B,V}=g.bed
 return p.x-rx>=L-.005&&p.x+rx<=B+.005&&p.z-rz>=U-.005&&p.z+rz<=V+.005
}


