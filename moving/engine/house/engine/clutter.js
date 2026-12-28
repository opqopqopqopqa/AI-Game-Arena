import R from '@dimforge/rapier3d-deterministic-compat'
import {relay} from './chain.js'
import {trip} from './fall.js'
import {angle,rot,clamp,v} from './mechanics.js'

// [类型, x, z, 楼层]，与家具共用米制坐标。每局重置，比赛与手动使用同一份清单。
const plans={
 1:[
 ['duck',15,17.04],['peel',15,14.73],['ball',13.35,15.73],['can',16.9,15.45],['party',12,14.35],
 ['ball',6.05,14.4],['duck',8.68,10.04],['can',5.96,11.4],['peel',8.55,15.75],
 ['party',6.5,5.43],['can',12.72,5.82],['peel',15.93,4.13],['fish',22.76,5.65],['can',20.6,6.95],
 ['soap',21.73,10.34],['duck',22.82,11.55],['ball',12.44,9.06],['cone',16.51,11.64],
 ['ball',13.94,5.8,2],['can',19.59,5.24,2],['party',22.55,8.1,2],['peel',20.45,10.52,2]
 ],
 2:[
 ['cone',14.15,19.59],['cone',13.47,19.49],['party',16.24,18.6],['ball',17.88,16.52],
 ['peel',12.41,16.48],['can',10.64,18.45],['peel',19.56,18.15],['cone',21.02,19.16],
 ['can',2.83,16.12],['duck',6.63,20.26],['party',26.92,20.12],['ball',23.7,16.29],
 ['duck',2.63,8.92],['cone',23.64,9.27],['can',27.18,12.77],['party',13.73,6.27],['duck',16.66,6.47]
 ],
 3:[
 ['fish',18.75,20.08],['can',20.68,20.6],['peel',21.1,18.83],['cone',9.1,20.61],
 ['fish',13.68,18.84],['duck',7.28,13.59],['ball',11.3,18.72],['can',12.22,14.75],
 ['duck',15.17,14.71],['soap',14.44,11.57,2],['fish',12.74,12.43,2],['can',15.32,15.52,2],
 ['ball',14.05,14.71,3],['peel',13.23,12.58,3],['duck',12.59,15.06,3],
 ['can',14.96,14.59,4],['party',12.01,14.23,4]
 ],
 4:[
 ['duck',11.21,14.95],['ball',13.61,14.78],['cone',9.54,12.35],['can',15.21,12.64],
 ['peel',11.28,12.72],['fish',13.67,9.68],['party',16.68,10.85],['ball',8.05,10.08],
 ['cone',11.04,7.46],['cone',10.31,7.54],['soap',16.24,6.28],['duck',18.02,8.96],
 ['fish',7.87,5.35],['can',11.27,4.62],['party',14.05,5.82],['peel',9.31,6.33],
 ['ball',6.05,7.5],['duck',19.33,11.47]
 ]
}
const types={
 peel:['香蕉皮','踩中会滑倒，跳过去！',.29,0],
 soap:['肥皂','踩中滑倒，肥皂会飞走',.205,0],
 duck:['橡皮鸭','踢一下，嘎！',.176,.39],
 can:['汽水罐','会被踢得叮当响',.123,.47],
 ball:['花皮球','又滚又弹',.229,.80],
 fish:['咸鱼','踢飞后会翻跟头',.15,.32],
 cone:['路锥','撞倒它试试',.185,.26],
 party:['彩纸筒','碰到会喷出彩纸',.147,0]
}
export function initClutter(g){
 const m=g.map,n=m.number||1
 g.clutter=[]
 if(n===2&&!m.wide||n===3&&!m.round||n===4&&!m.expandedIce)return
 for(const [kind,x,z,f=1] of plans[n]||[]){
  const [name,hint,r,bounce]=types[kind],y=(f-1)*g.level
  if(!g.tiles[f-1]?.has([Math.floor(4*x),Math.floor(4*z)].join())&&!(n===3&&f>1))continue
  if(g.items.some(o=>{
   const a=o.b.translation()
   return Math.abs(a.y-o.h/2-y)<.32&&Math.abs(x-a.x)<o.w/2+r&&Math.abs(z-a.z)<o.d/2+r
  }))continue
  const q={kind,name,hint,r,bounce,x,y,z,origin:{x,y,z},value:0,ready:0,spent:false,id:g.clutter.length}
  if(bounce){
   // 只碰撞静态世界。对人与大件采用单向接触，避免小物体垫脚、卡门或干扰抓点。
   const body=g.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y+r+.002,z).setCcdEnabled(true).setLinearDamping(.82).setAngularDamping(1.65))
   g.world.createCollider(R.ColliderDesc.ball(r).setMass(.21).setFriction(.31).setRestitution(bounce).setRestitutionCombineRule(R.CoefficientCombineRule.Max).setCollisionGroups(0x802d1),body)
   q.b=body
  }
  g.clutter.push(q)
 }
}
function trigger(g,q,u,p,source=null){
 const speed=Math.hypot(u.x,u.z)
 const a=q.b?.translation()??q
 const target=p?.b.translation()
 let x=u.x,z=u.z
 if(speed<.2){x=target?a.x-target.x:1;z=target?a.z-target.z:0}
 const k=Math.hypot(x,z)||1;x/=k;z/=k
 q.ready=g.time+.46;q.hitAt=g.time;q.hitX=x;q.hitZ=z
 q.fx={x:a.x,y:q.y,z:a.z}
 if(q.b){
  const power=clamp(speed*1.36+1.73,2.2,9)
  const up=q.kind==='ball'?4.95:q.kind==='fish'?5.92:3.08
  q.b.setLinvel(v(x*power,up+.24*speed,z*power),true)
  q.b.setAngvel(v(z*13,5,-x*13),true)
 }else{
  q.spent=true
  if(q.kind!=='party'){
   trip(g,p,u,'踩到'+q.name)
   p.fallFacing=p.fallYaw+Math.PI
   p.fallSpin=(p.i?-1:1)*1.42
   const kick=clamp(5.2-speed,.6,3.5)
   p.b.applyImpulse(v(x*p.mass*kick,0,z*p.mass*kick),true)
  }
 }
 if(source)relay(g,source,q,q.fx,q.kind==='party'?'彩纸爆开':'撞飞'+q.name)
 g.notify('junk',q,p)
}
export function clutterStep(g){
 const active=[]
 for(const o of g.items){
  if(o.state!=='floor')continue
  const u=o.b.linvel()
  if(Math.hypot(u.x,u.z)>=.55||u.y< -1.4)active.push({o,u,a:o.b.translation()})
 }
 for(const q of g.clutter){
  if(q.spent)continue
  if(q.b){
   const a=q.b.translation()
   q.x=a.x;q.y=a.y-q.r;q.z=a.z
   if(q.y< -2){q.spent=true;q.b.setEnabled(false);continue}
   if(q.hitAt!=null&&q.y-q.origin.y<.09){
    const ice=g.friction(q.x,q.z,q.y)<.2
    const d=ice?.37:q.kind==='ball'?.97:1.86
    if(q.b.linearDamping()!==d)q.b.setLinearDamping(d)
   }
  }
  if(g.time<q.ready)continue
  const slick=q.kind==='peel'||q.kind==='soap'
  for(const p of g.ps){
   const a=p.b.translation(),u=p.b.linvel(),dy=a.y-.62-q.y
   if(Math.abs(a.x-q.x)>.86||Math.abs(a.z-q.z)>.86||p.downTicks)continue
   if(slick&&(p.guard||p.air||!p.grounded||Math.abs(dy)>.09))continue
   if(dy>(q.b?2*q.r:.25)||dy< -1.1)continue
   if(Math.hypot(a.x-q.x,a.z-q.z)>q.r+(slick?.155:.32))continue
   if(Math.hypot(u.x,u.z)<.2&&g.time-(p.landedAt??-1)>.04){
    const w=q.b?.linvel()
    if(!w||Math.hypot(w.x,w.z)<.4)continue
   }
   trigger(g,q,u,p);break
  }
  if(slick||q.spent||g.time<q.ready)continue
  for(const {o,u,a} of active){
   const dx=q.x-a.x,dz=q.z-a.z
   if(Math.abs(dx)>2.5||Math.abs(dz)>2.5||a.y-o.h/2>q.y+2*q.r||a.y+o.h/2<q.y)continue
   const local=rot(dx,dz,-angle(o.b))
   if(!o.boxes.some(([x,z,w,d])=>Math.abs(local.x+o.w/2-x)<w/2+q.r&&Math.abs(local.z+o.d/2-z)<d/2+q.r))continue
   trigger(g,q,u,null,o);break
  }
 }
}

