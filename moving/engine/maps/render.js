import {eyes} from '../../viewer/eyes.js'
import {mapCrew} from '../../assets/cast/crew.js'
import {wildlifeArt} from './critters.js'
import {dress} from './pool-art.js'
import R from '@dimforge/rapier3d-deterministic-compat'
import {impactArt} from './impact-view.js'
import {fieldGear} from './gear-art.js'
import {clutterArt} from './knickknacks.js'
import {prone} from './engine/fall.js'
import {loadingView} from './engine/loading.js'
import {T,B,group,clearArt} from './art.js'
import {mirrored,crystalPost} from './frozen.js'
import {shadow} from './finishes.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {anchor} from './engine/mechanics.js'
import {person,pose} from './engine/person.js'
import {powderArt} from './powder.js'
import {buildShell} from './stage.js'
import {arcAt} from './round.js'
import {levelAt} from './maps.js'
import {furnish} from './pieces.js'
import {clearEffects,drawEffects} from './effects.js'
import {hit} from './model.js'
export function viewer(host,run){
 const map=run.map
 const r=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
 // CSS size follows the stage. Only the WebGL buffer scales with DPR.
 Object.assign(r.domElement.style,{width:'100%',height:'100%'})
 const pixelRatio=()=>Math.min(1.6,window.devicePixelRatio||1)
 host.appendChild(r.domElement);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-20,20,20,-20,.05,360)
 const ctl=new OrbitControls(cam,r.domElement)
 const eye=eyes(r.domElement,run,ctl,cam)
 ctl.minPolarAngle=.002;ctl.maxPolarAngle=1.29;ctl.minZoom=.68;ctl.maxZoom=11;ctl.enableDamping=true
 const sky=new T.HemisphereLight(0xfffaed,0xc2d9e1,1.66),sun=new T.DirectionalLight(0xfff2d7,1.95)
 sun.position.set(3,65,56);sun.target.position.set(28.5,0,25.5)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.021;sun.shadow.bias=-.00018
 Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43,far:160});sun.shadow.camera.updateProjectionMatrix()
 scene.add(sky,sun,sun.target)
 const bounce=new T.DirectionalLight(0xd5f3ff,.75)
 bounce.position.set(48,24,-16);scene.add(bounce)
 const panes=new Map(),floors=buildShell(scene,map,panes),bodies=new Map(),labels=[]
 for(const [i,f] of map.floors.entries())for(const o of f.objects){
 if(o.type==='block'){
 const a=group(o.movable?scene:floors[i],(o.x+o.w/2)/2,0,(o.y+o.d/2)/2)
 if(map.expandedIce&&['blk_031','blk_032'].includes(o.id))crystalPost(a,o.w/2,o.d/2,o.height/2)
 else dress(a,o,node=>furnish(node,o,map.number))
 a.userData.item=o
 const sh=shadow(scene,o.w*.5,o.d*.5);if(o.mask.length<o.w*o.d)sh.material.visible=false
 sh.position.set(a.position.x,i*7+.055,a.position.z);if(!o.movable)floors[i].attach(sh);a.userData.ao=sh
 if(!o.movable)a.position.y=.037
 if(o.movable)bodies.set(o.id,a)
 }
 if(o.type==='room'){
 const el=document.createElement('span');el.className='place';el.textContent=o.name+(o.friction<100?' · '+o.friction+'%':'')
 host.appendChild(el);labels.push({el,o,i})
 }
 }
 const snowFX=run.snow?powderArt(scene,run):null
 const actors=group(scene);actors.scale.setScalar(2)
 const litter=clutterArt(actors,run,host)
 const wild=wildlifeArt(actors,run)
 const gear=fieldGear(actors,run,host)
 const drawHits=impactArt(host,actors,run)
 for(const p of run.ps)p.art=person(p.i,actors)
 const lake=floors[0].userData.ice
 if(lake){
 for(const node of [...bodies.values(),actors,sky,sun,bounce])mirrored(node)
 for(const node of floors[0].children)if(node.userData.item)mirrored(node)
 }
 let outside=false,w,h,frameID,last=0,lock=false,flat=false,drift=null
 const mid=new T.Vector3(map.width/4,2.35,map.depth/4)
 function resize(){
 w=Math.max(1,host.clientWidth);h=Math.max(1,host.clientHeight)
 const b=Math.max(map.depth*.26+1,map.width*.34*h/w+1.4)
 eye.resize(w,h);r.setDrawingBufferSize(w,h,pixelRatio());Object.assign(cam,{left:-b*w/h,right:b*w/h,top:b,bottom:-b});cam.updateProjectionMatrix()
 }
 function reset(mode='map'){
 drift=null;eye.reset(mode);outside=mode==='exterior'||mode==='lantern'||mode==='crown'
 lock=mode==='track'||mode==='snow';flat=mode==='plan'
 const spot=(mode==='truck'||mode==='ramp')?loadingView(run.truck,mode==='ramp'):({
 2:map.wide?{exterior:[30,3.56,27.6,1.29,13,42,70],crown:[30,9.3,23.5,2.49,-29,37,63],bronze:[22.5,1.05,8.5,6.7,13,62,42],jade:[37.5,1.05,8.5,6.7,-12,63,42],panel:[8.5,1.05,22,7.5,20,48,47],piano:[51.5,1.05,22,7.6,-21,52,41],sun:[8.5,1.05,36,7.6,16,48,42],sofa:[51.5,1.05,36,7.3,-20,53,41],bench:[24,1.05,40.5,8,19,47,44],temple:[36,1.05,40.5,8,-19,48,44],living:[30,1,39.5,2.07,3,69,27],vault:[30,1.3,10.5,2.2,4,62,32],west:[9.5,1,29,1.77,-4,65,29],east:[50.5,1,29,1.77,4,65,29],hub:[30,1,23,2.23,0,72,21],exitWest:[15.9,1.2,36,3.15,3,65,34],exitEast:[44.1,1.2,36,3.15,-3,65,34]}:{living:[22,1,23,2.48,4,61,31],vault:[22,1.3,7.8,2.12,3,61,29],west:[7.5,1,14,2.28,-6,65,24],east:[36,1,16,2.18,6,65,21]},
 3:map.round?{duo:[12,1,40,3.45,0,67,33],exterior:[27,11.87,27,.927,27,38,63],berth:[.8,.8,35,3.14,17,47,35],lantern:[27,34.1,27,2.62,31,24,46],living:[36,3.5,35.7,2.02,31,38,44],warehouse:[27,1,27,3.18,-16,67,32],lounge:[27,8,27,3.57,9,47,39],chart:[27,15,27,3.48,-8,51,37],lamp:[27,22,27,3.62,12,46,40],pier:[24,.8,41.5,1.97,-14,61,23],turn:[27,10,16.5,1.71,3,78,-28]}:{exterior:[18,14.6,18,.852,61,29,35],living:[24,3.5,23.8,2.02,31,38,44],lamp:[18,22,18,2.16,4,63,29],pier:[16,.8,27.1,1.97,-14,61,23],turn:[18,10,11,1.71,3,78,-28]},
 4:map.expandedIce?{blue:[25,.42,16.4,2.45,13,25,46],crystal:[18.55,1.78,18.5,5.4,11,28,43],shore:[17,.7,23.8,4.2,19,36,45],snow:[run.ps[run.followIndex??0].b.translation().x*2,1.24,run.ps[run.followIndex??0].b.translation().z*2,6.45,13,23,54],living:[25,1,15.5,1.67,4,67,28],stage:[25,1.6,7.5,2.5,5,42,48],deck:[9.5,1,16,1.86,5,61,26]}:{living:[19,1,13.2,1.75,4,67,28],stage:[19,1.6,5,2.5,5,42,48],deck:[7.5,1,12,1.86,5,61,26]}
 })[map.number][mode]
 const center=spot?new T.Vector3(...spot.slice(0,3)):mid
 cam.zoom=spot?spot[3]:lock?(map.wide||map.round||map.expandedIce?4.25:3.28):flat?1.01:1.005
 cam.position.copy(center).add(spot?new T.Vector3(...spot.slice(4)):lock?new T.Vector3(8,52,37):flat?new T.Vector3(0,80,.2):new T.Vector3(4.6,68,35))
 ctl.target.copy(center);ctl.enablePan=!lock;cam.updateProjectionMatrix();ctl.update()
 for(const b of document.querySelectorAll('[data-camera]')){const on=b.dataset.camera===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
 }
 function pan(phase,sign){
 if(!drift)drift={offset:cam.position.clone().sub(ctl.target),zoom:cam.zoom}
 ctl.enabled=false
 cam.position.copy(drift.offset).applyAxisAngle(new T.Vector3(0,1,0),sign*(phase-.5)*.22).add(ctl.target)
 cam.zoom=drift.zoom*(.95+.089*phase);cam.updateProjectionMatrix()
 }
 const show=(e,v)=>{
 v.project(eye.camera);if(v.z>1||v.z< -1){e.style.left="-9999px";return}e.style.left=(v.x+1)*50+'%';e.style.top=(1-v.y)*50+'%'
 }
 const cast=new T.Raycaster(),tip=document.getElementById('tip')
 r.domElement.addEventListener('pointermove',e=>{
 tip.hidden=true
 if(eye.active||e.buttons||map.wide&&outside)return
 const rect=r.domElement.getBoundingClientRect()
 cast.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},cam)
 const a=cast.intersectObjects([...bodies.values(),...litter.nodes,...gear.nodes,...wild.nodes].filter(g=>g.visible),true)[0]
 let node=a?.object
 while(node&&!node.userData.item)node=node.parent
 if(!node)return
 const d=node.userData.item,o=run.items.find(t=>t.kind===d.id)
 tip.textContent=d.animal?d.name+' · '+d.kg+' kg · ¥'+d.value+' · 空格 / 回车抓捕 · '+d.hint:d.radius?d.name+' · 走近自动拾取 · '+d.hint:d.hint?d.name+' · ¥0 · '+d.hint:d.name+' · '+o.mass+' kg · ¥'+o.value+(o.spring?' · 弹性'+o.spring:'')+(o.padded?' · 已防刮':'')+(o.fragile?' · 易碎':'')
 tip.hidden=false;tip.style.left=Math.min(innerWidth-tip.offsetWidth-10,e.clientX+13)+'px';tip.style.top=(e.clientY+15)+'px'
 })
 r.domElement.addEventListener('pointerleave',()=>tip.hidden=true)
 function loop(t){
 if(r.getPixelRatio()!==pixelRatio())resize()
 const dt=Math.min(.04,Math.max(0,(t-last)*.001));last=t
 eye.update(dt)
 const a=run.ps[run.followIndex??0].b.translation(),i=run.view??levelAt(run,run.ps[run.followIndex??0].air?run.ps[run.followIndex??0].flightY:a.y-.62)
 if(lock){
 const v=new T.Vector3(a.x*2,a.y*2,a.z*2).sub(ctl.target).multiplyScalar(Math.min(1,dt*7))
 cam.position.add(v);ctl.target.add(v)
 }
 ctl.update()
 for(const [j,f] of floors.entries()){f.visible=j<=i;f.userData.full.visible=j<i||outside||eye.active;if(f.userData.roof)f.userData.roof.visible=outside}
 if(map.number===3&&!lock&&!drift&&!document.getElementById('visit').value){
 const delta=(2.35+(run.view==null?Math.max(0,a.y-.62)*2:7*i)-ctl.target.y)*Math.min(1,dt*14)
 cam.position.y+=delta;ctl.target.y+=delta
 }
 
 for(const [id,pane] of panes){
 pane.visible=!run.glass.get(id)?.broken
 if(map.round)pane.scale.y=outside||pane.userData.floor!==i?1:1.75/pane.userData.height
 }
 for(const {el,o,i:j} of labels){
 el.hidden=!run.labels||j!==i||map.wide&&outside
 if(!el.hidden)show(el,new T.Vector3((o.x+o.w/2)/2,7*j+.6,(o.y+o.d/2)/2))
 }
 const visible=(a,y)=>y<(i+1)*run.level-.06||run.stairs.some(q=>q.index<=i&&(q.arc?arcAt(q,a.x,a.z):hit(q,a.x*4,a.z*4)))
 for(const o of run.items){
 if(o.animal)continue
 const mesh=bodies.get(o.kind),a=o.b.translation()
 mesh.visible=o.state==='floor'&&visible(a,a.y-o.h/2)
 const sh=mesh.userData.ao
 sh.visible=mesh.visible&&o.clearance<1.8
 if(!mesh.visible)continue
 if(o.padded)gear.guard(o,mesh)
 if(sh.visible){
 sh.position.set(a.x*2,o.ground*2+.054+2*(snowFX?.ground(a.x,a.z)??0),a.z*2)
 sh.material.opacity=.7*Math.exp(-2.6*Math.max(0,o.clearance))
 sh.rotation.set(-Math.PI/2,2*Math.atan2(o.b.rotation().y,o.b.rotation().w),0,'YXZ')
 }
 const q=o.b.rotation();mesh.quaternion.set(q.x,q.y,q.z,q.w)
 mesh.position.set(a.x*2,a.y*2+.051,a.z*2);mesh.translateY(-o.h)
 if(o.spring){
  const t=run.time-(o.springAt??-1)
  const normal=mesh.userData.springScale??=mesh.scale.y
  mesh.scale.y=normal*(t<.42?1-.185*Math.sin(t*22)*Math.exp(-t*8):1)
 }
 }
 for(const p of run.ps){
 const a=p.b.translation(),u=p.b.linvel(),node=p.art.g
 const flop=prone(p)
 node.visible=p.i!==eye.seat&&(!map.round||!outside||Math.hypot(a.x-13.5,a.z-13.5)>4.5)&&visible(a,a.y-.62)
 node.position.set(a.x,a.y-.58+flop*.42,a.z)
 if(p.downTicks){
 const x=Math.sin(p.fallYaw),z=Math.cos(p.fallYaw)
 const bend=Math.atan2(Math.sin(p.fallFacing-p.face),Math.cos(p.fallFacing-p.face))
 node.rotation.set(0,p.face+bend*flop,0,'YXZ')
 node.rotateOnWorldAxis(new T.Vector3(z,0,-x),flop*1.525)
 const offset=(p.wallFall?.23:.71)*flop
 node.position.x-=x*offset;node.position.z-=z*offset
 }else node.rotation.set(0,p.face,0,'YXZ')
 const style=p.grip?.o.style
 p.art.body.rotation.x=(style==='strain'?-.26:style==='drag'?.27:0)+.13*(p.powder?.effort??0)*(p.powder?.level??0)
 p.speed=p.downTicks?0:Math.min(1,Math.hypot(u.x,u.z)/2.5);p.walk+=dt*p.speed*15
 let aim=null
 if(p.grip){
 const pt=anchor(p.grip)
 aim=new T.Vector3(pt.x*2,pt.y*2+.06,pt.z*2)
 }
 if(p.air){
  const ray=new R.Ray({x:a.x,y:a.y-.38,z:a.z},{x:0,y:-1,z:0})
  const hit=run.world.castRay(ray,20,true,undefined,undefined,undefined,p.b,c=>!p.grip?.o.parts.includes(c))
  p.shadowY=hit?a.y-.38-hit.timeOfImpact:p.flightY
 }
 pose(p,run.time||t*.001,aim,flop)
 mapCrew(p,run.time||t*.001)
 if(p.stumble)node.rotateZ(.27*Math.sin(p.stumble*.54))
 const tag=host.querySelector('.pin'+p.i)
 tag.hidden=!node.visible||map.wide&&outside||run.tiles.some((tiles,k)=>k<=i&&a.y<k*run.level&&tiles.has([Math.floor(a.x*4),Math.floor(a.z*4)].join()))
 if(!tag.hidden)show(tag,new T.Vector3(a.x*2,a.y*2+2.64-flop,a.z*2))
 }
 const t1=host.querySelector('.pin0'),t2=host.querySelector('.pin1')
 const dx=(parseFloat(t1.style.left)-parseFloat(t2.style.left))*w/100,dy=(parseFloat(t1.style.top)-parseFloat(t2.style.top))*h/100
 const close=!t1.hidden&&!t2.hidden&&Math.abs(dx)<(t1.offsetWidth+t2.offsetWidth)*.5+4&&Math.abs(dy)<27
 t1.style.marginTop=close&&dy<=0?'-27px':'';t2.style.marginTop=close&&dy>0?'-27px':''
 floors[0].userData.harbourTime?.(t*.001)
 if(outside)floors[3]?.userData.sweep?.(t*.001)
 snowFX?.(run.time,dt)
 drawHits(eye.camera,visible,show)
 wild.draw(visible)
 litter.draw(visible,show)
 gear.draw(show,eye.camera,t,outside,i)
 drawEffects(dt,visible,eye.camera,host)
 lake?.update(r,scene,eye.camera,t*.001,run)
 r.render(scene,eye.camera)
 frameID=requestAnimationFrame(loop)
 }
 resize();reset();loop(performance.now())
 return {resize,reset,pan,eye,dispose(){lake?.dispose();clearEffects();cancelAnimationFrame(frameID);ctl.dispose();scene.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose()});clearArt();r.dispose();r.forceContextLoss();tip.hidden=true}}
}
