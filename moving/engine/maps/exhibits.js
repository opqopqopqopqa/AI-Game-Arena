import {T,group} from './art.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import data from './Exhibit.glb.gz'
const models=new Map()
let ready
export function loadGallery(){
 return ready??=(async()=>{
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const {scene}=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
  for(const item of scene.children){
   // Keep the mask origin. Recentring the visible mesh shifts off-centre arms.
   item.position.set(0,0,0)
   item.traverse(n=>{
    if(!n.isMesh)return
    n.castShadow=n.receiveShadow=!n.material.transparent
    if(n.material.transparent){n.material.side=T.DoubleSide;n.material.depthWrite=false}
   })
   models.set(item.name,item)
  }
  if(models.size!==12)throw Error('奇物馆模型缺失')
 })()
}
export function mountExhibit(p,o){
 const model=models.get(o.id)
 if(!model)throw Error('展品缺失 '+o.id)
 const holder=group(p)
 holder.scale.setScalar(2)
 holder.add(model.clone(true))
}
