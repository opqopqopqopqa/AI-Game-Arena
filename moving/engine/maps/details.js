import {T,B,C,S,group,ring,leafPot,mark} from './art.js'
import {decal} from './finishes.js'
const slate=0x29434a,ink=0x1d3538,oak=0xb16938,wood=0x7a4028,cream=0xffefcc,gold=0xffba52,jade=0x208476,red=0xdc5130
function rod(p,x,y,z,u,v,w,r,color){
 const s=new T.Vector3(u-x,v-y,w-z)
 const b=C(p,(x+u)/2,(y+v)/2,(z+w)/2,r,s.length(),color,r,8)
 b.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),s.normalize());return b
}
function flower(a,x,y,z,r,color){
 for(let i=0;i<5;i++){
 const q=i*Math.PI*.4
 S(a,x+Math.sin(q)*r*.55,y,z+Math.cos(q)*r*.55,.44*r,.29*r,.59*r,color).rotation.y=q
 }
 S(a,x,y+.16*r,z,.32*r,.25*r,.32*r,gold)
}
function vine(a,x,y,z,n,seed){
 for(let i=0;i<n;i++){
 const fx=x+.135*i
 const d=.3+.44*(.5+.5*Math.sin(i*12.412+seed))
 rod(a,fx,y,z,fx-.078,y-d,z+.15,.012,0x347555)
 for(let k=0;k<4;k++){
 const t=k*.237
 const q=S(a,fx-.078*t+.059*(k%2?1:-1),y-t*d,z+.16*t,.078,.128,.052,[0x619640,0x3e8550,0x97be49][(i+k)%3])
 q.rotation.z=k%2?.59:-.59
 }
 if(i%3===1)flower(a,fx,y-.12,z+.078,.148,seed===1?0xff9778:0xfff5d0)
 }
}
export function wallExtras(a,x,n,h,upper,north){
 if(north)return
 if(n>=5.8&&x<25&&x>6){
 for(const s of [-1,1]){
 const sign=group(a,0,1.46,.14*s);if(s===-1)sign.rotation.y=Math.PI
 C(sign,0,0,0,.449,.086,wood).rotation.x=Math.PI/2
 C(sign,0,0,.056,.389,.043,cream).rotation.x=Math.PI/2
 for(let i=0;i<12;i++){
 const t=.523599*i
 B(sign,.328*Math.sin(t),.328*Math.cos(t),.084,.023,.069,.013,ink).rotation.z=-t
 }
 rod(sign,0,0,.093,.221,.115,.093,.016,ink)
 rod(sign,0,0,.094,-.131,.12,.094,.023,ink)
 S(sign,0,0,.11,.041,.041,.017,red)
 }
 }
}
export function valance(a,w,top,short){
 const z=short?-.21:.212
 B(a,0,top-.045,z,w+.167,.129,.096,wood,.018)
 for(const s of [-1,1]){
 const x=s*(w/2-.346)
 B(a,x,top-.225,z,.63,.048,.084,oak)
 for(let i=-1;i<=1;i++)B(a,x+.267*i,top-.163,z,.043,.257,.064,wood)
 }
}
export function courtGarden(g){
 // Flush paving, hanging planters and corner decoration, clear of all four entrances.
 for(const [x,z,s] of [[14.15,10.2,1],[23.77,10.2,-1],[14.18,16.8,1],[23.79,16.8,-1]]){
 const a=group(g,x,0,z);a.rotation.y=z>13?Math.PI:0
 const t=z>13?-s:s
 B(a,.95*t,.31,.058,1.94,.57,.384,0x566a60,.065)
 B(a,.95*t,.587,.058,2.01,.082,.416,0xd5d2b9,.029)
 for(let k=0;k<6;k++){
 const xx=t*(.24+.285*k)
 S(a,xx,.657,.08,.262,.153,.185,[0x3e875b,0x548a49,0x7cad4c][k%3])
 if(k%2)flower(a,xx,.789,.109,.142,z>13?0xff9965:0xffe68c)
 }
 }
 for(const x of [14.3,22.45])vine(g,x,2.07,10.19,9,x<20?1:2)
 for(let k=0;k<32;k++){
 const t=k*2.3999,x=19+Math.sin(t)*(2.68+.39*Math.sin(3*t)),z=13.5+Math.cos(t)*2.7
 S(g,x,.033,z,.101,.018,.046,[0xffb595,0xeaa860,0xb8bf5c][k%3]).rotation.y=t
 }
}
export function outside(g,rand,tree){
 for(const x of [1.4,36.6])for(let j=0;j<28;j++){
 const z=3+j*.92
 S(g,x,.29,z,.458+rand()*.18,.346+rand()*.228,.72,j%2?0x4a8850:0x589855)
 if(j%3===0)flower(g,x+.27,.691,z,.141,j%2?0xffb776:0xfff6e9)
 }
 for(const x of [3.7,33.9,9.4,28.89]){
 const z=x===3.7||x>32?29.51:31.97
 const a=group(g,x,0,z)
 C(a,0,.78,0,.142,1.67,wood,.197,10)
 for(let j=0;j<10;j++){
 const t=j*2.4,r=j===0?.16:1.04
 const xx=r*Math.sin(t),zz=r*Math.cos(t),y=j===0?3.51:2.09+rand()*.82
 rod(a,0,.89,0,xx,y,zz,.072,wood)
 S(a,xx,y,zz,.786,.791,.763,[0xf19a89,0xec7763,0xf9ab91,0xcf6048][j%4])
 for(let k=0;k<5;k++){
 const q=k*1.257
 S(a,xx+.516*Math.cos(q),y+.369,zz+.516*Math.sin(q),.294,.304,.311,[0xffc896,0xffb09c,0xf49d82][k%3])
 }
 }
 for(let j=0;j<4;j++)S(a,rand()*1.4-.7,.103,rand()*1.6-.8,.73,.411,.506,j%2?0x579150:0x648256)
 }
 for(const x of [1.65,36.37]){
 const a=group(g,x,0,27.86)
 B(a,0,.17,0,1.12,.342,1.12,0x788b84,.09)
 C(a,0,.813,0,.263,.99,0xadb6a3,.396,8)
 B(a,0,1.286,0,1.06,.182,1.06,slate)
 B(a,0,1.77,0,.74,.846,.74,0xffd989)
 for(const s of [-1,1])for(const t of [-1,1])B(a,.387*s,1.74,.387*t,.069,.937,.069,ink)
 B(a,0,2.24,0,1.35,.164,1.35,ink)
 for(let i=0;i<5;i++)B(a,0,2.35+i*.084,0,1.24-.207*i,.088,1.24-.207*i,slate,.029)
 S(a,0,2.817,0,.157,.172,.157,gold)
 }
 // Inlaid loading court and painted loading guides.
 for(const s of [-1,1]){
 const x=19.33+s*3.97
 for(let j=0;j<6;j++)B(g,x,.023,25.55+j*1.18,.077,.027,.738,0xffecc1)
 for(let j=0;j<9;j++)B(g,19.33+s*(4.54+j*.576),.028,31.93,.379,.024,.09,0xf1c485)
 for(let j=0;j<2;j++){
 const a=group(g,19.33+s*3.85,0,27.29+j*3.28)
 B(a,0,.048,0,.469,.096,.475,ink,.03)
 C(a,0,.341,0,.05,.576,red,.216,16)
 C(a,0,.359,0,.094,.149,cream,.138,16)
 }
 }
 for(let i=0;i<3;i++)for(let s of [-1,1])B(g,19.27+s*.223,.031,24.78+.524*i,.562,.032,.121,0xffe790).rotation.y=s*.558
 for(let k=0;k<110;k++){
 const x=2+rand()*34
 if(x>12&&x<26)continue
 S(g,x,.032,24.6+rand()*7.33,.047,.015,.104,[0xff9f7a,0xffc08e,0xae603e][k%3]).rotation.y=rand()*4
 }
}
export function stairsDetail(a,o){
 for(let i=0;i<o.steps;i++){
 const h=7*(i+1)/o.steps,z=o.d/2-o.d*(i+.5)/o.steps
 B(a,0,h+.018,z,1.66,.031,o.d/o.steps-.025,0x2a7268)
 B(a,0,h-.23,z+o.d/o.steps*.5,1.66,.49,.023,0x245c59)
 for(const s of [-1,1]){
 B(a,s*.725,h+.037,z,.039,.014,o.d/o.steps-.011,gold)
 B(a,s*.725,h-.243,z+o.d/o.steps*.5+.012,.039,.479,.012,gold)
 B(a,s*1.43,h+.072,z,.099,.137,.18,wood)
 if(i%2){
 B(a,s*1.43,h+.652,z,.067,1.33,.069,slate)
 S(a,s*1.43,h+1.036,z,.104,.107,.108,gold)
 }
 }
 }
 for(const s of [-1,1]){
 const x=s*1.433
 rod(a,x,1.41,o.d/2,x,8.41,-o.d/2,.094,wood)
 rod(a,x,.76,o.d/2,x,7.76,-o.d/2,.032,slate)
 B(a,x,.795,o.d/2,.203,1.587,.183,wood,.023)
 S(a,x,1.672,o.d/2,.128,.149,.134,gold)
 }
}
export {truck} from './truck.js'
