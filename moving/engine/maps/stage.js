import {T,B,C,S,group,batch,ring,mark} from './art.js'
import {sheet,blueWall} from './frozen.js'
import {museumRoof} from './canopy.js'
import {mosaic,relief,outerGarden} from './gallery-decor.js'
import {addHarbour} from './harbour.js'
import {roundTower} from './tower.js'
import {truck} from './details.js'
import {segments} from './engine/world.js'
import {iceBounds} from './engine/snow.js'
const navy=0x243f55,white=0xfff9e9,brass=0xf2b44d,red=0xee633e,blue=0x167996
const ink='#213c50',ivory='#fff8de',pi=Math.PI
function trim(g,x,y,z,w,d,color){
 for(const s of [-1,1]){
 B(g,x+s*w/2,y,z,.055,.012,d,color)
 B(g,x,y,z+s*d/2,w,.012,.055,color)
 }
}
function circle(g,x,y,z,r,t,c){ring(g,x,y,z,r,t,c).rotation.x=pi/2}
function field(g,x,z,w,d,kind,n=0){
 const ornate=kind==='gallery'
 if(ornate)kind='marble'
 const cv=document.createElement('canvas'),s=46
 cv.width=Math.round(w*s);cv.height=Math.round(d*s)
 const c=cv.getContext('2d')
 c.scale(s,s)
 let a=137+n,random=()=>((a=Math.imul(a,16807)>>>0)/4294967296)
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const stroke=(x,y,u,v,col,r)=>{c.lineWidth=r;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 const wood=kind==='wood'||kind==='amber',ice=kind==='ice'
 if(ice){
 const gradient=c.createLinearGradient(0,0,w,d)
 for(const [j,t] of (n===3?['#248bcf','#81e7ff','#39abe7','#56d0f7','#9beafa']:['#63c4ed','#bff5ff','#80d4f4','#93e0fa','#cffbff']).entries())gradient.addColorStop(j/4,t)
 box(0,0,w,d,gradient)
 for(let i=0;i<400;i++){
 const x=random()*w,y=random()*d
 stroke(x,y,x+random()*2,y-1.12,'#ffffff45',.019)
 }
 for(let i=0;i<w+d;i+=4.4){
 const a=i-(d-1)
 for(let j=0;j<2;j++)stroke(a+j*.64,d,a+d+j*.64,0,'#ffffff4d',j?.15:.8)
 }
 for(const r of [1.15,3.92,4.1]){
 c.beginPath();c.arc(w/2,d/2,r*Math.min(w/18,d/12),0,pi*2);c.lineWidth=.055;c.strokeStyle='#fffc';c.stroke()
 }
 stroke(.05,d/2,w,d/2,'#fff9',.06)
 }else{
 const hues={marble:['#f6f2e7','#eeeade','#f5f3ee'],dock:['#9aafb9','#b1bfc2','#a5b7be'],stone:['#d9d7ce','#e4ddce','#dfdbd2'],wood:['#d79760','#e8af77','#edb782','#daa16a'],amber:['#bd7c51','#d79158','#e7a067'],snow:['#e3f4ff','#f4fbff','#dceffa'],dais:['#66b1d9','#71c0e5','#83caf2']}
 const colors=hues[kind]
 box(0,0,w,d,wood?'#925e47':kind==='dock'?'#69818b':'#c7cecc')
 const dx=wood?3.25:kind==='marble'?2:1.45,dy=wood?.48:kind==='marble'?2:1.14
 for(let i=0;i*dy<d;i++)for(let j=-1;j*dx<w;j++){
 const x=(j+(kind==='marble'?0:i%2*.5))*dx,y=i*dy
 box(x+.016,y+.016,dx-.032,dy-.032,colors[Math.floor(random()*colors.length)])
 if(wood)for(let k=0;k<7;k++)box(x+random()*1.6,y+random()*dy,random()*1.4,.018,'#734c3526')
 }
 for(let j=0;j<w*d*4;j++)box(random()*w,random()*d,.04,.024,'#362b1521')
 }
 if(ornate)mosaic(c)
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,roughness:ice?.12:.81}))
 m.position.set(x,n*.004+.003,z);m.rotation.x=-pi/2;m.receiveShadow=true;g.add(m)
}
function walls(p,f,i,map,panes){
 const tower=map.number===3,ice=map.number===4
 const full=group(p);p.userData.full=full
 for(const {o,i:j,n} of segments(f)){
 const axis=o.axis==='x',w=n/2,x=(o.x+(axis?j+n/2:0))/2,z=(o.y+(axis?0:j+n/2))/2
 const outside=tower&&(axis?z===9||z===24&&x<12:x===9||x===27)
 const a=group(p,x,0,z),high=group(full,x,0,z)
 a.rotation.y=high.rotation.y=axis?0:-pi/2
 const cap=ice?0x4678a6:tower?0x344c5b:0x234963
 const h=outside?1.7:axis&&z<=4?3.45:1.86
 const wall=ice?0xdaeffd:tower?0xe7d9bb:0xfff9ef
 const part=(g,y,H,c,depth=.18)=>B(g,0,y,0,w,H,depth,c)
 if(map.wide&&o.type!=='window')relief(a,w,h,o.type==='door',axis,z)
 if(map.wide){
  const bottom=o.type==='door'?o.height/2:o.type==='window'?(o.sill+o.height)/2:h
  part(high,(bottom+7)/2,7-bottom,0xfff0cf,.19)
  part(high,6.34,.16,brass,.28)
  if(o.type==='door')for(const s of [-1,1]){
   B(high,s*(w/2+.19),(bottom+1.82)/2,0,.32,bottom-1.82,.34,0x236476)
   B(high,s*(w/2+.19),bottom-.17,0,.42,.26,.44,brass)
  }
  if(o.type==='window'&&z<4)part(high,(o.sill+o.height/2)/2,o.height/2,0x327987,.132)
 }
 if(o.type==='door'){
 for(const s of [-1,1]){
 B(a,s*(w/2+.065),.91,0,.13,1.82,.26,cap)
 B(a,s*(w/2+.065),1.81,0,.185,.1,.33,brass)
 }
 B(a,0,.028,0,w,.019,.24,brass)
 if(tower&&!outside)part(high,6,2,wall)
 continue
 }
 if(o.type==='window'){
 const sill=o.sill/2,hh=o.height/2
 part(a,sill*.5,sill,wall)
 part(a,sill,.1,o.mode==='open'?red:cap,.26)
 if(o.mode!=='open'){
 const pane=group(a)
 B(pane,0,sill+.49,0,w,.97,.074,0x81defc,0,.5,.19)
 for(let j=0;j<Math.floor(w/2);j++)B(pane,-w/2+1+2*j,sill+.55,.046,.061,.65,.03,white,0,.75).rotation.z=-.55
 panes.set(o.id,pane)
 }
 if(tower)part(high,(7+sill+hh)/2,7-sill-hh,wall)
 continue
 }
 if(outside){
 part(a,1.46,.13,red)
 part(a,.55,.104,navy)
 for(let j=0;j<=Math.ceil(w);j++)B(a,w*(j/Math.ceil(w)-.5),.765,0,.105,1.53,.105,navy)
 continue
 }
 if(map.expandedIce){blueWall(a,w,h);continue}
 part(a,h*.5,h,wall);part(a,.17,.28,cap,.2)
 part(a,h-.095,.16,cap,.255);part(a,h+.018,.086,ice?white:brass,.26)
 if(w>2.6)for(let j=0;j<Math.floor(w/2);j++)B(a,-w/2+1+j*2,h-.39,0,1.79,.067,.186,ice?blue:tower?red:0x88b5be)
 if(tower){
 part(high,(h+7)/2,7-h,wall)
 part(high,5.95,.88,i%2?red:0xd95c40,.2)
 part(high,6.79,.29,cap,.245)
 }
 }
 batch(full)
}
function stairs(g,s){
 const cross=s.dir%2,wide=(cross?s.d:s.w)/2,len=(cross?s.w:s.d)/2
 const a=group(g,(s.x+s.w/2)/2,0,(s.y+s.d/2)/2)
 a.rotation.y=-s.dir*pi/2
 const h=7/s.steps,run=len/s.steps
 if(s.slide){
 const r=group(a,0,3.5,0),l=Math.hypot(len,7)
 r.rotation.x=Math.atan2(7,len)
 B(r,0,-.12,0,wide,.20,l,blue)
 for(const t of [-1,1])B(r,t*(wide/2+.036),.18,0,.125,.62,l,brass)
 for(let j=0;j<5;j++)for(const t of [-1,1])B(r,.284*t,.01,(j-2)*1.68,.78,.027,.14,white).rotation.y=.57*t
 }else{
 const side=1
 for(let j=0;j<s.steps;j++){
 const z=len/2-run*(j+.5),y=h*(j+1)
 B(a,0,y/2,z,wide,y,run+.002,j%2?0x748996:0x8399a1)
 B(a,0,y-.052,z,wide,.105,run,0xd6dad1)
 B(a,0,y+.008,z+run*.41,wide,.03,.085,brass)
 if(j%2===0)B(a,side*wide/2,y+.69,z,.09,1.46,.1,navy)
 }
 B(a,side*wide/2,4.99,0,.164,.17,Math.hypot(len,7),red).rotation.x=Math.atan2(7,len)
 }
}
function hall(g,map){
 if(map.wide)outerGarden(g)
 const colors=map.wide?[0x347b9a,0xb65464,0x775198,0x357d77,0x208576,0xb37239]:[0x1a8a90,0xbf5655,0x355f9f,0xa45a87,0x33727c,0xb37c31]
 const rooms=map.floors[0].objects.filter(o=>o.type==='room')
 for(const [j,k] of [5,6,2,3,0,1].entries()){
 const room=rooms[k],w=room.w/2,d=room.d/2,x=room.x/2+w/2,z=room.y/2+d/2
 const color=colors[j]
 if(!map.wide)trim(g,x,.033,z,w-.72,d-.72,color)
 if(!map.wide)B(g,x,.026,z-d/2+.72,w-1.25,.018,.18,color)
 mark(g,'0'+(j+1),x,.046,z+d/2-(map.wide?1.61:1.05),1.78,.95,ivory,'#'+color.toString(16).padStart(6,'0'))
 for(const s of [-1,1])B(g,x+s*w*.36,.034,z+d/2-(map.wide?1.61:1),.73,.018,.072,color)
 }
 if(map.wide){
 for(const [x,z,r] of [[30,23,4.34],[21,34,4.32],[39,34,4.32]]){
 circle(g,x,.034,z,r,.032,0xd4aa62)
 circle(g,x,.038,z,r-.28,.019,0xe6bd79)
 for(let j=0;j<16;j++){
 const q=j*pi/8
 B(g,x+Math.sin(q)*(r-.14),.038,z+Math.cos(q)*(r-.14),.065,.02,j%4?.115:.27,brass).rotation.y=q
 }
 }
 for(const x of [26.95,33.05])for(const z of [32,35,38,41,44])B(g,x,.03,z,.075,.02,1.61,0xdabe80)
 mark(g,'M U S E U M',30,.038,40.45,5.21,1.19,ivory,ink)
 return
 }
 for(const z of [14.5,21.95]){
 for(const r of [2.34,2.57])circle(g,22,.037,z,r,.028,brass)
 for(let j=0;j<16;j++){const q=j*pi/8;B(g,22+Math.sin(q)*2.45,.04,z+Math.cos(q)*2.45,.065,.025,j%4?.1:.25,brass).rotation.y=q}
 }
 for(const x of [19.28,24.72])for(const z of [13.2,16,20.8,23.4])B(g,x,.031,z,.065,.02,1.36,brass)
 mark(g,'M U S E U M',22,.038,26.54,5.35,1.25,ivory,ink)
}
function rink(p,f,map){
 // 与物理场共用房间边界，避免换图后栈道和冰面的抓地分界错位。
 const rooms=f.objects.filter(o=>o.type==='room')
 const area=id=>{
 const o=rooms.find(r=>r.id==='rm_00'+id)
 return {x:(o.x+o.w/2)/2,z:(o.y+o.d/2)/2,w:o.w/2,d:o.d/2}
 }
 const ice=area(2),stage=area(1),south=area(5),west=area(3),east=area(4)
 if(map.expandedIce){
 const {left,right,north,south}=iceBounds(map)
 Object.assign(ice,{x:left+right,z:north+south,w:(right-left)*2,d:(south-north)*2})
 sheet(p,ice)
 }
 else{
 for(const [a,kind] of [[ice,'ice'],[stage,'dais'],[south,'amber'],[west,'wood'],[east,'wood']]){
 field(p,a.x,a.z,a.w,a.d,kind,a===ice?2:1)
 }
 for(const a of [west,east])for(const t of [-1,1])B(p,a.x+t*(a.w/2-.24),.018,a.z,.083,.027,a.d-.1,white)
 for(const t of [-1,1])B(p,ice.x+t*(ice.w/2-.13),.022,west.z,.15,.033,west.d-.13,0xffffff)
 }
 const north=stage.z-stage.d/2,lights=Math.round(south.w/.82)
 B(p,south.x,3.91,north,south.w-.38,.066,.076,navy)
 for(const t of [-1,1])B(p,south.x+t*(south.w/2-.24),3.68,north,.094,.53,.097,navy)
 for(let j=0;j<lights;j++){
 const x=south.x-south.w/2+(j+.5)*south.w/lights
 C(p,x,3.75,north,.09,.26,navy)
 S(p,x,3.63,north,.156,.185,.156,[0xfe674a,0xfdd959,0x31c3b1][j%3])
 }
 const border=west.x-west.w/2
 if(!map.expandedIce)for(const x of [border-1.7,map.width/2-border+1.6])for(let z=north+.6;z<map.depth/2-4;z+=4){
 for(let k=0;k<2;k++)S(p,x-.56+k,.11,z,.45,.26,.59,0xf9ffff)
 }
 if(!map.expandedIce)trim(p,ice.x,.027,ice.z,ice.w-.61,ice.d-.53,0xf1ffff)
}
export function buildShell(root,map,panes){
 const nw=map.width/2,nd=map.depth/2,n=map.number
 const floors=map.floors.map((f,i)=>{
 const g=group(root,0,i*7,0)
 if(!i){
 if(!map.round){
 const width=nw-4,depth=nd-4
 B(g,nw/2,-.55,nd/2,width,1.04,depth,n===4?0x649dcb:navy,.16)
 field(g,nw/2,nd/2,width,depth,n===4?'snow':n===2?(map.wide?'gallery':'marble'):'dock')
 if(n===3){
 const sea=group(g,0,-1.16,0)
 B(sea,18,-.32,19,220,.58,220,0x368ca4)
 for(let k=0;k<540;k++){
 const u=Math.sin(2451*k)*360.1,v=Math.sin(k*534+5)*976
 const x=(u-Math.floor(u))*126-45,z=(v-Math.floor(v))*126-45
 if(x>1&&x<35&&z>1&&z<37)continue
 B(sea,x,.02,z,.5+k%8*.22,.048,.09,k%4?0x59b4c1:0xa0dbe2)
 }
 for(let j=0;j<8;j++)for(const side of [-1,1]){
 const x=nw/2+side*(nw/2-1.82),z=3.2+j*(nd-6.4)/7
 C(g,x,-.4,z,.28,1.45,navy,.25)
 C(g,x,.35,z,.312,.152,j%2?brass:white,.3)
 }
 }
 }
 if(n===2)hall(g,map)
 if(map.wide)museumRoof(g)
 if(n===4)rink(g,f,map)
 const t=f.objects.find(o=>o.type==='truck')
 const x=(t.x+t.w/2)/2,z=t.y/2
 const a=group(g,x,0,z+t.d/4)
 truck(a,t.w/2,t.d/2)

 }
 if(map.round){
 roundTower(g,f,i,panes)
 }else if(n===3){
 if(i){
 B(g,18,-.176,18,12,.33,12,navy)
 const plat=f.objects.find(o=>o.type==='room'&&o.name.includes('平台'))
 const x=(plat.x+plat.w/2)/2,z=(plat.y+plat.d/2)/2
 B(g,x,-.18,z,plat.w/2,.35,plat.d/2,navy)
 field(g,x,z,plat.w/2,plat.d/2,'stone')
 }
 field(g,18,18,12,12,i===0?'stone':i===3?'marble':'wood',1)
 trim(g,18,.027,18,11.23,11.23,i===3?red:brass)
 for(const s of f.objects.filter(o=>o.type==='stair'))stairs(g,s)
 if(i===3)for(const r of [2.55,2.82])circle(g,18,.036,18,r,.036,brass)
 if(!i)for(const x of [3.6,32.4])for(let j=0;j<5;j++){
 const z=4+6.6*j
 for(let k=0;k<3;k++)B(g,x,.032,z+k*.31,.94,.036,.12,white)
 }
 }
 if(!map.round)walls(g,f,i,map,panes)
 // 玻璃、楼层外墙和静态底板必须分开，以便破窗和切层。
 const full=g.userData.full
 full.removeFromParent();g.userData.roof?.removeFromParent()
 const windows=[...panes.values()].filter(p=>p.parent?.parent===g||p.parent===g)
 for(const pane of windows)pane.userData.home=pane.parent
 for(const pane of windows)pane.removeFromParent()
 batch(g)
 g.add(full);if(g.userData.roof)g.add(g.userData.roof)
 for(const pane of windows)pane.userData.home.add(pane)
 if(map.round)addHarbour(g,i)
 return g
 })
 return floors
}
