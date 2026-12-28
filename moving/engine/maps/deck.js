import {T} from './art.js'
// A thin, flush surface above the original stone slab. No physical thickness.
export function deck(g,c,r,floor){
 const d=document.createElement('canvas'),N=1024
 d.width=d.height=N
 const a=d.getContext('2d')
 const colors=[
  ['#a7b5ba','#b0bfc1','#a8b7ba','#acb9be'],
  ['#d69d64','#dea96f','#e3ac71','#dca06a'],
  ['#c88455','#cf8c5b','#d69660','#d69058'],
  ['#e8d19d','#e9d9ae','#ebd4a3','#f1dbab']
 ][floor]
 let seed=317+floor
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const wood=floor===1||floor===2
 const h=wood?48:99,w=wood?270:152
 a.fillStyle=wood?'#b8794b':'#9ca69e';a.fillRect(0,0,N,N)
 if(floor===2){a.translate(1024,0);a.rotate(Math.PI/2)}
 for(let j=0;j*h<N;j++)for(let x=-((j%3)*w/3);x<N;x+=w){
  let y=j*h
  a.fillStyle=colors[Math.floor(rand()*4)]
  a.fillRect(x+1,y+1,w-1,h-1)
  a.fillStyle='#ffffff36';a.fillRect(x+1,y+1,w-1,1.6)
  if(wood)for(let s=0;s<11;s++){
   a.fillStyle=rand()>.5?'#8b451513':'#ffebbd20'
   a.fillRect(x+rand()*w*.53+2,y+rand()*(h-6)+3,rand()*w*.45+2,1.4)
  }
 }
 a.setTransform(1,0,0,1,N/2,N/2)
 if(floor>0){
  const dark=floor===3?'#846443':'#865034',light='#ffe4a9'
  const disk=(r,col)=>{a.fillStyle=col;a.beginPath();a.arc(0,0,r,0,Math.PI*2);a.fill()}
  // Parquet compass, kept subdued to keep the cargo silhouettes legible
  a.globalAlpha=.57
  disk(119,dark);disk(115,light);disk(110,wood?'#b87949':'#cdab73')
  for(let j=0;j<8;j++){
   const radius=j%2?86:133
   for(const side of [-1,1]){
    a.fillStyle=side<0?dark:light
    a.beginPath();a.moveTo(0,0);a.lineTo(side*19,-28);a.lineTo(0,-radius);a.fill()
   }
   a.rotate(Math.PI/4)
  }
  disk(13,dark);disk(8,light)
 }
 // Painted floor details never change the 3D walkable surface.
 a.setTransform(1,0,0,1,512,512)
 a.globalAlpha=1
 if(wood){
  const w=floor===1?334:337,h=floor===1?276:342
  a.translate(floor===1?-222:192,floor===1?8:-127)
  const main=floor===1?'#266c73':'#a3493b',border='#f4cd86'
  a.fillStyle=main
  for(let x=6;x<w-6;x+=7)for(const k of [-1,1])a.fillRect(x-w/2,k*h/2-9,3,18)
  a.fillRect(-w/2,-h/2,w,h)
  a.strokeStyle=border
  for(const n of [6,21]){a.lineWidth=n===6?2:4;a.strokeRect(-w/2+n,-h/2+n,w-2*n,h-2*n)}
  a.fillStyle=border
  for(let j=0;j<4;j++){
   const d=j%2?h:w,v=j%2?w:h
   for(let x=-d/2+20;x<d/2-10;x+=17){
    a.save();a.translate(x,13-v/2);a.rotate(Math.PI/4);a.fillRect(-3,-3,6,6);a.restore()
   }
   a.rotate(Math.PI/2)
  }
  a.globalAlpha=.1
  for(let j=-h/2;j<h/2;j+=3)a.fillRect(-w/2,j,w,1)
 }else if(floor===0){
  a.strokeStyle='#fff3cc';a.lineWidth=5;a.globalAlpha=.8
  for(const x of [-1,1])for(const z of [-1,1]){
   a.beginPath();a.moveTo(114*x,95*z);a.lineTo(149*x,95*z);a.lineTo(149*x,61*z);a.stroke()
  }
  a.setLineDash([30,16]);a.strokeRect(-150,-312,292,133)
 }else{
  a.globalAlpha=.64
  for(const r of [142,156,306,311]){
   a.beginPath();a.arc(0,0,r,0,Math.PI*2);a.strokeStyle='#a86537';a.lineWidth=r===156?6:2;a.stroke()
  }
  for(let j=0;j<32;j++){a.rotate(Math.PI/16);a.fillStyle='#a86537';a.fillRect(-2,163,4,j%4?9:21)}
 }
 const tex=new T.CanvasTexture(d);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const m=new T.Mesh(new T.CircleGeometry(r-.018,80),new T.MeshStandardMaterial({map:tex,roughness:.81}))
 m.rotation.x=-Math.PI/2;m.position.set(c,.0215,c);m.receiveShadow=true;g.add(m)
}
