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
import {shadow} from './finishes.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {anchor} from './engine/mechanics.js'
import {person,pose} from './engine/person.js'
import {buildShell} from './house.js'
import {furnish} from './furnish.js'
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
 const sky=new T.HemisphereLight(0xfffaed,0xc2d9e1,1.7),sun=new T.DirectionalLight(0xfff2d7,2.08)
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
 dress(a,o,node=>furnish(node,o));a.userData.item=o
 const sh=shadow(scene,o.w*.5,o.d*.5)
 sh.position.set(a.position.x,i*7+.055,a.position.z);a.userData.ao=sh
 if(!o.movable)a.position.y=.037
 if(o.movable)bodies.set(o.id,a)
 }
 if(o.type==='room'){
 const el=document.createElement('span');el.className='place';el.textContent=o.name+(o.friction<100?' · '+o.friction+'%':'')
 host.appendChild(el);labels.push({el,o,i})
 }
 }
 const actors=group(scene);actors.scale.setScalar(2)
 const litter=clutterArt(actors,run,host)
 const wild=wildlifeArt(actors,run)
 const gear=fieldGear(actors,run,host)
 const drawHits=impactArt(host,actors,run)
 for(const p of run.ps)p.art=person(p.i,actors)
 let facade=false,w,h,frameID,last=0,lock=false,flat=false,drift=null
 const mid=new T.Vector3(map.width/4,2.35,map.depth/4)
 function resize(){
 w=Math.max(1,host.clientWidth);h=Math.max(1,host.clientHeight)
 const b=Math.max(27,33.6*h/w)
 eye.resize(w,h);r.setDrawingBufferSize(w,h,pixelRatio());Object.assign(cam,{left:-b*w/h,right:b*w/h,top:b,bottom:-b});cam.updateProjectionMatrix()
 }
 function reset(mode='map'){
 drift=null;eye.reset(mode)
 facade=['exterior','porch','sky','bridge'].includes(mode);floors.displayFacade(facade)
 lock=mode==='track';flat=mode==='plan'
 const spot=(mode==='truck'||mode==='ramp')?loadingView(run.truck,mode==='ramp'):{
 exterior:[28.5,4.21,25.5,.982,19,51,68],
 porch:[28.54,4,36.51,2.92,11,14,61],
 bridge:[-4.214,1.536,25.944,3.025,-32,41,39],
 sky:[28.5,4.3,25.5,.921,2,79,13],
 strike:[15.0,1.05,38.74,3.78,0,34,62],
 spring:[10.9,3.78,24,4.95,36,37,48],
 mattress:[10.95,4.05,8.3,4.85,32,39,48],
 living:[14.1,1.1,24.2,3.76,21,40,52],
 couch:[9.6,1.09,24,9,57,35,31],
 tv:[19.18,1.57,24.3,7.1,-51,32,25],
 dining:[28.5,1.2,8.75,4.5,14,43,51],
 kitchen:[42.53,1.7,7.48,5.1,-18,44,54],
 bath:[42.75,1,20.72,4.2,-27,68,17],
 courtyard:[28.48,.8,20.3,4.12,13,51,47],
 old:[12.9,1.23,9.03,4.15,-27,49,51],
 room:[27.76,8.31,9.37,4.24,-17,48,51],
 study:[42.18,8.35,8.27,5.44,14,36,51],
 tandem:[41.05,3.85,28.1,2.48,-11,57,34],
 stairs:[42.56,3.63,29.4,3.17,-23,46,42],
 team:[28.24,1.69,38.52,8.8,9,28,62],
 gate:[28.54,1.35,41,2.66,18,48,43]
 }[mode]
 const center=spot?new T.Vector3(...spot.slice(0,3)):mid
 cam.zoom=spot?spot[3]:lock?3.28:flat?1.01:1.005
 cam.position.copy(center).add(spot?new T.Vector3(...spot.slice(4)):lock?new T.Vector3(8,52,37):flat?new T.Vector3(0,80,.2):new T.Vector3(5.1,63,36))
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
 if(eye.active||e.buttons)return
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
 const a=run.ps[run.followIndex??0].b.translation(),i=run.view??Number((run.ps[run.followIndex??0].air?run.ps[run.followIndex??0].flightY:a.y-.62)>run.level/2)
 if(lock){
 const v=new T.Vector3(a.x*2,a.y*2,a.z*2).sub(ctl.target).multiplyScalar(Math.min(1,dt*7))
 cam.position.add(v);ctl.target.add(v)
 }
 ctl.update()
 floors.ripple?.(t*.001)
 floors[1].visible=!!i
 
 for(const [id,pane] of panes)pane.visible=!run.glass.get(id)?.broken
 for(const {el,o,i:j} of labels){
 el.hidden=!run.labels||j!==i
 if(!el.hidden)show(el,new T.Vector3((o.x+o.w/2)/2,7*j+.6,(o.y+o.d/2)/2))
 }
 const visible=(a,y)=>i||y<run.level-.06||run.stairs.some(q=>hit(q,a.x*4,a.z*4))
 for(const o of run.items){
 if(o.animal)continue
 const mesh=bodies.get(o.kind),a=o.b.translation()
 mesh.visible=o.state==='floor'&&visible(a,a.y-o.h/2)
 const sh=mesh.userData.ao
 sh.visible=mesh.visible&&o.clearance<1.8
 if(!mesh.visible)continue
 if(o.padded)gear.guard(o,mesh)
 if(sh.visible){
 sh.position.set(a.x*2,o.ground*2+.054,a.z*2)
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
 node.visible=p.i!==eye.seat&&visible(a,a.y-.62)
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
 p.art.body.rotation.x=style==='strain'?-.26:style==='drag'?.27:0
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
 tag.hidden=facade||!node.visible||!!(i&&a.y<2&&run.tiles[1].has([Math.floor(a.x*4),Math.floor(a.z*4)].join()))
 if(!tag.hidden)show(tag,new T.Vector3(a.x*2,a.y*2+2.64-flop,a.z*2))
 }
 drawHits(eye.camera,visible,show)
 wild.draw(visible)
 litter.draw(visible,show)
 gear.draw(show,eye.camera,t,facade,i)
 drawEffects(dt,visible,eye.camera,host);r.render(scene,eye.camera)
 frameID=requestAnimationFrame(loop)
 }
 resize();reset();loop(performance.now())
 return {resize,reset,pan,eye,dispose(){clearEffects();cancelAnimationFrame(frameID);ctl.dispose();scene.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose()});clearArt();r.dispose();r.forceContextLoss();tip.hidden=true}}
}
