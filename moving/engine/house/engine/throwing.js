import {anchor,clamp,len,v} from './mechanics.js'
import {begin} from './chain.js'
import {trip} from './fall.js'

// Both arenas run two integration substeps for each 60 Hz input tick.
export const dt=1/60
const followTime=12*dt
export function loadInfo(o){
 const bodies=o.grips.reduce((s,g)=>s+g.p.mass,0)||75
 const ratio=o.mass/bodies
 return {bodies,ratio,drag:o.heavy&&o.grips.length===1}
}


export function chargeGrip(p,c){
 const g=p.grip
 if(g&&!g.o.animal&&(g.o.grips.length===2||g.followThrow)){
 if(c.charge){
 if(len(c.x,c.z)>.1)g.aim={x:c.x,z:c.z}
 g.aim??=g.travel??{x:Math.sin(p.face),z:Math.cos(p.face)}
 p.dx=p.dz=0
 }else g.aim=null
 }
 if(c.charge&&p.grip&&!p.grip.o.animal)p.charge=Math.min(1,p.charge+dt*1.26)
 else if(!c.charge)p.charge=0
}
 // 每人只给自己的抓点施力。两次松手之间，另一只手继续由抓握求解器约束。
function teamToss(game,p,dir){
 const g=p.grip,o=g.o,follow=g.followThrow
 if(!follow&&(o.drag||!o.raised)){p.charge=0;game.notify('ground');return}
 const strength=follow?.strength??clamp(Math.sqrt(1.25/(1+2.35*loadInfo(o).ratio)),.46,1.12)
 const aim=dir&&len(dir.x,dir.z)>.1?dir:g.aim??(len(p.dx,p.dz)>.1?{x:p.dx,z:p.dz}:g.travel??{x:Math.sin(p.face),z:Math.cos(p.face)})
 const charge=clamp(p.charge,0,1),k=(3.4+4.7*charge)*strength*o.mass*.5/(len(aim.x,aim.z)||1)
 // 未松手的一端需要抵消抓点冲量，已经用于支撑的力不能再全部用于补投。
 const available=follow?1/(1+len(follow.x,follow.z)/(p.mass*1.6)+(game.time-follow.time)*1.6):1
 const j=v(aim.x*k*available,(3.7+charge*3.6)*Math.sqrt(strength)*o.mass*.5*available,aim.z*k*available)
 const point=anchor(g)
 game.auto=null;game.release(p,false)
 o.b.applyImpulseAtPoint(j,point,true)
 p.b.applyImpulse(v(-j.x,-j.y,-j.z),true)
 if(follow){
 begin(game,o,p);game.notify('throw',o,{team:true,delay:game.time-follow.time})
 }else{
 const other=o.grips[0]
 other.followThrow={time:game.time,x:0,z:0,strength}
 o.locked=game.time+followTime+.01
 game.notify('firstThrow',o,{player:p.i,remaining:other.p.i})
 }
 }
export function checkPull(game,g){
 const t=g.followThrow,p=g.p
 if(!t)return
 const elapsed=game.time-t.time
 // 留出 8 个输入帧让同伴接力，用实际拉力和脚下抓地判断失衡。
 const limit=p.mass*(.78+.32*p.traction)*(p.glove?1.3:1)
 if(elapsed>=8*dt-1e-6&&len(t.x,t.z)>limit&&!p.guard){
 trip(game,p,t,'合抬失衡')
 }else if(elapsed>followTime+1e-6||!g.o.raised){
 g.followThrow=null;g.aim=null;p.charge=0
 game.notify('missedThrow',g.o)
 }
 }
export function toss(game,i,dir){
 const p=game.ps[i];if(!p.grip)return
 const o=p.grip.o
 if(o.animal){p.charge=0;game.notify("holdOnly",o);return}
 if(o.grips.length===2||p.grip.followThrow)return teamToss(game,p,dir)
 if(o.heavy&&o.grips.length<2&&!o.canLift){p.charge=0;game.notify('two');return}
 if(o.drag||o.heavy&&!o.raised){game.notify('ground');return}
 const strength=clamp(Math.sqrt(1.25/(1+2.35*loadInfo(o).ratio)),.46,1.12)
 const charge=clamp(p.charge,0,1),k=(3.4+4.7*charge)*strength
 let x=Math.sin(p.face),z=Math.cos(p.face)
 if(len(p.dx,p.dz)>.1){x=p.dx;z=p.dz}
 game.release(p)
 const j=v(x*k*o.mass,(3.7+charge*3.6)*Math.sqrt(strength)*o.mass,z*k*o.mass)
 o.b.applyImpulse(j,true)
 p.b.applyImpulse(v(-j.x,-j.y,-j.z),true)
 o.b.applyTorqueImpulse(v(0,(o.heavy?.55:2)*o.mass*(o.w**2+o.d**2)/12,0),true)
 o.thrownAt=game.time;o.locked=game.time+.28;begin(game,o,p);game.notify('throw',o)
 }
