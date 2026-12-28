import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
const materials=new Map(),geos=new Map(),navy=0x22374b,cream=0xfff3d5,teal=0x159994,coral=0xee6046,gold=0xffb82e
function geo(k,f){if(!geos.has(k))geos.set(k,f());return geos.get(k)}
function mesh(p,g,c,x,y,z){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.82}))
 const m=new T.Mesh(g,materials.get(c));m.position.set(x,y,z);p.add(m);m.castShadow=m.receiveShadow=true;return m
}
export const box=(p,c,w,h,d,x=0,y=0,z=0,r=0)=>mesh(p,geo([w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d)),c,x,y,z)
export const ball=(p,c,x,y,z,w,h=w,d=w)=>{let m=mesh(p,geo('b',()=>new T.SphereGeometry(1,16,12)),c,x,y,z);m.scale.set(w,h,d);return m}
export const cyl=(p,c,r,h,x,y,z,b=r,n=24)=>mesh(p,geo(['c',r,h,b,n].join(),()=>new T.CylinderGeometry(r,b,h,n)),c,x,y,z)
export function ring(p,r,c,x,y,z,t=.04){let o=mesh(p,new T.TorusGeometry(r,t,8,56),c,x,y,z);o.rotation.x=Math.PI/2;return o}

function bake(g){
 g.updateWorldMatrix(true,true)
 const inv=g.matrixWorld.clone().invert(),all=[]
 g.traverse(m=>{if(!m.isMesh)return
 let a=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
 a.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
 a.deleteAttribute('uv')
 const k=a.attributes.position.count,colors=new Float32Array(k*3)
 for(let i=0;i<k;i++)m.material.color.toArray(colors,i*3)
 a.setAttribute('color',new T.BufferAttribute(colors,3));all.push(a)})
 const m=new T.Mesh(mergeGeometries(all),new T.MeshStandardMaterial({vertexColors:true,roughness:.82}))
 m.castShadow=m.receiveShadow=true;g.clear();g.add(m);return m
}
function ao(p,x,y,z,w,d,alpha){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d'),a=ctx.createRadialGradient(64,64,2,64,64,64)
 a.addColorStop(0,'rgba(20,42,62,1)');a.addColorStop(.65,'rgba(20,42,62,.5)');a.addColorStop(1,'rgba(20,42,62,0)');ctx.fillStyle=a;ctx.fillRect(0,0,128,128)
 let m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,opacity:alpha,depthWrite:false}));p.add(m);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);return m
}

export function person(idx,scene){
 const tone=idx?0xc47950:0xffb17c,hat=idx?0x1bbda5:0xff7741,edge=idx?0x098881:0xd6482c
 const g=group(scene),body=group(g),feet=[],arms=[]
 ball(body,navy,0,.63,0,.361,.428,.28);box(body,0x324e73,.63,.42,.49,0,.497,0,.15)
 box(body,hat,.28,.17,.06,0,.596,.265,.025)
 ball(body,0x452a2e,0,1.099,-.037,.44,.433,.413)
 ball(body,tone,0,1.073,.074,.42,.374,.396)
 box(body,0x273246,.72,.213,.14,0,1.116,.389,.095)
 for(let s of [-1,1]){
 ball(body,tone,s*.406,1.04,0,.107)
 ball(body,idx?0xaa5a41:0xfa9360,s*.224,.997,.382,.072,.029,.019)
 ball(body,0x482c25,s*.357,1.211,.192,.062,.148,.092)
 box(body,0x192d44,.096,.177,.104,s*.237,.515,-.2,.027)
 box(body,0x9a5729,.119,.127,.127,s*.29,.567,-.178,.024)
 box(body,gold,.078,.028,.014,s*.29,.566,-.247,.008)
 box(body,cream,.076,.015,.021,s*.089,.665,.299,.005)
 box(body,hat,.087,.29,.063,s*.176,.762,.229,.03)
 ball(body,gold,s*.176,.675,.257,.04)
 }
 ball(body,tone,0,1.015,.462,.084,.068,.08)
 box(body,0x6d3829,.118,.029,.026,0,.907,.416,.012)
 ball(body,hat,0,1.39,-.024,.467,.336,.448)
 cyl(body,edge,.48,.144,0,1.354,0,.484)
 ball(body,hat,0,1.369,.308,.43,.058,.283)
 box(body,cream,.204,.123,.027,0,1.523,.384,.015)
 box(body,edge,.122,.061,.03,0,1.523,.399,.01)
 ball(body,edge,0,1.721,-.026,.073,.049,.073)
 // Five-panel cap, crown seams and an embroidered parcel badge.
 for(let j=0;j<6;j++){
 const brim=group(body,0,1.39,-.024);brim.rotation.y=(j+.5)*Math.PI/3
 for(let k=1;k<=8;k++){
 const t=k*.173
 ball(brim,edge,0,.335*Math.cos(t),.454*Math.sin(t),.006,.007,.009)
 }
 }
 box(body,cream,.036,.092,.024,0,1.525,.417,.008)
 box(body,0x452a2e,.263,.153,.14,0,1.041,-.394,.059)
 box(body,0x264059,.46,.296,.128,0,.627,-.259,.048)
 box(body,hat,.214,.117,.019,0,.661,-.327,.019)
 box(body,cream,.074,.054,.014,0,.666,-.341,.013)
 bake(body)
 const eyes=group(body,0,1.126,.451)
 for(let s of [-1,1]){
 ball(eyes,cream,s*.157,0,0,.065,.079,.031)
 ball(eyes,navy,s*.149,.001,.028,.032,.054,.017)
 ball(eyes,0xffffff,s*.151+.011,.022,.043,.011,.012,.006)
 }
 bake(eyes)
 for(let s of [-1,1]){
 let leg=group(g,s*.175,.24,0);ball(leg,navy,0,0,0,.146,.2,.152);box(leg,0x25354a,.294,.2,.44,0,-.119,.044,.082);box(leg,cream,.289,.071,.42,0,-.193,.045,.032);box(leg,edge,.226,.067,.074,0,-.051,-.148,.017);for(const z of [.081,.149])box(leg,cream,.14,.023,.025,0,-.012,z,.009);bake(leg);feet.push(leg)
 const wheels=leg.wheels=group(leg)
 box(wheels,0x15c6e1,.34,.14,.56,0,-.16,.054,.05)
 for(const z of [-.115,.205])for(const x of [-.14,.14]){
 cyl(wheels,navy,.09,.067,x,-.24,z).rotation.z=Math.PI/2
 cyl(wheels,gold,.053,.075,x,-.24,z).rotation.z=Math.PI/2
 }
 bake(wheels);wheels.visible=false
 const hand=group(g),bare=group(hand),arm=cyl(g,hat,.094,1,0,0,0),lower=cyl(g,tone,.082,1,0,0,0),elbow=ball(g,edge,0,0,0,.095)
 ball(bare,cream,0,0,0,.12,.124,.132);ball(bare,cream,-s*.094,.042,.045,.055,.071,.058);bake(bare)
 const glove=group(hand)
 box(glove,0xa75a15,.32,.32,.29,0,-.02,0,.07)
 box(glove,0xffb521,.345,.31,.31,0,.04,.014,.08)
 box(glove,navy,.315,.115,.265,0,-.132,-.04,.043)
 ball(glove,0xffcf3c,-s*.147,.006,.085,.081,.079,.104)
 box(glove,cream,.165,.014,.048,0,.198,.02,.006)
 box(glove,cream,.05,.016,.159,0,.2,.02,.006)
 bake(glove);arms.push({s,hand,arm,lower,elbow,bare,glove})
 }
 const ground=group(scene)
 const mark=ring(ground,.505,idx?0x39ffcd:0xffda38,0,.065,0,.036)
 mark.material=new T.MeshBasicMaterial({color:idx?0x3bffdb:0xffe151})
 ao(ground,0,.056,0,1.52,1.21,.37)
 const sweat=[-1,1].map(s=>{
 const d=group(g,s*.55,1.19,0)
 ball(d,0x2acaff,0,0,0,.069,.089,.069)
 cyl(d,0x2acaff,.006,.16,0,.092,0,.068)
 ball(d,cream,.012,.022,.058,.021)
 bake(d);return d
 })
 return {g,feet,body,arms,ground,sweat,eyes}
}
export function pose(p,t,aim,flop=0){
 const {feet,body,arms,g,ground}=p.art,speed=p.speed
 const snow=p.powder,deep=(snow?.level??0)*(1-flop),high=deep*(snow?.effort??0)
 const wave=high?Math.sin(snow.phase):0
 const eyeTime=(t+p.i*1.76)%3.8
 p.art.eyes.scale.y=flop>.38?.13:Math.max(.1,Math.min(1,Math.abs(eyeTime-3.55)*13))
 ground.visible=g.visible
 ground.position.copy(g.position)
 if(snow)ground.position.y+=snow.depth*(1-flop)
 ground.position.y-=.42*flop
 const air=p.air&&!flop, lift=air?Math.min(1,Math.max(0,(g.position.y-p.shadowY)*3)):0
 if(air)ground.position.y=Math.min(ground.position.y,p.shadowY+.04)
 ground.rotation.y=p.downTicks?p.fallYaw:p.face
 ground.translateZ(.76*flop)
 ground.scale.z=1+.48*flop
 const strain=p.grip?.o.style==='strain'?1:0,drag=p.grip?.o.style==='drag'?1:0
 const crouch=.134*strain+.098*drag
 for(const [i,d] of p.art.sweat.entries()){
 d.visible=!!strain||high>.68
 if(!d.visible)continue
 const k=(t*1.17+i*.5)%1
 d.position.set((i*2-1)*(.46+.21*k),1.34-.47*k,-.25)
 d.scale.setScalar(.4+Math.sin(k*Math.PI)*.85)
 d.rotation.z=(i?1:-1)*.42
 }
 body.position.z=-Math.sin(body.rotation.x)*.38
 body.rotation.z=-.105*high*wave
 body.position.x=.053*high*wave
 body.position.y=-crouch+.024*strain*Math.sin(p.walk*2)+.025*Math.sin(t*3+p.i)+.057*Math.abs(Math.sin(p.walk))*speed*(1-deep)-.055*p.brace+high*(.12*Math.abs(wave)-.035)
 for(let i=0;i<2;i++){const s=i*2-1,v=(Math.sin(p.walk)*speed*(1-deep)+high*wave)*s
 feet[i].position.x=s*(.175+.055*strain+.072*drag)
 feet[i].position.z=(.21-.094*strain-.083*drag)*v+s*(.13*p.brace+.13*drag)+.064*strain
 feet[i].rotation.x=-.11*strain+.11*drag*v
 feet[i].wheels.visible=!!p.skates
 if(p.skates&&p.grounded)feet[i].position.z*=.55
 feet[i].position.y=p.skates?.33+.027*Math.max(0,v):.24+Math.max(0,v)*(.16-.075*strain-.085*drag)

 if(high>0){
 const knee=Math.max(0,wave*s),rise=knee**.72
 feet[i].position.y+=high*rise*(.335+.085*strain+.075*drag)
 feet[i].position.z+=high*(.238*rise-.095*s*Math.cos(snow.phase))
 feet[i].rotation.x+=.36*high*rise
 }
 if(air){
  feet[i].position.y+=lift*(i?.24:.11)
  feet[i].position.z=lift*(i?.24:-.20)
  feet[i].rotation.x=(i?-.52:.72)*lift
 }
 feet[i].position.z-=flop*(.1+s*.09*Math.sin(t*14))
 const {arm,lower,elbow,hand,bare,glove}=arms[i]
 bare.visible=!p.glove;glove.visible=p.glove
 const start=new T.Vector3(s*.299,.79,0).applyQuaternion(body.quaternion).add(body.position),end=new T.Vector3(s*.398,.55,.11-v*.25)
 if(high){end.z-=.18*high*s*wave;end.y+=.14*high;end.x+=.07*s*high}
 if(air&&!aim)end.lerp(new T.Vector3(s*.69,1.16+.19*s,.18),lift)
 if(flop)end.lerp(new T.Vector3(s*.65,1.23,.25),flop)
 if(aim){
 end.copy(g.worldToLocal(aim.clone()))
 const o=p.grip.o
 const spread=Math.min(.392,Math.max(.151,.41*Math.min(o.w,o.d)))
 end.x+=s*(o.heavy?.266:spread)
 end.y=Math.min(1.156,Math.max(.28,end.y-.078*drag+.038*s*strain))
 end.z-=.015
 end.y+=.019*strain*Math.sin(t*30+s)
 end.sub(start).clampLength(.27,1.08).add(start)
 }
 hand.position.copy(end)
 const joint=elbow.position.lerpVectors(start,end,.51)
 const bend=Math.max(.023,.2-.15*end.distanceTo(start))
 joint.x+=s*bend*.66; joint.y-=bend*.54; joint.z-=bend*.58
 const limb=(node,a,b)=>{
 node.position.lerpVectors(a,b,.5);node.scale.y=b.distanceTo(a)+.025
 node.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
 }
 limb(arm,start,joint);limb(lower,joint,end)
 }
}

