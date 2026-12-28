import {deck} from './deck.js'
import {T,B,group,ring,batch} from './art.js'
import {CENTER,R,SCALE,shell} from './round.js'
const white=0xfff7df,slate=0x234457,pi=Math.PI
function edge(p,x,y,z,r,t,c){ring(p,x,y,z,r,t,c).rotation.x=pi/2}
export function roundTower(g,f,i,panes){
 const full=group(g)
 g.userData.full=full
 const c=CENTER*2
 deck(g,c,2*R,i)
 for(const r of [4.99,5.19])edge(g,c,.035,c,r*SCALE,.028,i===3?slate:white)
 for(let j=0;j<32;j++){
 const q=j*pi/16
 B(g,c+Math.sin(q)*4.73*SCALE,.034,c+Math.cos(q)*4.73*SCALE,.056,.016,j%4?.18:.39,white).rotation.y=q
 }
 const glass=new Map()
 for(const {x,z,yaw,length,o} of shell(f)){
 if(o?.type!=='window')continue
 const sill=o.sill/2
 if(o.mode==='glass'){
 if(!glass.has(o.id)){
 const pane=group(g,0,sill,0)
 pane.userData.floor=i;pane.userData.height=o.height/2
 glass.set(o.id,pane);panes.set(o.id,pane)
 }
 const pane=glass.get(o.id),m=group(pane,x*2,0,z*2);m.rotation.y=yaw
 const h=o.height/2,w=length*2
 // 单层玻璃，用同一扇窗的局部坐标显示玻璃反光和压条。
 const sheet=new T.Mesh(new T.PlaneGeometry(w+.012,h),new T.MeshBasicMaterial({color:0x039fdc,side:T.DoubleSide,transparent:true,opacity:.64,depthWrite:false}))
 sheet.position.y=h/2;m.add(sheet)
 B(m,0,h-.07,0,w+.012,.14,.098,0x145877)
 B(m,0,h-.18,0,w+.012,.085,.11,0x92f6ff)
 const j=pane.children.length
 if(j%3===1)B(m,-w/2,h/2,0,.068,h,.084,0x164966)
 if(j%3===2)for(const t of [-1,1]){
 B(m,.03,h*.57,t*.022,.137,h*.68,.019,0xf2ffff).rotation.z=-Math.atan(w*.66/h)
 B(m,w*.225,h*.47,t*.022,.058,h*.43,.019,0xabf5ff).rotation.z=-Math.atan(w*.66/h)
 }
 }
 }
 for(const pane of glass.values())batch(pane)
}
