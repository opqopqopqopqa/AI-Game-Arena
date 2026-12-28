import {T,group,B,C,S,ring,batch} from './art.js'
const ink=0x173a4b,blue=0x226378,copper=0x267e80,green=0x379790,brass=0xe5ac51,gold=0xffda79,cream=0xfff1ce,bone=0xfffbeb,sand=0xe5c88e
const pi=Math.PI
function bar(g,a,b,r,c){
 const A=new T.Vector3(...a),Bv=new T.Vector3(...b),d=Bv.sub(A)
 const o=C(g,...A.addScaledVector(d,.5).toArray(),r,Math.round(d.length()*1000)/1000+.012,c,r,8)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
}
function face(g,points,color){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setIndex(points.length===4?[0,1,2,0,2,3]:[0,1,2])
 geo.computeVertexNormals()
 const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide}))
 m.castShadow=m.receiveShadow=true;g.add(m)
}
function eaves(g,x,z,w,d,h){
 for(const [off,H,m,c] of [[-.42,.32,.23,sand],[-.28,.21,.47,cream],[-.15,.12,.57,brass],[0,.21,.78,ink],[.15,.13,.93,bone],[.245,.1,.75,brass],[.32,.14,.57,blue]]){
  B(g,x,h+off,z,w+m,H,d+m,c)
 }
}
// Six hipped lanterns. The seams terminate on the hips instead of crossing the roof.
function skylight(p,x,z,w,d,base){
 const g=group(p,x,base,z),run=2.93,rise=1.63
 B(g,0,.05,0,w,.15,d,ink)
 for(let j=0;j<4;j++){
  const a=group(g);a.rotation.y=j*pi/2
  const W=(j%2?d:w)/2,D=(j%2?w:d)/2
  face(a,[[-W,.12,D],[W,.12,D],[W-run,rise,D-run],[-W+run,rise,D-run]],j%2?copper:0x278589)
  for(let k=-Math.floor(W/.69);k<=Math.floor(W/.69);k++){
   const u=k*.69,t=Math.min(1,(W-Math.abs(u))/run)
   if(t>.04)bar(a,[u,.14,D],[u,.14+(rise-.12)*t,D-run*t],.037,0x58b2ac)
  }
  bar(a,[-W,.17,D],[-W+run,rise+.06,D-run],.073,brass)
  B(a,0,.15,D,W*2,.1,.11,0x6ec5b7)
 }
 const X=w-2*run,Z=d-2*run
 for(const [y,margin,ht,c] of [[rise,.28,.18,ink],[rise+.14,.14,.14,brass],[rise+.36,0,.39,blue],[rise+.57,.15,.11,cream]]){
  B(g,0,y,0,X+margin,ht,Z+margin,c)
 }
 for(let i=-2;i<=2;i++)for(const s of [-1,1]){
  B(g,X*i/5,rise+.36,Z*s/2,X*.156,.25,.04,0x8bdee0)
  B(g,X*s/2,rise+.36,Z*i/5,.04,.25,Z*.156,0x8bdee0)
 }
 for(const s of [-1,1]){
  const slope=Math.atan2(.96,X/2)
  const half=group(g,s*X/4,rise+1.10,0);half.rotation.z=-s*slope
  const span=Math.hypot(.96,X/2)
  B(half,0,0,0,span,.083,Z,0x72c9d8,0,1,.18)
  for(let i=0;i<=6;i++)B(half,0,.058,(i/6-.5)*Z,span+.04,.075,.088,ink)
  B(half,span*.08,.056,0,.066,.064,Z,0x367e93)
  B(half,s*span*.5,.055,0,.115,.116,Z,brass)
  for(const t of [-1,1])B(half,-.75,.047,t*Z*.242,.145,.022,Z*.092,0xc3f4ed)
  face(g,[[-X/2,rise+.6,s*Z/2],[X/2,rise+.6,s*Z/2],[0,rise+1.58,s*Z/2]],blue)
 }
 bar(g,[0,rise+1.62,-Z/2-.12],[0,rise+1.62,Z/2+.12],.109,gold)
}
function dome(p){
 const g=group(p,30,7.4,22.4)
 for(const [h,r,d,c] of [[.06,6.54,.26,ink],[.25,6.38,.18,brass],[.78,6.11,1.07,cream],[1.33,6.28,.23,ink],[1.51,6.21,.16,gold]]){
  C(g,0,h,0,r,d,c,r,48)
 }
 const rad=6.04,height=5.46,N=24
 const pos=(i,k)=>[Math.sin(i*pi*2/N)*rad*Math.cos(k*pi/16),1.56+height*Math.sin(k*pi/16),Math.cos(i*pi*2/N)*rad*Math.cos(k*pi/16)]
 // Coloured glass panels and a gilded radial frame.
 const verts=[],tints=[]
 function tri(a,b,c,col){
  const tint=new T.Color(col)
  for(const v of [a,b,c]){verts.push(...v);tints.push(tint.r,tint.g,tint.b)}
 }
 for(let i=0;i<N;i++){
  const column=group(g);column.rotation.y=i*2*pi/N
  B(column,0,.792,6.08,1.17,.78,.107,blue)
  B(column,0,.822,6.15,.10,.8,.09,brass)
  C(column,-.79,.82,6.07,.107,.97,bone,.122,10)
  for(let k=0;k<8;k++){
   const a=pos(i,k),b=pos(i+1,k),c=pos(i+1,k+1),d=pos(i,k+1)
   const col=[0x1e8095,0x2696a6,0x39b3bf,0x58c6cd,0x69d4d5,0x90e5db,0x8ce9e1,0x93e6db][k]
   tri(a,b,c,col);tri(a,c,d,(i+k)%5===2?0x8ce4db:col)
   bar(g,a,d,i%3?.044:.082,i%3?ink:gold)
   if(k)bar(g,a,b,k===4?.062:.035,k===4?brass:blue)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 geo.computeVertexNormals()
 const skin=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.24,metalness:.12}))
 skin.castShadow=skin.receiveShadow=true;g.add(skin)
 for(const [y,r,h,c] of [[7,1.17,.22,ink],[7.17,1.1,.19,brass],[7.52,.75,.59,blue],[7.9,.94,.2,gold]])C(g,0,y,0,r,h,c)
 for(let i=0;i<8;i++)C(g,.745*Math.sin(pi*i/4),7.55,.745*Math.cos(pi*i/4),.065,.72,cream)
 C(g,0,8.26,0,.18,.62,copper,.92)
 C(g,0,9.05,0,.066,1.9,gold)
 for(const [i,r] of [1,.85,.65].entries()){
  const band=ring(g,0,9.33,0,r,.057,gold);band.rotation.set(i*.66,.34+i*.6,i*.46)
 }
 S(g,0,9.33,0,.35,.35,.35,brass)
 S(g,0,10.37,0,.135,.135,.135,gold)
}

function column(g,x,z,h=6.64){
 for(const [y,w,d,c] of [[.19,.99,.39,ink],[.48,.86,.19,sand],[.63,.78,.12,brass],[h-.56,.76,.16,brass],[h-.33,.94,.32,cream],[h-.08,1.04,.16,sand]]){
  B(g,x,y,z,w,d,w,c,.045)
 }
 C(g,x,h/2+.01,z,.314,h-1.13,bone,.372,16)
 for(let i=0;i<8;i++){
  const a=i*pi/4
  C(g,x+.33*Math.sin(a),h/2,z+.33*Math.cos(a),.033,h-1.46,sand)
 }
}
function banner(g,x,z,c){
 B(g,x,4.21,z,1.76,3.91,.116,c)
 for(const s of [-1,1])B(g,x+s*.773,4.21,z+.066,.044,3.91,.05,gold)
 for(let j=0;j<4;j++)B(g,x,4.43,z+.08,.11,.99,.041,cream).rotation.z=j*pi/4
 B(g,x,2.67,z+.077,1.56,.074,.053,gold)
 B(g,x,6.21,z,2.13,.147,.24,brass)
}
function facade(g){
 // Central portico follows the six-unit opening. Pillars stay beyond the clear span.
 const a=group(g,30,0,29.57)
 for(const s of [-1,1]){
  for(const x of [3.67,5.98,8.29,11.17,13.47])column(a,x*s,0)
  for(const x of [4.81,7.13,9.74,12.31]){
   B(a,x*s,3.91,-.441,1.55,3.82,.157,blue)
   B(a,x*s,3.91,-.347,1.33,3.54,.06,0x4693a0)
   B(a,x*s,3.91,-.294,.068,3.55,.06,cream)
  }
 }
 for(const [y,w,h,c] of [[6.64,19,.22,brass],[7.23,18.61,1.05,ink],[7.84,19.3,.19,gold],[8.02,19.58,.22,bone]])B(a,0,y,0,w,h,2.29,c)
 face(a,[[-9.66,8.1,1.03],[9.66,8.1,1.03],[0,10.82,1.03]],cream)
 face(a,[[-7.71,8.31,1.045],[7.71,8.31,1.045],[0,10.46,1.045]],0x236577)
 for(const s of [-1,1]){
  B(a,s*4.89,9.46,-.39,10.29,.36,3.35,copper).rotation.z=-s*.27
  B(a,s*4.89,9.43,1.31,10.33,.184,.166,gold).rotation.z=-s*.27
  for(let j=0;j<4;j++)B(a,s*(1.65+j*.99),8.81-j*.057,1.112,.62,.55-.116*j,.096,brass).rotation.z=s*.28
 }
 for(let i=0;i<4;i++)B(a,0,9.32,1.163,.196,i%2?1.52:2.14,.104,gold).rotation.z=i*pi/4
 S(a,0,9.32,1.26,.31,.31,.12,cream)
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=100
 const c=canvas.getContext('2d');c.fillStyle='#ffdf94';c.textAlign='center';c.textBaseline='middle'
 c.font='bold 83px Microsoft YaHei, sans-serif';c.fillText('奇   物   博   物   馆',512,52)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const nameplate=new T.Mesh(new T.PlaneGeometry(10.22,1),new T.MeshBasicMaterial({map:tex,transparent:true}))
 nameplate.position.set(0,7.24,1.16);a.add(nameplate)
 for(const x of [9.5,50.5]){
  for(const s of [-1,1]){
   for(const dx of [2.96,6.02])column(g,x+s*dx,43.18)
   banner(g,x+s*4.47,43.27,x<30?0x227684:0xa24654)
  }
  B(g,x,3.37,43.065,4.96,4.66,.17,ink)
  for(let i=-2;i<=2;i++){
   B(g,x+.967*i,3.42,43.182,.841,4.33,.115,0x4190a1)
   B(g,x+.967*i,4.74,43.259,.739,.16,.049,0xa9dcd4).rotation.z=-.38
  }
  B(g,x,1.16,43.17,5.08,.19,.32,brass)
  B(g,x,4.26,43.27,4.97,.13,.14,cream)
  B(g,x,5.75,43.13,5.17,.26,.52,sand)
 }
 for(const [x,sign] of [[3,-1],[57,1]]){
  const side=group(g,x,0,29);side.rotation.y=sign*pi/2
  for(let j=-3;j<=3;j++){
   B(side,j*4,3.82,.15,.55,5.71,.39,sand)
   B(side,j*4,3.82,.32,.36,5.71,.13,bone)
  }
  for(let j=-3;j<3;j++){
   const mid=j*4+2
   B(side,mid,4.15,.12,2.79,3.61,.17,sand)
   B(side,mid,4.15,.223,2.51,3.32,.134,blue)
   for(const s of [-1,1])B(side,mid+s*.573,4.15,.31,.984,3.04,.086,0x468d99)
   B(side,mid,4.86,.388,2.55,.095,.085,gold)
  }
 }
}
export function museumRoof(root){
 const g=group(root);root.userData.roof=g
 eaves(g,30,16,28,26,7)
 for(const x of [9.5,50.5]){
  eaves(g,x,29,13,28,7)
  for(const z of [22,36])skylight(g,x,z,13,13.93,7.34)
 }
 for(const x of [23,37])skylight(g,x,9.49,13.91,13,7.34)
 B(g,30,7.37,22.5,27.9,.13,13.05,green)
 for(let x=16.4;x<44;x+=.67)B(g,x,7.446,22.46,.05,.056,12.95,0x63bcb0)
 dome(g);facade(g);batch(g)
}
