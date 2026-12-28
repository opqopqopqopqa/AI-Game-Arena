import {loadGarden} from './garden.js'
import {loadCollection} from './collection.js'
import {T,group} from './art.js'
import {buildShell} from './house.js'
import {furnish} from './furnish.js'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import level from './01.json'
function unpack(root){
 root.updateWorldMatrix(true,true)
 const nodes=[]
 root.traverse(m=>{if(m.isInstancedMesh)nodes.push(m)})
 // Flatten instancing for editors where per-instance colors are lost.
 for(const a of nodes){
 const g=a.geometry,src=g.index?g.toNonIndexed():g
 const n=src.attributes.position.count,xyz=new Float32Array(n*a.count*3),normal=new Float32Array(xyz.length),color=new Uint8Array(xyz.length)
 const m=new T.Matrix4(),u=new T.Matrix3(),c=new T.Color(),v=new T.Vector3()
 for(let i=0;i<a.count;i++){
 a.getMatrixAt(i,m);a.getColorAt(i,c);u.getNormalMatrix(m)
 for(let j=0;j<n;j++){
 const k=(i*n+j)*3
 v.fromBufferAttribute(src.attributes.position,j).applyMatrix4(m).toArray(xyz,k)
 v.fromBufferAttribute(src.attributes.normal,j).applyNormalMatrix(u).toArray(normal,k)
 color[k]=Math.round(c.r*255);color[k+1]=Math.round(c.g*255);color[k+2]=Math.round(c.b*255)
 }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(xyz,3));geo.setAttribute('normal',new T.BufferAttribute(normal,3));geo.setAttribute('color',new T.BufferAttribute(color,3,true))
 const b=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}))
 a.parent.add(b);a.removeFromParent()
 }
 const empty=[]
 root.traverse(m=>{if(m.isGroup&&!m.children.length&&m.name==='')empty.push(m)})
 for(const e of empty)e.removeFromParent()
}
window.make=async()=>{
 await Promise.all([loadCollection(),loadGarden()])
 const root=new T.Group();root.name='庭院家庭房 · 春和居';root.scale.setScalar(.5)
 const panes=new Map(),floors=buildShell(root,level,panes,true)
 for(const [i,f] of level.floors.entries()){
 const g=floors[i];g.name=(i+1)+'F'
 g.userData.openings=f.objects.filter(o=>o.type==='door'||o.type==='window')
 for(const o of f.objects.filter(o=>o.type==='block')){
 const b=group(g,(o.x+o.w/2)/2,.044+(o.lift||0)/2,(o.y+o.d/2)/2)
 b.name=o.name;b.userData={id:o.id,kg:o.kg,value:o.value,movable:o.movable,fragile:o.fragile}
 furnish(b,o)
 }
 }
 for(const [id,p] of panes)p.name='窗格_'+id
 unpack(root)
 const arr=await new GLTFExporter().parseAsync(root,{binary:true,trs:true})
 const read=await new GLTFLoader().parseAsync(arr,'')
 let count=0,openings=0
 read.scene.traverse(o=>{if(o.userData.id)count++;if(o.userData.openings)openings+=o.userData.openings.length})
 if(count!==37||openings!==24)throw Error('模型回读不一致')
 console.log(count,openings,arr.byteLength)
 const bytes=new Uint8Array(arr)
 for(let j=0;j<bytes.length;j+=49152)await window.chunk(btoa(String.fromCharCode(...bytes.subarray(j,j+49152))))
 return arr.byteLength
}
