import {B,C,S,group} from './art.js'
const ink=0x15394a,gold=0xe7ac45,bone=0xffefce
const colors=['#347b9a','#b65464','#775198','#357d77','#208576','#b37239']
const rooms=[[3,29,13,14,8.5,36],[44,29,13,14,51.5,36],[3,15,13,14,8.5,22],[44,15,13,14,51.5,22],[16,3,14,14,22.5,8.5],[30,3,14,14,37.5,8.5]]
// Everything on the walking surface is baked into the existing marble texture.
export function mosaic(c){
 c.save();c.translate(-2,-2)
 const block=(x,z,w,d,col)=>{c.fillStyle=col;c.fillRect(x,z,w,d)}
 const stroke=(x,z,w,d,col,t)=>{c.lineWidth=t;c.strokeStyle=col;c.strokeRect(x,z,w,d)}
 const poly=(xy,col)=>{c.beginPath();for(const [x,z] of xy)c.lineTo(x,z);c.closePath();c.fillStyle=col;c.fill()}
 const disc=(r,col,t=0)=>{
 c.beginPath();c.arc(0,0,r,0,2*Math.PI)
 if(t){c.strokeStyle=col;c.lineWidth=t;c.stroke()}
 else {c.fillStyle=col;c.fill()}
 }
 const star=(x,y,n,r1,r2,color)=>{
 c.save();c.translate(x,y)
 for(let i=0;i<n;i++){
 c.rotate(2*Math.PI/n)
 poly([[0,-r1],[r2,0],[0,r1*.24],[-r2,0]],color)
 }
 c.restore()
 }
 const panel=(x,z,w,d,color)=>{
 block(x,z,w,d,color+'21')
 for(const [m,t,s] of [[.18,.31,color],[.43,.065,'#c69446'],[.59,.041,color]])stroke(x+m,z+m,w-2*m,d-2*m,s,t)
 for(const u of [x+1.05,x+w-1.05])for(const v of [z+1.05,z+d-1.05]){
 star(u,v,4,.57,.22,color);star(u,v,4,.24,.13,'#ffc152')
 }
 }
 for(const [j,[x,z,w,d,u,v]] of rooms.entries()){
 const color=colors[j]
 panel(x,z,w,d,color)
 c.save();c.translate(u,v)
 disc(4.31,color+'30')
 disc(4.32,color,.095);disc(4.13,'#fff9da',.085);disc(3.92,color+'bb',.033)
 disc(3.82,'#fffaf0a1')
 for(let i=0;i<32;i++){
 c.rotate(Math.PI/16)
 if(i%4===0)poly([[0,4.28],[.157,4.03],[0,3.62],[-.157,4.03]],color)
 else block(-.042,3.98,.084,.17,'#bc8743')
 }
 c.restore()
 }
 for(const [x,z] of [[9,8.5],[51,8.5]]){
 panel(x-6.8,z-6.3,13.6,12.6,'#397877')
 c.save();c.translate(x,z)
 disc(4.83,'#5798985c');disc(4.63,'#fff2ca',.083);disc(4.31,'#386968',.1)
 for(let i=0;i<16;i++){
 c.rotate(Math.PI/8)
 poly([[-.48,2.44],[0,4.16],[.48,2.44],[0,1.35]],i%2?'#508a87':'#fff6d9')
 }
 disc(2.15,'#fff6d9');disc(1.95,'#ba8749',.11)
 star(0,0,8,1.78,.55,'#326865');star(0,0,4,1.34,.39,'#d79547')
 disc(.294,'#fff2ca')
 c.restore()
 }
 for(const [x,z] of [[30,23],[21,34],[39,34]]){
 c.save();c.translate(x,z)
 disc(4.32,'#e3b75825');star(0,0,8,3.33,.69,'#bd944429');star(0,0,4,3.22,.49,'#ab753624')
 disc(.72,'#fff9e7');disc(.51,'#ba924e',.07)
 c.restore()
 }
 for(const x of [2,44]){
 block(x,43,14,10,'#497e8245')
 stroke(x+.44,43.44,13.12,9.12,'#387374',.11)
 for(let i=0;i<6;i++)for(let j=0;j<4;j++)star(x+2+i*2,45+j*2,4,.38,.156,'#497e827a')
 }
 block(16,47,28,6,'#34627055')
 block(26.63,29.15,6.74,13.85,'#be563d22')
 for(const x of [26.68,33.23])block(x,29.15,.09,13.85,'#d29b57')
 c.restore()
}
// Fluted pilasters, cloisonne wall panels, brass threshold markers.
export function relief(a,w,h,door,axis,z){
 if(door){
 for(const t of [-1,1]){
 B(a,t*(w/2+.19),.89,0,.30,1.77,.315,ink)
 for(const y of [.14,1.55,1.84])B(a,t*(w/2+.19),y,0,.329,.094,.355,gold)
 B(a,t*(w/2+.19),.93,0,.088,1.09,.337,0x65c6ac)
 }
 return
 }
 if(w<.7)return
 B(a,0,.49,0,w,.407,.21,0x26626a)
 B(a,0,.709,0,w,.049,.227,gold)
 const cnt=Math.max(1,Math.round(w/3.4)),span=w/cnt
 for(let j=0;j<cnt;j++){
 const x=(j+.5)*span-w/2
 if(span>1.4){
 B(a,x,h*.5+.232,0,span-.46,h-1.18,.205,0xe5cd98)
 B(a,x,h*.5+.232,0,span-.576,h-1.296,.222,axis&&z<4?0x17636b:0xfff4db)
 if(axis&&z<4){
 for(let k=-2;k<=2;k++)B(a,x+.238*k,h/2+.175,0,.13,1.45-Math.abs(k)*.48,.246,k===0?bone:gold)
 }else B(a,x,h*.5+.215,0,.222,.222,.233,0xc38636).rotation.z=Math.PI*.25
 }
 for(const t of [-1,1]){
 if(j>0&&t===-1)continue
 const u=x+t*(span/2-(j===0&&t===-1||j===cnt-1&&t===1?.139:0))
 B(a,u,h/2,0,.243,h,.332,bone)
 B(a,u,h*.52,0,.071,h-.63,.345,0xcaa267)
 for(const y of [.19,h-.17])B(a,u,y,0,.303,.176,.36,ink)
 B(a,u,h-.29,0,.315,.065,.372,gold)
 }
 }
}
export function outerGarden(p){
 // Outside the map bounds, never on the walkable terrace.
 B(p,30,-.563,27.5,58,1.07,53,0xc3baa1)
 B(p,30,-.544,55.02,13.1,1.072,2.1,0x445861)
 for(const x of [24,36]){
 B(p,x,.004,55.02,.095,.024,2.1,bone)
 for(let j=0;j<4;j++)B(p,x+(x===24?.5:-.5),.004,54.25+j*.49,.5,.024,.209,gold).rotation.y=.37
 }
 for(const s of [-1,1]){
 const a=group(p,30,0,27.5)
 if(s<0)a.rotation.y=Math.PI
 B(a,30.48,-.58,0,2.82,.86,54,ink)
 B(a,30.41,-.11,0,2.62,.156,54,0x448b68)
 B(a,29.2,-.05,0,.26,.32,54,bone)
 for(const t of [-1,1]){
 const w=s>0?29:22.5,x=t*(29-w/2)
 B(a,x,-.57,-27.58,w,.87,2.13,ink)
 B(a,x,-.11,-27.58,w,.15,2.08,0x448b68)
 B(a,x,-.08,-26.64,w,.26,.24,bone)
 }
 for(let i=0;i<26;i++){
 const z=i*2.061-25.9
 for(let k=0;k<2;k++){
 const x=k?z*1.09:30.55,y=k?-27.63:z
 if(s<0&&k&&Math.abs(x)<7.22)continue
 S(a,x,.23,y,k?1.25:1.03,.56,k?.91:1.21,[0x30765a,0x5da756,0x398861][(i+k)%3])
 if(i%4===(k?0:2)){
 C(a,x,.95,y,.108,1.97,0x834529)
 for(let j=0;j<3;j++)S(a,x,1.49+j*.55,y,1.02-j*.21,1.02,1.02-j*.21,[0x1e6859,0x2e9265,0x80bc55][j])
 }else{
 for(let j=-1;j<=1;j++)S(a,x+.43*j,.707,y+.36*(j*j-.5),.144,.124,.15,i%3?0xffb447:0xfe7862)
 }
 }
 }
 }
 for(const x of [-.41,60.41])for(const z of [-.025,55.025]){
 B(p,x,-.555,z,2.82,.885,2.105,ink)
 B(p,x,-.076,z,2.67,.17,2.025,bone)
 C(p,x,.13,z,.75,.356,gold)
 S(p,x,.621,z,.756,.745,.756,0x528f52)
 }
}
