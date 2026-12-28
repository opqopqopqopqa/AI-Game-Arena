import {objectModel} from './objects.js'
import {showModel} from './show-art.js'
import {T,B,C,S,group} from './art.js'
const ink=0x23374a,milk=0xfff1d0,gold=0xf0ae45,wood=0xa7603d
const finishes=[0x2b938e,0xca593b,0x769c55,0xbc7530,0x4187be,0x985eab,0x395974]
export function dress(parent,o,original){
 if(showModel(parent,o))return
 const kind=o.art
 if(!kind||kind==='ice')return original(parent)
 const a=group(parent)
 const color=finishes[(o.kg+o.name.charCodeAt(0))%finishes.length]
 if(kind==='finish'||kind==='half'){
  if(kind==='half')a.scale.setScalar(.5)
  original(a)
  const tint=new T.Color(o.fragile?0x63dcee:color)
  a.traverse(n=>{
   if(!n.isMesh||!n.material?.color||n.material.map)return
   n.material=n.material.clone()
   n.material.color.lerp(tint,n.material.color.getHex()<0x303030?.12:.34)
   if(o.fragile)n.material.roughness=.15
  })
  return
 }
 a.scale.set(o.w/2,o.height/2,o.d/2)
 if(objectModel(a,o,color))return
 const box=(x,y,z,w,h,d,c,r=.028)=>B(a,x,y,z,w,h,d,c,r)
 const cyl=(y,r,h,c,r2=r)=>C(a,0,y,0,r,h,c,r2)
 const face=(x,y,z,r,t,c)=>{C(a,x,y,z,r,t,c).rotation.x=Math.PI/2}
 const sphere=(y,x,h,z,c)=>S(a,0,y,0,x,h,z,c)
 if(kind==='plant'){
  cyl(.23,.42,.46,wood,.3);cyl(.435,.44,.07,milk);cyl(.473,.38,.02,ink)
  for(let j=0;j<9;j++){
   const q=group(a,0,.46,0);q.rotation.y=j*2.4
   const leaf=S(q,.15,.24,0,.112,.295,.085,[0x43884a,0x8dc251,0x1f8156][j%3])
   leaf.rotation.z=-.2-(j%3)*.39
  }
 }else if(kind==='pot'||kind==='vase'){
  cyl(.07,.31,.14,gold);sphere(.405,.46,.35,.46,color)
  cyl(.74,kind==='pot'?.42:.19,.33,color,.31)
  cyl(.92,kind==='pot'?.44:.25,.1,gold);cyl(.976,kind==='pot'?.36:.18,.02,ink)
  cyl(.38,.464,.052,milk)
 }else if(kind==='lamp'||kind==='orb'){
  cyl(.07,.41,.14,ink);cyl(.15,.35,.06,gold)
  if(kind==='orb'){
   sphere(.565,.433,.43,.433,color);cyl(.56,.44,.05,gold)
   S(a,-.19,.77,.29,.08,.088,.06,milk)
  }else{
   cyl(.48,.08,.63,gold);cyl(.695,.31,.41,milk,.49)
   cyl(.5,.49,.06,color,.5);cyl(.935,.19,.1,gold)
  }
 }else if(kind==='basket'){
  cyl(.46,.47,.88,wood,.37)
  for(let j=0;j<6;j++)cyl(.105+j*.15,.395+j*.017,.085,0xefbb77)
  for(let j=-1;j<=1;j++)S(a,j*.2,.893,0,.216,.101,.34,j?milk:color)
 }else if(kind==='frame'){
  if(o.w>o.d){a.scale.set(o.d/2,o.height/2,o.w/2);a.rotation.y=Math.PI/2}
  box(0,.5,0,.98,1,1,wood);box(0,.5,0,1,.88,.88,milk);box(0,.5,0,1.01,.74,.74,color)
  S(a,.49,.62,-.15,.03,.13,.13,gold)
 }else if(['oven','washer','safe','cold','radio'].includes(kind)){
  const metal=kind==='safe'?ink:kind==='cold'?color:milk
  box(0,.48,0,.995,.96,.9,metal,.065)
  box(0,.865,.45,.93,.16,.06,kind==='safe'?gold:ink)
  for(let j=-1;j<=1;j++)face(.25+j*.1,.865,.485,.033,.03,j?gold:milk)
  if(kind==='washer'||kind==='safe'){
   face(0,.403,.452,.345,.06,kind==='washer'?ink:gold)
   face(0,.403,.487,.26,.025,kind==='washer'?0x429aa5:ink)
   if(kind==='safe')for(let j=0;j<3;j++)box(0,.4,.505,.41,.04,.024,milk).rotation.z=j*1.047
  }else if(kind==='radio'){
   for(const x of [-.246,.246]){face(x,.408,.46,.22,.05,ink);face(x,.408,.49,.1,.02,color)}
  }else if(kind==='cold'){
   box(0,.63,.47,.99,.033,.04,ink);box(.33,.42,.475,.054,.27,.058,milk)
  }else{
   box(0,.427,.456,.85,.57,.08,ink);box(0,.427,.5,.66,.42,.012,0x335676);box(0,.717,.495,.64,.043,.034,gold)
  }
  box(0,.97,0,.97,.06,.86,metal)
 }
}
