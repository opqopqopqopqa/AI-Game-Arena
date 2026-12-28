import {sampleRelay} from './chain.js'
import {landing} from './spring.js'
import {H} from './grip.js'

// 同一对碰撞体只记一笔相对滑动距离。没有墙面的法向挤压，沿边平移不收费。
const reach=.5, speed=3.4
const rates={scrape:.03,impact:.10,fall:.25,break:1}
const pushes=(o,n,sign)=>o.grips.some(({p})=>sign*(p.dx*n.x+p.dz*n.z)>.12||p.spin)
function prior(o,p){
 const {v,w,a}=o.incoming
 return {x:v.x+w.y*(p.z-a.z)-w.z*(p.y-a.y),z:v.z+w.x*(p.y-a.y)-w.y*(p.x-a.x)}
}
function mark(o,reason,point,other){
 if(o.pending&&rates[o.pending.reason]>=rates[reason])return
 o.pending={reason,point,other}
}
export class Wear{
 constructor(){this.pairs=new Map();this.tick=0}
 // 记录求解接触前的速度。实际损耗在物理步结束后、装车之前结算。
 capture(o){
 o.softImpact=null;o.returnSpeed=0
 o.incoming={v:o.b.linvel(),w:o.b.angvel(),a:o.b.translation()}
 o.pending=null
 }
 sample(game){
 this.tick++
 const items=game.items.filter(o=>o.state==='floor')
 const byShape=new Map(items.flatMap(o=>o.parts.map(c=>[c.handle,o])))
 const wallIndex=new Map(game.solids.map((b,i)=>[b.wall.handle,i]))
 for(const o of items){
 o.here=o.b.translation()
 o.hitImpulse=0
 o.supportImpulse=0
 o.cushioned=false
 // 只在 Rapier 确实解出了接触冲量时认定撞击。一次抓点纠偏不能凭空扣钱。
 for(const part of o.parts)game.world.contactPairsWith(part,c=>{
 let press=0,n=null,p=null
 game.world.contactPair(c,part,(m,flipped)=>{
 for(let i=0;i<m.numContacts();i++){
 const j=m.contactImpulse(i)
 if(!(j>0))continue
 press+=j
 if(!n){
 const d=m.normal(),dir=flipped?-1:1
 n={x:d.x*dir,y:d.y*dir,z:d.z*dir}
 p=m.numSolverContacts()?m.solverContactPoint(0):o.here
 }
 }
 })
 if(press<=0||!n)return
 if(n.y>.5&&game.pads.some(t=>t.handle===c.handle))o.cushioned=true
 if(press>=1.8){
  const body=byShape.get(c.handle)??game.ps.find(a=>a.b.collider(0).handle===c.handle)
  sampleRelay(game,o,body,n,p,press,game.wallHandles.has(c.handle))
 }
 if(n.y<-.68){
  const p=game.ps.find(a=>a.b.collider(0).handle===c.handle)
  if(p&&p.grip?.o!==o)landing(p,o)
 }
 if(n.y>.72){
  const pad=byShape.get(c.handle)
  if(pad?.spring)landing(o,pad)
 }
 o.hitImpulse=Math.max(o.hitImpulse,press)
 if(n.y>.5)o.supportImpulse+=press*n.y
 if(Math.abs(n.y)>.25)return
 const other=byShape.get(c.handle)
 if(other){
 if(items.indexOf(o)<items.indexOf(other))this.contact(game,o,other,other.kind,n,p,press)
 }else if(wallIndex.has(c.handle))this.contact(game,o,null,'w'+wallIndex.get(c.handle),n,p,press)
 })
 }
 }
 contact(game,a,b,id,n,p,press){
 const key=a.kind+'/'+id
 const u=prior(a,p),v=b?prior(b,p):{x:0,z:0}
 const closing=-((u.x-v.x)*n.x+(u.z-v.z)*n.z)
 const tick=this.tick
 let pair=this.pairs.get(key)
 if(!pair){
 pair={last:-100,work:-100,sound:-100,hit:-100,meters:0}
 this.pairs.set(key,pair)
 }
 const fresh=tick-pair.last>6
 if(fresh||tick-pair.work>15)pair.meters=0
 pair.last=tick
 if(press>.01&&closing>=speed&&tick-pair.hit>36&&(fresh||pair.hit<0)){
 pair.hit=tick;pair.meters=0
 for(const o of b?[a,b]:[a])mark(o,'impact',p,o===a?b?.kind:a.kind)
 return
 }
 if(press/H<3||tick-pair.hit<3||!(pushes(a,n,-1)||(b&&pushes(b,n,1))))return
 const s=a.b.velocityAtPoint(p),t=b?b.b.velocityAtPoint(p):{x:0,z:0}
 const slide=Math.abs((s.x-t.x)*n.z-(s.z-t.z)*n.x)
 if(slide<.18)return
 pair.work=tick;pair.meters+=slide*H
 if(pair.meters>=reach){
 pair.meters-=reach
 mark(a,'scrape',p,b?.kind)
 if(b)mark(b,'scrape',p,a.kind)
 }
 if(pair.meters>.04&&tick-pair.sound>=14){
 pair.sound=tick
 game.notify('rub',a,{point:p,intensity:Math.min(1,slide/3),other:b?.kind})
 }
 }
 settle(game,o,dv,dy){
 const p=o.here
 const offTable=o.perched
 // 减去弹簧回馈的速度，只用缓冲后的垂直冲击判损，水平方向仍计损。
 if(o.softImpact!=null||o.returnSpeed>0){
  const impact=o.softImpact??Math.max(0,dy-o.returnSpeed)
  dv=Math.hypot(Math.sqrt(Math.max(0,dv*dv-dy*dy)),impact)
  dy=impact
 }
 if(o.grips.length)o.perched=false
 else if(o.supportImpulse>0)o.perched=p.y-o.h/2>o.ground+.23
 if(o.cushioned&&o.prev.y<-.6){
 if(o.prev.y< -3)game.notify('cushion',o)
 if(!o.pending)return false
 }else
 // 重摔只看垂直冲击；同一步发生多种损伤时，仅结算最严重的一种。
 if(game.time>.22&&o.fragile&&o.hitImpulse>0&&(dv>o.fragile||offTable&&o.supportImpulse>0&&o.prev.y< -3.85&&dy>3.8))mark(o,'break',p)
 else if(game.time>.22&&o.supportImpulse>0&&dy>(o.fragile?5:6.4)&&o.prev.y<0&&game.time-o.lastDamage>.42)mark(o,'fall',p)
 const event=o.pending
 if(!event)return false
 const {reason}=event
 if(reason==='scrape'&&o.padded){
 if(game.time-(o.lastPad??-2)>.65){game.notify('protected',o);o.lastPad=game.time}
 return false
 }
 if(reason!=='scrape'&&reason!=='break'&&game.time-o.lastDamage<.22)return false
 if(reason!=='scrape')o.lastDamage=game.time
 const cost=Math.min(o.value,Math.round(o.price*rates[reason]))
 o.value-=cost;game.loss+=cost
 const info={...event,cost,remaining:o.value}
 if(reason==='break'){
 for(const g of [...o.grips])game.release(g.p)
 o.state='broken';game.broken++;o.b.setEnabled(false)
 game.notify('broken',o,info)
 return true
 }
 if(cost)game.notify('damage',o,info)
 return false
 }
}
