import {B,C,S,group,batch} from './art.js'
const frame=0x713724,wood=0xab542d,teal=0x20665e,jade=0x277e73,ink=0x203f41,gold=0xf4be60,cream=0xffe7ae
function post(g,x,y,z,main){
 const r=main?.097:.046
 B(g,x,y+.805,z,r*2,1.62,r*2,main?wood:ink,.018)
 if(main){
  B(g,x,y+.133,z,.255,.267,.255,frame,.027)
  B(g,x,y+1.50,z,.258,.116,.258,gold,.018)
  B(g,x,y+1.614,z,.291,.122,.291,ink,.019)
  S(g,x,y+1.75,z,.108,.129,.108,gold)
 }else B(g,x,y+.95,z,.13,.115,.13,gold,.016)
}
function rail(g,x,y,z,X,Y,Z,n,caps=true){
 const d=Math.hypot(X-x,Z-z),run=group(g,(x+X)/2,(y+Y)/2,(z+Z)/2)
 run.rotation.y=-Math.atan2(Z-z,X-x)
 for(const [h,w,c] of [[1.524,.144,wood],[1.422,.055,gold],[.473,.067,ink]]){
  B(run,0,h,0,Math.hypot(d,Y-y)+.04,w,w*1.12,c,.016).rotation.z=Math.atan2(Y-y,d)
 }
 for(let i=0;i<=n;i++){
  if(!caps&&(i===0||i===n))continue
  const t=i/n
  post(g,x+t*(X-x),y+t*(Y-y),z+t*(Z-z),i===0||i===n)
 }
}
function flight(parent,s){
 const cross=s.dir%2,w=(cross?s.d:s.w)*.5,d=(cross?s.w:s.d)*.5
 const a=group(parent,(s.x+s.w/2)*.5,0,(s.y+s.d/2)*.5)
 a.rotation.y=-s.dir*Math.PI/2
 const base=s.baseHeight/2,rise=s.riseHeight/2/s.steps,run=d/s.steps
 const runner=w*.647
 for(let i=0;i<s.steps;i++){
  const h=base+rise*(i+1),z=d/2-run*(i+.5)
  B(a,0,(h-.068)/2,z,w-.045,h-.068,run,frame)
  B(a,0,h-.064,z,w,.128,run+.012,i%2?0xe39752:0xf0ad65,.018)
  B(a,0,h+.009,z,runner,.025,run+.002,jade)
  B(a,0,h-rise/2,z+run/2+.006,runner,rise,.036,teal)
  for(const t of [-1,1]){
   const x=t*(runner/2-.159)
   B(a,x,h+.026,z,.056,.014,run,gold)
   B(a,x,h-rise/2,z+run/2+.031,.056,rise,.014,gold)
   B(a,t*(w/2-.091),h+.035,z,.169,.08,run,wood)
  }
 }
 for(const t of [-1,1]){
  const x=t*(w/2-.104)
  // Set the inside newels back so long items can sweep through the elbow.
  const gap=t<0?s.innerGap:0
  const from=cross?0:gap,to=cross?s.steps-gap:s.steps
  rail(a,x,base+rise*(from+.56),d/2-.038-run*from,x,base+rise*to,d/2-run*to+.039,to-from)
 }
}
function landing(parent,s){
 const w=s.w*.5,d=s.d*.5,h=s.baseHeight*.5
 const a=group(parent,(s.x+s.w/2)*.5,h,(s.y+s.d/2)*.5)
 B(a,0,-h/2-.038,0,w-.025,h-.076,d-.026,frame)
 for(let i=0;i<10;i++)B(a,0,-.062,(i-4.5)*d/10,w,.126,d/10-.008,i%2?0xe19855:0xf0ab67,.009)
 for(let i=0;i<4;i++){
  B(a,(i-1.5)*w/4,-h*.51,d/2-.012,w/4-.064,h-.533,.063,wood,.03)
  B(a,(i-1.5)*w/4,-h*.51,d/2+.023,w/4-.219,h-.744,.039,0x96502d,.012)
 }
 // The inlaid runner connects both flights. The chevron points toward the foyer.
 const r=group(a,0,.021,0)
 B(r,0,0,0,w-.731,.027,d-.617,teal,.016)
 B(r,0,.017,0,w-.927,.015,d-.801,gold)
 B(r,0,.029,0,w-1.028,.016,d-.915,jade)
 B(r,0,.016,-d/2+.339,w*.647,.035,.702,jade)
 B(r,-w/2+.386,.017,0,.786,.035,d*.647,jade)
 for(const t of [-1,1]){
  B(r,t*(w*.647/2-.159),.045,-d/2+.243,.056,.012,.485,gold)
  B(r,-w/2+.272,.046,t*(d*.647/2-.159),.552,.012,.056,gold)
 }
 B(r,.39,.057,-.513,.167,.019,1.21,cream,.007)
 B(r,-.271,.057,.011,1.425,.02,.164,cream,.008)
 for(const t of [-1,1])B(r,-.741,.061,t*.204,.648,.017,.15,cream,.007).rotation.y=-t*.77
 rail(a,w/2-.104,0,-d/2,w/2-.104,0,d/2-.104,7,false)
 rail(a,-w/2+.087,0,d/2-.104,w/2-.104,0,d/2-.104,8,false)
 post(a,w/2-.104,0,d/2-.104,true)
}
export function stairs(root,upper,map){
 const group3=group(root);group3.name='转角楼梯_7级_平台_7级'
 const all=map.floors[0].objects.filter(o=>o.type==='stair')
 for(const s of all)(s.platform?landing:flight)(group3,s)
 batch(group3)
 const guard=group(upper);guard.name='二楼洞口护栏'
 const top=all.find(o=>o.baseHeight&&o.riseHeight),low=all.find(o=>o.dir===1)
 const L=low.x*.5,R=(top.x+top.w)*.5,T=top.y*.5,B=(low.y+low.d)*.5,U=low.y*.5,A=top.x*.5
 for(const [x,z,u,v] of [[A,T,A,U],[A,U,L,U],[L,U,L,B],[L,B,R,B],[R,B,R,T]]){
  rail(guard,x,0,z,u,0,v,Math.ceil(Math.hypot(x-u,z-v)/.88),false)
  post(guard,x,0,z,true)
 }
 post(guard,R,0,T,true);batch(guard)
}
