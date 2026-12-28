import {RUN} from './engine/loading.js'
import * as T from 'three'
import {snowDetails,flurries} from './drifts.js'

// 场景单位为半米，雪面、运动阻力和落脚点均读取同一个米制深度函数。
export function powderArt(scene,game){
 const {depth}=game.snow,step=.05
 const nx=Math.round((game.map.width/4-2)/step),nz=Math.round((game.map.depth/4-2)/step)
 const geo=new T.BufferGeometry(),index=[],pos=[],colors=[],base=[],grid=new Int32Array((nx+1)*(nz+1)).fill(-1)
 const drift=snowDetails(scene,game,nx,nz,step),snowfall=flurries(scene,game)
 // The snow has settled under the original display pieces. Only the rendered surface is affected.
 const compressed=new Float32Array((nx+1)*(nz+1)).fill(1)
 if(game.map.pool?.seed)for(const item of game.cargo){
  const {x,z}=item.b.translation()
  if(depth(x,z)<.1)continue
  const w=item.w/2,d=item.d/2
  for(let j=Math.max(0,Math.floor((z-d-1.23)/step));j<=Math.min(nz,(z+d-.77)/step);j++){
   for(let i=Math.max(0,Math.floor((x-w-1.23)/step));i<=Math.min(nx,(x+w-.77)/step);i++){
    const k=i+j*(nx+1),r=Math.hypot(Math.max(0,Math.abs(1+i*step-x)-w),Math.max(0,Math.abs(1+j*step-z)-d))
    compressed[k]=Math.min(compressed[k],.27+.73*T.MathUtils.smoothstep(r,0,.21))
   }
  }
 }
 const displayDepth=new Float32Array(compressed.length)
 const pale=new T.Color(0xe8f5ff),frost=new T.Color(0x779bd6),shade=new T.Color(0x4c80bf)
 const {left,right,north,south}=game.snow
 let wind=0
 const tint=new T.Color()
 function vertex(k){
 if(grid[k]>=0)return grid[k]
 const x=1+k%(nx+1)*step,z=1+Math.floor(k/(nx+1))*step
 const h=base[k],v=pos.length/3
 const ramp=T.MathUtils.smoothstep(h,0,.2),lip=Math.max(left-x,x-right,north-z,z-south)
 const cab=game.truckCab,b=game.bed
 // Packed snow at the vehicle footprint. The game's traction and snow depth are unchanged.
 const distance=Math.max(b.L-.15-x,x-b.B-cab.w,b.U-z,z-b.V-.32)
 const lipDist=Math.max(b.L-x,x-b.B,b.U-RUN-z,z-b.V)
 const packed=T.MathUtils.smoothstep(Math.min(distance,lipDist),0,.32)
 const crest=ramp*drift[k]
 const wave=Math.sin(1.8*x-4*z+1.8*Math.sin(2*x+z)+.4*Math.cos(5*z-3*x))
 const streak=Math.sin(2.11*x-7*z+1.7*wave+.5*Math.cos(4*x))
 const grain=Math.sin(4628*k)*.025
 const rise=ramp*(wave*.016+streak*.009)
 displayDepth[k]=packed*compressed[k]*(h+crest+rise)
 grid[k]=v;pos.push(x*2,.012+2*displayDepth[k],z*2)
 const ridge=T.MathUtils.smoothstep(crest,0,.21)
 const trail=.585+(h-.287)*3.2+.128*wave+.075*streak+grain+.34*ridge-.27*(1-compressed[k])
 tint.copy(frost).lerp(pale,T.MathUtils.clamp(trail,.06,.99))
 if(h<.24)tint.lerp(shade,.92*(1-T.MathUtils.smoothstep(h,.055,.24)))
 if(lip>0&&lip<.6)tint.lerp(pale,.29*Math.sin(lip*5.23))
 colors.push(tint.r,tint.g,tint.b)
 return v
 }
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)base.push(depth(1+i*step,1+j*step))
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
 const a=j*(nx+1)+i,b=a+nx+1
 if(!(base[a]||base[b]||base[a+1]||base[b+1]))continue
 const p=vertex(a),q=vertex(a+1),r=vertex(b),s=vertex(b+1)
 index.push(p,r,q,q,r,s)
 }
 const coords=new T.Float32BufferAttribute(pos,3),tints=new T.Float32BufferAttribute(colors,3)
 geo.setIndex(index);geo.setAttribute('position',coords);geo.setAttribute('color',tints);geo.computeVertexNormals()
 const sheet=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.93}))
 sheet.receiveShadow=true;sheet.castShadow=true;scene.add(sheet)

 // 脚印直接压低雪面顶点，鞋底与脚跟留下两个槽。重复经过同处不会挖穿积雪。
 const heel=new T.Color(0x335e9a),rim=new T.Color(0xeaf6ff)
 const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xe4f6ff}),96)
 dust.frustumCulled=false;dust.count=0;scene.add(dust)
 const tmp=new T.Object3D(),particles=[]
 game.onSnowStep=(x,z,yaw,time)=>{
 const h=depth(x,z)
 if(h<.045)return
 const cs=Math.cos(yaw),sn=Math.sin(yaw),cx=Math.round((x-1)/step),cz=Math.round((z-1)/step)
 for(let j=Math.max(0,cz-7);j<=Math.min(nz,cz+7);j++)for(let i=Math.max(0,cx-7);i<=Math.min(nx,cx+7);i++){
 const k=j*(nx+1)+i,u=grid[k]
 if(u<0||base[k]<.04)continue
 const dx=1+i*step-x,dz=1+j*step-z
 const a=dx*cs-dz*sn,b=dx*sn+dz*cs
 const radius=Math.min(Math.hypot(a/.176,(b-.09)/.17),Math.hypot(a/.145,(b+.146)/.105))
 if(radius>1.34)continue
 const press=T.MathUtils.clamp((1.22-radius)*2.35,0,1)
 const cut=Math.min(.124,base[k]*.7)*press
 const level=pos[u*3+1]-2*cut
 if(level>=coords.getY(u))continue
 coords.setY(u,level)
 tint.copy(rim).lerp(heel,press*(.85+.12*Math.sin(b*46)))
 tints.setXYZ(u,tint.r,tint.g,tint.b)
 }
 coords.needsUpdate=tints.needsUpdate=true
 for(let j=0;j<19;j++){
 const phi=j*2.4+x,side=.5+.99*Math.abs(Math.cos(j*13.2))
 particles.push({x,z,h,time,vx:Math.cos(phi)*side-.25*sn,vz:Math.sin(phi)*side-.25*cs,vy:1.54+.98*Math.sin(j*2),size:.045+.066*(j%4)/3})
 }
 }
 const animate=(time,dt)=>{
 wind+=dt;snowfall(wind)
 let n=0
 for(let i=particles.length-1;i>=0;i--){
 const q=particles[i],t=time-q.time,y=q.h+.015+q.vy*t-5.3*t*t
 if(t>.51||y<q.h-.025||n>=96){particles.splice(i,1);continue}
 tmp.position.set((q.x+q.vx*t)*2,y*2,(q.z+q.vz*t)*2)
 tmp.scale.setScalar(q.size*(1-t/.52)*2)
 tmp.updateMatrix();dust.setMatrixAt(n++,tmp.matrix)
 }
 dust.count=n
 if(n)dust.instanceMatrix.needsUpdate=true
 }
 animate.ground=(x,z)=>displayDepth[Math.round((z-1)/step)*(nx+1)+Math.round((x-1)/step)]||0
 return animate
}
