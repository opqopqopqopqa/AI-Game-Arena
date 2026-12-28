// 米制，圆心 (13.5,13.5)，角度由东向南增加。建模、导航与碰撞共用这些数据。
export const SCALE=1.5, CENTER=9*SCALE, R=3*SCALE, OUT=4.5*SCALE, MID=(R+OUT)/2, COUNT=24
export const rad=Math.PI/180
export function xy(a,r=MID){return [CENTER+Math.cos(a*rad)*r,CENTER+Math.sin(a*rad)*r]}
export function polar(x,z){return {a:Math.atan2(z-CENTER,x-CENTER)/rad,r:Math.hypot(x-CENTER,z-CENTER)}}
export const diff=(a,b)=>(a-b+900)%360-180
export const landing=i=>45-i*90
export const rim=15.65
export const flight=i=>({start:landing(i)-rim,span:90-2*rim})
const windows={6:100,7:270,8:180,19:-45,20:50,21:104,22:180,23:262,33:-135,34:102,35:0,36:52,46:135,47:70.5,48:339,49:254,50:181}
export function shell(f){
 const openings=f.objects.filter(o=>['door','window'].includes(o.type)).map(o=>{
 const center=(windows[+o.id.slice(-3)]+360)%360
 const half=Math.asin(o.len/(8*R))/rad+.29
 return {start:center-half,end:center+half,o}
 }).sort((a,b)=>a.start-b.start)
 const out=[]
 const panel=(a,b,o)=>{
 const count=Math.ceil((b-a)/7.5)
 for(let j=0;j<count;j++){
 const lo=a+(b-a)*j/count,hi=a+(b-a)*(j+1)/count,mid=(lo+hi)/2
 const r=R*Math.cos((hi-lo)*rad/2),length=2*R*Math.sin((hi-lo)*rad/2)
 const [x,z]=xy(mid,r)
 out.push({x,z,length,yaw:Math.PI/2-mid*rad,o,lo,hi})
 }
 }
 openings.forEach(({start,end,o},j)=>{
 const next=openings[j+1]?.start??openings[0].start+360
 if(next<end)throw Error('窗洞相交 '+o.id)
 panel(start,end,o);panel(end,next,null)
 })
 return out
}
export function roundMap(m){
 const copy=structuredClone(m)
 copy.round=true
 copy.width*=SCALE;copy.depth*=SCALE
 copy.bounds={x:2,y:2,w:copy.width-4,d:copy.depth-4}
 copy.yard=[]
 for(let x=4;x<copy.width-4;x++)for(let z=4;z<copy.depth-4;z++)copy.yard.push([x,z])
 const placed={
 56:[14,20],57:[19.5,20.5],58:[14,14],59:[20,14],
 65:[13.99,20.75],66:[13.75,14.5],68:[17.4,21],71:[18.5,14.5],73:[17.25,20.75],74:[14,20],75:[15,14.5],76:[21,18.5],77:[19.5,20.5],
 79:[20,20],80:[14,14],82:[20,14]
 }
 copy.floors.forEach((f,i)=>{
 for(const o of f.objects){
 const pos=placed[+o.id.slice(-3)]
 if(pos){o.x=2*pos[0];o.y=2*pos[1]}
 // 只扩大建筑和承接设施，保留角色、卡车、家具的实际尺寸。
 if(['block','truck','p1','p2'].includes(o.type)&&!o.airbag){
 for(const [key,size] of [['x','w'],['y','d']])o[key]=(o[key]+o[size]/2)*SCALE-o[size]/2
 }else{
 for(const key of ['x','y','w','d','len'])if(typeof o[key]==='number')o[key]*=SCALE
 }
 if(o.airbag){
 const rect=(w,d)=>Array.from({length:w*d},(_,j)=>[j%w,Math.floor(j/w)])
 o.mask=rect(o.w,o.d);o.cells=rect(o.w/2,o.d/2)
 if(o.id==='blk_051')o.y+=3
 }
 if(o.type==='window'){
 if(o.mode==='open'){o.height+=o.sill-1;o.sill=1}
 o.mode='glass'
 }
 if(o.type==='stair'&&!o.slide)Object.assign(o,flight(i),{arc:true,steps:COUNT})
 }
 f.tiles=[]
 if(!i)return
 for(let x=24;x<84;x++)for(let z=24;z<84;z++){
 const u=(x+.5)/4,v=(z+.5)/4,{a,r}=polar(u,v)
 if(r<=R||r<=OUT&&Math.abs(diff(a,landing(i)))<=rim||i===1&&u>=15&&u<18&&v>=15.675&&v<18)f.tiles.push([x,z])
 }
 })
 return copy
}
export function arcAt(s,x,z){
 const {a,r}=polar(x,z),delta=diff(s.start,a)
 if(r<R-.04||r>OUT+.06||delta<0||delta>s.span)return null
 const u=delta/s.span
 return {u,fx:Math.sin(a*rad),fz:-Math.cos(a*rad),r}
}
export function sector(lo,hi,r1,r2){
 return [xy(lo,r1),xy(lo,r2),xy(hi,r2),xy(hi,r1)]
}
export function landingParts(i){
 const parts=[]
 for(let j=0;j<6;j++)parts.push(sector(landing(i)-rim+2*rim*j/6,landing(i)-rim+2*rim*(j+1)/6,R-.04,OUT))
 return parts
}
export function steps(s){
 return Array.from({length:s.steps},(_,j)=>{
 const hi=s.start-s.span*j/s.steps,lo=hi-s.span/s.steps
 return {lo,hi,poly:sector(lo,hi,R-.008,OUT),height:(j+1)*3.5/s.steps}
 })
}
export const slideLip=[[10,11.7],[11.48,10.5],[12,10.5],[12,12],[10,12]].map(([x,z])=>[x*SCALE,z*SCALE])
export function rails(i){
 const out=[]
 const edge=(a,b,h)=>{const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,dx=b[0]-a[0],dz=b[1]-a[1]
 out.push({x,z,length:Math.hypot(dx,dz),yaw:-Math.atan2(dz,dx),h})}
 if(i>0){
 const land=landingParts(i)
 for(const p of land)edge(p[1],p[2],0)
 if(i===3)edge(land[0][0],land[0][1],0)
 if(i===1){edge(slideLip[3],slideLip[2],0);edge([15,17.7],slideLip[4],0)}
 }
 if(i<3)for(const {poly,height} of steps({...flight(i),steps:COUNT}))edge(poly[1],poly[2],height)
 return out
}
