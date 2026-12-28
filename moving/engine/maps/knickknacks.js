import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const blue=0x2287da,red=0xf03f33,white=0xfff8e3,navy=0x162739,orange=0xff641d,yellow=0xffc600,mint=0x23d4be

// 顶点色合批：一件小物只用一次绘制，尺寸与物理半径统一。
function model(k){
 const pieces=[]
 function add(geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  geo.rotateX(rx);geo.rotateZ(rz);geo.rotateY(ry);geo.translate(x,y,z)
  if(geo.index)geo=geo.toNonIndexed()
  const c=new T.Color(color),count=geo.getAttribute('position').count
  const colors=new Float32Array(count*3)
  for(let i=0;i<count;i++)c.toArray(colors,i*3)
  geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.deleteAttribute('uv')
  pieces.push(geo)
 }
 const egg=(c,x,y,z,w,h,d,...r)=>add(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z,...r)
 const box=(c,x,y,z,w,h,d,rad=.06,...r)=>add(new RoundedBoxGeometry(w,h,d,2,rad),c,x,y,z,...r)
 const cyl=(c,y,top,base,h)=>add(new T.CylinderGeometry(top,base,h,18),c,0,y)
 const dot=(x,y,z,r,c=navy)=>egg(c,x,y,z,r,r,r)
 if(k==='peel'){
  // 三瓣弯曲果皮，边缘和柄尖用焦糖色，在木地板上也能辨认。
  for(const phi of [.35,2.34,4.51]){
   const vertices=[],indices=[]
   for(let i=0;i<=9;i++){
    const t=i/9,w=.09+.205*Math.sin(Math.PI*t)**.78
    const l=.03+1.23*t,y=.13+.44*(1-t)**4+.25*t**6
    for(const [x,h] of [[-w,0],[0,.07],[w,0],[0,-.125]])vertices.push(x,y+h,l)
    if(i)for(let j=0;j<4;j++){
     const a=(i-1)*4+j,b=(i-1)*4+(j+1)%4
     indices.push(a,a+4,b,b,a+4,b+4)
    }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals()
   add(geo,0xffcf00,0,0,0,0,phi)
   egg(0x743a12,1.26*Math.sin(phi),.36,1.26*Math.cos(phi),.103,.072,.103)
  }
  add(new T.CylinderGeometry(.115,.247,.67,10),yellow,.04,.59,0,0,0,-.26)
  egg(0x6a330c,.13,.927,0,.135,.086,.137)
  egg(0xfff294,-.072,.48,.122,.058,.22,.05,0,0,-.3)
 }else if(k==='soap'){
  box(0xe44088,0,.23,0,2,.47,1.38,.23)
  box(0xff9ac1,0,.39,0,1.86,.29,1.26,.14)
  egg(white,0,.54,0,.5,.05,.28)
  for(const [x,h,z,r] of [[.62,.65,.36,.22],[.86,.82,.14,.14],[.52,1,-.03,.09]]){
   dot(x,h,z,r,0x8fefff);dot(x+.04,h+.35*r,z+.82*r,.32*r,white)
  }
 }else if(k==='duck'){
  egg(yellow,0,-.27,0,1.05,.75,1.16)
  dot(0,.55,.44,.79,0xffda10)
  egg(orange,0,.39,1.16,.56,.16,.47)
  egg(0xff8c18,0,.54,1.16,.58,.13,.46)
  egg(yellow,0,.12,-.89,.44,.42,.44,-.46)
  for(const s of [-1,1]){
   dot(s*.48,.79,.99,.15);dot(s*.47,.85,1.09,.051,white)
   egg(0xffac00,s*.88,-.13,-.1,.24,.42,.68,.32)
  }
 }else if(k==='ball'){
  for(let i=0;i<8;i++)add(new T.SphereGeometry(1,7,15,i*Math.PI/4,Math.PI/4+.002),[red,white,blue,yellow][i%4])
  for(const s of [-1,1])egg(white,0,s*.96,0,.34,.067,.34)
 }else if(k==='can'){
  cyl(red,0,.85,.85,1.86)
  for(const s of [-1,1]){
   cyl(0xd7edef,s*.97,.76,.76,.17);cyl(white,s*.64,.87,.87,.11)
  }
  egg(navy,0,1.07,.31,.22,.03,.27)
  box(white,0,.04,0,.48,.56,1.765,.075,0,0,-.53)
 }else if(k==='fish'){
  egg(0x18849e,0,0,0,1.5,.94,.54)
  egg(0xa1eff1,0,-.23,.04,1.42,.72,.56)
  egg(white,0,-.52,0,1.13,.47,.44)
  for(const s of [-1,1]){
   egg(orange,-1.54,s*.33,0,.65,.25,.2,0,0,-s*.6)
   dot(.9,.1,s*.47,.23,white);dot(.95,.104,s*.65,.134)
   egg(blue,-.14,-.22,s*.53,.42,.19,.11,0,0,.4)
  }
  egg(orange,-.25,.76,0,.52,.32,.16)
 }else if(k==='cone'){
  box(navy,0,-.89,0,1.99,.25,1.99,.09)
  box(orange,0,-.71,0,1.83,.2,1.83)
  cyl(orange,.42,.185,.84,2.18);cyl(white,.49,.27+.155,.535,.37)
  cyl(white,-.19,.57,.687,.32);cyl(0x58270d,1.522,.108,.108,.014)
 }else{
  cyl(0xa330d0,-.05,.96,.46,1.83);cyl(yellow,.11,.854,.79,.24)
  cyl(orange,.87,1,1,.16);cyl(navy,.96,.78,.78,.05)
  for(let i=-1;i<=1;i++)box([mint,red,yellow][i+1],i*.45,1.18,i*.1,.21,.83,.2,.04,.25*i,0,-i*.68)
 }
 const out=mergeGeometries(pieces)
 for(const geo of pieces)geo.dispose()
 return out
}

export function clutterArt(parent,g,host){
 const models=new Map(),nodes=[],pieces=[]
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,side:T.DoubleSide})
 const shade=new T.MeshBasicMaterial({color:0x271428,transparent:true,opacity:.20,depthWrite:false})
 const shadeShape=new T.CircleGeometry(1,18).rotateX(-Math.PI/2)
 const chip=new T.BoxGeometry(.103,.044,.057)
 const inks=[red,yellow,0x18dfad,0xfd73da,white,blue].map(color=>new T.MeshBasicMaterial({color}))
 for(const q of g.clutter){
  if(!models.has(q.kind))models.set(q.kind,model(q.kind))
  const m=new T.Mesh(models.get(q.kind),paint)
  m.scale.setScalar(q.r);m.userData.item=q;m.castShadow=true;m.receiveShadow=true
  const sh=new T.Mesh(shadeShape,shade)
  parent.add(m,sh);nodes.push(m)
  const confetti=[]
  if(!q.b)for(let i=0;i<(q.kind==='party'?32:8);i++){
   const a=new T.Mesh(chip,inks[q.kind==='party'?i%6:q.kind==='peel'?1:4])
   a.visible=false;parent.add(a);confetti.push(a)
  }
  const tag=document.createElement('span')
  tag.style.cssText='position:absolute;pointer-events:none;z-index:3;white-space:nowrap;padding:3px 9px;border:2px solid #173d42;border-radius:11px 11px 11px 2px;color:#10383b;font:900 15px system-ui;box-shadow:0 3px 0 #173d42'
  tag.style.background=q.kind==='party'?'#ffadd6':q.kind==='soap'?'#9ff8ff':'#ffdc54'
  tag.textContent=({duck:'嘎嘎！',cone:'哐！',ball:'嘭！',fish:'咸鱼翻身！',peel:'香蕉皮！',soap:'好滑！',party:'撒花！',can:'叮当！'})[q.kind]
  tag.hidden=true;host.appendChild(tag)
  pieces.push({q,m,sh,confetti,tag})
 }
 function draw(visible,show){
  for(const {q,m,sh,confetti,tag} of pieces){
   const dt=g.time-(q.hitAt??-10),k=q.kind
   const snow=g.snow?.depth(q.x,q.z)??0
   const y=q.y+snow+.038
   const shown=visible(q,q.y)
   tag.hidden=dt>.80||!shown
   if(!tag.hidden){
    show(tag,new T.Vector3(q.fx.x*2+1.2,(q.fx.y+.62+dt*1.52)*2,q.fx.z*2))
    tag.style.opacity=Math.min(1,(.8-dt)*5)
    tag.style.transform='translate(-15%,-100%) rotate(-8deg) scale('+(1+.21*Math.sin(Math.min(dt*10,Math.PI)))+')'
   }
   sh.visible=shown&&!q.spent&&Math.abs(q.y-q.origin.y)<.55
   sh.position.set(q.x,q.origin.y+snow+.033,q.z)
   sh.scale.setScalar(q.r*(k==='peel'?1.17:1.09))
   m.visible=shown&&(!q.spent||!q.b&&k!=='party'&&dt<.57)
   if(m.visible){
    m.position.set(q.x,y+(q.b||k==='party'?q.r:0),q.z)
    if(q.b){
     if(q.hitAt==null)m.rotation.y=((q.id*7)%5-2)*.34
     else {
      const r=q.b.rotation()
      m.quaternion.set(r.x,r.y,r.z,r.w)
     }
    }else if(q.spent){
     m.position.x-=q.hitX*dt*2.72;m.position.z-=q.hitZ*dt*2.72
     m.position.y+=Math.max(0,dt*(5.7-10*dt))
     m.rotation.set(dt*14,dt*8,dt*3)
     m.scale.setScalar(q.r*Math.min(1,(.57-dt)*6))
    }else m.rotation.y=q.id*1.68
   }
   for(let j=0;j<confetti.length;j++){
    const a=confetti[j],t=dt*(k==='party'?1:1.6),theta=j*2.4
    a.visible=shown&&t<1.15&&t>=0
    if(!a.visible)continue
    const d=t*(.48+(j%7)*.24)
    a.position.set(q.fx.x+d*Math.cos(theta),y+.08+Math.max(0,t*(6+(j%5)*.68-8.4*t)),q.fx.z+d*Math.sin(theta))
    a.rotation.set(t*13+j,t*17,t*23+theta)
    a.scale.setScalar(Math.min(1.32,(1.15-t)*4))
   }
  }
 }
 return {nodes,draw}
}

export function junkSound(ctx,q){
 if(!ctx)return
 function note(start,end,len,type='sine',delay=0,volume=.053){
  const osc=ctx.createOscillator(),amp=ctx.createGain(),t=ctx.currentTime+delay
  osc.type=type;osc.frequency.setValueAtTime(start,t)
  osc.frequency.exponentialRampToValueAtTime(end,t+len)
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.008)
  amp.gain.exponentialRampToValueAtTime(.0001,t+len)
  osc.connect(amp);amp.connect(ctx.destination);osc.start(t);osc.stop(t+len+.015)
 }
 switch(q.kind){
 case 'duck': note(890,480,.135,'sawtooth',0,.031);note(1130,505,.18,'sawtooth',.104,.029);break
 case 'can': for(let j=0;j<3;j++)note(1600+j*400,1120,.159,'triangle',j*.074);break
 case 'ball': note(259,71,.21);break
 case 'cone': note(119,63,.21,'triangle');break
 case 'fish': note(404,78,.24,'sawtooth',0,.032);note(540,323,.15,'sine',.09);break
 case 'party': note(404,66,.134,'triangle');[783,988,1175,1568].forEach((f,j)=>note(f,1.1*f,.19,'sine',.038*j));break
 default: note(432,1575,.20,'triangle');note(1453,167,.34,'sine',.098)
 }
}
