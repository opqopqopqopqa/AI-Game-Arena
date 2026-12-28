import {T,B,C,S,group,ring,mark} from './art.js'
const tau=Math.PI*2
const tones={cream:0xffedc9,brown:0x783d26,gold:0xefab48,ink:0x203d41,red:0xb64330,jade:0x277a70}
function seed(n=7362){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
const textures=new Map()
function tex(key,w,h,draw){
 if(textures.has(key))return textures.get(key)
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 const c=cv.getContext('2d')
 c.scale(w/1000,h/1000);draw(c,seed())
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.name=key
 textures.set(key,t);return t
}
function disk(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function line(c,x,y,u,v,w,col){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
function grain(c,r,n=24000,amp=10){
 for(let i=0;i<n;i++){
 c.fillStyle=r()<.55?'rgba(44,20,5,'+r()*amp/100+')':'rgba(255,255,241,'+r()*amp/100+')'
 c.fillRect(r()*1000,r()*1000,1+r()*3,1+r()*2)
 }
}
export function swatch(code){
 const wood=/oak|Elm|wood|Walnut/i.test(code)
 return tex(wood?'walnut grain':'cotton weave',512,512,(c,r)=>{
 c.fillStyle='#fffdf7';c.fillRect(0,0,1000,1000)
 if(wood){
 for(let i=0;i<320;i++){
 const y=r()*1000
 c.beginPath()
 for(let x=0;x<=1010;x+=10)c.lineTo(x,y+Math.cos(x*.006+y*.01)*5+Math.sin(x*.016+y*.004)*2)
 c.lineWidth=.8+r()*4;c.strokeStyle='rgba(87,34,7,'+r()*.16+')';c.stroke()
 }
 }else for(let i=0;i<1000;i+=7){line(c,0,i,1000,i,2,'#553a1a20');line(c,i,0,i,1000,2,'#1f321021')}
 grain(c,r,22000,22)
 })
}
function paint(key){
 return tex('Mountains '+key,1024,512,(c,r)=>{
 const pal=key===2?['#3b6485','#e6bc87','#b7a593','#648494','#456375','#1e434e']:key===3?['#abd3ce','#fff1ca','#becaa8','#6daba0','#316963','#173e41']:['#f1bb81','#ffedba','#df9765','#a56550','#466b66','#1e4146']
 const sky=c.createLinearGradient(0,0,0,760)
 sky.addColorStop(0,pal[0]);sky.addColorStop(1,pal[1]);c.fillStyle=sky;c.fillRect(0,0,1000,1000)
 disk(c,675,310,122,key===3?'#e95f37':'#fff4cc')
 for(let l=0;l<4;l++){
 c.beginPath();c.moveTo(0,1000)
 for(let x=0;x<1010;x+=5){
 const y=360+l*133+106*Math.sin(.008*x+2*l+1.7)+68*Math.cos(x*.018+.3*l)+21*Math.sin(x*.055+l)+r()*16
 c.lineTo(x,y)
 }
 c.lineTo(1000,1000);c.fillStyle=pal[l+2];c.fill()
 }
 c.fillStyle=pal[1];c.fillRect(0,795,1000,205)
 for(let j=0;j<170;j++){
 const x=r()*1000,z=795+r()*205
 line(c,x,z,x+r()*105,z,2+r()*6,pal[2+(j%4)]+'88')
 }
 for(let i=0;i<8;i++){
 const x=210+r()*273,y=119+r()*153,s=r()*14+9
 line(c,x-s,y-s*.59,x,y,5,pal[5]);line(c,x,y,x+s,y-s*.7,5,pal[5])
 }
 for(let i=0;i<6;i++){
 const x=[25,106,175,793,951,886][i],h=[413,531,683,705,496,612][i]
 line(c,x,h,x+13,900,11,pal[5])
 for(let j=0;j<8;j++){
 c.fillStyle=pal[5];c.beginPath();c.ellipse(x+(j%2?1:-1)*j*4,h+j*37,19+j*6,24,0,0,tau);c.fill()
 }
 }
 grain(c,r,19000,10)
 })
}
export function decal(g,texture,x,y,z,w,h,flat=true,unlit=false){
 const mat=unlit?new T.MeshBasicMaterial({map:texture}):new T.MeshStandardMaterial({map:texture,roughness:.86})
 const s=new T.Mesh(new T.PlaneGeometry(w,h),mat)
 s.position.set(x,y,z);if(flat)s.rotation.x=-Math.PI/2;s.receiveShadow=!unlit
 g.add(s);return s
}
export function pictureScreen(p,x,y,z,w,h,variant){return decal(p,paint(variant),x,y,z,w,h,false,true)}
function rugTex(mode){
 return tex('Rug '+mode,1024,1024,(c,r)=>{
 const [bg,mid,fg,gold,border]=[
 ['#b85238','#d7744b','#ffe0a0','#edae61','#81372c'],
 ['#34746d','#41847b','#f5d59a','#d7ad62','#20554e'],
 ['#39778c','#5796a1','#f7dfaf','#c5e1dd','#225268'],
 ['#deb372','#e9c78a','#fff0ce','#b76a43','#ad7344']
 ][mode]
 c.fillStyle=bg;c.fillRect(0,0,1000,1000)
 for(let j=0;j<11;j++)for(let i=0;i<11;i++){
 const x=i*92+40,y=j*92+40
 c.save();c.translate(x,y);c.rotate(Math.PI/4)
 c.strokeStyle=mid;c.lineWidth=2;c.strokeRect(-19,-19,38,38)
 c.fillStyle=mid;c.fillRect(-4,-4,8,8);c.restore()
 }
 for(const [k,v,col] of [[12,19,border],[31,5,fg],[57,33,border],[83,6,gold],[95,2,fg]]){
 c.lineWidth=v;c.strokeStyle=col;c.strokeRect(k,k,1000-2*k,1000-2*k)
 }
 for(let s=0;s<4;s++){
 c.save();c.translate(500,500);c.rotate(tau*s/4);c.translate(-500,-500)
 for(let i=67;i<962;i+=48){
 c.strokeStyle=gold;c.lineWidth=4;c.beginPath();c.moveTo(i,68);c.lineTo(i,46);c.lineTo(i+26,46);c.lineTo(i+26,62);c.lineTo(i+12,62);c.lineTo(i+12,55);c.stroke()
 }
 c.fillStyle=gold;c.fillRect(105,105,118,6);c.fillRect(105,105,6,118)
 for(const [x,y] of [[149,149],[181,126],[126,181]]){
 c.save();c.translate(x,y);c.rotate(.785);c.fillStyle=fg;c.fillRect(-10,-10,20,20);c.restore()
 }
 c.restore()
 }
 for(let i=0;i<8;i++){
 c.save();c.translate(500,500);c.rotate(tau*i/8)
 c.beginPath();c.moveTo(0,-231);c.quadraticCurveTo(107,-122,0,-46);c.quadraticCurveTo(-107,-122,0,-231)
 c.fillStyle=mid;c.fill();c.lineWidth=4;c.strokeStyle=gold;c.stroke()
 disk(c,0,-186,9,fg);c.restore()
 }
 disk(c,500,500,73,border);disk(c,500,500,65,gold);disk(c,500,500,52,mid)
 grain(c,r,38000,12)
 })
}
function rug(p,x,z,w,d,mode){
 const a=group(p,x,0,z)
 B(a,0,.016,0,w,.028,d,[0x7f3523,0x1b5046,0x2d4e64,0x9d5734][mode])
 decal(a,rugTex(mode),0,.033,0,w,d)
 for(const s of [-1,1])for(let i=1;i<w*12;i++)B(a,-w/2+i/12,.021,s*(d/2+.038),.04,.018,.116,tones.cream)
}
function flooring(type){
 return tex('Floor '+type,1024,1024,(c,r)=>{
 const plank=type==='elm'||type==='honey',wet=type==='wet'
 c.fillStyle=plank?'#9f603b':wet?'#609bab':'#b99d7b';c.fillRect(0,0,1000,1000)
 if(plank){
 const palette=type==='elm'?['#edc791','#e5b87e','#eac48b','#e8b983','#f0ca91']:['#d59861','#e6a76d','#dea16a','#e3ac74','#dda56f']
 for(let j=0;j<20;j++)for(let i=-1;i<5;i++){
 const x=i*250+(j%3)*83,y=j*50
 c.fillStyle=palette[Math.floor(r()*5)];c.fillRect(x+1,y+1,249,49)
 line(c,x+2,y+2,x+249,y+2,1,'#fff6e270')
 for(let k=0;k<17;k++){
 const a=x+8+r()*90,b=y+5+r()*40
 c.beginPath();c.moveTo(a,b);c.bezierCurveTo(a+35,b-5,a+69,b+4,a+92+r()*46,b)
 c.lineWidth=.5+r()*1.5;c.strokeStyle=r()<.6?'#7c3b171d':'#fff9cb22';c.stroke()
 }
 }
 }else{
 const n=wet?12:8,cell=1000/n
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const xx=x*cell,yy=y*cell
 c.fillStyle=(wet?['#80bfcb','#90d0d9','#83c9d7','#95d7dd']:['#f3deba','#f7e8c9','#efdcbf','#f5e6c6'])[Math.floor(r()*4)]
 c.fillRect(xx+1,yy+1,cell-1.5,cell-1.5)
 c.strokeStyle='#fff8df66';c.lineWidth=1.2;c.strokeRect(xx+3,yy+3,cell-6,cell-6)
 if(type==='hall'){
 c.save();c.translate(xx,yy);c.rotate(.785);c.fillStyle='#9b7052';c.fillRect(-6,-6,12,12);c.restore()
 }
 }
 }
 grain(c,r,36000,12)
 })
}
export function floors(p,f,upper){
 for(const r of f.objects.filter(o=>o.type==='room'&&!o.name.includes('小院'))){
 const type=r.friction===20?'wet':r.name.includes('厨房')?'kitchen':r.name.includes('玄关')?'hall':/书房|老人/.test(r.name)?'elm':'honey'
 const tile=(x,y,w,d)=>{
 const t=flooring(type).clone()
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/8,d/8);t.offset.set(x/8,-(y+d)/8);t.needsUpdate=true
 const a=decal(p,t,x+w/2,.009,y+d/2,w,d)
 a.material.roughness=type==='wet'?.16:.74
 }
 if(upper&&r.name.includes('过道')){
 tile(24,13,9,4);tile(24,17,5,5);tile(32,17,1,5);tile(24,22,9,2)
 }else tile(r.x,r.y,r.w,r.d)
 }
 if(upper){
 rug(p,18.74,6.6,7.47,4.87,2);rug(p,28.39,7.87,5.36,3.92,1)
 rug(p,26.41,17.24,2.27,6.83,3)
 }else{
 rug(p,9.46,16.36,7.11,6.44,0);rug(p,19,6.1,7.38,4.67,1)
 rug(p,8.45,6.48,4.35,4.92,3);rug(p,19,22.77,4.39,1.59,1)
 }
}
function blossom(id){
 return tex('Plum blossom '+id,512,512,(c,r)=>{
 const dark=id%2
 c.fillStyle=dark?'#2c655c':'#ffeabf';c.fillRect(0,0,1000,1000)
 disk(c,dark?350:654,291,177,dark?'#e79b51':'#e76244')
 if(id>1){c.translate(1000,0);c.scale(-1,1)}
 const ink=dark?'#4c3930':'#603a2a'
 function branch(x,y,a,length,k){
 const X=x+Math.sin(a)*length,Y=y-Math.cos(a)*length
 line(c,x,y,X,Y,6*k+2,ink)
 if(k>0){
 branch(X,Y,a+r()*.6-.25,length*.86,k-1)
 branch(X,Y,a-.82+r()*.4,length*.66,k-1)
 if(k===3)branch(X,Y,a+1,length*.67,k-1)
 }else{
 for(let i=0;i<4;i++){
 const ax=X+r()*100-44,ay=Y+r()*88-34
 for(let j=0;j<5;j++)disk(c,ax+15*Math.sin(tau*j/5),ay+15*Math.cos(tau*j/5),13,dark?'#ffeedc':i%2?'#b73529':'#dd6244')
 disk(c,ax,ay,8,'#f8b54a')
 }
 }
 }
 branch(56,1050,.87,244,5)
 c.fillStyle='#c03d31';c.fillRect(827,798,70,106);line(c,845,820,871,882,8,'#fff3ce')
 grain(c,r,18000,11)
 })
}
export function wallDetail(a,len,h,north,upper,xpos){
 const {cream,gold,ink,brown,jade}=tones
 for(const s of [-1,1]){
 B(a,0,.325,s*.129,len,.047,.034,gold)
 if(len>1.7){
 const n=Math.floor(len/1.33)
 for(let i=0;i<n;i++){
 const x=-len/2+(i+.5)*len/n
 B(a,x,.623,s*.119,len/n-.061,.49,.035,0x90573a)
 B(a,x,.62,s*.144,len/n-.132,.406,.029,0xad6941)
 }
 B(a,0,.89,s*.137,len,.075,.071,brown)
 }
 }
 if(north&&len>1.8){
 const w=Math.min(2.57,len-.52)
 B(a,0,2.96,.19,w,.95*w,.12,brown,.039)
 B(a,0,2.96,.253,w-.128,.95*w-.12,.018,cream)
 const key=Math.floor(xpos*2+upper*2)%5
 const image=key===4||key===1?paint(upper?1:2):blossom(key+upper)
 decal(a,image,0,2.96,.267,w-.285,.95*w-.33,false)
 }
 if(len>3.55){
 for(const s of [-1,1]){
 B(a,.28*len,1.24,s*.128,.203,.26,.053,0xfff4dd,.019)
 for(let i of [-1,1])B(a,.28*len+i*.044,1.25,s*.16,.035,.056,.007,ink)
 }
 }
}
export function curtain(a,w,upper,short){
 const t=upper?0xd07149:0x247e77,b=upper?0xf8a568:0x61b8a0
 const low=short?1.22:1.57,high=short?2.78:4.89
 const len=high-low
 C(a,0,high,.27,.054,w+.53,tones.brown).rotation.z=Math.PI/2
 for(const s of [-1,1]){
 S(a,s*(w/2+.2),high,.27,.094,.12,.094,tones.gold)
 for(let j=0;j<5;j++){
 const x=s*(w/2+.16-.118*j)
 C(a,x,low+len/2,.28,.072,len,j%2?b:t,.108,12).rotation.z=-s*j*.026
 }
 B(a,s*(w/2-.076),low+len*.33,.303,.53,.126,.178,tones.gold,.04)
 for(let j=0;j<4;j++)B(a,s*(w/2+.1-j*.115),low+.11,.346,.08,.107,.055,tones.cream)
 }
}
export function shadow(p,w,d){
 const map=tex('Contact shadow',128,128,c=>{
 c.filter='blur(8px)';c.fillStyle='rgba(48,22,14,.63)';c.fillRect(175,175,650,650)
 })
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.62})
 const a=new T.Mesh(new T.PlaneGeometry(w*1.32+.23,d*1.32+.23),mat)
 a.rotation.x=-Math.PI/2;p.add(a)
 return a
}
export function yardArt(g){
 const m=tex('Garden medallion',768,768,(c,r)=>{
 for(const [radius,col] of [[495,'#506d68'],[480,'#f3dfa9'],[464,'#385856'],[426,'#efe4c4'],[419,'#88b5aa']])disk(c,500,500,radius,col)
 c.save();c.beginPath();c.arc(500,500,418,0,tau);c.clip()
 for(let j=0;j<9;j++)for(let i=-1;i<8;i++){
 for(let n=0;n<4;n++){c.strokeStyle='#e1f0d970';c.lineWidth=4;c.beginPath();c.arc(i*166+(j%2)*83,j*118+112,83-n*14,Math.PI,tau);c.stroke()}
 }
 for(const [x,y,a,col] of [[270,407,-1.16,'#fff4d8'],[714,647,2.22,'#df6034']]){
 c.save();c.translate(x,y);c.rotate(a)
 c.fillStyle=col;c.beginPath();c.moveTo(0,60);c.bezierCurveTo(163,-89,-150,-256,-85,-10);c.bezierCurveTo(-63,65,-10,83,0,60);c.fill()
 c.beginPath();c.moveTo(-12,-107);c.lineTo(4,-226);c.lineTo(-43,-176);c.lineTo(-111,-216);c.closePath();c.fill()
 disk(c,-32,-31,43,col==='#fff4d8'?'#e26242':'#fff4df');disk(c,-58,20,6,'#172e31');disk(c,5,20,6,'#172e31');c.restore()
 }
 c.restore();grain(c,r,20000,9)
 })
 const a=decal(g,m,19,.044,13.5,4.72,4.72)
 a.material.alphaTest=.5
}

