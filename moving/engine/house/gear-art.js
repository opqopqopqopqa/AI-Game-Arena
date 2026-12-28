import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const ink=0x152e42,cream=0xfff6d4,orange=0xff9716,gold=0xffcd24,aqua=0x00d6dc,violet=0x9650f0
function icon(kind,paint){
 const faces=[]
 const place=(geo,c,x,y,z,roll=0)=>{
  geo.rotateZ(roll);geo.translate(x,y,z)
  if(geo.index)geo=geo.toNonIndexed()
  geo.deleteAttribute('uv')
  const rgb=new T.Color(c),arr=new Float32Array(geo.getAttribute('position').count*3)
  for(let j=0;j<arr.length;j+=3)rgb.toArray(arr,j)
  geo.setAttribute('color',new T.BufferAttribute(arr,3))
  faces.push(geo)
 }
 const box=(c,x,y,z,w,h,d,r=.05,a=0)=>place(new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z,a)
 const disc=(c,x,y,z,r,d)=>place(new T.CylinderGeometry(r,r,d,18).rotateX(Math.PI/2),c,x,y,z)
 const emblem=(pts,c,z,h=.04,s=1)=>{
  const path=new T.Shape(pts.map(([x,y])=>new T.Vector2(x*s,y*s)))
  place(new T.ExtrudeGeometry(path,{steps:1,depth:h,bevelEnabled:true,bevelThickness:.015,bevelSize:.016,bevelSegments:2}),c,0,0,z)
 }
 if(kind==='glove'){
  box(ink,0,-.31,0,.52,.24,.41,.055)
  box(orange,0,-.275,.07,.53,.119,.365,.025)
  box(0xe87708,0,.035,0,.59,.515,.45,.128)
  box(orange,-.012,.056,.08,.576,.455,.362,.098)
  for(let i=0;i<4;i++)box(i===3?orange:gold,-.223+i*.15,.27-.018*Math.abs(i-1.3),.04,.15,.24,.399,.064)
  box(gold,-.301,.014,.094,.204,.31,.321,.093,.465)
  emblem([[.04,.212],[-.127,.009],[-.014,.009],[-.067,-.151],[.125,.045],[.014,.045],[.103,.212]],cream,.263)
 }else if(kind==='skates'){
  box(ink,-.19,.15,0,.419,.48,.399,.098)
  box(aqua,-.05,.05,0,.75,.32,.415,.103)
  box(aqua,.24,.002,0,.368,.22,.417,.095)
  box(cream,-.19,.327,0,.44,.11,.41,.042)
  box(cream,0,-.134,0,.839,.093,.443,.033)
  box(ink,-.003,-.203,0,.76,.073,.322,.023)
  box(0x0971aa,-.268,.08,.202,.146,.219,.069,.028)
  for(let i=0;i<3;i++)box(cream,-.038+i*.085,.162-i*.047,.203,.041,.112,.054,.019,-.52)
  for(const x of [-.28,0,.28]){
   disc(ink,x,-.292,0,.124,.35)
   for(const s of [-1,1]){
    disc(gold,x,-.292,s*.177,.083,.024)
    disc(orange,x,-.292,s*.191,.034,.02)
   }
  }
 }else{
  const outline=[[0,.425],[-.365,.287],[-.342,-.087],[-.255,-.25],[0,-.426],[.255,-.25],[.342,-.087],[.365,.287]]
  emblem(outline,0x472584,-.139,.19)
  emblem(outline,cream,.063,.04,.976)
  emblem(outline,violet,.111,.044,.855)
  box(cream,0,.024,.192,.362,.124,.084,.023)
  box(cream,0,.024,.193,.124,.362,.084,.023)
 }
 const mesh=new T.Mesh(mergeGeometries(faces),paint)
 for(const f of faces)f.dispose()
 mesh.castShadow=true
 return mesh
}
export function fieldGear(parent,g,host){
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.48})
 const dots=new T.OctahedronGeometry(.044)
 const nodes=[]
 const spots=g.pickups.map((q,j)=>{
  const node=new T.Group()
  node.userData.item=q
  parent.add(node);nodes.push(node)
  const y=(g.snow?.depth(q.x,q.z)??0)+q.y
  node.position.set(q.x,y+.048,q.z)
  const item=icon(q.kind,paint);node.add(item)
  const pad=new T.Group();node.add(pad)
  const glow=new T.MeshBasicMaterial({color:q.color})
  const floor=new T.Mesh(new T.CylinderGeometry(.476,.493,.076,44),new T.MeshStandardMaterial({color:ink}))
  floor.position.y=.034;floor.receiveShadow=true;pad.add(floor)
  const arc=(a,r,R,start=0,len=Math.PI*2)=>{
   const m=new T.Mesh(new T.RingGeometry(r,R,48,1,start,len),glow)
   m.rotation.x=-Math.PI*.5;m.position.y=a;pad.add(m)
  }
  arc(.079,.369,.44)
  for(let s=0;s<3;s++)arc(.016,.527,.568,s*Math.PI*2/3,1.53)
  const sparks=Array.from({length:6},()=>{
   const m=new T.Mesh(dots,glow);node.add(m);return m
  })
  const label=document.createElement('span')
  label.style.cssText='pointer-events:none;position:absolute;transform:translate(-50%,-100%);font:800 12px system-ui;color:#102f3b;border-radius:7px;border:1.5px solid #183644;box-shadow:0 2px 0 #16394054;padding:3px 7px;white-space:nowrap;background:'+q.tint
  label.textContent=q.name
  host.appendChild(label)
  return {q,node,item,pad,sparks,label,y,j}
 })
 const guards=new Map()
 function draw(show,cam,t,exterior,level){
  const clock=t*.001
  for(const {q,node,item,pad,sparks,label,y,j} of spots){
   const dt=q.owner===null?-1:g.time-q.takenAt
   node.visible=dt<.58
   label.hidden=!node.visible||level!==0||exterior||cam.zoom<1.32
   if(!node.visible)continue
   const phase=clock*2.64+j*1.77
   pad.rotation.y=clock*1.12
   item.rotation.set(-.71,.17*Math.sin(phase*.64)+.10,.11*Math.cos(phase)+(q.kind==='glove'?-.19:.09),'YXZ')
   item.position.y=.66+Math.sin(phase)*.058
   pad.visible=dt<0;item.visible=dt<0
   if(!label.hidden){
    label.textContent=dt>=0?'P'+(q.owner+1)+' + '+q.name:q.name
    show(label,new T.Vector3(q.x*2,2*(y+1.34+Math.max(0,dt)*1.62),q.z*2))
    label.style.opacity=dt<0?1:Math.min(1,(.58-dt)*6)
   }
   for(const [k,s] of sparks.entries()){
    const phi=k*2.4+clock*.8,r=dt<0?.392+.087*(k%2):.33+dt*1.34
    const u=dt<0?(k/6+clock*.56)%1:dt/.58
    s.position.set(Math.cos(phi)*r,.12+u*(dt<0?.89:1.43),Math.sin(phi)*r)
    s.scale.setScalar(Math.sin(Math.PI*u)*(dt<0?.89:1.92));s.scale.y*=1.8
   }
  }
 }
 function guard(o,mesh){
  if(!o.padded||guards.has(o))return
  // 图标附着于实际占用的最大一块，不跨过 U 形凹槽，也不改变货物碰撞体。
  const [x,z]=o.boxes.reduce((a,b)=>b[2]*b[3]>a[2]*a[3]?b:a)
  const badge=icon('wrap',paint)
  badge.scale.setScalar(.79);badge.position.set(2*x-o.w,2*o.h+.312,2*z-o.d)
  badge.rotation.x=-.95
  mesh.add(badge);guards.set(o,badge)
 }
 return {nodes,draw,guard}
}

export function gearSignal(ctx,msg,s,q,p){
 if(s==='equip'){
  const note=q.kind==='wrap'?'下一件货物自动防刮':q.hint
  msg('P'+(p.i+1)+' 拾取'+q.name+'　·　'+note,2.38)
 }else msg('P'+(p.i+1)+' 给'+q.name+'装上了防撞套　·　免剐蹭',2.25)
 if(!ctx)return
 const freqs=s==='wrap'?[582,880]:q.kind==='glove'?[330,494,660]:q.kind==='skates'?[494,740,988]:[440,554,880]
 for(const [i,hz] of freqs.entries()){
  const t=ctx.currentTime+i*.066,osc=ctx.createOscillator(),amp=ctx.createGain()
  osc.type='sine';osc.frequency.value=hz
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.061,t+.014)
  amp.gain.exponentialRampToValueAtTime(.0001,t+.26)
  osc.connect(amp);amp.connect(ctx.destination);osc.start(t);osc.stop(t+.27)
 }
}
import {gloveKg} from './balance.js'
export function equipmentStatus(el,p){
 const state=[p.glove?'手套 '+gloveKg+'kg':'',p.skates?'滑板鞋':'',p.wrap?'防撞套待用':p.grip?.o.padded?'货物防刮':''].join('|')
 if(el.dataset.state===state)return
 el.dataset.state=state;el.replaceChildren()
 state.split('|').forEach((name,i)=>{
  if(!name)return
  const chip=document.createElement('span')
  chip.textContent=name
  chip.style.cssText='display:inline-block;margin:1px 3px 2px 0;border-radius:5px;color:#12343d;font:800 11px system-ui;padding:2px 5px;background:'+['#ffcd53','#61efea','#d6b4ff'][i]
  el.appendChild(chip)
 })
}
