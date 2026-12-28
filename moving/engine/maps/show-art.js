import {T,B,C,S,ring,group,batch} from './art.js'
import {galleryModel} from './gallery-models.js'
import {winterModel} from './winter-models.js'
const shapes=new Map(),materials=new Map(),axis=new T.Vector3(0,1,0)
export const colors={ink:0x16354b,dark:0x111e36,cream:0xffecd0,red:0xdb422f,blue:0x285ba3,gold:0xe9ad40,honey:0xffda70,teal:0x199184,green:0x52ad74,oak:0xc88443,bronze:0x9a5736,silver:0xbacbd7,white:0xf0fcff,ice:0x76e1ff,sea:0x228ac3,sky:0x43c3ee,coral:0xf86359,plum:0x713f79,violet:0x9676ee,pink:0xfa8abf,mint:0x8de9d2}
function studio(p){
 const b=(...a)=>B(p,...a),c=(...a)=>C(p,...a),s=(...a)=>S(p,...a)
 const disk=(y,r,h,k,top=r,n=32,alpha=1)=>C(p,0,y,0,top,h,k,r,n,alpha)
 const hoop=(x,y,z,r,t,k,tilt=0)=>{const a=ring(p,x,y,z,r,t,k);a.rotation.x=tilt;return a}
 const rod=(x,y,z,X,Y,Z,r,k,R=r,n=12)=>{
  const v=new T.Vector3(X-x,Y-y,Z-z)
  const part=c((x+X)/2,(y+Y)/2,(z+Z)/2,R,v.length(),k,r,n)
  part.quaternion.setFromUnitVectors(axis,v.normalize());return part
 }
 const face=(x,y,z,r,d,k)=>rod(x,y,z-d/2,x,y,z+d/2,r,k,r,24)
 const cut=(x,y,z,w,h,d,col,level=0,alpha=1)=>{
  if(!shapes.has(level))shapes.set(level,new T.IcosahedronGeometry(1,level))
  const key=col+'/'+alpha
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color:col,flatShading:true,metalness:.09,roughness:.26,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1}))
  const m=new T.Mesh(shapes.get(level),materials.get(key));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;p.add(m);return m
 }
 const petal=(x,y,z,r,k,tilt=0)=>{const v=cut(x,y,z,r*.42,r,r*.3,k,1);v.rotation.z=tilt;return v}
 const pedestal=(col=colors.ink,trim=colors.gold)=>{
  disk(.04,.445,.079,col,.43,12);disk(.09,.418,.03,trim,.404,12);disk(.119,.389,.041,col,.381,12)
  b(0,.07,.428,.236,.075,.027,trim,.01)
 }
 const crystal=(x,y,z,h,r,k,dx=0,dz=0)=>{
  const X=x+dx*.76,Y=y+h*.76,Z=z+dz*.76
  rod(x,y,z,X,Y,Z,r,k,r*.86,6);rod(X,Y,Z,x+dx,y+h,z+dz,r*.86,colors.white,.004,6)
 }
 const bloom=(y,k,trim,n=10)=>{
  for(let layer=0;layer<2;layer++)for(let i=0;i<n;i++){
   const t=(i+layer*.5)*Math.PI*2/n,h=.27-layer*.08
   const q=cut(Math.cos(t)*h,y+layer*.13,Math.sin(t)*h,.247,.097,.113,layer?trim:k,1)
   q.rotation.order='YXZ';q.rotation.y=-t;q.rotation.z=.4+layer*.39
  }
  cut(0,y+.24,0,.134,.132,.134,colors.honey,1)
 }
 return {p,b,c,s,disk,hoop,rod,face,cut,petal,pedestal,crystal,bloom,...colors}
}
export function showModel(parent,o){
 const id=Number(o.id?.slice(-3))
 if(!o.winterDisplay&&!(id>=401&&id<=520))return false
 const q=new T.Group(),a=studio(q)
 const done=id>=401&&id<500?galleryModel(a,o):winterModel(a,o)
 if(!done)return false
 // Keep a visible rim between neighbouring static objects. The authoritative physics mask is unchanged.
 const bb=new T.Box3().setFromObject(q),sz=bb.getSize(new T.Vector3()),mid=bb.getCenter(new T.Vector3())
 if(!Number.isFinite(mid.y))throw Error('Empty model '+o.name)
 const wrap=group(parent)
 q.position.set(-mid.x,-bb.min.y,-mid.z)
 const scale=Math.min(.494*o.w/sz.x,.494*o.d/sz.z)
 wrap.scale.set(Math.min(.49*o.w/sz.x,scale*1.28),.496*o.height/sz.y,Math.min(.49*o.d/sz.z,scale*1.28))
 wrap.add(q)
 batch(q)
 if((o.winterDisplay&&id<=54&&o.fragile)||(id>=513&&id<=514)){
  const treated=new Map()
  q.traverse(m=>{
   if(!m.isMesh||!m.material.isMeshStandardMaterial||m.material.transparent)return
   const original=m.material
   if(!treated.has(original)){
    const ice=original.clone()
    ice.roughness=.235;ice.metalness=.115
    ice.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float frostEdge = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.), 2.5);
      outgoingLight += vec3(.36,.76,.94)*frostEdge + vec3(.016,.052,.080);
      #include <opaque_fragment>`)
    }
    treated.set(original,ice)
   }
   m.material=treated.get(original)
  })
 }
 return true
}
