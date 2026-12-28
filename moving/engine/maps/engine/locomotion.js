// 以 Rapier 动态胶囊承重。只在支持平面内施力，重力与接触法向冲量交给求解器。
// 设计参考 Bepu CharacterMotionConstraint 的切向约束和 Ecctrl 的支撑面判断。
import {H,G,clamp,len,v} from './mechanics.js'
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
export function sampleFeet(p,floors){
 const c=p.b.collider(0),s=p.b.linvel()
 let best=null
 for(let i=0;i<floors.length+(p.tread?1:0);i++){
 const stair=i===floors.length
 const floor=stair?p.tread:floors[i]
 const h=floor.contactCollider(stair?p.foot:c,p.grounded?.035:.018)
 if(!h||h.normal1.y<.62||dot(s,h.normal1)>1.25)continue
 if(!best||h.distance<best.distance)best=h
 }
 p.grounded=!!best
 p.normal=best?.normal1??v(0,1,0)
 p.slope=Math.acos(clamp(p.normal.y,0,1))
 p.load=p.grounded?p.mass*G*p.normal.y:0;p.groundLimit=0;p.driveForce=0;p.resistance=0
}
// 遇到脚边的散件时屈膝收力。只减去人的迎面速度，让 Rapier 继续处理推挤、旋转和碰撞。
// 不改变货物已有的动量、投掷速度、墙壁碰撞或沿物品侧面滑过的速度。
export function cushion(p,items){
 if(!p.grounded||p.downTicks||!p.traction)return
 const b=p.b,c=b.collider(0),a=b.translation()
 let u=b.linvel()
 const contactSpeed=1.6
 if(len(u.x,u.z)<contactSpeed)return
 let budget=H*90*p.traction
 for(const o of items){
 if(!budget||o.state!=='floor'||o.grips.length||o.clearance>.045||o.leaving&(2<<p.i))continue
 const at=o.b.translation(),near=.35+.5*len(o.w,o.d)+.65
 if(Math.abs(at.x-a.x)>near||Math.abs(at.z-a.z)>near||at.y-o.h/2>a.y+.62||at.y+o.h/2<a.y-.62)continue
 const other=o.b.linvel()
 if(Math.abs(other.y)>.65)continue
 for(const part of o.parts){
 const hit=c.castCollider(u,part,other,0,.12,true)
 if(!hit)continue
 // 人物胶囊锁定旋转，局部法线与世界法线一致。
 const n=hit.normal1,h=len(n.x,n.z)
 if(h<.45)continue
 const x=n.x/h,z=n.z/h,approach=x*u.x+z*u.z,closing=approach-x*other.x-z*other.z
 if(closing<=0)continue
 const distance=Math.max(0,(hit.time_of_impact-H)*closing)
 const allowed=Math.sqrt(contactSpeed**2+2*39*distance)
 const slow=Math.min(budget,approach-allowed)
 if(slow<=0)continue
 b.applyImpulse(v(-x*p.mass*slow,0,-z*p.mass*slow),true)
 budget-=slow;u=b.linvel()
 }
 }
}
// 方向键只表示施力方向和力度。速度由 Rapier 积分，不设定巡航速度。
export function walk(p,input,share=0,assisted=false,drag=false){
 if(!p.grounded){p.plant=null;return}
 const n=p.normal,s=p.b.linvel(),ratio=share/p.mass
 const load=p.mass+Math.max(0,p.grip?.lift||0)
 const pressure=G*load*n.y
 p.load=pressure
 p.groundLimit=pressure*(4750/(75*G))*p.traction
 if(!p.groundLimit){p.plant=null;return}

 // 在切平面内分解前进和侧滑，斜向按键不叠加额外蹬地力。
 const {x,z}=input,y=-(n.x*x+n.z*z)/n.y
 const magnitude=len(x,y,z),effort=Math.min(1,len(x,z)),moving=effort>.01
 const ux=moving?x/magnitude:0,uy=moving?y/magnitude:0,uz=moving?z/magnitude:0
 const normalSpeed=dot(s,n)
 const vx=s.x-n.x*normalSpeed,vy=s.y-n.y*normalSpeed,vz=s.z-n.z*normalSpeed
 const speed=len(vx,vy,vz)
 const forward=Math.max(0,vx*ux+vy*uy+vz*uz)
 const massScale=(p.mass/75)**.65
 const footing=p.traction**.60
 // 大件一端拖行时双手发力受限，着地部分的摩擦另由接触求解器处理。
 // 锁向只缩短主动迈步，不直接缩放已有速度。合抬时两端采用同一档步幅。
 const locked=p.lock||assisted&&p.grip.o.grips.some(g=>g.p.lock)
 const snow=p.powder?.level??0
 const depthCost=snow*(1+.27*Math.min(1,ratio))
 const pace=(p.grip?.o.pace??1)*(locked&&moving?.85:1)/(1+1.04*(p.stairEffort||0)+.42*depthCost)
 // 雪越深，拔脚时留给向前蹬地的力越少。接触阻力额外消耗水平动量。
 const stroke=snow?(.62+.23*p.powder.pulse):1
 const muscle=3000*massScale*(1-snow*(1-stroke))
 // 步频提高后每步能传递的力下降。没有速度阈值，外力可使人物继续加速。
 // 抵墙倒退、保持朝向时第一步仍可正常发力，持续倒退时步幅受限。
 const stride=p.grip?.steady&&moving?1:effort
 // 稳住朝向、缩短步幅时可以更多借用腿部力量，但每米需要更多步。
 // 缩短步幅，让推进曲线与迈步损耗一起按档位缩放。外力和冰面的惯性仍由刚体积分。
 const skate=p.skates&&!drag&&!p.onStairs&&snow<.1
 const cadence=forward/pace*(skate?.82:1)
 const pull=drag?.4*p.floorFriction*G*Math.max(0,share-(p.grip.lift||0)):0
 const drive=(stride+.6*(stride-effort))*(muscle*pace/(1+.09*cadence*cadence)+pull+.065*share*forward)
 // 制动只消除偏离前进方向的速度；松键时消除全部切向速度。
 let brake=drag?1250*massScale:4750*massScale/(1+2.8*ratio)**2
 let response=p.grip?19:1/H
 if(p.coast>0&&!moving){response=1/p.coast;p.coast=Math.max(0,p.coast-H)}
 else p.coast=0
 if(assisted&&!moving&&p.grip.o.grips.some(g=>g.p.spin)){
 const pivot=p.spin&&p.grip.o.grips.filter(g=>g.p.spin).length===1
 brake=pivot?1800:165
 response=pivot?35:4
 }
 // 滚轮的侧向抓地与刹车力较小，不直接改刚体速度。
 if(skate){brake*=moving?.32:.145;response=Math.min(response,moving?9:4.5)}
 if(snow&&moving){brake*=1-.48*snow;response=Math.min(response,13/snow)}
 const lx=vx-forward*ux,ly=vy-forward*uy,lz=vz-forward*uz
 // 台阶站稳后用受限的静摩擦抵消手上残余拉力。若外力超过抓地预算仍会滑动。
 let ex=lx,ez=lz
 const brace=!moving&&speed<.12&&p.grip&&p.grip.o.grips.some(g=>g.p.onStairs)
 if(brace&&!p.grip.o.grips.some(g=>g.p.dx||g.p.dz||g.p.spin)){
 const a=p.b.translation()
 if(!p.plant||len(a.x-p.plant.x,a.z-p.plant.z)>.055)p.plant=a
 ex+=(a.x-p.plant.x)*9;ez+=(a.z-p.plant.z)*9
 response=55
 }else p.plant=null
 const correction=footing*Math.min(brake/Math.max(.0001,len(ex,ly,ez)),p.mass*response)
 // 蹬地、侧向制动和在坡上站稳共享同一份抓地力。
 const fx=drive*ux-correction*ex-n.x*pressure
 const fy=drive*uy-correction*ly+G*load-n.y*pressure
 const fz=drive*uz-correction*ez-n.z*pressure
 const demand=len(fx,fy,fz)
 const bound=Math.min(1,p.groundLimit/Math.max(.0001,demand))
 p.driveForce=demand*bound
 // 接触损耗与速度、支撑负荷、地面摩擦有关，迈步的附加损耗随速度平方上升。
 // 只从已有动量中消耗能量，低速时阻力不能把人推向反方向。
 const rolling=(12+84*stride)*p.floorFriction
 const strideLoss=6*stride*speed/pace
 const shortStep=(stride-effort)*90*speed
 // 在台阶上轮流落脚、抬腿需要做功，沿梯向的步幅比平地短。
 const climbing=p.stairEffort?effort*95*(load/75):0
 const plowing=depthCost*(210+31*speed)*massScale
 const resistance=Math.min((rolling+strideLoss)*(skate?.57:1)+shortStep+climbing+plowing,p.mass/H)
 const sideLoss=Math.min(resistance,Math.max(0,p.mass/H-correction*bound))
 const cross=resistance-sideLoss
 const rx=vx*resistance-lx*cross,ry=vy*resistance-ly*cross,rz=vz*resistance-lz*cross
 p.resistance=len(rx,ry,rz)
 p.b.applyImpulse(v((fx*bound-rx)*H,(fy*bound-ry)*H,(fz*bound-rz)*H),true)
}

