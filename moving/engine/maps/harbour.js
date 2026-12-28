import {beacon} from './beacon.js'
import {T,group} from './art.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import compressed from './Harbour.glb.gz'
const prototypes=new Map()
let ready
export function loadHarbour(){
 return ready??=(async()=>{
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const {scene}=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
  for(const p of scene.children){
   prototypes.set(p.name,p)
   p.traverse(n=>{
    if(!n.isMesh)return
    const m=n.material
    n.castShadow=!m.transparent&&p.name!=='Ocean'
    n.receiveShadow=!m.transparent
    if(m.transparent){m.side=T.DoubleSide;m.depthWrite=false;m.forceSinglePass=true}
    if(m.name==='beacon')m.emissiveIntensity=1.36
   })
  }
  for(const key of ['Low','High','Stair'].flatMap(s=>[0,1,2,3].map(i=>s+i)).concat(['Quay','Cutter','Ocean','Beacon','Slide'])){
   if(!prototypes.has(key))throw Error('海港模型缺失 '+key)
  }
 })()
}
// Transform from the Blender quay's metre coordinates to the arena's half-metres.
// Mount after static batching so removable upper storeys never leak into the deck.
function insert(parent,key,floor){
 const anchor=group(parent,27,-7*floor,27)
 anchor.scale.setScalar(2)
 const object=prototypes.get(key).clone(true)
 anchor.add(object)
 return object
}
export function addHarbour(g,i){
 insert(g,'Low'+i,i);insert(g,'Stair'+i,i)
 insert(g.userData.full,'High'+i,i)
 if(i===3){
  const cap=group(g);cap.visible=false;g.userData.roof=cap
  insert(cap,'Beacon',i);g.userData.sweep=beacon(cap)
 }
 if(i)return
 insert(g,'Quay',0);insert(g,'Slide',0)
 const water=insert(g,'Ocean',0),boat=insert(g,'Cutter',0)
 const time={value:0},y=boat.position.y
 water.traverse(o=>{
  if(o.material?.name!=='water')return
  const m=o.material=o.material.clone()
  m.onBeforeCompile=sh=>{
   sh.uniforms.tideTime=time
   sh.vertexShader='varying vec2 port;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    port=(modelMatrix*vec4(transformed,1.)).xz*.5-vec2(13.5,14.25);`)
   sh.fragmentShader='uniform float tideTime; varying vec2 port;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 edge=abs(port)-vec2(12.5,13.25);
    float d=length(max(edge,0.));
    float t=tideTime*.93;
    float w=sin(port.x*1.7+t+sin(port.y*.97))+sin(port.y*2.3+t*.7+sin(port.x*.62))+sin(port.y*4.9-port.x*3.5-t)*.28;
    float glint=smoothstep(1.81,2.07,w)*smoothstep(.75,.975,sin(port.y*14.+sin(port.x*1.375-t)+2.2*t));
    float swell=.07*w+.063*sin(t*.92);
    float shelf=1.-smoothstep(.6,6.8,d+swell);
    vec3 c=mix(vec3(.009,.197,.316),vec3(.048,.558,.527),shelf);
    float foam=1.-smoothstep(.035,.105,abs(d-.273-swell));
    foam+=.62*(1.-smoothstep(.015,.071,abs(d-.77-swell)))*smoothstep(.38,.72,w);
    diffuseColor.rgb=mix(c+vec3(.002,.003,.0035)*w+vec3(.19,.32,.28)*glint,vec3(.63,.99,.906),.84*foam);`)
  }
 })
 g.userData.harbourTime=t=>{time.value=t;boat.position.y=y+.047*Math.sin(t*1.42);boat.rotation.z=.027*Math.sin(1.17*t+.83)}
}

