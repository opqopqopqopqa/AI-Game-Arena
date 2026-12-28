import {clamp,len,v} from './mechanics.js'

// 一个投掷或摔倒产生一条碰撞链。与每件货物、每名搬运工至多结算一次。
// 按模拟时间过期，不依赖渲染帧率；连锁只记表现，绝不改装车分数。
function pass(g,q,chain,life){
 q.chain=chain
 q.chainUntil=g.time+life
}
export function begin(g,q,player=null){
 const chain={source:q,owner:player?.i,started:g.time,seen:new Set([q]),count:0}
 pass(g,q,chain,player?2.4:1.3)
 return chain
}
export function trail(g,q){
 return q?.chain&&q.chainUntil>=g.time&&g.time-q.chain.started<4.5?q.chain:null
}
export function link(g,chain,target,point,label){
 if(!chain||chain.seen.has(target))return false
 chain.seen.add(target)
 chain.count++
 pass(g,target,chain,1.12)
 g.bestChain=Math.max(g.bestChain||0,chain.count)
 g.lastChain={n:chain.count,at:g.time,label,point}
 ;(g.hitFlashes??=[]).push(g.lastChain)
 if(g.hitFlashes.length>10)g.hitFlashes.shift()
 g.notify('combo',target,g.lastChain)
 return true
}
export function relay(g,from,to,point,label){
 const c=trail(g,from)
 return c&&link(g,c,to,point,label)
}
function delta(q,x,z,vy=0){
 q.b.applyImpulse(v(q.mass*x,q.mass*vy,q.mass*z),true)
}
export function stagger(g,p,axis,power,fall){
 const w=p.b.linvel()
 const target=fall?clamp(2.55+power*1.6,3.4,7.7):clamp(.78+power*1.31,1,2.25)
 const extra=clamp(target-(w.x*axis.x+w.z*axis.z),0,fall?4.5:1.6)
 delta(p,axis.x*extra,axis.z*extra,fall&&p.grounded?Math.max(0,1.45-w.y):0)
 p.dizzyAt=g.time
 p.stumble=fall?0:10
 if(fall){
  p.fallFacing=p.fallYaw+Math.PI
  p.fallSpin=(p.i?1:-1)*clamp(power*1.5,1.1,3.5)
  p.knockUntil=g.time+.42
 }
}
// 在接触回调中只取样；不要在 Rapier 枚举流形时移动、松手或销毁刚体。
export function sampleRelay(g,o,other,n,pt,impulse,wall){
 if(impulse<1.8||!pt)return
 const incoming=other?.prev||other?.incoming
 const a=o.prev
 const va=-(a.x*n.x+a.y*n.y+a.z*n.z)
 const vb=incoming?incoming.x*n.x+incoming.y*n.y+incoming.z*n.z:0
 const close=va+vb
 if(close<1.26)return
 if(wall){
  if(Math.abs(n.y)>.36||close<3.65||!trail(g,o)||o.grips.length)return
  g.relays.push({from:o,n,close,pt,wall:true})
  return
 }
 if(!other||other.grip?.o===o)return
 const person=other.i!=null
 if(person&&(!other.downTicks||vb<1.58||Math.abs(n.y)>.56))return
 if(!person&&va<vb)return
 const from=person?other:o,to=person?o:other
 if((person?vb:va)<1.44||!trail(g,from)||from.grips?.length)return
 if(impulse<Math.min(8,.16*to.mass))return
 g.relays.push({from,to,n:person?n:v(-n.x,-n.y,-n.z),close,pt})
}
export function propagate(g){
 for(const {from,to,n,close,pt,wall} of g.relays){
  const chain=trail(g,from)
  if(!chain)continue
  if(wall){
   if(chain.owner==null||chain.banked||from.fragile)continue
   const s=from.b.linvel()
   const kick=clamp(.53*close-s.x*n.x-s.z*n.z,0,5.7)
   if(kick<.45)continue
   chain.banked=true
   delta(from,n.x*kick,n.z*kick)
   g.lastChain={n:0,point:pt,at:g.time,label:'撞墙回弹',bank:true}
   g.notify('bank',from,{point:pt})
   continue
  }
  if(!link(g,chain,to,pt,from.i!=null?'人肉保龄球':to.fragile?'撞上易碎品':'撞飞货物'))continue
  if(to.grips.length||Math.abs(n.y)>.64)continue
  // 两个物体只补一对反向冲量，保留质量差。不会让轻箱子把钢琴弹飞。
  const u=from.b.linvel(),w=to.b.linvel()
  const separating=(w.x-u.x)*n.x+(w.z-u.z)*n.z
  const j=clamp(.48*close-separating,0,3.2)/(1/from.mass+1/to.mass)
  if(j>0){
   from.b.applyImpulse(v(-n.x*j,0,-n.z*j),true)
   to.b.applyImpulse(v(n.x*j,0,n.z*j),true)
  }
 }
 g.relays.length=0
}

