import {T,group} from './art.js'
export function impactSound(ctx,n,bank){
 if(!ctx)return
 const t=ctx.currentTime,high=bank?660:300*Math.pow(2,Math.min(n,7)/6)
 for(const [start,end,delay,dur,level] of [[high,high*1.46,0,.107,.073],[high*1.5,high*2,.046,.16,.045],[129,42,.004,.21,.125]]){
  const osc=ctx.createOscillator(),amp=ctx.createGain(),at=t+delay
  osc.type='triangle';osc.frequency.setValueAtTime(start,at);osc.frequency.exponentialRampToValueAtTime(end,at+dur)
  amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(level,at+.006)
  amp.gain.exponentialRampToValueAtTime(.0001,at+dur)
  osc.connect(amp);amp.connect(ctx.destination);osc.start(at);osc.stop(at+dur+.012)
 }
}

export function impactArt(host,parent,g){
 const headline=document.createElement('div'),count=document.createElement('b'),detail=document.createElement('span')
 headline.style.cssText='pointer-events:none;position:absolute;top:4%;left:50%;z-index:4;padding:7px 15px 8px 12px;border-radius:14px;background:#112e3efa;color:white;white-space:nowrap;box-shadow:0 4px 0 #041e2b55;border:2px solid #fff5c4;transform-origin:center'
 count.style.cssText='font:1000 italic 23px system-ui;color:#ffdb49;vertical-align:middle'
 detail.style.cssText='margin-left:12px;font:800 14px system-ui;vertical-align:middle'
 headline.append(count,detail);headline.hidden=true;host.append(headline)
 const flashes=[]
 const shape=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,r=i%2?.056:.128
  shape.lineTo(r*Math.sin(a),r*Math.cos(a))
 }
 const star=new T.ExtrudeGeometry(shape,{steps:1,depth:.024,bevelEnabled:false})
 const gold=new T.MeshBasicMaterial({color:0xffc919,side:T.DoubleSide})
 const cream=new T.MeshBasicMaterial({color:0xfff9c9,side:T.DoubleSide})
 const stars=g.ps.map(()=>Array.from({length:5},(_,i)=>{
  const m=new T.Mesh(star,i%2?cream:gold)
  parent.add(m);m.visible=false;return m
 }))
 const tails=new Map()
 function draw(cam,visible,show){
  const hit=g.lastChain,age=hit?g.time-hit.at:10
  headline.hidden=age>1.52
  if(!headline.hidden){
   count.textContent=hit.n>1?'连撞 × '+hit.n:hit.bank?'反弹！':'命中！'
   detail.textContent=hit.label
   headline.style.transform='translateX(-50%) rotate(-3deg) scale('+(1+.16*Math.sin(Math.min(Math.PI,age*19)))+')'
   headline.style.opacity=Math.min(1,(1.52-age)*4)
  }
  for(const f of g.hitFlashes||[]){
   const p=f.point
   if(!p||g.time-f.at>.39||!visible(p,p.y))continue
   const el=document.createElement('div')
   el.style.cssText='position:absolute;pointer-events:none;width:74px;height:74px;z-index:1;background:#ffaf22;clip-path:polygon(50% 0,59% 34%,84% 9%,72% 38%,100% 35%,73% 54%,98% 78%,63% 68%,60% 100%,47% 72%,21% 98%,29% 62%,0 67%,25% 48%,1% 23%,36% 34%)'
   const center=el.cloneNode();center.style.cssText+=';inset:0;background:#fff1a1;transform:scale(.68)'
   el.appendChild(center);host.append(el);flashes.push({el,p,at:f.at})
  }
  if(g.hitFlashes)g.hitFlashes.length=0
  for(let i=flashes.length-1;i>=0;i--){
   const {el,p,at}=flashes[i],dt=g.time-at
   if(dt>.39){el.remove();flashes.splice(i,1);continue}
   show(el,new T.Vector3(p.x*2,p.y*2+.32,p.z*2))
   el.style.opacity=Math.min(1,(.39-dt)*3.4)
   el.style.transform='translate(-50%,-50%) scale('+(.46+1.2*dt)+') rotate('+(dt*88)+'deg)'
  }
  for(const p of g.ps){
   const t=g.time-(p.dizzyAt??-2),a=p.art.g.position
   for(const [i,s] of stars[p.i].entries()){
    s.visible=p.art.g.visible&&t>=0&&t<(p.downTicks?.86:.42)
    if(!s.visible)continue
    const phi=t*7+i*1.25664
    s.position.set(a.x+Math.cos(phi)*.55,a.y+1.68-.93*(p.downTicks?Math.min(1,p.fallAge/10,p.downTicks/17):0)+.08*Math.sin(phi*2),a.z+Math.sin(phi)*.55)
    s.quaternion.copy(cam.quaternion);s.rotateZ(phi)
   }
  }
  for(const o of g.items){
   const active=o.state==='floor'&&o.chain?.source===o&&o.chain.owner!=null&&!o.grips.length&&g.time<o.chainUntil
   if(!active&&!tails.has(o))continue
   const a=o.b.translation(),u=o.b.linvel(),speed=Math.hypot(u.x,u.y,u.z)
   const flying=active&&speed>3.1&&visible(a,a.y-o.h/2)
   if(!tails.has(o)&&flying){
    const v=group(parent)
    for(let j=-1;j<=1;j++){
     const m=new T.Mesh(new T.CylinderGeometry(.037,.003,j?1.17:1.51,6),j?cream:gold)
     m.position.set(j*.19,j?-.62:-.78,.03);v.add(m)
    }
    tails.set(o,v)
   }
   const t=tails.get(o)
   if(!t)continue
   t.visible=flying
   if(flying){
    const direction=new T.Vector3(u.x,u.y,u.z).normalize()
    t.position.set(a.x,a.y,a.z).addScaledVector(direction,-.42)
    t.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction)
    t.scale.y=Math.min(1.6,speed/7)
   }
  }
 }
 return draw
}
