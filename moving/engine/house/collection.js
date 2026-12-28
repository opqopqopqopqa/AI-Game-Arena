import {T,group,mark} from './art.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import raw from './Interior.glb'
import {swatch,pictureScreen} from './finishes.js'
const library=new Map()
export async function loadCollection(){
 if(library.size===37)return
 const file=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
 for(const model of file.scene.children){
 model.position.set(0,0,0)
 const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
 model.position.set(-center.x,-box.min.y,-center.z)
 model.traverse(q=>{
 if(!q.isMesh)return
 const m=q.material,code=m.name
 q.castShadow=!m.transparent;q.receiveShadow=true
 if(/Brass|Stainless/.test(code)){m.metalness=.22;m.roughness=.32}
 if(/Table glass/.test(code)){m.transparent=true;m.depthWrite=false;m.opacity=.49;m.roughness=.19;m.side=T.DoubleSide}
 if(/oak|wood|Walnut|linen|velvet|Apricot|Cotton|Terracotta|Ginger|Kraft/.test(code)){
 const g=q.geometry
 const {position:v,normal:n}=g.attributes
 const uv=new Float32Array(v.count*2)
 for(let i=0;i<v.count;i++){
 const x=v.getX(i),y=v.getY(i),z=v.getZ(i)
 const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i))
 uv[i*2]=a>b&&a>c?z:x;uv[i*2+1]=b>a&&b>c?z:y
 }
 g.setAttribute('uv',new T.BufferAttribute(uv,2))
 m.map=swatch(code)
 m.map.wrapS=m.map.wrapT=T.RepeatWrapping
 }
 })
 library.set(model.name,{model,size})
 }
 if(library.size!==37)throw Error('家具资源不完整')
}
export function placeModel(parent,o){
 const asset=library.get(o.id)
 if(!asset)return false
 const {model,size}=asset
 const mount=group(parent)
 mount.rotation.y=(o.id==='blk_062'?1:o.id==='blk_061'?2:-o.turn)*Math.PI*.5
 const w=(o.turn%2?o.d:o.w)*.5,d=(o.turn%2?o.w:o.d)*.5,h=o.height*.5
 // 原坐标系使用半米为一单位。台面上的装饰物不计入桌面高度。
 const top={blk_058:.9,blk_071:.75,blk_081:.742,blk_088:.75}[o.id]||size.y
 mount.scale.set(w/size.x,h/top,d/size.z)
 const obj=model.clone(true)
 mount.add(obj)
 if(o.id==='blk_064')pictureScreen(obj,0,.588,.042,1.682,.848,3)
 if(o.id==='blk_089')for(const s of [-1,1])pictureScreen(obj,.373*s,.316,.042,.681,.411,s===1?2:1)
 if(/blk_0(70|72|73|79|80|84|92|93)$/.test(o.id)){
 const label=o.name.replace(/主卧|二楼|客厅|打包|专业|箱/g,'')
 mark(mount,label,-size.x*.245,top+.008,0,.28*size.x,.258*size.z,'#553824','#fff1ce')
 }
 return true
}
