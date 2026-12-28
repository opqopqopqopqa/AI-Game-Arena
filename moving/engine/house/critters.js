import {B,C,S,T,ring,group,batch} from './art.js'
const dark=0x253245,cream=0xffefd5,white=0xfffcf4,peach=0xf7a08e,orange=0xef8432,honey=0xffbb38,brown=0x884728,teal=0x258477,red=0xdd3426,pair=[-1,1],pi=Math.PI
function makeCritter(p,q){
 const root=group(p),body=group(root),legs=[],kind=q.species,r=q.r
 root.userData.item={name:q.name,hint:q.hint,animal:true,kg:q.kg,value:q.value}
 const tail=group(body),head=group(body)
 const dot=(x,y,z,w,h,d,k)=>S(body,x,y,z,w,h,d,k)
 const eyes=(base,x,y,z,r=.032)=>{
  for(const d of pair){S(base,d*x,y,z,r,r*1.21,r,dark);S(base,d*x+r*.17,y+r*.34,z+r*.79,r*.31,r*.31,r*.29,white)}
 }
 const leg=(x,y,z,k,phase,w=.057)=>{
  const m=group(root,x,y,z)
  B(m,0,-.425*y,0,w,y*.906,w,k,w*.29)
  B(m,0,-y*.89,.009,w*1.17,y*.252,w*1.3,kind==='penguin'||kind==='gull'?orange:dark,w*.21)
  legs.push({m,phase})
 }
 const crab=kind==='crab',turtle=kind==='turtle',seal=kind==='seal',bird=kind==='penguin'||kind==='gull'
 if(crab){
  dot(0,.164,0,.256,.14,.217,red);dot(0,.209,0,.206,.102,.164,0xff663d)
  for(const d of pair){
   for(let i=0;i<3;i++){
    const m=group(root,d*.184,.112,i*.096-.145)
    B(m,.105*d,0,0,.239,.048,.055,orange,.014).rotation.z=-.36*d
    B(m,d*.219,-.059,0,.049,.112,.05,red,.012)
    legs.push({m,phase:(i%2?pi:0)+(d>0?pi:0)})
   }
   dot(d*.096,.282,.131,.052,.087,.059,cream)
   dot(d*.252,.197,.17,.06,.054,.153,red).rotation.x=.48
   dot(d*.285,.273,.246,.103,.095,.085,0xff5728)
   for(const v of pair)dot(d*.286+v*.045,.32,.285,.036,.066,.046,orange).rotation.z=-.42*v
  }
  eyes(body,.096,.309,.176,.028)
 }else if(turtle){
  dot(0,.217,0,.367,.214,.432,0x43804e);dot(0,.164,0,.392,.125,.46,0x97b951)
  dot(0,.39,0,.168,.067,.18,0xb4d36a)
  for(let i=0;i<6;i++){const a=pi*i/3;dot(.224*Math.sin(a),.331,.266*Math.cos(a),.115,.065,.136,i%2?0x679c42:0x548b3c)}
  S(head,0,.208,.472,.158,.14,.177,0x87bf65);eyes(head,.091,.25,.583,.031)
  for(const d of pair)for(const z of pair){
   const m=group(root,d*.25,.131,.21*z)
   S(m,d*.116,-.025,0,.183,.079,.112,0x65a653).rotation.y=d*z*.493
   legs.push({m,phase:d*z>0?0:pi})
  }
 }else if(bird||seal){
  const peng=kind==='penguin',h=seal?.26:peng?.434:.303,k=seal?0x708da0:peng?dark:white
  dot(0,h,0,r*.93,h*.84,r*(seal?1.38:peng?.88:1.15),k)
  if(peng)dot(0,.395,.146,.219,.294,.158,white)
  head.position.set(0,h+(seal?.135:peng?.295:.191),seal?.36:.087)
  S(head,0,0,0,r*.781,r*.731,r*.754,k)
  for(const d of pair){
   S(head,d*r*.258,0,r*.551,r*.322,r*.314,r*.226,seal?0xc2d7d9:white)
   const m=group(root,r*.771*d,h+.04,0)
   S(m,d*.031,-.068,0,r*.266,r*.655,r*.677,peng?dark:0x68879b).rotation.z=d*.46
   legs.push({m,phase:0,wing:true})
   if(!seal)leg(d*r*.413,h*.535,.016,orange,d>0?pi:0,.083)
   else dot(.116*d,.184,-.509,.114,.045,.152,k).rotation.y=-d*.399
  }
  eyes(head,r*.316,r*.098,r*.736,seal?.033:.024)
  S(head,0,-.074,r*.73,r*.27,.054,r*.32,seal?dark:orange)
 }else{
  const ram=kind==='ram',cow=kind==='cow',dog=kind==='dog',fox=kind==='fox'
  const k=ram||fox||cow?cream:dog?0xb56a36:orange
  const h=cow?.72:ram?.54:dog?.343:fox?.316:.282
  dot(0,h,0,r*.833,h*.594,r*1.31,k)
  if(cow){
   for(const d of pair){
    dot(.323*d,.771,.226,.193,.29,.256,dark);dot(.247*d,.89,-.356,.194,.233,.234,dark)
    dot(.179*d,1.073,.096,.128,.109,.138,dark)
   }
   dot(0,.409,-.31,.27,.133,.205,peach)
  }else if(ram){
   for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)dot(i*.195,.644,j*.246,.184,.21,.223,i*j?cream:white)
  }else if(!dog){
   for(let j=-1;j<=1;j++)dot(0,h+h*.544,j*r*.481,r*.661,.049,.041,fox?0xd5e8ea:brown)
  }
  tail.position.set(0,h*1.12,-r)
  S(tail,0,r*.33,-r*.176,r*(fox?.417:.154),r*.72,r*(fox?.47:.169),ram?white:k).rotation.x=-.632
  S(tail,0,r*.843,-r*.57,r*.172,r*.235,r*.17,cow?dark:white)
  for(const d of pair)for(const z of pair)leg(r*.531*d,h*.816,r*.717*z,ram?dark:k,d*z>0?0:pi,r*.329)
  head.position.set(0,h*1.225,r*.952)
  S(head,0,0,0,r*.734,r*.694,r*.687,ram?0x5a4744:k)
  if(ram)for(let i=-1;i<2;i++)S(head,i*.135,.192,.025,.121,.111,.134,white)
  for(const d of pair){
   if(ram)ring(head,d*.271,.05,.096,.115,.043,0xc67f38).rotation.y=d*.44
   else if(cow){
    C(head,d*.269,.374,-.046,.018,.321,honey,.071,8).rotation.z=-d*.413
    S(head,.389*d,.148,0,.194,.09,.083,dark).rotation.z=d*.225
   }else if(dog)S(head,.209*d,-.011,-.018,.094,.204,.104,brown).rotation.z=d*.29
   else C(head,d*r*.419,r*.574,-.028,.006,r*.724,k,r*.302,4).rotation.z=-d*.235
  }
  S(head,0,-r*.248,r*.537,r*.621,r*.324,r*.343,cow?peach:cream)
  if(cow)for(const d of pair)S(head,.142*d,-.119,.471,.046,.037,.025,brown)
  else S(head,0,-r*.163,r*.836,r*.146,r*.112,r*.086,dark)
  eyes(head,r*.324,r*.118,r*.604,r*.104)
  if(dog||cow||ram){
   B(head,0,-r*.512,0,r*1.252,.096,.199,dog?blueCollar:0xcd3d28,.037)
   S(head,0,-r*.668,.126,.07,.081,.07,honey)
  }
 }
 const shadow=C(root,0,.023,0,r*1.176,.006,dark,r*1.176,24,.21)
 shadow.castShadow=false
 const alarm=group(root)
 alarm.visible=false
 if(kind==='ram'){
  if(!q.preview){
  ring(alarm,0,.04,0,.641,.042,red).rotation.x=pi/2
  for(let i=0;i<3;i++)for(const d of pair)B(alarm,.096*d,.046,.861+.469*i,.279,.029,.064,red).rotation.y=d*.534
  B(alarm,0,1.543,0,.095,.39,.104,red,.044);S(alarm,0,1.262,0,.065,.065,.065,red)
  }
 }
 const y0=head.position.y
 batch(head)
 return {root,draw(g,visible){
  const pos=q.b.translation(),f=q.phase,v=q.b.linvel(),speed=q.raised?.22:Math.min(1,Math.hypot(v.x,v.z)*1.45)
  root.visible=q.state==='floor'&&visible(pos,pos.y-q.h/2)
  if(!root.visible)return
  const ground=g.snow?.depth(pos.x,pos.z)||0
  root.position.set(pos.x,Math.max(pos.y-q.h/2,ground*.91),pos.z);root.rotation.y=q.heading+(crab?pi/2:0)
  shadow.visible=!q.raised
  const warn=q.mode==='warn'
  alarm.visible=warn;alarm.scale.y=1+.115*Math.sin(q.timer*.581)
  head.rotation.x=warn?.493:q.mode==='charge'?.314:.061*Math.sin(f*2)
  head.position.y=y0-(warn?.162:0)
  body.position.y=Math.abs(Math.sin(f))*.048*speed
  body.rotation.z=Math.sin(f)*speed*(bird||seal?.153:.042)
  tail.rotation.z=.598*Math.sin(f*1.22)
  for(const {m,phase,wing} of legs){
   const t=Math.sin(f+phase)*speed
   if(wing)m.rotation.z=Math.sign(m.position.x)*(.296+t*.31)
   else if(crab)m.rotation.z=.42*t
   else if(turtle)m.rotation.y=.56*t
   else m.rotation.x=t*.654
  }
 }}
}
const blueCollar=0x187ebb
export function previewAnimal(parent,item){
 makeCritter(parent,{...item,species:item.kind,preview:true})
}
export function wildlifeArt(actors,game){
 const list=game.animals.map(q=>makeCritter(actors,q))
 return {nodes:list.map(l=>l.root),draw(visible){for(const l of list)l.draw(game,visible)}}
}
