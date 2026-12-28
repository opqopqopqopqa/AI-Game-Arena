import {T,B,C,S,group} from './art.js'

// All rink coordinates below use the same half-metre units as the scene.
const tau=Math.PI*2
function freeze(w,d){
 let seed=20261223
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const canvas=document.createElement('canvas')
 const size=2048
 canvas.width=size;canvas.height=Math.round(d/w*size)
 const c=canvas.getContext('2d')
 c.scale(size/w,size/w)
 const texture=src=>{
 const map=new T.CanvasTexture(src)
 map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
 return map
 }
 const fill=(color)=>{c.fillStyle=color;c.fillRect(0,0,w,d)}
 const wash=(x,y,r,hue)=>{
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,hue);g.addColorStop(1,hue.slice(0,7)+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function path(pts,col,pen=0){
 c.beginPath()
 for(const [x,y] of pts)c.lineTo(x,y)
 if(!pen){c.closePath();c.fillStyle=col;c.fill()}
 else{c.strokeStyle=col;c.lineWidth=pen;c.stroke()}
 }
 function round(x,y,r,col,t=0){
 c.beginPath();c.arc(x,y,r,0,tau)
 if(t){c.lineWidth=t;c.strokeStyle=col;c.stroke()}
 else {c.fillStyle=col;c.fill()}
 }
 const g=c.createLinearGradient(0,0,w*.53,d)
 for(const [i,v] of ['#265092','#3387cc','#4fc5e2','#2989cb','#2d64b1'].entries())g.addColorStop(i*.25,v)
 fill(g)
 for(const [x,z,r,hue] of [[3,5,9,'#29e7ecab'],[14,9,10,'#215dadad'],[19,10,6,'#3ae2ecae'],[0,22,8,'#74f8f9b1'],[13,18,7,'#2d65b6ab'],[21,22,7,'#57e7f5c9']])wash(x,z,r,hue)
 // Layers of interrupted facets are under the worn surface.
 for(let j=0;j<280;j++){
 const x=rand()*w,y=rand()*d,r=.32+rand()*4.5
 path([[x,y],[x+r,y-.58*r],[x+r*(.38+rand()),y-.33*r],[x+r*.12,y+.09*r]],j%2?'#97fdff0a':'#16349409')
 }
 for(let i=0;i<185;i++)wash(rand()*w,rand()*d,.5+rand()*3.1,i%3?'#85fbff19':'#3461aa18')
 // A six-armed hoarfrost motif inlaid under the central circle.
 function flower(x,y,r,m){
 c.save();c.translate(x,y);c.scale(r,r)
 for(let i=0;i<6;i++){
 c.rotate(tau/6)
 path([[0,0],[0,.93]],m,.021)
 path([[0,.759],[.054,.856],[0,1],[-.054,.856]],m)
 for(const s of [-1,1]){
 for(const j of [0,1])path([[0,.45+j*.167],[.15*s,.616+j*.151]],m,.028)
 path([[.018*s,.063],[.157*s,.29],[.012*s,.443]],m,.014)
 }
 path([[.214,.37],[.315,.385],[.329,.568],[.181,.444]],m)
 }
 c.restore()
 }
 const x=w*.5,y=d*.5
 wash(x,y,7,'#114a987d')
 for(const [r,t] of [[5.91,.045],[5.64,.016],[4.97,.023],[2.71,.016],[1.96,.03]])round(x,y,r,'#b9fcff9e',t)
 c.save();c.translate(x,y)
 for(let i=0;i<60;i++){
 c.rotate(tau/60)
 const r=i%5?.074:.144,h=i%5?.15:.44
 path([[0,5.88],[r,5.735],[0,5.735-h],[-r,5.735]],i%5?'#baf9ff9a':'#dcffffea')
 }
 c.restore()
 flower(x,y,5.12,'#c8ffffa1')
 for(const a of [2.12,w-2.12])for(const b of [2.22,d-2.22])flower(a,b,1.33,'#c6f8ffa0')
 // Fractures approach from the cold perimeter. Only a few hairlines extend inward.
 function crack(x,y,a,len,r,level){
 const pts=[[x,y]]
 let heading=a
 for(let i=0;i<7;i++){
 heading+=(rand()-.5)*1.05
 const l=len*(.058+rand()*.173)
 x+=l*Math.cos(heading);y+=l*Math.sin(heading)
 pts.push([x,y])
 if(level&&i%3===1)crack(x,y,heading+(rand()>.5?1:-1)*(.4+rand()),len*.36,r*.57,level-1)
 }
 path(pts,'#305fa32a',r*3.5)
 c.save();c.translate(.018,.023);path(pts,'#cbfbffb3',r);c.restore()
 }
 for(let s=0;s<4;s++){
 c.save()
 c.translate([0,w,w,0][s],[0,0,d,d][s]);c.rotate(s*tau/4)
 const L=s%2?d:w
 const border=c.createLinearGradient(0,0,0,1.9)
 for(const [u,col] of [[0,'#edffff'],[.06,'#c5f9ff'],[.2,'#62dcf6b0'],[.5,'#1871b14a'],[1,'#1369c400']])border.addColorStop(u,col)
 c.fillStyle=border;c.fillRect(0,0,L,2)
 for(let i=0;i<380;i++){
 const x=rand()*L,r=.02+rand()**4*.64,h=.04+rand()**3*.65
 path([[x-r,-.01],[x+r*.3,h],[x+r,0]],'#dfffff59')
 }
 for(let i=0;i<18;i++)crack(rand()*L,0,.65+rand()*1.9,.37+rand()**2*3.97,.009+rand()*.022,2)
 for(let i=0;i<900;i++){
 const z=rand()**5*1.1
 round(rand()*L,z,.004+rand()*.034,'#edffffaa')
 }
 c.restore()
 }
 // Pockets of air at different depths.
 for(let i=0;i<67;i++){
 let x=rand()*w,y=rand()*d
 for(let j=0;j<11;j++){
 const r=(.017+rand()**4*.097)*(1-j*.056)
 x+=(rand()-.5)*.47;y+=(rand()-.5)*.44
 round(x+.024,y+.04,r,'#14368c54')
 round(x,y,r,'#91edffaa');round(x,y,r,'#d4ffffbb',.012)
 round(x-.32*r,y-.38*r,.27*r,'#fcffff')
 }
 }
 for(let i=0;i<4200;i++)round(rand()*w,rand()*d,.003+rand()**3*.019,'#ecffff9a')
 // Curved skate cuts, grouped as pairs.
 for(let i=0;i<137;i++){
 const x=rand()*w,y=rand()*d,r=2.2+rand()*14.8,a=tau*rand(),arc=.061+rand()*.98
 for(let j=0;j<2;j++){
 c.beginPath();c.arc(x,y,r+j*.065,a,a+arc)
 c.strokeStyle=j?'#ccf6ff2b':'#ffffff54';c.lineWidth=j?.009:.015;c.stroke()
 }
 }
 const base=texture(canvas)
 // Low-frequency variations create parallax and a subtle uneven mirror.
 const noise=document.createElement('canvas')
 noise.width=noise.height=256
 const ctx=noise.getContext('2d'),data=ctx.createImageData(256,256)
 for(let i=0;i<data.data.length;i+=4){
 data.data[i]=rand()*255;data.data[i+1]=rand()*255
 data.data[i+2]=rand()**7*255;data.data[i+3]=255
 }
 ctx.putImageData(data,0,0)
 const bump=new T.CanvasTexture(noise)
 bump.wrapS=bump.wrapT=T.RepeatWrapping
 return {base,bump}
}

// Render only reflectors on layer 7. The offscreen view never includes the ice,
// snow particles, UI or floor, and cannot trigger a recursive reflection.
const layer=7
export function mirrored(node){
 node.traverse(n=>{if(n.isMesh||n.isLight)n.layers.enable(layer)})
}
export function sheet(parent,area){
 const {base,bump}=freeze(area.w,area.d)
 const tracks=scratches(parent,area)
 const mirror=new T.WebGLRenderTarget(768,480,{depthBuffer:true})
 const ortho=new T.OrthographicCamera(),perspective=new T.PerspectiveCamera(),at=new T.Vector3()
 const m=new T.MeshStandardMaterial({map:base,roughness:.48,metalness:.035})
 const ice=new T.Mesh(new T.PlaneGeometry(area.w,area.d),m)
 ice.rotation.x=-Math.PI/2
 ice.position.set(area.x,.015,area.z)
 ice.receiveShadow=true
 parent.add(ice)
 const uniforms={
 frost:{value:bump},mirrorMap:{value:mirror.texture},iceTime:{value:0},
 mirrorVP:{value:new T.Matrix4()},iceAngle:{value:new T.Vector3()}
 }
 m.onBeforeCompile=s=>{
 Object.assign(s.uniforms,uniforms)
 s.vertexShader='uniform mat4 mirrorVP; varying vec4 frozenPos;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nfrozenPos=mirrorVP*modelMatrix*vec4(transformed,1.0);')
 s.fragmentShader='uniform sampler2D frost,mirrorMap; uniform float iceTime; uniform vec3 iceAngle; varying vec4 frozenPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 st = vMapUv;
 vec2 v = vec2(iceAngle.x,-iceAngle.z);
 float grazing = 1.0-abs(iceAngle.y);
 vec2 texel = texture2D(frost,st*.095).rg-.5;
 vec3 grain = texture2D(frost,st*1.92).rgb;
 float phase = dot(st+v*.59,vec2(.79,-.53))+.007*texel.x;
 float sheen = exp(-pow(abs(phase-.02)*9.0,2.0))*.14+exp(-pow(abs(phase-.39)*15.0,2.0))*.19+exp(-pow(abs(phase+.26)*21.0,2.0))*.11;
 float glint = smoothstep(.58,1.,grain.b)*pow(.5+.5*sin(iceTime*2.4+23.*texel.y+71.*st.x),8.);
 vec2 screen = .5+.5*frozenPos.xy/frozenPos.w;
 screen+=.003*texel+.00081*(grain.rg-.5);
 vec2 stepUv=vec2(.0012,.0022);
 vec4 reflection=texture2D(mirrorMap,screen)*.5;
 reflection+=.125*(texture2D(mirrorMap,screen+stepUv)+texture2D(mirrorMap,screen-stepUv)+texture2D(mirrorMap,screen+vec2(-stepUv.x,stepUv.y))+texture2D(mirrorMap,screen+vec2(stepUv.x,-stepUv.y)));
 float strength=.32+.42*grazing;
 outgoingLight=outgoingLight*(1.0-reflection.a*strength)+reflection.rgb*strength*vec3(.75,.94,1.);
 outgoingLight+=vec3(.52,.87,1.)*(.009+sheen+glint*.94)*(.72+.45*grain.g);
 #include <opaque_fragment>
 `)
 }
 let previous='',lastDraw=-Infinity
 const clear=new T.Color()
 function update(r,scene,camera,time,run){
 tracks(run)
 camera.updateMatrixWorld()
 uniforms.iceTime.value=time
 const dir=camera.getWorldDirection(uniforms.iceAngle.value).negate()
 const pose=camera.matrixWorld.elements.join()+camera.projectionMatrix.elements.join()
 // Refresh on every camera change and while something can be seen moving.
 const nearby=run.ps.some(p=>{const v=p.b.translation();return v.x>5.9&&v.x<19.1&&v.z>1&&v.z<15})
 const speed=v=>Math.hypot(v.x,v.y,v.z)
 const moving=nearby||run.items.some(o=>o.state==='floor'&&speed(o.b.linvel())>.015)
 const back=camera.isPerspectiveCamera?perspective:ortho
 const ratio=camera.isPerspectiveCamera?camera.aspect:camera.right/camera.top
 const h=Math.min(740,Math.round(864/ratio))
 if(mirror.height!==h)mirror.setSize(864,h)
 if(previous===pose&&time-lastDraw<(moving?1/48:.24))return
 previous=pose;lastDraw=time
 back.copy(camera,false)
 back.layers.set(layer)
 back.position.y=ice.position.y*2-camera.position.y
 at.set(-dir.x,dir.y,-dir.z).add(back.position)
 back.up.set(0,-1,0);back.lookAt(at);back.updateMatrixWorld()
 uniforms.mirrorVP.value.multiplyMatrices(back.projectionMatrix,back.matrixWorldInverse)
 const target=r.getRenderTarget(),alpha=r.getClearAlpha(),enabled=r.shadowMap.enabled
 r.getClearColor(clear)
 r.shadowMap.enabled=false;r.setClearColor(0x000000,0);r.setRenderTarget(mirror)
 r.render(scene,back)
 r.setRenderTarget(target);r.setClearColor(clear,alpha);r.shadowMap.enabled=enabled
 }
 parent.userData.ice={update,dispose(){mirror.dispose();bump.dispose()}}
}

// Non-movable ice posts only. All facets fit the original square collider.
export function crystalPost(p,w,d,h){
 const faceted=(y0,y1,r0,r1,col,turn=0)=>{
 const base=new T.Color(col)
 const g=new T.CylinderGeometry(r1,r0,y1-y0,8,1,false,turn).toNonIndexed()
 g.computeVertexNormals()
 const shades=[],n=g.attributes.position.count
 for(let i=0;i<n;i++){
 const k=Math.floor(i/6)
 const light=base.clone().lerp(new T.Color(0xe6ffff),[.08,.44,.12,.63,.22,.32,.03,.61][k%8])
 shades.push(light.r,light.g,light.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 const piece=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.16,flatShading:true}))
 piece.position.y=(y0+y1)*.5;piece.castShadow=piece.receiveShadow=true;p.add(piece)
 }
 const r=Math.min(w,d)*.495
 for(const [a,b,m,n,color] of [[0,.065,1,1,0x1a4b80],[.065,.09,1,.9,0xf2aa44],[.09,.15,.9,.81,0x2a84c7],[.15,.32,.81,.93,0x189de1],[.32,.765,.93,.83,0x3186de],[.765,.813,.89,.95,0x82f6ff],[.813,.845,.95,.95,0x164d89],[.845,.862,.96,.96,0xffb037],[.862,.94,.93,.77,0x40caff],[.94,1,.77,.31,0xc1fcff]]){
 faceted(a*h,b*h,m*r,n*r,color,Math.PI/8)
 }
 const sheath=C(p,0,.469*h,0,r*.955,.60*h,0x97f8ff,r*.966,8,.19)
 sheath.rotation.y=Math.PI/8
 for(let k=0;k<8;k++){
 const a=(k+.5)*tau/8
 const stripe=B(p,.885*r*Math.cos(a),.493*h,.885*r*Math.sin(a),.026,h*.51,.026,0xf4ffff,0,.8)
 stripe.rotation.y=-a
 }
}

// Slim frozen masonry fits against the original solid wall segments. Openings
// are left to the existing window and door code, including breakable panes.
export function blueWall(g,w,h){
 B(g,0,h*.5,0,w,h,.182,0x3375b7)
 const rows=h>2?4:2,N=Math.max(1,Math.round(w/1.68)),W=w/N,H=(h-.26)/rows
 for(let j=0;j<rows;j++){
 const offset=j%2*.5
 for(let i=0;i<N+offset;i++){
 const a=Math.max(0,i-offset)*W-w/2,b=Math.min(N,i+1-offset)*W-w/2
 const x=(a+b)/2,y=.12+(j+.5)*H
 const k=(i*3+j*2)%5
 B(g,x,y,0,b-a-.022,H-.023,.221,[0x69b2ea,0x75d4f8,0x6dbcef,0x5da4dc,0x98dafa][k])
 B(g,x,y+H*.427,0,b-a-.048,.046,.232,0xb9f4ff)
 if(b-a>.84&&k!==0){
 B(g,x-.11,y,0,.08,H*.68,.23,0xb4eaff).rotation.z=-.58
 B(g,x+.045,y-.06,0,.031,H*.48,.23,0xe1ffff).rotation.z=-.58
 }
 }
 }
 B(g,0,h-.093,0,w,.167,.28,0x25759c)
 B(g,0,h-.151,0,w,.042,.31,0x76efff)
 B(g,0,.11,0,w,.214,.267,0x265689)
 if(w>1.3){
 for(let i=0;i<w*1.59;i++){
 const f=(Math.sin(157*i+w*7)+1)/2
 if(f<.31)continue
 const x=-w*.5+.23+i*.577
 const len=h*.208*(.46+f)
 if(x>w*.5-.14)continue
 for(const s of [-1,1]){
 C(g,x,h-.067-len*.5,s*.132,.116,len,i%2?0xc4fcff:0xe7fcff,.009,5)
 }
 }
 }
}

// Grounded players leave two short, fading skate lines. Sampling the final
// physics pose keeps these visual traces out of collision and movement code.
function scratches(parent,box){
 const count=320,coords=new T.BufferAttribute(new Float32Array(count*18),3)
 const alpha=new T.BufferAttribute(new Float32Array(count*6),1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',coords);g.setAttribute('fade',alpha)
 const m=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:'attribute float fade;varying float a;void main(){a=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying float a;void main(){gl_FragColor=vec4(.79,.97,1.,a);}'
 })
 const lines=new T.Mesh(g,m);lines.frustumCulled=false;lines.renderOrder=2;parent.add(lines)
 const prev=[],memory=[]
 let cursor=0,last=-1
 return game=>{
 const t=game.time
 if(t===last)return
 last=t
 for(const p of game.ps){
 const a=p.b.translation(),v=p.b.linvel(),speed=Math.hypot(v.x,v.z)
 const x=a.x*2,z=a.z*2
 const rim=Math.min(x-box.x+box.w*.5,box.x+box.w*.5-x,z-box.z+box.d*.5,box.z+box.d*.5-z)
 if(!p.grounded||rim<.3||speed<(p.downTicks?.5:1.45)){prev[p.i]=null;continue}
 const old=prev[p.i],dx=v.z/speed,dz=-v.x/speed
 if(old&&Math.hypot(old.x-x,old.z-z)<.06)continue
 prev[p.i]={x,z,dx,dz}
 if(!old||Math.hypot(old.x-x,old.z-z)>2||old.dx*dx+old.dz*dz<.58)continue
 for(const s of [-1,1]){
 const k=cursor++%count
 memory[k]={t,strength:p.downTicks?Math.min(.63,speed*.24):Math.min(.77,speed*.16)}
 let i=k*6
 for(const [q,r] of [[old,-1],[old,1],[prev[p.i],1],[old,-1],[prev[p.i],1],[prev[p.i],-1]]){
 const d=p.downTicks?s*.282+r*.087:s*.192+r*.024
 coords.setXYZ(i++,q.x+d*q.dx,.036,q.z+d*q.dz)
 }
 coords.needsUpdate=true
 }
 }
 for(let k=0;k<memory.length;k++){
 const a=memory[k],f=Math.max(0,1-(t-a.t)/1.24)
 alpha.array.fill(f*f*a.strength,k*6,k*6+6)
 }
 alpha.needsUpdate=true
 }
}
