// Contest numbers differ from the original model production order.
const rosterOrder=[0,1,2,5,3,4,6,7]
const query=new URLSearchParams(location.search)
const lineup=['p1','p2'].map((key,i)=>({id:rosterOrder[Number(query.get(key))-1]??i,look:'suit'}))
import * as T from 'three'
import {buildCast,animateExtras} from './forms.js'
import encoded from './ref10.glb'
// The selected GLB uses plain, tightly packed U16 vertex colors and float geometry.
// Decode it in the renderer's own window, retaining the original transform hierarchy.
function openSol(){
 const bytes=encoded.slice(),v=new DataView(bytes.buffer);
 const n=v.getUint32(12,true),g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 const start=28+n,byName={};
 const read=id=>{
  const a=g.accessors[id],b=g.bufferViews[a.bufferView],C=a.componentType===5123?Uint16Array:Float32Array;
  const size={SCALAR:1,VEC3:3,VEC4:4}[a.type];
  return new T.BufferAttribute(new C(bytes.buffer,start+(b.byteOffset||0)+(a.byteOffset||0),a.count*size),size,!!a.normalized)
 };
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
 const nodes=g.nodes.map(a=>{
  let node=new T.Group();
  if(a.mesh!==undefined){
   const p=g.meshes[a.mesh].primitives[0],geo=new T.BufferGeometry();
   for(const [name,source] of [['position','POSITION'],['normal','NORMAL'],['color','COLOR_0']])geo.setAttribute(name,read(p.attributes[source]));
   geo.setIndex(read(p.indices));node=new T.Mesh(geo,mat);node.castShadow=node.receiveShadow=true;
  }
  if(a.translation)node.position.fromArray(a.translation);
  if(a.rotation)node.quaternion.fromArray(a.rotation);
  if(a.scale)node.scale.fromArray(a.scale);
  node.name=a.name;byName[a.name]=node;return node
 });
 g.nodes.forEach((a,i)=>a.children?.forEach(j=>nodes[i].add(nodes[j])));
 const root=byName.sol;
 for(let key of ['face_tight','face_happy']){byName[key].position.set(0,0,0);byName[key].visible=false}
 return {root,...byName}
}
const up=new T.Vector3(0,-1,0),to=new T.Vector3();
const measure=()=>11.041836907425708;
import {outfit,reactions,decide,emote} from './look'
export function createVoxel(game=false,dressed=true){
 const o=openSol();o.factor=measure()*(game?.163:1);o.root.scale.setScalar(o.factor);
 if(dressed)outfit(o);reactions(o);return o
}
export function make(id,look='suit',game=false){
 const d=look!=='lite'
 const o=id===1?createVoxel(game,d):buildCast(id,d)
 if(o.mask)o.mask.visible=look==='mask'
 if(id!==1){o.factor=measure()*(game?.163:1);o.root.scale.setScalar(o.factor);reactions(o)}
 o.id=id;o.look=look;moveVoxel(o,.18,'idle');return o
}
// Anchor the mittens to the same oriented face as the physics grip.
const local=new T.Vector3(),qInv=new T.Quaternion(),dim=new T.Vector3()
function gripTarget(p,side,out){
 const {o:obj,ax,az}=p.grip
 const group=p.art.g,hand=p.art.arms[side<0?0:1].hand
 out.copy(hand.position)
 if(obj.animal||!obj.b||![obj.w,obj.d,obj.h,ax,az].every(Number.isFinite))return
 const rot=obj.b.rotation(),pos=obj.b.translation()
 qInv.set(rot.x,rot.y,rot.z,rot.w).invert()
 local.copy(out);group.localToWorld(local);local.multiplyScalar(.5).sub(pos).applyQuaternion(qInv)
 dim.set(obj.w,obj.h,obj.d).multiplyScalar(.5)
 local.x=T.MathUtils.clamp(local.x,-dim.x+.025,dim.x-.025)
 local.z=T.MathUtils.clamp(local.z,-dim.z+.025,dim.z-.025)
 local.y=T.MathUtils.clamp(local.y,-dim.y*.7,dim.y*.7)
 if(Math.abs(ax)/dim.x>Math.abs(az)/dim.z)local.x=Math.sign(ax)*(dim.x+.039)
 else local.z=Math.sign(az)*(dim.z+.039)
 local.applyQuaternion(qInv.invert()).add(pos).multiplyScalar(2);group.worldToLocal(local)
 out.copy(local)
}
export function moveVoxel(o,t,act,p=null){
 const {head,body,root}=o,carry=p?!!p.grip:['carry','strain','drag','brace'].includes(act),ap=act==='front'
 const upAir=p?+!!p.air:act==='jump'?Math.max(0,Math.sin(t*4.555)):0;
 const down=act==='fall'?Math.pow(Math.max(0,Math.sin((t%3.4)*1.38)),.51):0;
 const mood=decide(p,t,act,upAir,down),drag=mood==='drag',strain=mood==='strain',brace=mood==='brace',effort=drag?2:strain?1:0
 const run=p?p.speed:act==='run'||carry&&!brace?1:0,phase=p?p.walk:t*(drag?2.55:strain?4.55:carry?6.8:8.5),step=run*Math.sin(phase),lift=Math.abs(step);
 const shake=drag?.007*Math.sin(25*t):strain?.003*Math.sin(15*t):0;
 const bob=ap?0:.003*Math.sin(t*2.95)+.012*lift-.012*effort+shake;
 root.position.y=p?0:2.05*upAir+down*3.13;root.position.z=down*4.05;root.rotation.x=-down*1.55;
 body.position.y=bob;body.rotation.x=p?p.art.body.rotation.x:carry?drag?.185:strain?-.18:-.044:.045*run;
 head.position.y=.35+bob;head.position.z=-.035+.35*Math.sin(body.rotation.x);
 head.rotation.set(ap?0:(p?-.21:carry?-.125:-.07+.019*Math.sin(2.95*t))+(drag?.058:strain?-.028:0)+shake*2,ap?0:.044*Math.sin(t*1.42),ap?0:.03*Math.cos(t*2.1)+.031*step+shake*3);
 if(o.cape)o.cape.rotation.x=(ap?.17:.17+.18*run+.061*lift+.05*Math.sin(t*3.7)+.2*upAir)-Math.min(0,body.rotation.x)
 if(o.extras)animateExtras(o,{t,ap,run,step,lift,shake,upAir,down})
 emote(o,t,mood,ap,p);
 for(let [i,s] of [-1,1].entries()){
  const f=s===1?o.footA:o.footB,a=s===1?o.armA:o.armB,tail=s===1?o.tailL:o.tailR;
  if(tail)tail.rotation.z=ap?0:s*(.052*Math.sin(t*3)+.12*lift+shake*6);
  const ref=p?.art.feet[i].position;
  f.rotation.x=ref?-ref.z*1.9:-.516*s*step*(drag?.44:strain?.72:1)-.34*s*upAir;
  f.position.z=-.035+(ref?ref.z/o.factor*.49:.041*step*s);
  f.position.y=.14+(ref?(ref.y-.24)/o.factor:Math.max(0,-s*Math.cos(phase))*.055*run+.04*s*upAir);
  a.rotation.order='ZXY';a.rotation.set(ap?0:.65*s*step-.29*upAir,0,s*(ap?.68:.32+.93*upAir+.31*down));a.scale.y=1;
  if(carry){
    if(p){gripTarget(p,s,to);to.divideScalar(o.factor)}
    else to.set(s*2.04/o.factor,(drag?1.84:strain?2.49:brace?3.31:2.72)/o.factor,(drag?3.97:3.05)/o.factor);
    to.sub(body.position).applyQuaternion(body.quaternion.clone().invert()).sub(a.position);
    a.scale.y=Math.max(1,Math.min(p?10:5.75,(to.length()-(a.hand?(p?.016:.025):0))/(a.hand?(p?.061:.063):.097)));
    a.quaternion.setFromUnitVectors(up,to.normalize())
  }
  if(a.hand){a.hand.scale.y=1/a.scale.y;a.hand.position.y=-.061-.016/a.scale.y}
 }
}

export function mapCrew(p,t){
 const a=p.art,slot=lineup[p.i],id=slot.id,look=slot.look
 for(const drop of a.sweat)drop.visible=false
 if(!a.cast){for(const n of a.g.children)n.visible=false;a.cast=new Map()}
 const key=id+look
 if(a.active!==key){
  if(a.active)a.cast.get(a.active).root.visible=false
  if(!a.cast.has(key)){const actor=make(id,look,true);a.cast.set(key,actor);a.g.add(actor.root)}
  a.active=key;a.cast.get(key).root.visible=true
 }
 const actor=a.cast.get(key)
 moveVoxel(actor,t,'game',p)
 
}
