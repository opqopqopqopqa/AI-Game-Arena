// Perspective is a display and local keyboard option only. Never change simulation state.
import {PerspectiveCamera} from 'three'
import {team} from './partners.js'
import {replaying} from './playback.js'

export function eyes(canvas,run,controls,overview){
 const lens=new PerspectiveCamera(78,1,.32,300)
 let seat=-1, yaw=0, pitch=-.19, offset=0, drag=null, height=null
 const auto=()=>replaying||!!team[seat]
 const isEye=()=>seat>=0
 function reset(mode){
   seat=mode==='eye1'?0:mode==='eye2'?1:-1
   controls.enabled=!isEye()
   drag=null;offset=0;pitch=-.19;height=null
   if(isEye()){
     // The spawn faces the truck. Begin manual play looking toward the cargo instead.
     const p=run.ps[seat],pos=p.b.translation()
     yaw=!auto()&&!run.time?Math.atan2(run.map.width/4-pos.x*2,run.map.depth/4-pos.z*2):p.face
   }
   document.getElementById('play').classList.toggle('inside',isEye())
   document.getElementById('tip').hidden=true
 }
 function center(){
   if(!isEye())return
   offset=0;pitch=-.19;yaw=run.ps[seat].face
 }
 canvas.addEventListener('pointerdown',e=>{
   if(!isEye()||e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 canvas.addEventListener('lostpointercapture',()=>{drag=null})
 canvas.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id||!isEye())return
   const delta=(drag.x-e.clientX)*.005
   if(auto())offset+=delta
   else yaw+=delta
   pitch=Math.max(-1.23,Math.min(1.12,pitch+(drag.y-e.clientY)*.004))
   drag.x=e.clientX;drag.y=e.clientY
 })
 canvas.addEventListener('dblclick',center)
 function update(dt){
   if(!isEye())return
   const p=run.ps[seat],pos=p.b.translation()
   if(auto()){
     const diff=p.face+offset-yaw
     yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-14*dt))
   }
   // Stay at eye height while moving. Lower the horizon on falls without rolling the camera.
   const y=2*(pos.y+(p.downTicks?-.18:.59))
   height=height===null||Math.abs(y-height)>2.4?y:height+(y-height)*(1-Math.exp(-22*dt))
   lens.position.set(pos.x*2,height,pos.z*2)
   lens.rotation.set(pitch,yaw+Math.PI,0,'YXZ')
   lens.updateMatrixWorld()
 }
 function movement(i,x,z){
   if(seat!==i||auto())return {x,z}
   // The currently viewed human moves relative to the lens. The other player keeps world axes.
   const s=Math.sin(yaw),c=Math.cos(yaw)
   return {x:-c*x-s*z,z:s*x-c*z}
 }
 return {reset,update,movement,get active(){return isEye()},get seat(){return seat},
   get camera(){return isEye()?lens:overview},
   resize(w,h){lens.aspect=w/h;lens.updateProjectionMatrix()}}
}
