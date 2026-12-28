import * as T from 'three'
import {segments} from './engine/world.js'

// 美术层独立于可通行面。沿外沿和实墙堆出迎风坡，冰面和门洞保持通畅。
export function snowDetails(scene,game,nx,nz,step){
 const width=game.map.width/4,depth=game.map.depth/4
 const {left,right,north,south}=game.snow
 let seed=17008
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const drift=new Float32Array((nx+1)*(nz+1))
 const heap=(x,z,w,d,h)=>{
 const i0=Math.max(0,Math.floor((x-w-1)/step)),i1=Math.min(nx,(x+w-1)/step)
 const j0=Math.max(0,Math.floor((z-d-1)/step)),j1=Math.min(nz,(z+d-1)/step)
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
 const u=(1+i*step-x)/w,v=(1+j*step-z)/d
 const k=j*(nx+1)+i,q=1-u*u-v*v
 if(q<=0)continue
 const mound=h*Math.pow(q,.84)
 const m=Math.min(drift[k],mound)
 drift[k]=Math.max(drift[k],mound)+.16*m
 }
 }
 const clump=(x,z,r,tall,across)=>{
 const mound=(x,z,a,b,h)=>heap(x,z,across?a:b,across?b:a,h)
 mound(x,z,1.36*r,r,tall)
 for(let j=0;j<7;j++){
 const a=(rand()-.5)*2.8*r,b=(rand()-.5)*1.65*r,s=.29+.49*rand()
 mound(x+(across?a:b),z+(across?b:a),s*r,s*r*.82,tall*(s+.12))
 }
 }
 // 成片堆积，间隔留出压平的空隙，避免整圈同样大小的雪包。
 for(const x of [1.29,width-1.29]){
 for(let z=1.42;z<depth-1;z+=.48+rand()*.95)clump(x+(rand()-.5)*.26,z,.34+rand()*.43,.13+rand()*.28,false)
 }
 for(const z of [1.25,depth-1.25]){
 for(let x=1.35;x<width-1;x+=.47+rand()*.93){
 if(z>depth/2&&x>9.65&&x<15.8)continue
 clump(x,z+rand()*.17,.46+rand()*.42,.18+rand()*.26,true)
 }
 }
 const caps=[]
 for(const {o,i,n} of segments(game.map.floors[0])){
 if(o.type==='door')continue
 const across=o.axis==='x',len=n/4
 const x=(o.x+(across?i:0))/4,z=(o.y+(across?0:i))/4
 const point=l=>[x+(across?l:0),z+(across?0:l)]
 for(let l=.14;l<len;l+=.45+rand()*1.27){
 const [u,v]=point(l)
 clump(u,v,.23+.2*rand(),.115+.105*rand(),across)
 }
 if(o.type!=='wall')continue
 const y=across&&z<=2?3.45:1.86
 for(let l=.09;l<len;l+=.19+rand()*.11){
 const [u,v]=point(l)
 caps.push([u*2,y+.025,v*2,.31+rand()*.24,.126+rand()*.13,.17+rand()*.17,across])
 }
 }
 for(const z of [north-.27,south+.27])for(let x=left+.1;x<right;x+=.25+rand()*.45)
 heap(x,z,.27+.33*rand(),.18+.15*rand(),.04+.055*rand())
 for(const x of [left-.27,right+.27])for(let z=north;z<south;z+=.25+rand()*.46)
 heap(x,z,.18+.13*rand(),.26+.33*rand(),.046+.063*rand())
 // 矮墙上方的积雪轮廓，窗玻璃上方不放悬空雪帽。
 const snowcaps=new T.InstancedMesh(new T.SphereGeometry(1,10,6),new T.MeshStandardMaterial({color:0xe4f3ff,roughness:1}),caps.length)
 const t=new T.Object3D()
 caps.forEach(([x,y,z,w,h,d,a],k)=>{
 t.position.set(x,y,z);t.scale.set(a?w:d,h,a?d:w);t.updateMatrix();snowcaps.setMatrixAt(k,t.matrix)
 })
 snowcaps.castShadow=snowcaps.receiveShadow=true;scene.add(snowcaps)
 return drift
}

// 雪粒在世界坐标中飘落。远景保留少量亮点，近景能看清单颗雪粒。
export function flurries(scene,game){
 const w=game.map.width/2,d=game.map.depth/2
 const count=400,flakes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.82,depthWrite:false}),count)
 const t=new T.Object3D()
 const hash=i=>{const x=Math.sin(i*79.147)*3451.18;return x-Math.floor(x)}
 const data=Array.from({length:count},(_,i)=>[hash(i+17)*(w+7),hash(i+41)*(d+7),hash(i+23)*9,.65+hash(i+7)*1.4,.028+hash(i+83)**3*.09])
 flakes.frustumCulled=false;scene.add(flakes)
 return time=>{
 for(const [i,[x,z,y,v,r]] of data.entries()){
 const h=9-((y+v*time)%9)
 t.position.set((x+time*.62+.41*Math.sin(time*v+x))%(w+7)-3,h,z-3+.49*Math.cos(time*.6+y))
 const fade=Math.min(1,h*.75,(9-h)*1.35)
 t.scale.setScalar(r*fade)
 t.updateMatrix();flakes.setMatrixAt(i,t.matrix)
 }
 flakes.instanceMatrix.needsUpdate=true
 }
}
