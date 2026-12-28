import {T,group} from './art.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import data from './Garden.glb.gz'
const models=new Map()
let ready
export function loadGarden(){
 return ready??=(async()=>{
  const glb=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const {scene}=await new GLTFLoader().parseAsync(glb,'')
  for(const root of scene.children){
   models.set(root.name,root)
   root.traverse(a=>{
    if(!a.isMesh)return
    a.castShadow=a.receiveShadow=true
    if(a.material.name==='stream')a.castShadow=false
   })
  }
 })()
}
function sign(root){
 const cv=document.createElement('canvas');cv.width=768;cv.height=256
 const ctx=cv.getContext('2d')
 ctx.fillStyle='#172f31';ctx.fillRect(0,0,768,256)
 ctx.fillStyle='#ffdf8c';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='bold 182px KaiTi, STKaiti, SimSun, serif'
 Array.from('春和居').forEach((c,i)=>ctx.fillText(c,178+202*i,139))
 ctx.strokeStyle='#ba8639';ctx.lineWidth=5
 for(const x of [25,743])for(const y of [23,233]){
  ctx.beginPath();ctx.moveTo(x,128);ctx.lineTo(x,y);ctx.lineTo(384,y);ctx.stroke()
  ctx.strokeRect(x+(x<384?0:-31),y+(y<128?0:-31),31,31)
 }
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const a=new T.Mesh(new T.PlaneGeometry(2.737*.75,.472),new T.MeshBasicMaterial({map}))
 a.position.set(19*.75,5.479*.5,25.571*.75);a.name='春和居匾额';root.add(a)
}
export function addGarden(floors,full){
 const high=[],cut=[]
 for(const [key,model] of models){
  const level=Number(key.endsWith('1'))
  const mount=group(floors[level],0,-level*7,0);mount.scale.setScalar(2)
  mount.name='庭院_'+key;mount.add(model.clone(true))
  if(key==='Porch')sign(mount)
  if(/^(Body|Roofs|Porch)/.test(key))high.push(mount)
  if(/^(Trim|ShortGate)/.test(key))cut.push(mount)
 }
 if(high.length!==4||cut.length!==3||models.size!==16)throw Error('庭院组件缺失')
 // Keep the offline GLB export material-based and animate only the live scene.
 if(!full){
  const time={value:0}
  floors[0].traverse(obj=>{
   if(obj.material?.name!=='stream')return
   obj.material=obj.material.clone()
   obj.material.onBeforeCompile=sh=>{
    sh.uniforms.ripple=time
    sh.vertexShader='varying vec2 lake;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
     lake=(modelMatrix*vec4(transformed,1.)).xz/1.5-vec2(19.,17.);`)
    sh.fragmentShader='varying vec2 lake;uniform float ripple;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float t=ripple;
     vec2 e=abs(lake)-vec2(19.2,17.07);
     float edge=length(max(e,0.));
     float wave=sin(lake.x*1.25+t+sin(lake.y*.639))*.43+cos(lake.y*2.13+t*.51+sin(lake.x*.956));
     float shine=sin(lake.y*13.24+sin(lake.x*1.424+t*.743)*1.32+t*1.024);
     float w=sin(lake.y*1.27+sin(lake.x*.717-t))+sin(lake.x*1.51+t*.265);
     vec3 c=mix(vec3(.015,.24,.237),vec3(.078,.485,.379),smoothstep(.11,2.753,edge+.127*wave));
     c+=.012*wave+.064*smoothstep(.88,.975,shine)*smoothstep(.4,1.,w);
     float rim=(1.-smoothstep(.026,.07,abs(edge-.462-.031*wave)))*smoothstep(.24,.57,w);
     diffuseColor.rgb=c+rim*.133;`)
   }
  })
  floors.ripple=t=>time.value=t
 }
 let last
 floors.displayFacade=outside=>{
  if(last===outside)return
  last=outside
  for(const a of high)a.visible=outside
  for(const a of cut)a.visible=!outside
  for(const floor of floors)for(const {cage,low,top,bottom,hi} of floor.windows){
   const sy=outside?1:(top-low)/(hi-bottom)
   cage.scale.y=sy;cage.position.y=outside?0:low-bottom*sy
  }
 }
 floors.displayFacade(full)
}
