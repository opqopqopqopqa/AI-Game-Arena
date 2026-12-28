import {G,H,clamp,len,v} from './mechanics.js'

// 不改变碰撞几何。硬边按物品材质处理，只有床垫与坐垫朝上的接触面使用弹簧。
export function initSprings(game){
 for(const o of game.items){
  const n=o.name
  o.spring=/沙发|卡座/.test(n)?'沙发':/床垫|单人床|双人床|木床|大床/.test(n)?'床垫':null
  o.elasticity=o.spring?.09:/皮球|橡胶|篮球/.test(n)?.78:o.fragile?.048:
   /抱枕|靠垫|布偶|软垫|玩偶/.test(n)?.44:/纸箱|打包|日用品箱|收纳箱|补给箱|纪念品箱/.test(n)?.29:
   /木|桌|椅|凳|屏风/.test(n)?.145:o.mass>=45?.045:.12
 }
}

function vertical(q,vy){
 const dy=vy-q.b.linvel().y
 if(dy>0)q.b.applyImpulse(v(0,dy*q.b.mass(),0),true)
}
function launch(game,ps,o,vy,pad){
 const load=o?.mass||0
 const boost=1/(1+load/(75*ps.length))
 for(const p of ps){
  const s=p.b.linvel(),speed=len(p.dx,p.dz)
  // 起跳只借一次地面推力，冰上的原有水平动量保留。
  if(speed>.02&&!pad){
   const x=p.dx/speed,z=p.dz/speed
   const k=clamp(2.8-x*s.x-z*s.z,0,2.1)*boost*Math.sqrt(clamp(p.traction,0,1))
   p.b.applyImpulse(v(k*x*p.mass,0,k*z*p.mass),true)
  }
  vertical(p,vy)
  p.flightY=p.b.translation().y-.62
  p.air=true;p.grounded=false;p.bouncing=!!pad;p.jumpQueue=0
  p.boosted=!!pad
 }
 if(o)vertical(o,vy)
 if(pad){pad.springAt=game.time;game.notify('spring',ps[0],pad)}
 else game.notify('jump',ps[0])
}

export function queueJump(p,pressed){
 if(!p.downTicks&&(p.jumpTap||pressed&&!p.jumpHeld))p.jumpQueue=10
 else p.jumpQueue=p.downTicks?0:Math.max(0,(p.jumpQueue||0)-1)
 p.jumpTap=false;p.jumpHeld=!!pressed
}
export function launchJumps(game){
 for(const p of game.ps){
  if(!p.jumpQueue||!p.grounded||p.air)continue
  const o=p.grip?.o
  if(o&&(!o.canLift||o.drag)){
   p.jumpQueue=0;game.notify('tooHeavy',p);continue
  }
  const ps=o?o.grips.map(g=>g.p):[p]
  if(ps.some(q=>q.downTicks||!q.grounded||q.air))continue
  if(ps.some(q=>!q.jumpQueue&&!(game.auto&&q.i===1))){
   if(p.jumpQueue===1)game.notify('pairJump',p)
   continue
  }
  const pad=ps.length===1&&p.under?.spring&&!p.under.grips.length?p.under:null
  const height=pad?(pad.spring==='床垫'?1.88:1.61):1.27
  const load=(o?.mass||0)/(ps.length*75)
  launch(game,ps,o,Math.sqrt(2*G*height)/(1+load*.79),pad)
 }
}

// 只认上一物理步的真实支撑接触，U 形卡座的凹槽仍为空。
export function airStep(game,p){
 const s=p.b.linvel()
 let supported=p.under?.state==='floor'&&!p.under.grips.length
 if(!supported&&!p.grounded&&Math.abs(s.y)<.55){
  const body=p.b.collider(0)
  game.world.contactPairsWith(body,c=>{
   if(!game.solids.some(q=>q.wall.handle===c.handle))return
   game.world.contactPair(c,body,(m,flip)=>{
    if(m.normal().y*(flip?-1:1)>.68&&m.numSolverContacts())supported=true
   })
  })
 }
 if(supported&&Math.abs(s.y)<=1.25){
  p.grounded=true;p.normal=v(0,1,0);p.slope=0;p.load=p.mass*G
 }
 if(p.grounded){
  if(p.air)p.landedAt=game.time
  p.air=p.bouncing=p.boosted=false
 }else if(p.air&&!p.downTicks){
  const n=len(p.dx,p.dz)
  if(n>.01){
   const x=p.dx/n,z=p.dz/n
   const k=clamp(3.55-x*s.x-z*s.z,0,H*(p.grip?3.2:6.4))
   if(k)p.b.applyImpulse(v(p.mass*x*k,0,p.mass*z*k),true)
  }
 }
 p.under=null
}

// 每个子步只接受一个承重面，不能因为一个物体有多个子碰撞盒叠加弹力。
export function landing(q,pad){
 if(!q.under||pad.spring)q.under=pad
}
export function rebounds(game){
 for(const q of [...game.ps,...game.items]){
  const pad=q.under,player=q.i!=null
  if(!player)q.under=null
  if(q.downTicks||q.grips?.length)continue
  if(!pad?.spring||pad.grips.length||pad.clearance>.13){
   // 平地推挤和侧撞沿用原约束。只补足自由落体撞在支撑面上应回收的法向速度。
   if(!player&&q.state==='floor'&&q.supportImpulse>0&&q.prev.y < -2.1&&q.b.linvel().y>-.55){
    const vy=-q.prev.y*q.elasticity
    if(vy>.58&&game.time>=(q.reboundAfter||0)){
     const before=q.b.linvel().y
     vertical(q,Math.min(8,vy));q.reboundAfter=game.time+.09
     q.returnSpeed=q.b.linvel().y-before
    }
   }
   continue
  }
  const speed=pad.prev.y-(player?q.incoming:q.prev).y
  if(speed<1.65||game.time<(q.reboundAfter||0))continue
  const bed=pad.spring==='床垫'
  if(player){
   const cargo=q.grip?.o
   if(cargo&&(cargo.grips.length>1||cargo.drag))continue
   // 脚蹬床面仅助力一次，随后每次落下都损失能量，最终可以站稳。
   const kick=q.air&&!q.boosted
   const vy=Math.min(bed?8.35:7.45,speed*(bed?.69:.61)+(kick?(bed?4.5:4.1):0))/(1+(cargo?.mass||0)/105)
   if(vy<1.78)continue
   launch(game,[q],cargo,vy,pad)
  }else{
   const e=clamp((bed?.94:.82)+.26*q.elasticity-.0037*q.mass,.29,.96)
   const vy=Math.min(9.2,speed*e)
   q.softImpact=speed*(1-e*.78)
   if(vy<1.15)continue
   vertical(q,vy)
   pad.springAt=game.time
   game.notify('spring',q,pad)
  }
  q.reboundAfter=game.time+.13
 }
}
