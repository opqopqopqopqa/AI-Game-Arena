import {observe} from './survey-api.js'
import {initAnimals,walkAnimals,animalContacts,holdAnimal,freeAnimal,boardAnimal} from './wildlife.js'
import {dt,toss,checkPull,chargeGrip} from './throwing.js'
export {loadInfo} from './throwing.js'
import {propagate} from './chain.js'
import {initEquipment,collectEquipment,wrapCargo} from './equipment.js'
import {initClutter,clutterStep} from './clutter.js'
import {initSprings,queueJump,launchJumps,airStep,rebounds} from './spring.js'
import {construct,stepFeet,groundHeight,stairCarry,arrived} from './world.js'
import {snowField,sinkStep} from './snow.js'
import {sampleFeet,cushion} from './locomotion.js'
import {H,radians,footGrip,faceStep,capacity,anchor,angle,rot,normalize,v,clamp,len,solve,freeMove,support,extent} from './grip.js'
import {impacts,checkTurn,recover,slide} from './fall.js'
import {Wear} from './wear.js'
import R from '@dimforge/rapier3d-deterministic-compat'
let boot
export function init(){return boot??=R.init()}
export class TestArena{
 constructor(map,notify){
 this.floors=[];this.multi=true;this.map=map
 this.relays=[];this.bestChain=0;this.notify=notify;this.world=new R.World(v(0,-20,0));this.world.timestep=H;this.world.numSolverIterations=8
 this.wear=new Wear();this.done=0;this.broken=0;this.score=0;this.loss=0;this.auto=null;this.time=0;this.walls=[];this.solids=[]

 if(map.expandedIce)this.snow=snowField(map)
 try{construct(this,map);initSprings(this);initClutter(this);initEquipment(this);initAnimals(this);if(this.snow)for(const p of this.ps)sinkStep(this,p);this.observer=observe(this)}catch(e){this.world.free();throw e}
 }
 getMapInfo(){return this.observer.map()}
 getGameState(){return this.observer.state()}
 setGloves(flags){
 for(const p of this.ps)p.glove=!!flags[p.i]
 for(const o of this.items)if(o.grips.length)support(o)
 }

 free(){this.world.free()}
 // 接触探测只向操作层提供墙面法线。碰墙由 Rapier 在实际接触点求解。
 senseWalls(o){
 const grip=o.grips[0]
 if(!grip||o.heavy)return
 grip.walls=[]
 for(const {wall} of this.solids){
 const hit=wall.contactCollider(o.c,.055)
 if(hit&&Math.abs(hit.normal1.y)<.15)grip.walls.push({nx:hit.normal1.x,nz:hit.normal1.z})
 }
 }
 blocked(a,b){
 for(const [x,z,w,d,from,to,yaw] of this.walls){
 if(this.multi&&(a.y<from||a.y>to))continue
 let lo=0,hi=1
 const p=rot(a.x-x,a.z-z,-yaw),q=rot(b.x-x,b.z-z,-yaw)
 for(const [a0,a1,c,u] of [[p.x,q.x,0,w],[p.z,q.z,0,d]]){
 const f=(a1-a0)||.0000001,q=(c-u-a0)/f,t=(c+u-a0)/f
 lo=Math.max(lo,Math.min(q,t));hi=Math.min(hi,Math.max(q,t))}
 if(lo<hi)return true
 }return false
 }
 near(p,preferBase=false){
 if(p.downTicks)return null
 const a=p.b.translation();let best=null,min=1.32
 for(const o of this.items){
 if(o.mode==="charge"||p.under===o||o.state!=='floor'||o.grips.length>=(o.heavy?2:1)||o.locked>this.time)continue
 const b=o.b.translation(),q=angle(o.b),l=rot(a.x-b.x,a.z-b.z,-q)
 let x,z,delta=Infinity
 for(const [bx,bz,w,d] of o.boxes){
 const u=clamp(l.x,bx-(o.w+w)/2,bx+(w-o.w)/2),v=clamp(l.z,bz-(o.d+d)/2,bz+(d-o.d)/2)
 const dist=len(l.x-u,l.z-v)
 if(dist<delta){x=u;z=v;delta=dist}
 }
 const point=rot(x,z,q)
 if(this.multi&&Math.abs(a.y-.62-o.ground)>1.18)continue
 const elevated=b.y-o.h/2-o.ground>.23&&!o.grips.length&&!o.surface
 if(o.animal&&len(l.x,l.z)>o.r+1.12)continue
 const priority=delta+(o.animal?.12:0)+(elevated?(preferBase?1.29:-.57):0)
 if(delta>=1.32||priority>=min||b.y>o.h/2+1.25+o.ground||this.blocked(elevated?{x:a.x,z:a.z,y:Math.max(a.y,b.y-o.h/2+.06)}:a,{x:b.x+point.x,z:b.z+point.z}))continue
 const scale=.58/(delta||1)
 let hx=x+(l.x-x)*scale,hz=z+(l.z-z)*scale
 if(o.grips.some(g=>len(g.x-hx,g.z-hz)<.74))continue
 if(!o.heavy){
 // 轻件以重心对准胸口。无论从边还是角接近，双手始终朝向同一面。
 // 刚放手就重新抓取时，角色有可能与货物同心。用面向确定抓取边。
 const depth=len(l.x,l.z),dir=depth>1e-5?{x:l.x/depth,z:l.z/depth}:rot(0,-1,p.face-q)
 const ux=dir.x,uz=dir.z
 const edge=o.animal||o.kind==='vase'?o.w/2:.5/Math.max(Math.abs(ux)/o.w,Math.abs(uz)/o.d)
 const reach=edge+.48
 best={o,p,x:ux*reach,z:uz*reach,ax:ux*edge,az:uz*edge}
 }else best={o,p,x:hx,z:hz,ax:x,az:z}
 min=priority
 }return best
 }
 mask(o){
 o.stepLift=false
 const vase=o.kind==='vase'&&o.grips.length>0
 if(o.kind==='vase'){
 // 圆瓶在手中不能被家具搓转，放手后恢复绕竖轴转动和接触摩擦。
 if(vase)o.b.setAngvel(v(0,0,0),true)
 o.b.setEnabledRotations(false,!vase,false,true)
 }
 for(const part of o.parts){
 part.setFriction(o.animal?(o.grips.length?.044:o.restFriction):vase?0:o.grips.length?.40:o.restFriction)
 part.setFrictionCombineRule(o.animal||vase?R.CoefficientCombineRule.Min:R.CoefficientCombineRule.Average)
 }
 o.dampingScale=undefined;o.b.setLinearDamping(o.grips.length?.065:.64);o.b.setAngularDamping(o.grips.length?.75:2.9)
 this.updateGroups(o)
 }
 updateGroups(o){
 let mask=65535&~(o.leaving||0)
 // 抱起后仍保留人与家具的碰撞，手臂受阻会推回身体。
 for(const c of o.parts)c.setCollisionGroups(0x80000|mask)
 }
 separate(o){
 // 只延后恢复松手者和这件货物之间的碰撞。可以沿边退出，不能向中心穿行。
 for(const p of this.ps){
 const bit=2<<p.i
 if(!(o.leaving&bit))continue
 const hit=o.c.contactCollider(p.b.collider(0),0)
 if(!hit||hit.distance>=-.001){
 o.leaving&=~bit
 this.updateGroups(o)
 continue
 }
 const a=p.b.translation(),b=o.b.translation(),s=p.b.linvel()
 const x=b.x-a.x,z=b.z-a.z,r2=x*x+z*z
 const into=s.x*x+s.z*z
 if(r2>1e-8&&into>0){
 const k=-p.mass*into/r2
 p.b.applyImpulse(v(k*x,0,k*z),true)
 }
 }
 }
 attach(g){
 const {o,p}=g
 if(p.downTicks)return
 if(o.animal)holdAnimal(o)
 this.observer?.gripChange(p.i)
 o.leaving&=~(2<<p.i)
 o.chain=null;p.coast=0;p.grip=g;o.grips.push(g);p.charge=0
 g.age=g.w=g.over=0;g.reach=len(g.x,g.z)
 g.offset=radians(Math.atan2(-g.x,-g.z));g.heading=radians(angle(o.b)+g.offset)
 this.mask(o);support(o);this.notify('grab',o);wrapCargo(this,p)
 }
 release(p,follow=true){
 if(!p.grip)return
 const g=p.grip,o=g.o
 this.observer?.gripChange(p.i)
 this.syncDrag=false
 // 松手只解除抓点。保留家具原有线速度和角速度，重叠时允许退出。
 if(!o.heavy){
 const hit=o.c.contactCollider(p.b.collider(0),0)
 if(hit&&hit.distance<-.01)o.leaving|=2<<p.i
 }
 o.grips=o.grips.filter(g=>g.p!==p)
 if(o.animal&&!o.grips.length)freeAnimal(this,o)
 p.grip=null;p.charge=0;this.mask(o);support(o)
 if(!o.grips.length&&g.followThrow){
 o.thrownAt=this.time;o.locked=this.time+.28
 }
 if(this.auto&&follow){if(!p.i&&this.ps[1].grip?.o===o)this.release(this.ps[1],false);this.auto=null}
 }
 toggle(i,base=false){
 const p=this.ps[i];if(p.downTicks)return
 if(i)this.auto=null
 if(p.grip){this.release(p);this.notify('drop');return}
 const g=this.near(p,base);if(g)this.attach(g);else this.notify('miss')
 }
 manual(){this.auto=null;this.syncDrag=false}
 partner(){
 const [a,b]=this.ps
 if(a.downTicks||b.downTicks)return
 this.syncDrag=false
 if(this.auto){
 const partner=this.auto
 this.auto=null
 if(b.grip?.o===partner.o){
 this.release(b,false)
 // 松手后顺势走两步，避免急停的搭档成为沙发前面的障碍。
 b.coast=.45
 }
 this.notify('off',a.grip?.o)
 return
 }
 if(!a.grip&&this.near(a)?.o.heavy)this.toggle(0)
 if(!a.grip?.o.heavy){this.notify('need');return}
 const g=a.grip
 if(b.grip&&(b.grip.o!==g.o||!g.o.balanced))this.release(b)
 this.auto={o:g.o,x:-g.x,z:-g.z,ax:-g.ax,az:-g.az,p:b}
 const o=g.o
 if(o.boxes.length>1){
 let best=Infinity,choice
 for(const [bx,bz,w,d] of o.boxes)for(let side=0;side<4;side++){
 const [nx,nz]=[[0,1],[0,-1],[1,0],[-1,0]][side]
 const size=nx?d:w
 for(let j=0;j<=Math.ceil(size*5);j++){
 const u=(j/Math.ceil(size*5)-.5)*size
 const ax=bx-o.w/2+nx*w/2+(nx?0:u),az=bz-o.d/2+nz*d/2+(nz?0:u),x=ax+nx*.58,z=az+nz*.58
 if(o.boxes.some(([cx,cz,w,d])=>Math.abs(x-cx+o.w/2)<w/2+.36&&Math.abs(z-cz+o.d/2)<d/2+.36))continue
 const dx=ax-g.ax,dz=az-g.az,f=clamp(-(g.ax*dx+g.az*dz)/Math.max(.01,dx*dx+dz*dz),0,1)
 const err=len(g.ax+dx*f-o.com.x,g.az+dz*f-o.com.z)+Math.abs(.5-f)*.68+.08*len(x+g.x,z+g.z)
 if(err<best){best=err;choice={x,z,ax,az}}
 }
 }
 if(!choice){this.auto=null;this.notify('miss');return}
 Object.assign(this.auto,choice)
 }
 this.notify('assist')
 }
 toss(i,dir){return toss(this,i,dir)}

 breakWindow(pane,point){
 if(pane.broken)return
 pane.broken=true
 const pieces=pane.parts??[pane]
 for(const {wall} of pieces){
 wall.setEnabled(false)
 this.wallHandles.delete(wall.handle)
 }
 this.walls=this.walls.filter(x=>!pieces.some(p=>p.block===x))
 this.solids=this.solids.filter(x=>!pieces.some(p=>p.wall===x.wall))
 this.notify('glass',pane.o,{point})
 }
 // 在求解碰撞前检测下一子步的投掷接触，避免货物先撞停再破窗。
 thrownGlass(o){
 if(o.state!=='floor'||o.grips.length||o.thrownAt==null||this.time-o.thrownAt>1.95)return
 const a=o.b.translation(),v=o.prev,speed=Math.hypot(v.x,v.z)
 if(speed<1.35)return
 const margin=.01+speed*H,r=Math.hypot(o.w,o.d,o.h)*.5+margin
 for(const pane of this.glass.values()){
 if(pane.broken)continue
 for(const {wall,block:[x,z,w,d,lo,hi,q]} of pane.parts){
 if(a.y+r<lo||a.y-r>hi||Math.hypot(a.x-x,a.z-z)>r+w+d)continue
 if(Math.abs(v.x*Math.sin(q)+v.z*Math.cos(q))<1.35)continue
 for(const c of o.parts){
 const hit=c.contactCollider(wall,margin)
 if(!hit)continue
 const n=hit.normal1,closing=v.x*n.x+v.z*n.z
 if(closing>1.1&&hit.distance<=.012+H*closing){
 this.breakWindow(pane,hit.point1)
 return
 }
 }
 }
 }
 }
 waypoint(start,goal,held){
 // 同层寻路。使用各子碰撞体在局部的真实投影，允许进入展品凹槽。
 const walls=this.walls.filter(a=>start.y>=a[4]&&start.y<=a[5])
 const obstacles=this.items.filter(o=>o.state==='floor'&&Math.abs(o.ground+.62-start.y)<1.4).map(o=>{
 const a=o.b.translation(),q=angle(o.b)
 return {a,gap:o.mass<35?.23:.36,co:Math.cos(q),si:Math.sin(q),boxes:o.boxes.map(([x,z,w,d])=>[x-o.w/2,z-o.d/2,w/2,d/2])}
 })
 const other=this.ps[0].b.translation(),at=Math.round((start.y-.62)/this.level),floor=this.tiles[at]
 function overlaps(x,z,w,d,gap=.37){return Math.max(0,Math.abs(x)-w)**2+Math.max(0,Math.abs(z)-d)**2<gap**2}
 const ok=(x,z)=>{
 if(!floor?.has(Math.floor(x*4)+','+Math.floor(z*4)))return false
 if((other.x-x)**2+(other.z-z)**2<.71**2)return false
 for(const [a,b,w,d,,,q] of walls){const l=rot(x-a,z-b,-q);if(overlaps(l.x,l.z,w,d))return false}
 for(const {a,co,si,boxes,gap} of obstacles){
 const dx=x-a.x,dz=z-a.z
 if(Math.abs(dx)>3||Math.abs(dz)>3)continue
 const u=dx*co-dz*si,v=dz*co+dx*si
 for(const [bx,bz,w,d] of boxes)if(overlaps(u-bx,v-bz,w,d,gap))return false
 }
 return true
 }
 const step=.18,open=[],seen=new Set()
 let best={x:start.x,z:start.z,u:0,v:0,g:0,h:len(goal.x-start.x,goal.z-start.z)}
 open.push(best)
 while(open.length&&seen.size<7500){
 let j=0
 for(let i=1;i<open.length;i++)if(open[i].f<open[j].f)j=i
 const n=open[j];open[j]=open.at(-1);open.pop()
 if(n.h<best.h)best=n
 if(n.h<.17)break
 for(const [du,dv] of [[0,-1],[0,1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]]){
 const u=n.u+du,v=n.v+dv,id=u*1000+v
 if(seen.has(id))continue
 seen.add(id)
 const x=start.x+step*u,z=start.z+step*v
 if(!ok(x,z))continue
 const h=len(goal.x-x,goal.z-z),g=n.g+step*(du*dv?1.414:1)
 open.push({x,z,u,v,h,g,f:g+1.28*h,parent:n})
 }
 }
 while(best.parent&&best.parent.parent){
 const x=best.x-start.x,z=best.z-start.z
 if(len(x,z)<1.18&&[.25,.5,.75].every(t=>ok(start.x+x*t,start.z+z*t)))break
 best=best.parent
 }
 return {x:best.x,z:best.z}
 }
 step(input){
 this.time+=dt
 for(const p of this.ps){
 recover(p)
 const c=p.downTicks||p.stumble?{x:0,z:0,spin:0}:input[p.i]
 queueJump(p,c.jump)
 if(c.x||c.z||c.spin)p.coasting=false
 else if(p.dx||p.dz){p.coasting=true;p.coastDistance=0}
 p.dx=c.x;p.dz=c.z;p.spin=c.spin;p.lock=!!c.lock;p.legacy=!!c.legacy
 chargeGrip(p,c)
 }
 const [a,b]=this.ps
 if(this.syncDrag&&!b.charge&&a.grip&&b.grip?.o===a.grip.o&&!b.dx&&!b.dz&&!b.spin){
 b.dx=a.dx;b.dz=a.dz
 }
 if(this.auto){
 const g=this.auto,p=g.p
 if(!p.grip){
 const a=p.b.translation(),b=g.o.b.translation(),off=rot(g.x,g.z,angle(g.o.b)),target={x:b.x+off.x,z:b.z+off.z}

 const cross=false,crossing=false,dest=target
 const gap=len(a.x-dest.x,a.z-dest.z),direct=!this.blocked(a,dest)
 if(Math.abs(a.y-.62-g.o.ground)>1.3){this.auto=null;this.notify('separateFloors')}
 else if(!cross&&gap<.1&&direct){const {o,p,x,z,ax,az}=g;this.attach({o,p,x,z,ax,az})}
 else {
 if(!crossing&&(!g.path||g.next<this.time||g.cross!==cross)){g.path=this.waypoint(a,dest,g.o);g.next=this.time+.073}
 g.cross=cross
 const next=crossing||gap<.7&&direct?dest:g.path
 const speed=p.b.linvel(),c=normalize((next.x-a.x-speed.x*.044)*1.35,(next.z-a.z-speed.z*.044)*1.35,1)
 p.dx=c.x;p.dz=c.z
 }
 }else if(!p.charge){p.dx=this.ps[0].dx;p.dz=this.ps[0].dz;p.spin=0}
 }

 for(const p of this.ps){
 if(p.grip?.o.grips.length===2&&len(p.dx,p.dz)>.1)p.grip.travel={x:p.dx,z:p.dz}
 checkTurn(this,p)
 }
 launchJumps(this)
 for(let sub=0;sub<2;sub++)this.integrate()
 this.observer.finish()
 }
 integrate(){

 {
 let stepped=false
 for(const p of this.ps)if(stepFeet(this,p))stepped=true
 if(stepped)this.world.propagateModifiedBodyPositionsToColliders()
 }
 for(const p of this.ps){sampleFeet(p,this.floors);if(this.snow)sinkStep(this,p)}
 for(const p of this.ps)airStep(this,p)
 for(const p of this.ps){if(p.downTicks)slide(p,this.time);else if(!p.grip)freeMove(p)}
 for(const o of this.items){
 if(o.state!=='floor')continue

 o.ground=groundHeight(this,o)
 const at=o.b.translation()
 o.groundGrip=this.friction(at.x,at.z,o.ground)
 // 只有接近台面时才抬高手；箱子和桌子始终是两个独立的刚体。
 o.counter=0
 o.stairCarry=o.grips.length&&!o.heavy?stairCarry(this,o,extent(o)):null
 // 抬过台阶立面时放松向台阶的挤压摩擦，避免箱子夹在身体与踢面之间。
 const stepLift=!!o.stairCarry&&o.stairCarry.forward>0&&at.y-o.h/2<=o.stairCarry.height+.08
 if(stepLift!==!!o.stepLift){
 o.stepLift=stepLift
 for(const part of o.parts){
 part.setFriction(stepLift?.05:.40)
 part.setFrictionCombineRule(stepLift?R.CoefficientCombineRule.Min:R.CoefficientCombineRule.Average)
 }
 }
 if(o.grips.length&&!o.heavy){
 const see=(x,z,w,d,top,yaw)=>{
 if(top<=o.ground||top>o.ground+1.12||at.y-o.h/2<top-.14)return
 const l=rot(at.x-x,at.z-z,-yaw),e=extent(o)
 if(Math.abs(l.x)<w/2+e.x+.08&&Math.abs(l.z)<d/2+e.z+.08)o.counter=Math.max(o.counter,top)
 }
 for(const c of this.tables)see(c.x,c.z,c.w,c.d,c.top,0)
 for(const b of this.items)if(b!==o&&b.surface&&b.state==='floor'){
 const u=b.b.translation();see(u.x,u.z,b.w,b.d,u.y+b.h/2,angle(b.b))
 }
 }
 // 离地保留原有空气阻尼，落地额外阻力跟随地面，避免无摩擦时暗中刹停。
 if(!o.grips.length){
 const scale=o.clearance<.015?o.groundGrip:1
 if(o.dampingScale!==scale){
 o.b.setLinearDamping(.065+.575*scale)
 o.b.setAngularDamping(.75+2.15*scale)
 o.dampingScale=scale
 }
 }else o.dampingScale=undefined
 // 货道有阻尼滚轮，沿轨道减速。只有贴住滑梯的自由货物受影响。
 const chute=this.chute
 if(chute&&!o.grips.length&&o.parts.some(c=>chute.ramp.contactCollider(c,.015))){
 const u=o.b.linvel(),sn=this.level/Math.hypot(this.level,chute.len),cs=chute.len/Math.hypot(this.level,chute.len)
 const tx=-cs*chute.fx,tz=-cs*chute.fz
 const j=-o.mass*(u.x*tx-u.y*sn+u.z*tz)*(1-Math.exp(-3.65*H))
 o.b.applyImpulse(v(j*tx,-j*sn,j*tz),true)
 }
 solve(o,this.world)
 this.wear.capture(o)
 if(o.grips.length)this.senseWalls(o)
 for(const g of [...o.grips]){
 if(g.followThrow){checkPull(this,g);if(!g.p.grip)continue}
 const heightGap=Math.abs(((o.pitching?anchor(g):o.b.translation()).y-o.h/2)-(g.p.b.translation().y-.62))
 g.over=((g.error>1.05||heightGap>1.93)&&g.age>.25)?(g.over||0)+H:0
 if(g.over>.14){this.release(g.p);this.notify('slip')}
 }
 o.prev=o.b.linvel()
 }
 for(const o of this.items)if(o.leaving&&o.state==='floor')this.separate(o)
 for(const p of this.ps)if(p.coasting)p.before=p.b.translation()
 for(const p of this.ps){cushion(p,this.items);p.incoming=p.b.linvel()}
 if(this.map.round)for(const o of this.items)this.thrownGlass(o)
 walkAnimals(this)
 this.world.step()
 this.wear.sample(this)
 rebounds(this)
 if(!this.map.round)for(const pane of this.glass.values()){
 if(pane.broken)continue
 let smash=false
 const pieces=pane.parts??[pane]
 for(const part of pieces)this.world.contactPairsWith(part.wall,c=>{
 const o=this.items.find(a=>a.state==='floor'&&a.parts.includes(c))
 if(o&&Math.abs(pane.o.axis==='x'?o.prev.z:o.prev.x)>3.25)smash=true
 })
 if(smash)this.breakWindow(pane)
 }
 propagate(this)
 impacts(this)
 animalContacts(this)
 clutterStep(this)
 collectEquipment(this)
 for(const p of this.ps){
 faceStep(p)
 const velocity=p.b.linvel()
 p.peakSpeed=Math.max(p.peakSpeed,len(velocity.x,velocity.z))
 if(p.coasting){
 const a=p.b.translation(),v=p.b.linvel()
 p.coastDistance+=len(a.x-p.before.x,a.z-p.before.z)
 if(len(v.x,v.z)<.035)p.coasting=false
 }
 }
 for(const o of this.items){
 if(o.state!=='floor')continue
 support(o)
 const b=o.b,pos=b.translation(),vel=b.linvel(),u=o.prev
 const dv=Math.hypot(vel.x-u.x,vel.y-u.y,vel.z-u.z)
 const {x:rx,z:rz}=extent(o)
 // 先结算本次着地碰撞，再计入货车，避免摔碎的货物仍按原价计分。
 if(o.animal){boardAnimal(this,o,pos,vel);continue}
 if(this.wear.settle(this,o,dv,vel.y-u.y))continue
  if(arrived(this,o,pos,vel,rx,rz)){
 o.state='in';this.done++;this.score+=o.value;b.setEnabled(false);this.notify('in',o)
 }else if(!o.pending&&dv>2.9&&this.time-o.lastHit>.38){o.lastHit=this.time;this.notify('hit',o)}
 }
 }
}
