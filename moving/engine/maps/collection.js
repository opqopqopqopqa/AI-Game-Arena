import {T,group} from './art.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import bytes from './Lantern.glb'

// The scene in the .blend file is arranged as a catalogue. Never use those
// locations in the arena. The physics bodies remain responsible for poses.
const models=new Map()
let ready
export function loadCollection(){
 return ready??=new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'').then(({scene})=>{
  for(const item of scene.children){
   if(!/^blk_\d+$/.test(item.name))continue
   item.position.set(0,0,0)
   item.updateMatrixWorld(true)
   const box=new T.Box3().setFromObject(item,true)
   const size=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3())
   if(!Number.isFinite(size.length())||Math.min(...size.toArray())<=0)throw Error(item.name)
   item.position.set(-c.x,-box.min.y,-c.z)
   item.traverse(a=>{
    if(!a.isMesh)return
    const m=a.material
    if(m.transparent){m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true}
    a.castShadow=!m.transparent
    a.receiveShadow=!m.transparent
   })
   models.set(item.name,{item,size})
  }
  if(models.size!==30)throw Error('灯塔模型不完整')
 })
}
export function mountProp(p,o){
 const entry=models.get(o.id)
 if(!entry)return false
 const {item,size}=entry
 const holder=group(p)
 holder.scale.set(.49*o.w/size.x,.495*o.height/size.y,.49*o.d/size.z)
 holder.add(item.clone(true))
 return true
}
