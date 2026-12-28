import {begin,trail,link,stagger} from './chain.js'
import {H,G,len,v,clamp,wrap} from './mechanics.js'

// 60 Hz control clock, 120 Hz integration. Only the last 17 ticks are for getting up.
export const durationTicks=54
const getUp=17,ice=p=>p.floorFriction<=.15
const load=p=>p.grip?clamp((p.grip.share??1)*p.grip.o.mass/55,0,1):0
const slippery=p=>clamp((1-p.traction)/.9,0,1)
const planar=u=>len(u.x,u.z)
export function recover(p){
 if(p.stumble)p.stumble--
 if(!p.downTicks){if(p.guard)p.guard--;return}
 const u=p.b.linvel(),speed=planar(u)
 p.fallAge++
 // Do not start standing during a skid. A second hit can prolong the same fall.
 const fast=ice(p)&&speed>.58
 p.curl=fast&&p.grounded
 if((!p.grounded&&Math.abs(u.y)>.28)||fast){
  p.downTicks=Math.max(getUp+1,p.downTicks-1)
 }else p.downTicks--
 if(p.downTicks===0){
  p.guard=26;p.curl=false;p.fallSpin=0;p.intent=null;p.balance=0
 }
}
export function prone(p){
 if(!p.downTicks)return 0
 const f=Math.min(1,p.fallAge/10,p.downTicks/getUp)
 return f*f*(3-2*f)
}
export function trip(game,p,u,reason,wall=null,axis=null){
 if(p.downTicks||p.guard)return
 const vec=axis??wall??u
 const speed=planar(u),dir=planar(vec)>.001?Math.atan2(vec.x,vec.z):p.face
 p.falls++;p.downTicks=durationTicks;p.fallAge=0;p.fallReason=reason
 p.fallYaw=dir;p.wallFall=wall
 p.fallFacing=reason==='反向失衡'?dir+Math.PI:reason==='急刹'?dir:p.face
 p.fallSpin=ice(p)?clamp((u.x*Math.cos(dir)-u.z*Math.sin(dir))*.35,-2.5,2.5):0
 p.curl=ice(p)&&speed>.58;p.slideDistance=0
 p.intent=null;p.balance=0
 game.auto=null
 const chain=trail(game,p)||begin(game,p)
 const held=p.grip?.o
 game.release(p,false)
 if(held&&!held.grips.length){held.chain=chain;held.chainUntil=game.time+.76}
 p.plant=null;p.coast=0;p.dx=p.dz=p.spin=p.charge=0;p.lock=false
 game.notify('fall',p,{reason})
}
// Measure changes in requested motion relative to real velocity. A 45-degree
// correction is much safer than a sharp turn. Repeated cuts leave less balance.
export function checkTurn(game,p){
 const u=p.b.linvel(),speed=planar(u),old=p.intent
 const effort=len(p.dx,p.dz),moving=effort>.05
 const x=moving?p.dx/effort:0,z=moving?p.dz/effort:0
 p.intent={x,z,moving}
 p.balance=Math.max(0,(p.balance||0)-.028)
 if(!old||!p.grounded||p.downTicks||p.guard||speed<1.85)return
 const slip=slippery(p),payload=load(p)
 const previous=(u.x*old.x+u.z*old.z)/speed
 const facing=(u.x*x+u.z*z)/speed
 // Safe dry thresholds are just above the unaided sustained sprint.
 const limit=(dry,icy)=>((1-slip)*dry+slip*icy)*(1-.28*payload-.18*p.balance)
 if(!moving){
  if(old.moving&&previous>.42&&speed>limit(7.14,4.12))trip(game,p,u,'急刹')
  return
 }
 if((old.moving&&x*old.x+z*old.z>.96)||facing>.83)return
 if(facing<-.60){
  if(speed>limit(6.33,2.98))trip(game,p,u,'反向失衡')
  return
 }
 const lateral=Math.sqrt(Math.max(0,1-facing*facing))
 const demand=speed*lateral*(facing>0?1-.37*facing:1)
 if(demand>limit(6.69,3.42)){
  const side=Math.sign(u.x*z-u.z*x)||1
  const axis={x:u.x-.56*speed*x,z:u.z-.56*speed*z}
  trip(game,p,u,'急转',null,axis)
  p.fallFacing=Math.atan2(x,z)
  p.fallSpin=side*(.55+1.45*slip)
 }else p.balance=Math.min(1,p.balance+.43*slip*lateral)
}
// Use actual impulses. Floors and small normal corrections cannot knock a
// stationary person over. Read both players' contacts before releasing grips.
function contact(game,p){
 const body=p.b.collider(0),other=game.ps[1-p.i],u=p.incoming
 let best=null
 game.world.contactPairsWith(body,c=>{
 const wall=game.wallHandles.has(c.handle),mate=other.b.collider(0).handle===c.handle
 const obj=(!wall&&!mate)?game.items.find(o=>o.state==='floor'&&o.parts.some(part=>part.handle===c.handle)):null
 if(!wall&&!mate&&!obj)return
 if(obj&&p.grip?.o===obj)return
 const src=mate?other.incoming:obj?.prev
 game.world.contactPair(c,body,(m,flip)=>{
 const n=m.normal(),sign=flip?-1:1
 const x=n.x*sign,z=n.z*sign,y=n.y*sign,h=len(x,z)
 if((wall||mate)&&h<.88||obj&&y>.62)return
 let impulse=0
 for(let i=0;i<m.numContacts();i++)impulse+=Math.max(0,m.contactImpulse(i))
 const strength=impulse/p.mass
 if(strength<.10||best&&best.strength>=strength)return
 const closing=((src?.x??0)-u.x)*x+((src?.z??0)-u.z)*z+((src?.y??0)-u.y)*y
 if(closing<.42)return
 const axis=h>.06?{x:x/h,z:z/h}:{x:-Math.sin(p.face),z:-Math.cos(p.face)}
 best={wall,mate,obj,axis,point:m.numSolverContacts()?m.solverContactPoint(0):p.b.translation(),sourceSpeed:src?src.x*x+src.y*y+src.z*z:0,strength,closing,fromDown:mate&&!!other.downTicks,fromSpeed:src?planar(src):0,vertical:Math.abs(y)}
 })
 })
 return best
}
function rebound(p,n,approach){
 const exit=p.b.linvel(),out=exit.x*n.x+exit.z*n.z
 const target=ice(p)?approach*.46:Math.min(2.35,.26*approach)
 const recoil=Math.max(0,target-out)
 if(recoil>0)p.b.applyImpulse(v(p.mass*recoil*n.x,0,p.mass*recoil*n.z),true)
}
function respond(game,p,hit){
 if(!hit)return
 const u=p.incoming,{axis:n,closing,strength}=hit
 const approach=-(u.x*n.x+u.z*n.z)
 const slip=slippery(p),burden=load(p)
 if(p.downTicks){
  if(ice(p)&&hit.wall&&approach>.8)rebound(p,n,approach)
  if(ice(p)&&strength>.5){
   const tangent=n.x*u.z-n.z*u.x
   p.fallSpin=clamp(p.fallSpin+.58*tangent,-3.25,3.25)
  }
  return
 }
 if(p.guard)return
 const obj=hit.obj
 if(obj&&!obj.grips.length&&hit.sourceSpeed>1.65&&closing>2){
  const chain=trail(game,obj)
  if(chain&&!chain.seen.has(p)&&!(chain.owner===p.i&&game.time-chain.started<.16)){
   const power=strength+.078*hit.sourceSpeed+.14*slip+.15*burden
   if(power>.57){
    const returned=chain.owner===p.i&&chain.banked
    const hard=power>=1.21||hit.vertical>.62&&power>.86||returned&&obj.mass>=20&&power>.91
    const reason=returned?'反弹砸中自己':chain.source!==obj?'连环撞倒':hit.vertical>.62?'从天而降':'被投掷物砸倒'
    link(game,chain,p,hit.point,hard||returned?reason:'踉跄了一下')
    if(hard)trip(game,p,u,reason,null,n)
    stagger(game,p,n,power,hard)
    return
   }
  }
 }
 if(hit.wall){
  if(approach<planar(u)*(.78-.26*slip))return
  if(approach<6.56-3.08*slip-.78*burden||strength<approach*.59)return
  trip(game,p,u,'撞墙',n)
  rebound(p,n,approach)
 }else if(hit.mate){
  const threshold=(hit.fromDown?1.67:2.92)-slip*(hit.fromDown?.62:1.16)-.38*burden
  if(strength<threshold||closing<2.1)return
  if(hit.fromDown)link(game,trail(game,game.ps[1-p.i]),p,hit.point,'铲倒队友')
  trip(game,p,u,hit.fromDown?'被队友铲倒':'相撞',null,n)
 }else{
  const incoming=hit.fromSpeed>2.35||hit.vertical>.7
  if(strength<(incoming?2.43-1.12*slip:4.95-2.5*slip)-.62*burden||closing<2.5)return
  trip(game,p,u,incoming?'被货物砸倒':'撞上货物',null,n)
 }
}
export function impacts(game){
 const hits=game.ps.map(p=>contact(game,p))
 for(const p of game.ps)respond(game,p,hits[p.i])
}
export function slide(p,now){
 if(!p.grounded)return
 const n=p.normal,u=p.b.linvel(),normal=u.x*n.x+u.y*n.y+u.z*n.z
 const x=u.x-normal*n.x,y=u.y-normal*n.y,z=u.z-normal*n.z
 const speed=len(x,y,z)
 const drag=ice(p)?.038+.22*p.floorFriction:now<p.knockUntil?.29:.07+.73*p.floorFriction+.47*(p.powder?.level||0)
 const impulse=p.mass*Math.min(speed,H*G*n.y*drag)
 const k=-impulse/Math.max(.0001,speed)
 p.resistance=impulse/H
 p.b.applyImpulse(v(k*x,k*y,k*z),true)
 p.slideDistance+=speed*H
 if((ice(p)||now<p.knockUntil)&&speed>.25){
  const spin=p.fallSpin*H
  p.fallYaw=wrap(p.fallYaw+spin);p.fallFacing=wrap(p.fallFacing+spin)
  p.fallSpin*=.992
 }
}

