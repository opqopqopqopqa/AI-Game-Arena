import {addGarden} from './garden.js'
import {stairs} from './switchback.js'
import {grounds} from './rules.js'
import {rectangles} from './engine/world.js'
import {wallExtras,valance,truck} from './details.js'
import {B,C,S,group,batch,ring} from './art.js'
import {floors as finishFloors,wallDetail,curtain,yardArt} from './finishes.js'
import original from './original.json'
import {segments} from './engine/world.js'
import {hit} from './model.js'
const walnut=0x713b29,wood=0xb95c32,cream=0xffeed0,ink=0x28434a,slate=0x395457,gold=0xfabc57,red=0xe64c2d
let seed=23
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
const choose=a=>a[Math.floor(rand()*a.length)]
function paving(g,f,index,m,map){
 const rooms=f.objects.filter(o=>o.type==='room')
 if(!index){
 B(g,19,-.784,17,37.97,1.2,33.94,0x426362,.4)
 B(g,19,-.26,17,37.89,.32,33.82,0x85b15c,.21)
 for(const [x,z] of m.yard){
 const inner=x>=14&&x<24&&z>=10&&z<17
 const road=z>=24
 const edge=inner&&(x===14||x===23||z===10||z===16)
 const grass=!road&&!inner
 const tone=grass?choose([0x91c96a,0x9ecc70,0x93c365]):edge?0x839990:inner?choose([0xd9dbbf,0xeae0c7,0xc5cdb6]):choose([0xa0b6ad,0x9cb2ab,0xa5b9ae])
 B(g,x+.5,-.125,z+.5,.993,.25,.993,tone)
 if(grass&&rand()<.31)for(let k=0;k<3;k++)B(g,x+.25+rand()*.46,.021,z+.3+rand()*.4,.053,.061,.135,0x7ab260).rotation.y=rand()
 }
 for(const x of [3,35])for(const z of [5,7,9,11,13,15,17,19,21,23])B(g,x,.012,z,1.34,.032,1.33,0xe3dcc4,.012).rotation.y=rand()*.2
 // Open central courtyard, all decorations are flush with the ground.
 for(const r of [2.28,2.43])ring(g,19,.008,13.5,r,.042,0x819b8b).rotation.x=Math.PI/2
 for(let i=0;i<8;i++){
 const q=Math.PI*i/4
 B(g,19+Math.sin(q)*2.2,.017,13.5+Math.cos(q)*2.2,.19,.024,.19,0x789083).rotation.y=q+.78
 }
 for(const x of [15.5,22.5])for(const z of [10.55,16.45])B(g,x,.012,z,1.72,.032,.14,0x536961)
 }
 for(const [x,y] of f.tiles){
 if(index&&x>=24&&y>=13)continue
 const room=rooms.find(o=>hit(o,x+.5,y+.5)),n=room?.name||''
 const wet=room?.friction===20,tile=wet||/厨房|玄关/.test(n)
 if(tile){
 const col=wet?choose([0x7bc6de,0x87d3e1,0x9cdeeb]):choose([0xeadbbd,0xf2e5cb,0xe7d9bd])
 B(g,x+.5,-.127,y+.5,.987,.257,.987,col,0,1,wet?.13:.76)
 }else{
 const pale=/书房|老人/.test(n)
 for(let k=0;k<2;k++)B(g,x+.5,-.125,y+.25+k*.5,1.001,.25,.489,choose(pale?[0xf2c790,0xeeb87c,0xf2be87,0xebb177]:[0xe7a464,0xeeb376,0xe9a662,0xf2b776]))
 if((x+y)%3===0)B(g,x+.002,.004,y+.25,.016,.012,.46,0xc58a55)
 }
 }
 if(!index){
 for(const [x,z,w,d] of [[28.84,15.2,1.89,.67],[26.14,14.88,.86,.48],[29.74,14.5,.69,.48],[30.1,16.46,1.53,.302]]){
 S(g,x,.019,z,w,.016,d,0xcdf8fc,.58)
 const rim=ring(g,x,.028,z,1,.017,0xe4ffff);rim.rotation.x=Math.PI/2;rim.scale.set(w,d,1)
 for(const t of [-1,1])B(g,x+t*.29,.046,z+t*.13,.61,.012,.058,0xf5ffff).rotation.y=.46
 }
 yardArt(g)
 }
 // The upper corridor uses the exact same cutout as the rigid floor (25 cm cells).
 const hall=index?rectangles(new Set([...grounds(map,1)].filter(k=>{
  const [x,y]=k.split(',').map(Number);return x>=72&&y>=39
 }))).map(r=>r.map(a=>a/.75)):[]
 for(const [x,z,w,d] of hall)B(g,x,-.125,z,w,.25,d,0xd98b4e)
 finishFloors(g,f,index,hall)
}
function architecture(p,f,index,m,panes,full,windows,map){
 const g=group(p)
 paving(g,f,index,m,map)
 for(const {o,i,n} of segments(f)){
 const horiz=o.axis==='x',x=o.x+(horiz?i+n/2:0),z=o.y+(horiz?0:i+n/2)
 const a=group(g,x,0,z)
 if(!horiz)a.rotation.y=-Math.PI/2
 const north=horiz&&z===3,outer=north||z===24||!horiz&&(x===5||x===33)
 const h=north?4.89:outer?2.4:2.1
 if(o.type==='wall'){
 wallDetail(a,n,h,north,index,x);wallExtras(a,x,n,h,index,north)
 }else if(o.type==='window'){
 if(north)curtain(a,n,index,false)
 if(!horiz&&x===5){const rev=group(a);rev.rotation.y=Math.PI;curtain(rev,n,false,true)}
 if(o.mode==='open')continue
 const bottom=o.sill,top=o.sill+o.height
 const cage=group(p,x,0,z);cage.rotation.y=a.rotation.y
 windows.push({cage,low:north?bottom:Math.min(1.24,bottom),top:north?top:h+.38,bottom,hi:top})
 B(cage,0,(top+bottom)/2,0,n,top-bottom,.073,o.mode==='glass'?0x79c9d1:0x688595,0,.68,.13)
 const count=n*2
 for(let j=0;j<=count;j++){
 const u=-n/2+j*n/count
 B(cage,u,(bottom+top)/2,0,j%2?.043:.081,top-bottom,.101,walnut)
 if(j<count)for(const t of [-1,1])B(cage,u+.25, t<0?bottom+.223:top-.223,0,.16,.062,.119,gold).rotation.z=t*.785
 }
 for(const y of [bottom+.395,top-.395])B(cage,0,y,0,n,.068,.128,walnut)
 B(cage,0,top-.048,0,n,.094,.134,wood)
 valance(cage,n,top,!north);panes.set(o.id,cage)
 }
 }
 batch(g)
}
export function buildShell(root,map,panes,full=false){
 const m=original
 seed=2323
 const floors=m.floors.map((f,i)=>{const g=group(root,0,m.storyHeight*i,0);const frame=group(g);frame.scale.set(1.5,1,1.5);g.windows=[];architecture(frame,f,i,m,panes,full,g.windows,map);return g})
 addGarden(floors,full)
 stairs(root,floors[1],map)
 const t=map.floors[0].objects.find(o=>o.type==='truck'),a=group(root,(t.x+t.w/2)/2,0,(t.y+t.d/2)/2),w=t.w/2,d=t.d/2
 a.name="卡车装车区"
 truck(a,w,d)
 batch(a)
 return floors
}
