import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const U=.07,G=0x008750,Dark=0x006446,Leaf=0x16ad69,Gold=0xffcc50,White=0xfffaf4,Ink=0x1f7450,Rose=0xc65362,Red=0x8a373b,Sky=0x2ac9ff
const M=new T.MeshStandardMaterial({vertexColors:true,roughness:.9})
// Voxel coordinates relative to the original part pivots
function group(parent,name){const o=new T.Group();o.name=name;parent.add(o);return o}
function box(n,col,x,y,z,w,h,d,r=0){
 const g=new T.BoxGeometry(w*U,h*U,d*U);g.deleteAttribute('uv');g.rotateZ(r);g.translate(x*U,y*U,z*U)
 const color=new T.Color(col),v=new Float32Array(g.attributes.position.count*3)
 for(let j=0;j<v.length;j+=3)color.toArray(v,j)
 g.setAttribute('color',new T.BufferAttribute(v,3));(n.parts??=[]).push(g)
}
function finish(n){
 if(n.parts){
 const mesh=new T.Mesh(mergeGeometries(n.parts),M);mesh.name=n.name+'_blocks';mesh.receiveShadow=mesh.castShadow=true;n.add(mesh);n.parts.forEach(g=>g.dispose());delete n.parts
 }
 for(const child of n.children)finish(child)
}
function empty(n){n.material=new T.MeshBasicMaterial({visible:false});n.castShadow=false}
export function outfit(o){
 const {body,head}=o
 // Keep the reference pivots, replace only the uniform and sleeves.
 empty(body);const coat=group(body,'Coat'),mask=o.mask=group(head,'Mask'),cape=o.cape=group(body,'Cape')
 cape.position.set(0,4.85*U,-1.45*U)
 box(coat,G,0,4.02,-.49,4,1.96,2.96)
 box(coat,White,0,4.55,1,.79,.95,.12)
 box(coat,Gold,0,3.10,-.49,4.09,.21,3.04)
 box(coat,Dark,0,4.69,-.47,5.15,.57,3.31)
 box(coat,Gold,0,4.41,-.48,5.19,.12,3.33)
 box(cape,G,0,-1.15,-.58,4.98,2.42,.39)
 box(cape,Gold,0,-2.41,-.60,5.06,.18,.43)
 box(cape,White,0,-1.29,-.37,4.77,2.12,.06)
 for(const s of [-1,1]){
  box(coat,White,s*1.2,2.56,-.51,2.31,1.22,3.37)
  box(coat,Leaf,s*1.75,2.57,-.51,.34,1.24,3.4)
  box(coat,Dark,s*1.2,1.97,-.5,1.87,.23,2.75)
  box(coat,Gold,s*1.64,3.75,1.015,.14,1.14,.09)
  for(let y of [3.44,3.97])box(coat,Gold,s*.6,y,1.077,.31,.27,.14)
  box(coat,Leaf,s*.5,4.63,1.33,.79,.51,.25,.21*s)
  box(coat,Leaf,s*2.62,4.51,-.47,.96,.56,2.86)
  box(coat,Gold,s*2.63,4.19,-.47,.98,.14,2.92)
  box(cape,Leaf,s*2.57,-1.53,-.56,.34,1.68,.37)
  box(cape,Gold,s*2.56,-2.42,-.6,.38,.21,.45)
  const arm=s===1?o.armA:o.armB,foot=s===1?o.footA:o.footB
  empty(arm);const sleeve=group(arm,'Sleeve'),hand=group(arm,'Mitten')
  arm.hand=hand
  box(sleeve,White,0,-.244,0,1.01,1.35,1.03)
  box(hand,White,0,0,0,1.04,.91,1.04)
  box(hand,Gold,0,.39,0,1.1,.17,1.09)
  box(hand,White,-s*.381,.015,.37,.4,.5,.49)
  const buckle=group(foot,'Buckle')
  box(buckle,G,0,-1.46,.5,1.085,.87,2.043)
  box(buckle,Gold,0,-1.25,1.535,.56,.33,.105)
  box(buckle,Dark,0,-1.25,1.6,.28,.126,.04)
  box(buckle,Dark,0,-1.897,.5,1.095,.204,2.063)
  // Open eye sockets leave all three original face sets visible.
  box(mask,G,s*1.49,3.115,3.676,2.23,.276,.125)
  box(mask,G,s*1.5,.899,3.681,2.22,.214,.126)
  box(mask,G,s*.504,2.035,3.678,.243,2.099,.13)
  box(mask,G,s*2.502,2.055,3.675,.254,2.221,.116)
  box(mask,G,s*2.75,2.93,3.68,.556,.584,.14)
  box(mask,Gold,s*1.781,3.306,3.679,2.817,.126,.14)
  box(mask,Gold,s*1.506,.735,3.68,2.28,.117,.14)
  box(mask,Gold,s*2.688,1.701,3.684,.117,1.971,.144)
  box(mask,Gold,s*3.092,3.008,3.684,.185,.58,.144)
  const tail=group(s===1?o.tailL:o.tailR,'Tie')
  box(tail,G,s*.86,.68,1.061,1.21,.61,.261)
  box(tail,Leaf,s*.86,.66,1.223,.39,.45,.15)
 }
 box(mask,G,0,2.119,3.689,.812,.669,.141)
 box(mask,Gold,0,2.491,3.692,.801,.113,.138)
 box(coat,Gold,0,4.623,1.516,.481,.476,.243)
 // Green and white stepped brooch on the existing clip
 const clip=group(head,'Clip')
 box(clip,White,1.5,5,4.55,2.18,1.52,.25)
 box(clip,White,1.5,5,4.558,1.54,2.18,.254)
 box(clip,G,1.5,5,4.716,1.86,1.16,.145)
 box(clip,G,1.5,5,4.722,1.17,1.87,.146)
 box(clip,White,1.5,5,4.831,.8,.8,.119)
 box(clip,Leaf,1.5,5,4.929,.42,.42,.105)
 
 finish(o.root)
}
function eyes(g,effort,o){
 for(const s of [-1,1]){
  if(o.patch && s===1)continue
  const tint=o.irises?.[s===1?1:0]
  if(effort===2){
   box(g,o.ink||Ink,1.53*s,2.27,3.719,1.42,.283,.097,s*.47)
   box(g,o.ink||Ink,1.53*s,1.67,3.721,1.42,.283,.098,-s*.47)
  }else{
   box(g,tint||0x1f8a55,1.5*s,effort?1.82:2,3.635,1,effort?1.64:2,.093)
   box(g,White,1.267*s,effort?2.18:2.651,3.711,.385,.386,.082)
   if(effort)box(g,o.ink||0x144932,s*1.49,2.686,3.761,1.656,.234,.112,s*.293)
  }
 }
}
export function reactions(o){
 const smiles=o.fx={open:o.face_open,happy:o.face_happy,shut:o.face_tight}
 for(const mood of ['carry','strain','drag','run','brace']){
  const face=smiles[mood]=group(o.head,mood)
  eyes(face,mood==='drag'?2:['strain','brace'].includes(mood)?1:0,o)
  if(mood==='drag'){
   // Closed, pressed lips. Eyes and cheek marks carry the strain.
   box(face,0xac4952,0,.46,3.567,.435,.157,.096)
   for(const s of [-1,1]){
    box(face,0xac4952,s*.264,.398,3.568,.165,.171,.096)
    box(face,0xac4952,s*.363,.309,3.569,.141,.148,.096)
   }
  }else if(mood==='strain'||mood==='brace'){
   box(face,Red,0,.439,3.69,.768,.221,.127)
   for(let s of [-1,1])box(face,Red,.464*s,.31,3.692,.244,.232,.131)
  }else if(mood==='run'){
   // A thin, single-color stepped smile, flush with the face.
   box(face,Rose,0,.363,3.562,.707,.118,.084)
   for(const s of [-1,1])box(face,Rose,s*.384,.456,3.564,.149,.144,.084)
  }else{
   box(face,Rose,0,.353,3.657,.756,.189,.121)
   for(let s of [-1,1])box(face,Rose,s*.411,.508,3.659,.243,.216,.126)
  }
  if(['drag','strain'].includes(mood))for(let s of [-1,1])for(let i=0;i<3;i++)box(face,0xf75c72,s*(2.09+i*.302),.384,3.62,.131,.4,.064,-.24)
  finish(face)
 }
 o.drops=[-1,1].map(s=>{
  const d=group(o.head,'Sweat')
  box(d,0x098ad2,0,0,0,.552,.669,.287);box(d,Sky,0,.017,.063,.488,.54,.237)
  box(d,Sky,0,.407,.025,.254,.343,.23);box(d,0xd7ffff,-.106,.101,.198,.149,.271,.06)
  finish(d);return d
 })
}
export function decide(p,t,act,jump,fall){
 const obj=p?.grip?.o,held=p?!!obj:['carry','strain','drag'].includes(act)
 const rate=p?obj?.pace:act==='drag'?.15:act==='strain'?.5:1
 if((p?.downTicks||0)>0||fall>.08)return 'shut'
 if(jump>.12)return 'happy'
 if(act==='brace'||(p?.charge>0 && held && rate>.151 && obj?.style!=='drag'))return 'brace'
 if(held){
  if(rate<=.151||obj?.style==='drag')return 'drag'
  if(rate<=.501||obj?.style==='strain')return 'strain'
  return 'carry'
 }
 if(p?p.speed>.12:act==='run')return 'run'
 return 'open'
}
export function emote(o,t,mood,ap,p){
 const blink=!ap&&mood!=='happy'&&mood!=='drag'&&Math.abs((t+1.32+(p?.i||0)*1.39)%3.9-2.45)<.077;
 const shown=blink?'shut':mood;
 for(const [name,node] of Object.entries(o.fx))node.visible=name===shown
 const effort=mood==='drag'?2:mood==='strain'?1:0
 o.drops.forEach((d,i)=>{
  d.visible=effort>i;if(!d.visible)return
  const q=(t*(effort===1?1.02:1.74)+i*.51)%1
  d.position.set((i?1:-1)*(3.25+.47*q)*U,(3.93-2.19*q)*U,3.83*U)
  d.scale.setScalar(.46+.76*Math.sin(Math.PI*q));d.rotation.z=(i?1:-1)*.26
 })
 o.current=mood;o.displayed=shown;
}


export {box,group,finish,U}
