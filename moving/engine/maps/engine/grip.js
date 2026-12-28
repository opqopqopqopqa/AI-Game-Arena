import R from '@dimforge/rapier3d-deterministic-compat'
import {H,G,v,clamp,len,rot,angle,normalize,capacity,anchor,extent,transform,wrap} from './mechanics.js'
import {walk} from './locomotion.js'
import {heightAt} from './duplex.js'
export * from './mechanics.js'

export function support(o){
 const p=o.b.translation(),bounds=extent(o)
 if(o.terrain){
 const left=o.terrain(p.x-bounds.x),right=o.terrain(p.x+bounds.x)
 const grade=(left-right)/(bounds.x*2)
 o.grade=grade
 o.ground=o.heavy&&o.grips.length===2?(left+right)/2:left
 }
 o.clearance=Math.max(0,p.y-bounds.y-o.ground)
 if(o.terrain&&o.heavy){
 let gap=Infinity
 for(const x of [-o.w/2,o.w/2])for(const z of [-o.d/2,o.d/2]){
 const c=transform(o.b.rotation(),x,-o.h/2,z)
 gap=Math.min(gap,p.y+c.y-o.terrain(p.x+c.x))
 }
 o.clearance=Math.max(0,gap)
 }
 const [a,b]=o.grips
 o.raised=o.clearance>.115
 o.capacity=o.grips.reduce((s,g)=>s+capacity(g.p),0)
 o.balanced=!o.heavy||!!(a&&!b&&o.mass<=o.capacity)
 if(a&&b){
 // 两个抓点连线在重心上的投影决定各自需要承担的载荷。
 const dx=b.ax-a.ax,dz=b.az-a.az,l2=dx*dx+dz*dz
 const f=clamp(-((a.ax-o.com.x)*dx+(a.az-o.com.z)*dz)/Math.max(l2,.001),0,1)
 const residual=len(a.ax-o.com.x+f*dx,a.az-o.com.z+f*dz)
 o.balanced=residual<.48&&f>.10&&f<.90
 a.share=1-f;b.share=f
 if(o.balanced&&o.mass<=o.capacity){
 // 两人各自不超过额定承重，多出的部分交给更有余力的一人。
 a.share=clamp(a.share,1-capacity(b.p)/o.mass,capacity(a.p)/o.mass)
 b.share=1-a.share
 }
 if(!o.balanced)a.share=b.share=.5
 }else if(a)a.share=1
 o.canLift=o.balanced&&!!a&&o.mass<=o.capacity
 o.pace=!a?1:!o.canLift?.15:o.mass*5<=o.capacity*3?1:.5
 o.style=!a?'idle':!o.canLift?'drag':o.pace===1?'carry':'strain'
 o.drag=!o.canLift||!o.raised
}
const yawI=o=>o.mass*(o.w*o.w+o.d*o.d)/12
function impulse(b,x,z){b.applyImpulse(v(x,0,z),true)}

// 接触间隙与重心分配只负责描述状态。抬起、滑落和落地由抓力与接触产生。
function vertical(g){
 const {o,p}=g,solo=o.heavy&&o.canLift&&o.grips.length===1
 const gripPoint=o.heavy?anchor(g):o.b.translation()
 const hand=solo?o.b.translation():gripPoint
 const pos=p.b.translation(),s=p.b.linvel(),vel=o.b.velocityAtPoint(hand)
 const reach=len(gripPoint.x-pos.x,gripPoint.z-pos.z)
 const leverage=clamp((2.02-reach)/.6,0,1)*clamp(g.age/.16,0,1)
 const height=o.style==='strain'?.265:o.heavy?.46:o.kind==='vase'?.36:.48
 let target=pos.y-.62+o.h/2+height
 if(o.counter)target=Math.max(target,o.counter+o.h/2+.12)
 if(p.onStairs && p.stairEffort && o.canLift){
 const ahead=-((hand.x-pos.x)*p.riser.fx+(hand.z-pos.z)*p.riser.fz)*p.stairEffort
 target-=clamp(ahead*.7,-1.09,.81)
 }
 if(o.stairCarry){
 const {height:ledge,forward}=o.stairCarry
 // 箱底须越过它覆盖的最高台阶。上楼时提前抬手，下楼时保持最小余量。
 const floor=pos.y-.62
 target=Math.max(target,Math.min(floor+1.79,ledge+.11+.29*forward)+o.h/2)
 }
 // 抱物上楼时看前沿将经过的踏步，提前抬高手臂。仍受臂展、承重和抓点力限制。
 if(!o.heavy&&o.terrain===heightAt){
 const front=hand.x-extent(o).x
 const lead=clamp(Math.max(-s.x*.18,-p.dx*.38),0,.84)
 const ledge=heightAt(front-lead)
 target=Math.max(target,Math.min(pos.y-.62+1.57,ledge+.19)+o.h/2)
 }
 if(o.heavy&&o.canLift&&o.terrain===heightAt){
 // 双人抬大件时，下方的人根据抓点下的踏面抬高手，减少底面撞到棱角。
 const uphill=p.dx<-.1&&o.grips.some(h=>h.p.onStairs)
 const level=heightAt(hand.x-(uphill?.63:.27))
 target=Math.max(target,Math.min(pos.y-.62+(uphill?1.44:1.13),level+(uphill?.78:.41))+o.h/2)
 }
 const share=o.mass*g.share
 const want=share*((p.air&&!p.grounded?0:1)+5.9*(target-hand.y)-.97*(vel.y-s.y))
 // 单端只能卸掉一部分接触压力，同时受握力上限和手臂伸展约束。
 // 满载仍需要短暂的起举余力。拖动只卸掉部分地面压力。
 const limit=o.canLift?capacity(p)+.40*share:Math.min(capacity(p)*.9,share*.42)
 g.lift=clamp(want,0,limit*leverage)
 const j=g.lift*G*H
 // 单人举大件时手腕提供平衡力矩，等效为在重心上托。合抬时修正不等分重产生的力矩。
 o.b.applyImpulseAtPoint(v(0,j,0),hand,true)
 if(o.canLift&&o.grips.length===2){
 const q=o.b.rotation(),lever=transform(q,g.ax,0,g.az)
 o.b.applyTorqueImpulse(v(lever.z*share*G*H,0,-lever.x*share*G*H),true)
 }
 p.b.applyImpulse(v(0,-j,0),true)
}
// 仅在双人抬物跨台阶时开放沿楼梯方向的俯仰。松手后让物体在重力下落稳再锁回。
function stepPitch(o){
 const b=o.b
 const on=o.grips.length===2&&o.canLift&&o.grips.some(g=>g.p.onStairs)
 if(on&&!o.pitching){
 b.setEnabledRotations(true,true,true,true)
 o.pitching=true
 }
 if(!o.pitching)return
 const up=transform(b.rotation(),0,1,0)
 if(!on&&len(up.x,up.z)<.012&&len(b.angvel().x,b.angvel().z)<.14&&up.y>.99){
 const q=angle(b),w=b.angvel()
 b.setRotation({x:0,y:Math.sin(q/2),z:0,w:Math.cos(q/2)},true)
 b.setAngvel(v(0,w.y,0),true);b.setEnabledRotations(false,true,false,true)
 o.pitching=false
 }
}
function balance(o){
 const b=o.b,w=b.angvel(),up=transform(b.rotation(),0,1,0)
 const tilt=len(up.x,up.z)
 // 手腕只提供有限的防侧翻扭矩。坡道俯仰由两端真实高度差决定。
 const n=o.grips.length
 const safe=Math.max(0,tilt-(o.pitching?.735:.59))*95
 const k=(o.balanced?9:4)+safe
 // 两端跨越不同高度时让腕部顺着踏步扶正，避免把上端压回台阶。
 const climbing=o.terrain===heightAt&&o.canLift&&o.grips.some(g=>g.p.onStairs&&g.p.dx<-.1)
 const pitch=climbing?clamp(o.grade/Math.hypot(1,o.grade),0,.56):0
 let pitchZ=0,pitchX=0
 if(o.pitching&&n===2){
 const [p,q]=o.grips.map(g=>g.p.b.translation())
 const dz=q.z-p.z,dx=q.x-p.x,d=Math.hypot(dx,dz)
 if(d>.25){
 const slope=clamp((p.y-q.y)/Math.hypot(d,p.y-q.y),-.715,.715)
 pitchZ=slope*dz/d;pitchX=slope*dx/d
 }
 }
 const cap=(o.pitching?240:140)*n*H
 const I=o.mass*(o.h*o.h+o.d*o.d)/12
 const J=o.mass*(o.h*o.h+o.w*o.w)/12
 b.applyTorqueImpulse(v(clamp(((pitchZ-up.z)*(o.pitching?42:k)-w.x*(o.pitching?9:5))*I*H,-cap,cap),0,clamp(((up.x-pitch-pitchX)*(o.pitching?42:k)-w.z*(o.pitching?9:4))*J*H,-cap,cap)),true)
}
// 原地旋转和自动转向有独立的角加速度限制。方向键只给出目标朝向。
function steer(g,ratio,world){
 const p=g.p,moving=len(p.dx,p.dz)>.1,manual=p.spin
 // 物品正抵着墙，向外拉时不先绕身体转动。一次连续方向输入
 // 保持同一姿势，松键、换向或主动旋转后才退出，避免退到一半突然掉头。
 const fx=Math.sin(g.heading),fz=Math.cos(g.heading)
 const forward=fx*p.dx+fz*p.dz
 const same=g.escape&&g.escape.x*p.dx+g.escape.z*p.dz>.985
 if(!moving||manual||p.lock||!same)g.escape=null
 if(!p.legacy&&!p.lock&&!manual&&moving&&!g.escape&&forward<-.35&&
    g.walls?.some(({nx,nz})=>fx*nx+fz*nz<-.38&&p.dx*nx+p.dz*nz>.12)){
 g.escape={x:p.dx,z:p.dz}
 }
 g.steady=!manual&&!!(p.lock||g.escape)
 if(g.steady){
 g.w=0
 const pace=p.lock?1:forward<-.35?.68:forward>.35?.88:.78
 return {x:p.dx*pace,z:p.dz*pace}
 }
 const target=Math.atan2(p.dx,p.dz)
 let d=wrap(target-g.heading)
 // 接近到位时把浮点残差归零，避免相同朝向在不同运行时走进相反的制动分支。
 if(moving&&!manual&&Math.abs(d)<1e-10)d=0
 if(Math.abs(d)>3.06&&Math.abs(g.w)>.15)d=Math.sign(g.w)*Math.abs(d)
 const footing=Math.sqrt(p.traction)
 const limit=(g.o.style==='strain'?4.1:g.o.style==='drag'?2.5:6.1)*(.50+.50*footing)/(1+ratio*2.15)
 const accel=limit*(.5+.5*footing)/(.095+.21*Math.min(1,ratio))
 const cap=limit*(1-.43*clamp((Math.abs(d)-.5)/1.9,0,1)*Math.min(1,len(p.b.linvel().x,p.b.linvel().z)/4))
 let requested=manual?manual*Math.min(3.1,limit):moving?Math.sign(d)*Math.min(cap,Math.sqrt(2*accel*Math.abs(d))):0
 g.w+=clamp(requested-g.w,-accel*H,accel*H)
 const arrived=moving&&!manual&&g.w*d>0&&Math.abs(g.w*H)>=Math.abs(d)-1e-10
 if(arrived)g.w=d/H
 const heading=arrived?target:g.heading+g.w*H
 const base=p.b.translation(),q=heading-g.offset
 const goal=v(base.x+g.reach*Math.sin(heading),Math.max(g.o.ground+g.o.h/2+.01,g.o.b.translation().y),base.z+g.reach*Math.cos(heading))
 const blocked=world.intersectionWithShape(goal,{x:0,y:Math.sin(q/2),z:0,w:Math.cos(q/2)},g.o.c.shape,R.QueryFilterFlags.ONLY_FIXED)
 if(blocked)g.w=0
 else g.heading=heading
 const wide=clamp((Math.abs(d)-.5)/1.9,0,1)
 const pace=manual?1:1-.88*wide
 const travel=g.heading+d*(.38+.62*wide)
 return !moving||manual?{x:p.dx,z:p.dz}:{x:Math.sin(travel)*pace,z:Math.cos(travel)*pace}
}

// 抓点是家具局部坐标。按相对位置和相对速度求限力弹簧，校正冲量成对施加。
function couple(g){
 const {o,p}=g,b=o.b,a=p.b.translation(),q=angle(b)
 const socket=o.heavy?anchor(g):b.translation()
 const r=o.heavy?rot(g.x-g.ax,g.z-g.az,q):rot(0,-g.reach,g.heading)
 const u=b.velocityAtPoint(socket),s=p.b.linvel()
 const ex=a.x-socket.x-r.x,ez=a.z-socket.z-r.z
 const w=o.heavy?b.angvel().y:g.w
 const reduced=1/(1/p.mass+1/o.mass)
 const freq=o.heavy?26:34
 const cap=(o.drag?1500:2250)*Math.min(1,g.age/.11)
 const f=normalize(reduced*(freq*freq*ex+1.82*freq*(s.x-u.x-w*r.z)),
                   reduced*(freq*freq*ez+1.82*freq*(s.z-u.z+w*r.x)),cap)
 g.pull=len(f.x,f.z);g.error=len(ex,ez)
 const j=v(f.x*H,0,f.z*H)
 b.applyImpulseAtPoint(j,socket,true)
 impulse(p.b,-j.x,-j.z)
 // 将尚未松手这一端实际承受的水平冲量累计到本次投掷。
 if(g.followThrow){g.followThrow.x-=j.x;g.followThrow.z-=j.z}
 if(!o.heavy&&o.kind!=='vase'){
 const turn=wrap(g.heading-g.offset-q),iw=yawI(o)
 b.applyTorqueImpulse(v(0,clamp(iw*(125*turn+18*(g.w-b.angvel().y)),-220,220)*H,0),true)
 }
}
// 主动转动通过手施加有限力矩。另一端只有自身的脚力与手的约束。
function turnHeavy(o){
 const grips=o.grips
 const input=grips.reduce((s,g)=>s+(g.p.grounded?g.p.spin*g.p.traction:0),0)
 if(!input)return
 const target=clamp(input,-1,1)*(o.style==='carry'?.64:o.style==='strain'?.48:.28)*Math.sqrt(1.6/(1+o.mass/grips.reduce((s,g)=>s+g.p.mass,0)))
 const torque=clamp((target-o.b.angvel().y)*yawI(o)*22,-1200,1200)
 o.b.applyTorqueImpulse(v(0,torque*H,0),true)
}
export function solve(o,world){
 support(o)
 if(o.heavy)stepPitch(o)
 const n=o.grips.length
 if(!n)return
 for(const g of o.grips){g.age+=H;vertical(g)}
 if(o.heavy){balance(o);turnHeavy(o)}
 for(const g of o.grips){
 const p=g.p
 const input=o.heavy?{x:p.dx,z:p.dz}:steer(g,o.mass/p.mass,world)
 // 已抵墙时若玩家明确沿墙走，放松向墙挤的力。只调整本人的施力意图，保留惯性和转动。
 if(!o.heavy&&g.walls)for(const {nx,nz} of g.walls){
 const push=-(input.x*nx+input.z*nz),side=p.dx*nz-p.dz*nx
 if(push>0&&Math.abs(side)>.15){
 input.x=side*nz-.35*push*nx
 input.z=-side*nx-.35*push*nz
 }
 }
 // 上楼棱角挡住底边时先减小水平推力，让双手把上端抬过台阶。
 if(o.heavy&&o.canLift&&o.terrain===heightAt&&input.x<0&&o.clearance<.16&&o.grips.some(h=>h.p.onStairs))input.x*=.10
 if(o.stairCarry){input.x+=o.stairCarry.steer;input.z+=o.stairCarry.steerZ}
 walk(p,input,o.mass*g.share,n===2,!o.canLift)
 }
 for(const g of o.grips)couple(g)
}
export function freeMove(p){walk(p,{x:p.dx,z:p.dz})}
// 身体朝向与速度分开积分。低摩擦时转身慢，掉头时仍会沿原方向滑行。
export function faceStep(p){
 if(p.downTicks||p.lock&&!p.grip){p.turnRate=0;return}
 const a=p.b.translation(),v=p.b.linvel(),moving=len(p.dx,p.dz)>.1
 const fast=Math.min(1,len(v.x,v.z)/5.7)
 const footing=Math.sqrt(p.traction)*(1-.4*(p.powder?.level??0))
 let target=null
 if(p.grip){
 const aim=p.grip.o.heavy?anchor(p.grip):p.grip.o.b.translation()
 if(len(aim.x-a.x,aim.z-a.z)>.03)target=Math.atan2(aim.x-a.x,aim.z-a.z)
 }else if(moving)target=Math.atan2(p.dx,p.dz)
 const limit=(p.grip?14:12*(1-.32*fast))*(.32+.68*footing)
 const accel=(p.grip?140:86)*(.22+.78*footing)
 let d=target==null?0:wrap(target-p.face)
 if(Math.abs(d)>3.10&&Math.abs(p.turnRate)>.2)d=Math.sign(p.turnRate)*Math.abs(d)
 const wanted=Math.sign(d)*Math.min(limit,Math.sqrt(2*accel*Math.abs(d)))
 p.turnRate+=clamp(wanted-p.turnRate,-accel*H,accel*H)
 const arrived=target!=null&&(Math.abs(d)<1e-10||p.turnRate*d>=0&&Math.abs(p.turnRate*H)>=Math.abs(d)-1e-10)
 if(arrived)p.turnRate=d/H
 p.face=arrived?target:wrap(p.face+p.turnRate*H)
}


