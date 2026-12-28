import {installTruck,truckSurface,truckFloor} from './loading.js'
import {arcWalls,arcSteps,floorArc} from './roundWorld.js'
import {R as ROOM,OUT,arcAt,polar,landing,diff,rim} from '../round.js'
import R from '@dimforge/rapier3d-deterministic-compat'
import {v,clamp} from './mechanics.js'
import {edges,hit} from '../model.js'
import {all,grounds,limits,getTruck} from '../rules.js'
import {sampleFeet} from './locomotion.js'

// 编辑器坐标用格，模拟用米。把相邻格合并成矩形，同一个物块的各部分只创建一个刚体。
function rectangles(set){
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
 const fixed=(x,z,w,d,h,base=0,isWall=true,yaw=0)=>{
 if(h<=0)return
 const y=base+h/2
 const wall=world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}).setFriction(.37).setRestitution(.035).setCollisionGroups(0x1000e))
 if(isWall)g.wallHandles.add(wall.handle)
 g.walls.push([x,z,w/2,d/2,base,base+h,yaw]);g.solids.push({wall,x,z,h,w:w/2,d:d/2});return wall
 }
 const x=zone.x/4,z=zone.y/4,W=zone.w/4,D=zone.d/4
 for(const u of [x-.07,x+W+.07])fixed(u,z+D/2,.14,D,22)
 for(const u of [z-.07,z+D+.07])fixed(x+W/2,u,W,.14,22)
 g.tiles=m.floors.map((f,i)=>grounds(m,i))
 g.rooms=m.floors.map(f=>f.objects.filter(o=>o.type==='room').reverse())
 g.room=(x,z,index=0)=>{
 if(m.round){
 const {a,r}=polar(x,z)
 if(r<ROOM)return g.rooms[index]?.find(o=>o.w===8*ROOM)
 if(index>0&&r<=OUT&&Math.abs(diff(a,landing(index)))<=rim)return g.rooms[index]?.find(o=>o.w<8*ROOM)
 return undefined
 }
 return g.rooms[index]?.find(o=>hit(o,x*4,z*4))
 }
 g.friction=(x,z,base)=>(g.room(x,z,Math.round(base/g.level))?.friction??100)*.01
 for(const [index,f] of m.floors.entries()){
 const base=index*g.level,tiles=g.tiles[index]
 const surfaces=new Map()
 for(const k of tiles){
 const [x,z]=k.split(',').map(Number),mu=g.friction((x+.5)/4,(z+.5)/4,base)
 if(!surfaces.has(mu))surfaces.set(mu,new Set())
 surfaces.get(mu).add(k)
 }
 if(m.round&&index)floorArc(g,index)
 else for(const [mu,set] of surfaces)for(const [x,z,w,d] of rectangles(set)){
 const slab=R.ColliderDesc.cuboid(w/2,.067,d/2).setTranslation(x,base-.067,z).setFriction(mu).setFrictionCombineRule(R.CoefficientCombineRule.Multiply).setCollisionGroups(0x1000e)
 g.floors.push(world.createCollider(slab))
 }
 if(!index){
 const voids=new Set()
 for(let i=zone.x;i<zone.x+zone.w;i++)for(let j=zone.y;j<zone.y+zone.d;j++)if(!tiles.has([i,j].join()))voids.add([i,j].join())
 for(const [x,z,w,d] of rectangles(voids))fixed(x,z,w,d,g.level-.12)
 }
 if(m.round){arcWalls(g,f,index,fixed);continue}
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
 }else{
 const rail=m.number===3&&index>0&&(across?(z===4.5||z===12&&x<6):x===4.5||x===13.5)
 panel(0,rail?.95:g.level)
 }
 }
 }
 const truckStart=g.solids.length
 installTruck(g,g.truck,fixed)
 g.solids.slice(truckStart).forEach(({wall},i)=>g.fixedTags.set(wall.handle,{type:i?'truckRail':'truckCab'}))
 truckFloor(g,R)
 g.stairs=objs.filter(o=>o.type==='stair')
 for(const s of g.stairs){
 s.rise=g.level/s.steps;s.parts=[];s.base=s.index*g.level;s.top=s.base+g.level
 if(s.arc){arcSteps(g,s);continue}
 const cross=s.dir%2
 // 用鞋底探针跨过楼板侧边，窄平台只支撑脚，不改变货物碰撞与楼梯洞。
 const [upX,upZ]=[[0,-1],[1,0],[0,1],[-1,0]][s.dir]
 s.fx=upX;s.fz=upZ;s.cx=(s.x+s.w/2)/4;s.cz=(s.y+s.d/2)/4
 s.len=(cross?s.w:s.d)*.25;s.wide=(cross?s.d:s.w)*.25
 const off=s.len/2-.223
 s.landing=world.createCollider(R.ColliderDesc.cuboid(cross?.223:s.w/8,.04,cross?s.d/8:.223).setTranslation(s.cx+off*upX,s.top-.04,s.cz+off*upZ).setCollisionGroups(0x1000020))
 if(s.slide){
 // 人仍踩实体台阶，货物只与一整张低摩擦斜面接触。碰撞组 128 只接收货物组 8。
 const length=(cross?s.w:s.d)*.25,width=(cross?s.d:s.w)*.25
 const [dx,dz]=[[0,1],[-1,0],[0,-1],[1,0]][s.dir]
 const angle=Math.atan2(g.level,length),sn=Math.sin(angle/2),th=.04
 const track=R.ColliderDesc.cuboid(cross?Math.hypot(g.level,length)/2:width/2,th,cross?width/2:Math.hypot(g.level,length)/2)
 .setRotation({x:dz*sn,y:0,z:-dx*sn,w:Math.cos(angle/2)})
 .setTranslation((s.x+s.w/2)*.25-dx*th*Math.sin(angle),s.base+g.level/2-.024-th*Math.cos(angle),(s.y+s.d/2)*.25-dz*th*Math.sin(angle))
 .setCollisionGroups(0x800008).setFriction(.075).setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
 s.ramp=world.createCollider(track);g.chute=s
 }
 for(let i=0;i<s.steps;i++){
 const k=(i+.5)/s.steps,h=(i+1)*s.rise
 const x=(s.x+s.w*(cross?(s.dir===1?k:1-k):.5))*.25
 const z=(s.y+s.d*(cross?.5:(s.dir===2?k:1-k)))*.25
 const tile=R.ColliderDesc.cuboid(.125*s.w/(cross?s.steps:1),h/2,.125*s.d/(cross?1:s.steps)).setTranslation(x,s.base+h/2,z)
 .setCollisionGroups((i%2?0x400000:0x100000)|(s.slide?32:40)).setFriction(.7)
 s.parts.push(world.createCollider(tile))
 // 外侧扶手跟随踏步，滑梯两侧约束货物。
 const sign=s.dir===2?-1:1
 for(const side of s.slide?[-1,1]:[sign]){
 const rx=x+(cross?0:side*(s.w/8+.033)),rz=z+(cross?-side*(s.d/8+.033):0)
 const handrail=fixed(rx,rz,cross?s.w/4/s.steps:.066,cross?.066:s.d/4/s.steps,s.slide?.30:.86,s.base+h-.16)
 g.fixedTags.set(handrail.handle,{type:'guardrail',connectionId:s.id,step:i+1,side})
 }
 // 踏板下方的实体阻止从侧面钻入楼梯。保留鞋底单独触阶的空间。
 const core=h-1.03
 if(core>0)world.createCollider(R.ColliderDesc.cuboid(.125*s.w/(cross?s.steps:1),core/2,.125*s.d/(cross?1:s.steps)).setTranslation(x,s.base+core/2,z).setCollisionGroups(0x10006))
 }
 }
 g.ps=['p1','p2'].map((k,i)=>{
 const o=objs.find(q=>q.type===k)
 const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation((o.x+o.w/2)/4,.62+o.index*g.level,(o.y+o.d/2)/4).lockRotations().setCcdEnabled(true))
 world.createCollider(R.ColliderDesc.capsule(.27,.35).setFriction(0).setMass(75).setCollisionGroups(((2<<i)<<16)|65535),b)
 // 鞋底探针只承担支撑，切向抓地与负重阻力由 walk 计算。默认取均值会给脚底额外加上 0.35 的摩擦。
 const foot=world.createCollider(R.ColliderDesc.cuboid(.046,.085,.046).setTranslation(0,-.535,0).setMass(0).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Multiply).setCollisionGroups(0x200000),b)
 return {i,b,foot,glove:!!o.glove,skates:!!o.skates,falls:0,downTicks:0,guard:0,grounded:false,load:0,normal:v(0,1,0),floorFriction:1,traction:1,turnRate:0,peakSpeed:0,coasting:false,coastDistance:0,mass:75,grip:null,face:0,walk:0,speed:0,brace:0,charge:0,dx:0,dz:0,spin:0}
 })
 g.items=[];g.tables=[];g.pads=[]
 for(const o of objs.filter(o=>o.type==='block')){
 const base=o.index*g.level,w=o.w/4,h=o.height/4,d=o.d/4,mass=o.kg
 const boxes=rectangles(o.mask.map(String))
 if(o.airbag){
  const x=o.x/4,z=o.y/4,bevel=.49,points=[]
  for(const sx of [-1,1])for(const sz of [-1,1]){
   points.push(sx*w/2,-.025,sz*d/2,sx*(w/2-bevel),h,sz*(d/2-bevel))
  }
  const desc=R.ColliderDesc.convexHull(new Float32Array(points)).setTranslation(x+w/2,0,z+d/2)
   .setCollisionGroups(0x1000e).setFriction(1).setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
  const collider=world.createCollider(desc)
  g.floors.push(collider);g.pads.push({x,z,w,d,h,bevel,handle:collider.handle});continue
 }
 if(!o.movable){for(const [x,z,a,b] of boxes){const c=fixed(o.x/4+x,o.y/4+z,a,b,h,base,false);if(c)g.fixedTags.set(c.handle,{type:'fixedFurniture',sourceId:o.id,name:o.name})}if(o.surface)g.tables.push({x:o.x/4+w/2,z:o.y/4+d/2,w,d,top:base+h});continue}
 const heavy=mass>55||w>=2.5||d>=2.5||boxes.length>1
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x/4+w/2,base+(o.lift||0)/4+h/2+.006,o.y/4+d/2).enabledRotations(false,true,false).setLinearDamping(.64).setAngularDamping(2.9).setCcdEnabled(true))
 const restFriction=heavy?5.8:.55
 const parts=boxes.map(([x,z,a,b])=>world.createCollider(R.ColliderDesc.cuboid(a/2,h/2,b/2).setTranslation(x-w/2,0,z-d/2).setFriction(restFriction).setMass(mass*a*b*16/o.mask.length).setCollisionGroups(0x8ffff).setRestitution(.06),body))
 const price=o.deliver?o.value:0
 g.items.push({b:body,com:body.localCom(),c:parts[0],parts,boxes,w,h,d,mass,surface:!!o.surface,startTop:(o.lift||0)/4,padded:!!o.padded,kind:o.id,name:o.name,deliver:o.deliver,groundGrip:1,terrain:null,ground:base,clearance:0,restFriction,heavy,price,value:price,fragile:o.fragile?6:0,state:'floor',grips:[],lastHit:-1,lastDamage:-1,locked:0})
 }
 g.cargo=g.items.filter(o=>o.deliver)
 world.propagateModifiedBodyPositionsToColliders()
 for(const p of g.ps)sampleFeet(p,g.floors)
}
function tread(g,a){
 for(const s of g.stairs){
 if(!s.arc||a.y<s.base-.38)continue
 const pos=arcAt(s,a.x,a.z)
 if(!pos)continue
 const i=clamp(Math.floor(pos.u*s.steps),0,s.steps-1)
 return {i,y:s.base+(i+1)*s.rise,s,remaining:(1-pos.u)*s.len,fx:pos.fx,fz:pos.fz}
 }
 const s=g.stairs.find(o=>!o.arc&&hit(o,4*a.x,4*a.z)&&(a.y==null||a.y>o.base-.38))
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
 const topStep=t&&t.s.landing&&t.remaining<.45&&feet>=t.s.top-(walking?3*t.s.rise+.04:.024)
 const surface=topStep?t.s.top:t?t.y:Math.round(feet/g.level)*g.level
 const dy=surface-feet
 const mask=!t||rising?0:topStep?256:t.i%2?64:16
 if(mask!==p.soleMask){p.foot.setCollisionGroups(0x200000|mask);p.soleMask=mask}
 p.tread=!mask?null:topStep?t.s.landing:t.s.parts[t.i]
 p.floorFriction=p.traction=g.friction(a.x,a.z,feet)
 const was=p.onStairs;p.riser=t?.s.arc?t:t?.s
 p.onStairs=!!t
 const near=t||tread(g,{x:a.x+p.dx*.42,z:a.z+p.dz*.42,y:a.y})
 p.stairEffort=near?g.level/near.s.len:0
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
 const grip=o.grips[0],p=grip.p,a=p.b.translation(),at=o.b.translation()
 for(const s of g.stairs){
 if(s.arc){
 const t=arcAt(s,at.x,at.z)??arcAt(s,a.x,a.z)
 if(!t||a.y<s.base-.1||a.y>s.top+1)continue
 const forward=Math.max(0,t.fx*p.dx+t.fz*p.dz)
 const edge=((at.x-a.x)*t.fx+(at.z-a.z)*t.fz)*(arcAt(s,at.x,at.z)?0:1)
 const reach=e.x*Math.abs(t.fx)+e.z*Math.abs(t.fz)+forward*.4
 const target=t.u+(edge+reach)/s.len
 const height=s.base+clamp(Math.ceil(target*s.steps),0,s.steps)*s.rise
 return {forward,height,steer:0,steerZ:0}
 }
 const {fx,fz,cx,cz,len,wide}=s
 if(a.y<s.base-.05||a.y>s.top+1.05)continue
 const along=(at.x-cx)*fx+(at.z-cz)*fz,across=(at.x-cx)*(-fz)+(at.z-cz)*fx
 const r=fx?e.x:e.z,side=fx?e.z:e.x
 if(Math.abs(along)>len/2+r+.15||Math.abs(across)>wide/2+side)continue
 const forward=Math.max(0,fx*p.dx+fz*p.dz)
 const vel=p.b.linvel(),lead=forward*Math.min(.48,.25+Math.abs(vel.x*fx+vel.z*fz)*.12)
 const edge=along+r+lead+len/2
 const height=s.base+clamp(Math.ceil(edge/len*s.steps),0,s.steps)*s.rise
 const margin=Math.max(0,wide/2-side-.065),over=Math.abs(across)-margin
 const correction=wide/2>=side-.002&&over>0&&over<.34&&Math.abs(p.dx*fx+p.dz*fz)>.9&&!p.spin?-Math.sign(across)*Math.min(.28,over*2.9):0
 return {height,steer:-fz*correction,steerZ:fx*correction,forward}
 }
 return null
}
export function groundHeight(g,o){
 const a=o.b.translation(),t=tread(g,a)
 if(t)return t.y
 const deck=truckSurface(g,a.x,a.z)
 if(deck>0)return deck
 for(const pad of g.pads){
  const edge=Math.min(a.x-pad.x,a.z-pad.z,pad.x+pad.w-a.x,pad.z+pad.d-a.z)
  if(edge>0)return pad.h*clamp(edge/pad.bevel,0,1)
 }
 const tile=[Math.floor(a.x*4),Math.floor(a.z*4)].join()
 for(let i=g.tiles.length-1;i>0;i--)if(a.y-o.h/2>=i*g.level-.10&&g.tiles[i].has(tile))return i*g.level
 return 0
}
export function arrived(g,o,p,v,rx,rz){
 if(!o.deliver||o.grips.length||p.y>truckSurface(g,p.x,p.z)+o.h/2+.07||Math.abs(v.y)>1.2||o.clearance>.018)return false
 const {L,U,B,V}=g.bed
 return p.x-rx>=L-.005&&p.x+rx<=B+.005&&p.z-rz>=U-.005&&p.z+rz<=V+.005
}


