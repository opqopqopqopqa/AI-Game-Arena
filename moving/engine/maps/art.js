import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export {T}
const mats=new Map(),geos=new Map()
const cached=(k,make)=>{if(!geos.has(k))geos.set(k,make());return geos.get(k)}
export function group(p,x=0,y=0,z=0){const g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
function mesh(p,geo,c,x,y,z,alpha=1,shine=.76){
 const k=[c,alpha,shine].join()
 if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,roughness:shine,side:alpha<1?T.DoubleSide:T.FrontSide}))
 const a=new T.Mesh(geo,mats.get(k));a.position.set(x,y,z);p.add(a)
 a.castShadow=alpha===1;a.receiveShadow=true
 return a
}
export function B(p,x,y,z,w,h,d,c,r=0,alpha=1,shine=.76){
 const key=r?[w,h,d,r].join():'unit',g=cached(key,()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry())
 const o=mesh(p,g,c,x,y,z,alpha,shine)
 if(!r)o.scale.set(w,h,d)
 return o
}
export function C(p,x,y,z,r,h,c,r2=r,n=24,alpha=1){
 const g=cached('c'+[r,h,r2,n].join(),()=>new T.CylinderGeometry(r,r2,h,n))
 return mesh(p,g,c,x,y,z,alpha)
}
export function S(p,x,y,z,w,h,d,c,alpha=1){
 const o=mesh(p,cached('sphere',()=>new T.SphereGeometry(1,16,10)),c,x,y,z,alpha)
 o.scale.set(w,h,d);return o
}
export function ring(p,x,y,z,r,t,c){
 return mesh(p,cached('r'+[r,t],()=>new T.TorusGeometry(r,t,8,40)),c,x,y,z)
}
// Batch repeated opaque parts in local coordinates. Keep translucent glass separate.
export function batch(p){
 p.updateWorldMatrix(true,true)
 const inv=p.matrixWorld.clone().invert(),groups=new Map()
 p.traverse(m=>{
 if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.material.map)return
 const k=m.geometry.uuid
 if(!groups.has(k))groups.set(k,[])
 groups.get(k).push(m)
 })
 const mat=new T.MeshStandardMaterial({roughness:.77})
 for(const list of groups.values()){
 if(list.length===1)continue
 const a=new T.InstancedMesh(list[0].geometry,mat,list.length)
 for(const [i,m] of list.entries()){
 a.setMatrixAt(i,inv.clone().multiply(m.matrixWorld));a.setColorAt(i,m.material.color);m.removeFromParent()
 }
 a.castShadow=true;a.receiveShadow=true;p.add(a)
 }
}
export function clearArt(){
 for(const g of geos.values())g.dispose()
 for(const m of mats.values())m.dispose()
 geos.clear();mats.clear()
}
export function leafPot(a){
 C(a,0,.163,0,.295,.315,0xd17942,.218);C(a,0,.313,0,.31,.065,0xf7b474);C(a,0,.346,0,.263,.015,0x4b3425)
 for(let i=0;i<11;i++){
 const q=i*2.4,r=i%3*.07+.145,h=.61+.09*(i%3)
 const b=group(a,Math.sin(q)*r,h,Math.cos(q)*r);b.rotation.y=q
 S(b,0,0,0,.098,.306,.138,[0x237454,0x58a856,0x9aca60][i%3]).rotation.x=.45+(i%3)*.27
 }
}
export function mark(a,text,x,y,z,w,d,fg='#fff8df',bg='#b15232'){
 const cv=document.createElement('canvas');cv.width=256;cv.height=128
 const ctx=cv.getContext('2d')
 ctx.fillStyle=bg;ctx.fillRect(0,0,256,128);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='bold '+Math.min(87,text.includes('kg')?367/text.length:222/text.length)+'px Microsoft YaHei, sans-serif';ctx.fillText(text,128,65)
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex}))
 o.position.set(x,y,z);o.rotation.x=-Math.PI/2;a.add(o)
 return o
}
