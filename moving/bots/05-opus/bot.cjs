'use strict'
module.exports=(function(Math,Float32Array,Int32Array,Uint8Array,Map,Set,Array,Number,isFinite){
// ---------- geometry + layered navigation grid ----------
const CELL=0.15, STEP=0.32, PR=0.35, PH=1.24, CMAX=1.5
function hyp(a,b,c){return Math.sqrt(c===undefined?a*a+b*b:a*a+b*b+c*c)}
function clamp(x,a,b){return x<a?a:x>b?b:x}
function hull(p){
 p=p.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
 const lo=[],up=[]
 for(const q of p){while(lo.length>1&&c(lo[lo.length-2],lo[lo.length-1],q)<=1e-9)lo.pop();lo.push(q)}
 for(const q of p.slice().reverse()){while(up.length>1&&c(up[up.length-2],up[up.length-1],q)<=1e-9)up.pop();up.push(q)}
 lo.pop();up.pop();return lo.concat(up)
}
function boxPoly(cx,cz,w,d,yaw){
 const c=Math.cos(yaw||0),s=Math.sin(yaw||0),a=w/2,b=d/2
 return hull([[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>[cx+x*c+z*s,cz-x*s+z*c]))
}
function shapePoly(o){
 if(o.vertices&&o.vertices.length)return hull(o.vertices.map(v=>[v.x,v.z]))
 if(o.shape==='cylinder'||o.radius&&!o.width){const r=o.radius,p=[];for(let i=0;i<24;i++)p.push([o.center.x+r*Math.cos(i*Math.PI/12),o.center.z+r*Math.sin(i*Math.PI/12)]);return hull(p)}
 return boxPoly(o.center.x,o.center.z,o.width,o.depth,o.yaw)
}
// signed-ish distance: 0 inside, else distance to polygon
function polyDist(P,x,z){
 let inside=true,best=1e9
 for(let i=0,n=P.length;i<n;i++){
  const a=P[i],b=P[(i+1)%n],ex=b[0]-a[0],ez=b[1]-a[1],px=x-a[0],pz=z-a[1]
  if(ex*pz-ez*px<0)inside=false
  const t=clamp((px*ex+pz*ez)/(ex*ex+ez*ez||1e-9),0,1),d=hyp(px-ex*t,pz-ez*t)
  if(d<best)best=d
 }
 return inside?0:best
}
function polyIn(P,x,z,tol=1e-6){
 for(let i=0,n=P.length;i<n;i++){const a=P[i],b=P[(i+1)%n];const ex=b[0]-a[0],ez=b[1]-a[1];if((ex*(z-a[1])-ez*(x-a[0]))<-tol*hyp(ex,ez))return false}
 return true
}
class Nav{
 constructor(map){
  this.map=map
  const b=map.bounds;this.x0=b.minX;this.z0=b.minZ
  this.nx=Math.ceil((b.maxX-b.minX)/CELL);this.nz=Math.ceil((b.maxZ-b.minZ)/CELL)
  const nc=this.nx*this.nz,cells=new Array(nc)
  const add=(poly,hf)=>{
   let ax=1e9,bx=-1e9,az=1e9,bz=-1e9;for(const p of poly){ax=Math.min(ax,p[0]);bx=Math.max(bx,p[0]);az=Math.min(az,p[1]);bz=Math.max(bz,p[1])}
   const i0=Math.max(0,Math.floor((ax-this.x0)/CELL)-1),i1=Math.min(this.nx-1,Math.ceil((bx-this.x0)/CELL)+1)
   const j0=Math.max(0,Math.floor((az-this.z0)/CELL)-1),j1=Math.min(this.nz-1,Math.ceil((bz-this.z0)/CELL)+1)
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const x=this.x0+(i+.5)*CELL,z=this.z0+(j+.5)*CELL
    if(!polyIn(poly,x,z,0.03))continue
    const h=hf(x,z);const k=j*this.nx+i;(cells[k]=cells[k]||[]).push(h)
   }
  }
  const solids=[] // things that block horizontally, with vertical range
  for(const s of map.surfaces){
   const poly=shapePoly(s)
   if(s.material==='ramp'){
    const v=s.vertices,zs=v.map(q=>q.z),z0=Math.min(...zs),z1=Math.max(...zs),top=z=>Math.max(...v.filter(q=>Math.abs(q.z-z)<1e-4).map(q=>q.y)),y0=top(z0),y1=top(z1)
    add(poly,(x,z)=>y0+(y1-y0)*clamp((z-z0)/(z1-z0),0,1));continue
   }
   if(s.material==='cushion'){
    const top=s.groundY;add(poly,(x,z)=>{let d=1e9;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ex=b[0]-a[0],ez=b[1]-a[1];d=Math.min(d,Math.abs(ex*(z-a[1])-ez*(x-a[0]))/hyp(ex,ez))}return Math.max(0,Math.min(top,d/0.49*top))});continue
   }
   add(poly,()=>s.groundY)
   if(s.groundY>0.5)solids.push({poly,y0:s.bottomY??s.groundY-0.13,y1:s.groundY,kind:'slab'})
  }
  for(const c of map.connections)for(const s of c.steps||[]){const poly=shapePoly(s);add(poly,()=>s.topY);solids.push({poly,y0:s.bottomY,y1:s.topY,kind:'step'})}
  for(const o of map.obstacles)solids.push({poly:shapePoly(o),y0:o.bottomY,y1:o.topY,kind:o.type,id:o.id,glassId:o.glassId||null})
  this.solids=solids
  // nodes
  const first=new Int32Array(nc+1),H=[],NC=[]
  for(let k=0;k<nc;k++){first[k]=H.length;const l=cells[k];if(!l)continue;l.sort((a,b)=>a-b);let last=-1e9;for(let q=0;q<l.length;q++){if(q+1<l.length&&l[q+1]-l[q]<0.3){continue}if(l[q]-last<0.05)continue;H.push(l[q]);NC.push(k);last=l[q]}}
  first[nc]=H.length;this.first=first;this.N=H.length
  this.h=Float32Array.from(H);this.cellOf=Int32Array.from(NC)
  const N=this.N,clr=new Float32Array(N).fill(CMAX)
  for(const s of solids){
   let ax=1e9,bx=-1e9,az=1e9,bz=-1e9;for(const p of s.poly){ax=Math.min(ax,p[0]);bx=Math.max(bx,p[0]);az=Math.min(az,p[1]);bz=Math.max(bz,p[1])}
   s.bb=[ax,bx,az,bz]
   const reach=s.kind==='step'||s.kind==='slab'||s.kind==='stairCore'?0.6:CMAX
   const i0=Math.max(0,Math.floor((ax-reach-this.x0)/CELL)),i1=Math.min(this.nx-1,Math.ceil((bx+reach-this.x0)/CELL))
   const j0=Math.max(0,Math.floor((az-reach-this.z0)/CELL)),j1=Math.min(this.nz-1,Math.ceil((bz+reach-this.z0)/CELL))
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const k=j*this.nx+i;if(first[k]===first[k+1])continue
    let d=-1
    for(let n=first[k];n<first[k+1];n++){
     const y=H[n];let y1=s.y1
     if(s.kind==='step'||s.kind==='slab'||s.kind==='stairCore'){
      // steps only block if clearly above the walking height or acting as a ceiling
      if(y1<y+0.62&&s.kind!=='slab'||s.kind==='slab'&&y1<y+0.4)continue
     }
     if(y1<=y+0.3||s.y0>=y+PH)continue
     if(d<0)d=polyDist(s.poly,this.x0+(i+.5)*CELL,this.z0+(j+.5)*CELL)
     if(d<clr[n])clr[n]=d
    }
   }
  }
  // neighbours + void edges
  const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
  const nb=new Int32Array(N*8).fill(-1);this.D=D
  for(let n=0;n<N;n++){
   const k=NC[n],i=k%this.nx,j=(k/this.nx)|0
   for(let q=0;q<8;q++){const a=i+D[q][0],b=j+D[q][1];if(a<0||b<0||a>=this.nx||b>=this.nz)continue
    const m=this.at(b*this.nx+a,H[n]);if(m>=0)nb[n*8+q]=m}
  }
  // void edges: distance to a missing neighbour counts as 0.3m closer obstacle
  const edge=[];for(let n=0;n<N;n++){for(let q=0;q<4;q++)if(nb[n*8+q]<0){edge.push(n);break}}
  for(const n of edge){const k=NC[n],i=k%this.nx,j=(k/this.nx)|0;for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++){const ii=i+a,jj=j+b;if(ii<0||jj<0||ii>=this.nx||jj>=this.nz)continue;const m=this.at(jj*this.nx+ii,H[n]);if(m<0)continue;const d=hyp(a,b)*CELL+0.12;if(d<clr[m])clr[m]=d}}
  this.nb=nb;this.clr=clr
  this.dyn=new Float32Array(N).fill(CMAX);this.eff=new Float32Array(N)
  this.g=new Float32Array(N);this.from=new Int32Array(N);this.stamp=new Int32Array(N);this.gen=0
  this.hp=new Int32Array(N*4+64);this.hk=new Float32Array(N*4+64)
  this.eff.set(clr)
  this.touched=[];this.ov=new Map();this.hd=new Uint8Array(N)
 }
 dragClr(){ // clearance including small ledges that stop a load resting on the floor
  if(this.clrD)return this.clrD;const N=this.N,D=Float32Array.from(this.clr),h=this.h,R=7
  for(let a=0;a<N;a++){let lip=false;for(let q=0;q<4;q++){const m=this.nb[a*8+q];if(m>=0&&h[m]-h[a]<-0.055){lip=true;break}}if(!lip)continue
   const k=this.cellOf[a],i=k%this.nx,j=(k/this.nx)|0
   for(let v=-R;v<=R;v++)for(let u=-R;u<=R;u++){const ii=i+u,jj=j+v;if(ii<0||jj<0||ii>=this.nx||jj>=this.nz)continue;const m=this.at(jj*this.nx+ii,h[a],0.4);if(m<0||h[m]>h[a]-0.04)continue;const d=Math.max(0,hyp(u,v)*CELL-0.08);if(d<D[m])D[m]=d}}
  return this.clrD=D
 }
 at(k,y,tol=STEP){let best=-1,bd=tol;for(let n=this.first[k];n<this.first[k+1];n++){const d=Math.abs(this.h[n]-y);if(d<=bd){bd=d;best=n}}return best}
 cell(x,z){const i=clamp(Math.floor((x-this.x0)/CELL),0,this.nx-1),j=clamp(Math.floor((z-this.z0)/CELL),0,this.nz-1);return j*this.nx+i}
 nx_(n){return this.x0+(this.cellOf[n]%this.nx+.5)*CELL}
 nz_(n){return this.z0+(((this.cellOf[n]/this.nx)|0)+.5)*CELL}
 node(x,z,y,tol=0.6){ // nearest node to position (search ring outward)
  const ci=clamp(Math.floor((x-this.x0)/CELL),0,this.nx-1),cj=clamp(Math.floor((z-this.z0)/CELL),0,this.nz-1)
  let best=-1,bd=1e9
  for(let r=0;r<=8;r++){
   for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){
    if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r||i<0||j<0||i>=this.nx||j>=this.nz)continue
    const n=this.at(j*this.nx+i,y,tol);if(n<0)continue
    const d=hyp(this.nx_(n)-x,this.nz_(n)-z)+Math.abs(this.h[n]-y)*0.5+(this.eff[n]<0.3?0.6*(0.35-this.eff[n]):0);if(d<bd){bd=d;best=n}
   }
   if(best>=0&&r>=1)return best
  }
  return best
 }
 // dynamic obstacles: list of {poly,y0,y1,key}
 overlay(s){
  if(s.key){const c=this.ov.get(s.id);if(c&&c.key===s.key)return c}
  let ax=1e9,bx=-1e9,az=1e9,bz=-1e9;for(const p of s.poly){ax=Math.min(ax,p[0]);bx=Math.max(bx,p[0]);az=Math.min(az,p[1]);bz=Math.max(bz,p[1])}
  const R=s.reach||0.8,N=[],D=[]
  const i0=Math.max(0,Math.floor((ax-R-this.x0)/CELL)),i1=Math.min(this.nx-1,Math.ceil((bx+R-this.x0)/CELL))
  const j0=Math.max(0,Math.floor((az-R-this.z0)/CELL)),j1=Math.min(this.nz-1,Math.ceil((bz+R-this.z0)/CELL))
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*this.nx+i;let d=-1
   for(let n=this.first[k];n<this.first[k+1];n++){const y=this.h[n];if(s.y1<=y+0.02||s.y0>=y+PH)continue
    if(d<0)d=polyDist(s.poly,this.x0+(i+.5)*CELL,this.z0+(j+.5)*CELL)
    if(d<R){N.push(n);D.push(d)}}
  }
  const c={key:s.key,n:N,d:D};if(s.key)this.ov.set(s.id,c);return c
 }
 setDyn(list){
  const e=this.eff,cl=this.clr,T=this.touched
  const hd=this.hd,hc=this.hcl||(this.hcl=Float32Array.from(cl));for(let i=0;i<T.length;i++){e[T[i]]=cl[T[i]];hc[T[i]]=cl[T[i]];hd[T[i]]=0}
  T.length=0
  for(const s of list){const c=this.overlay(s),N=c.n,D=c.d;const hv=s.heavy;for(let i=0;i<N.length;i++){const n=N[i];if(D[i]<e[n]){e[n]=D[i];T.push(n)}if(s.hard&&D[i]<hc[n]){hc[n]=D[i];T.push(n)}if(hv&&D[i]<0.27&&!hd[n]){hd[n]=1;T.push(n)}}}
 }
 // Dijkstra/A* from node a to node b (or to satisfying goal fn); radius r, comfort c
 path(a,b,o={}){
  const r=o.r??0.36,c=o.c??0.6,k=o.k??2.5,goal=o.goal||null,maxCost=o.maxCost??1e9
  const {nb,eff,clr,g,from,stamp,hp,hk,h,hd}=this,gen=++this.gen,soft=!!o.soft
  const bx=b>=0?this.nx_(b):0,bz=b>=0?this.nz_(b):0,by=b>=0?h[b]:0
  let sz=0
  const push=(n,f)=>{let i=sz++;while(i>0){const p=(i-1)>>1;if(hk[p]<=f)break;hk[i]=hk[p];hp[i]=hp[p];i=p}hk[i]=f;hp[i]=n}
  const pop=()=>{const t=hp[0],n=hp[--sz],f=hk[sz];let i=0;for(;;){let q=2*i+1;if(q>=sz)break;if(q+1<sz&&hk[q+1]<hk[q])q++;if(hk[q]>=f)break;hk[i]=hk[q];hp[i]=hp[q];i=q}hk[i]=f;hp[i]=n;return t}
  const H=n=>{if(goal||b<0)return 0;const dx=this.nx_(n)-bx,dz=this.nz_(n)-bz;return Math.max(hyp(dx,dz),Math.abs(h[n]-by)*1.6)}
  if(o.starts)for(const q of o.starts){g[q]=0;from[q]=-1;stamp[q]=gen;push(q,0)}
  else{if(a<0)return null;g[a]=0;from[a]=-1;stamp[a]=gen;push(a,H(a))}
  const done=this.done||(this.done=new Int32Array(this.N))
  let found=-1,cnt=0
  while(sz){
   const n=pop();if(done[n]===gen)continue;done[n]=gen;cnt++
   if(goal?goal(n):n===b){found=n;break}
   if(g[n]>maxCost)break
   for(let q=0;q<8;q++){
    const m=nb[n*8+q];if(m<0||done[m]===gen)continue
    const e=eff[m];if(!soft&&hd[m]&&!(hd[n]&&e>=eff[n]-0.02))continue;if(e<r){if(clr[m]<0.3&&!(clr[n]<0.3&&clr[m]>=clr[n]-0.02))continue;if(o.hard&&!(eff[n]<r&&e>=eff[n]-0.02))continue}
    if(q>3){const u=nb[n*8+(q<6?0:1)],v=nb[n*8+(q===4||q===6?2:3)];if(u<0||v<0||clr[u]<0.3&&clr[u]<clr[n]||clr[v]<0.3&&clr[v]<clr[n])continue}
    let w=(q>3?1.41421:1)*CELL
    w*=1+(e<c?k*(c-e)/c:0)+(e<r?4+22*(r-e)/r:0)
    const dh=Math.abs(h[m]-h[n]);if(dh>0.05)w+=dh*0.35
    const f=g[n]+w
    if(stamp[m]!==gen||f<g[m]-1e-6){g[m]=f;stamp[m]=gen;from[m]=n;push(m,f+H(m))}
   }
  }
  this.cnt=cnt
  if(o.flood)return gen
  if(found<0)return soft||o.nosoft?null:this.path(a,b,{...o,soft:true})
  const p=[];for(let n=found;n>=0;n=from[n])p.push(n)
  p.reverse();return {nodes:p,cost:g[found],end:found}
 }
 cost(n,gen){return n>=0&&this.done[n]===gen?this.g[n]:1e9}
 // is straight segment walkable from node a pos (x,z,y) to (X,Z)? returns end height or null
 los(x,z,y,X,Z,r,e0=9,e1=9){
  const L=hyp(X-x,Z-z),n=Math.max(1,Math.ceil(L/0.12));let cy=y
  for(let i=1;i<=n;i++){const px=x+(X-x)*i/n,pz=z+(Z-z)*i/n,s=L*i/n;const m=this.at(this.cell(px,pz),cy);if(m<0)return null;if(this.eff[m]<Math.min(r,e0+0.7*s-0.03,e1+0.7*(L-s)-0.03))return null;cy=this.h[m]}
  return cy
 }
}

// ---------- low level helpers ----------
const ACT=()=>({x:0,z:0,use:false,lock:false,jump:false,charge:false,spin:0})
const angd=(a,b)=>{let d=(a-b)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;return d}
class Core{
 constructor(map){
  this.map=map;this.nav=new Nav(map);this.L=map.levelId
  this.shape=new Map(map.itemShapes.map(s=>[s.id,s]))
  this.prev=[{x:0,z:0},{x:0,z:0}] // previous effective inputs
  this.bal=[0,0]
  this.walls=this.nav.solids.filter(s=>s.kind!=='step'&&s.kind!=='slab')
  this.broken=new Set();this.hardIds=new Map();this.pc=new Map()
 }
 begin(st){
  this.st=st;this.P=st.players
  this.obj=new Map();for(const i of st.items)this.obj.set(i.id,i);for(const a of st.animals)this.obj.set(a.id,a)
  if(st.changes.disabledObstacleIds.length!==this.nDis){this.nDis=st.changes.disabledObstacleIds.length;const D=new Set(st.changes.disabledObstacleIds);for(const w of this.walls)if(D.has(w.id))w.off=true}
 }
 live(o){return o&&o.state!=='in'&&o.state!=='broken'}
 // world polygons of the parts of an object
 polys(o){
  const key=o.center.x.toFixed(2)+','+o.center.z.toFixed(2)+','+o.yaw.toFixed(2),h=this.pc.get(o.id);if(h&&h.key===key)return h.p
  const p=this.polys0(o);this.pc.set(o.id,{key,p});return p
 }
 polys0(o){
  const s=this.shape.get(o.shapeId),c=o.center
  if(o.type==='animal'){const r=s.width/2,p=[];for(let i=0;i<10;i++)p.push([c.x+r*Math.cos(i*Math.PI/5),c.z+r*Math.sin(i*Math.PI/5)]);return [hull(p)]}
  const cy=Math.cos(o.yaw),sy=Math.sin(o.yaw)
  const parts=s.parts&&s.parts.length?s.parts:[{offset:{x:0,y:0,z:0},width:s.width,depth:s.depth}]
  return parts.map(q=>{const ox=q.offset.x,oz=q.offset.z;return boxPoly(c.x+ox*cy+oz*sy,c.z-ox*sy+oz*cy,q.width??s.width,q.depth??s.depth,o.yaw+(q.yaw||0))})
 }
 extent(o,yaw){ // half extents of world AABB at yaw (relative to center)
  const s=this.shape.get(o.shapeId),y=yaw??o.yaw
  if(o.type==='animal')return {x0:-s.width/2,x1:s.width/2,z0:-s.width/2,z1:s.width/2}
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;const cy=Math.cos(y),sy=Math.sin(y)
  for(const q of (s.parts&&s.parts.length?s.parts:[{offset:{x:0,y:0,z:0},width:s.width,depth:s.depth}])){
   const a=(q.width??s.width)/2,b=(q.depth??s.depth)/2
   for(const [u,v] of [[-a,-b],[a,-b],[a,b],[-a,b]]){const X=q.offset.x+u,Z=q.offset.z+v,x=X*cy+Z*sy,z=-X*sy+Z*cy;x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
  }
  return {x0,x1,z0,z1}
 }
 boxExt(o,yaw){ // footprint used by the truck test: full oriented box
  const s=this.shape.get(o.shapeId),y=yaw??o.yaw;if(o.type==='animal')return this.extent(o,y)
  const a=Math.abs(Math.cos(y)),n=Math.abs(Math.sin(y)),hx=(s.width*a+s.depth*n)/2,hz=(s.width*n+s.depth*a)/2;return {x0:-hx,x1:hx,z0:-hz,z1:hz}
 }
 dist(o,x,z){let d=1e9;for(const p of this.polys(o))d=Math.min(d,polyDist(p,x,z));return d}
 segBlocked(x0,z0,x1,z1,y){
  const L=hyp(x1-x0,z1-z0),n=Math.ceil(L/0.06)
  const ax=Math.min(x0,x1),bx=Math.max(x0,x1),az=Math.min(z0,z1),bz=Math.max(z0,z1)
  for(const w of this.walls){if(w.off||y<w.y0||y>w.y1)continue;const b=w.bb;if(b[0]>bx||b[1]<ax||b[2]>bz||b[3]<az)continue
   for(let i=0;i<=n;i++)if(polyIn(w.poly,x0+(x1-x0)*i/n,z0+(z1-z0)*i/n))return true}
  return false
 }
 nearest(o,x,z){ // nearest point on object polygons
  let bd=1e9,b=[o.center.x,o.center.z]
  for(const P of this.polys(o)){
   if(polyIn(P,x,z)){return [x,z,0]}
   for(let i=0,n=P.length;i<n;i++){const a=P[i],c=P[(i+1)%n],ex=c[0]-a[0],ez=c[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1e-9),0,1),px=a[0]+ex*t,pz=a[1]+ez*t,d=hyp(x-px,z-pz);if(d<bd){bd=d;b=[px,pz]}}
  }
  return [b[0],b[1],bd]
 }
 ambig(o,x,z,px,pz,q){ // concave corner: another part offers a contact point at nearly the same distance
  const PL=this.polys(o);if(PL.length<2)return false
  for(const P of PL){let bd=1e9,bx=0,bz=0;if(polyIn(P,x,z))return true
   for(let i=0,n=P.length;i<n;i++){const a=P[i],c=P[(i+1)%n],ex=c[0]-a[0],ez=c[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1e-9),0,1),u=a[0]+ex*t,w=a[1]+ez*t,d=hyp(x-u,z-w);if(d<bd){bd=d;bx=u;bz=w}}
   if(bd<q+0.25&&hyp(bx-px,bz-pz)>0.35)return true}
  return false
 }
 isHigh(o,g){const h=this.shape.get(o.shapeId).height;return o.holders.length===0&&o.center.y-h/2-g>0.23&&o.type!=='animal'}
 // replicate documented candidate ranking for an empty handed player at (x,z), ground g
 rank(x,z,g,ay,lock){
  const out=[]
  const all=[...this.st.items,...this.st.animals]
  for(const o of all){
   if(!this.live(o)||o.state==='charge')continue
   if(hyp(o.center.x-x,o.center.z-z)>3.2)continue
   const s=this.shape.get(o.shapeId),h=s.height
   if(o.center.y-h/2-g>1.25||o.center.y-h/2-g<-1.6)continue
   if(o.kg<=0)continue
   const max=o.kg>55||o.heavy?2:1
   if(o.holders.length>=max&&o.holders.length>0)continue
   const [px,pz,d]=this.nearest(o,x,z)
   if(o.type==='animal'){if(hyp(o.center.x-x,o.center.z-z)>s.width/2+1.12)continue}
   if(d>=1.32)continue
   const hi=this.isHigh(o,g)
   const v=d+(o.type==='animal'?0.12:0)+(hi?(lock?1.29:-0.57):0)
   if(v>=1.32)continue
   const y=hi?Math.max(ay,o.center.y-h/2+0.06):ay
   if(d>0.02&&this.segBlocked(x,z,px,pz,y))continue
   out.push({id:o.id,v,d,hi})
  }
  out.sort((a,b)=>a.v-b.v);return out
 }
 canGrab(pi,id,strictOff){ // returns null | {lock}
  const p=this.P[pi];if(!p.canControl||p.heldItemId)return null
  const g=p.groundY??p.center.y-0.62,x=p.center.x,z=p.center.z
  for(const lock of [false,true]){const r=this.rank(x,z,g,p.center.y,lock);if(r.length&&r[0].id===id){const an=r.find(q=>q.id!==id&&this.obj.get(q.id).type==='animal');if(an&&!strictOff&&an.v-r[0].v<0.3)continue;return {lock,d:r[0].d}}}
  return null
 }
 findGrab(pi,id,x0,z0,R=0.75){ // nearby standing point from which the wanted object ranks first
  const p=this.P[pi],nav=this.nav,g=p.groundY??p.center.y-0.62,o=this.obj.get(id);let best=null
  for(let u=-5;u<=5;u++)for(let v=-5;v<=5;v++){const dx=u*0.15,dz=v*0.15,d=hyp(dx,dz);if(d>R||best&&d>=best.d)continue;const x=x0+dx,z=z0+dz,n=nav.at(nav.cell(x,z),g,0.4);if(n<0||nav.clr[n]<0.33||nav.eff[n]<0.24)continue
   if(this.dist(o,x,z)>1.0)continue;const r=this.rank(x,z,g,p.center.y,false);if(!r.length||r[0].id!==id||r[1]&&r[1].v-r[0].v<0.05)continue;best={x,z,d,n}}
  return best
 }
 // balance-safe input filter (documented thresholds)
 safe(pi,ax,az){
  const p=this.P[pi],pv=this.prev[pi];let L=hyp(ax,az);if(L>1){ax/=L;az/=L;L=1}
  const vx=p.velocity.x,vz=p.velocity.z,v=hyp(vx,vz)
  const S=clamp((1-p.grip)/0.9,0,1),o=p.heldItemId&&this.obj.get(p.heldItemId)
  let share=0;if(o)share=o.kg/Math.max(1,o.holders.length)
  const Pd=clamp(share/55,0,1),B=0.35,T=(a,b)=>((1-S)*a+S*b)*(1-0.28*Pd-0.18*B)*0.93
  const pl=hyp(pv.x,pv.z)
  if(v<1.7||!p.grounded||pl<0.05){return [ax,az]}
  const ux=vx/v,uz=vz/v
  if(L<0.05){ // brake
   if(v>T(7.14,4.12)){const k=0.07/pl;return [pv.x*k,pv.z*k]}
   return [0,0]
  }
  const wx=ax/L,wz=az/L,qx=pv.x/pl,qz=pv.z/pl
  if(wx*qx+wz*qz>0.962||ux*wx+uz*wz>0.84)return [ax,az]
  const c=ux*wx+uz*wz
  let bad
  if(c<-0.6)bad=v>T(6.33,2.98);else{let m=v*Math.sqrt(Math.max(0,1-c*c));if(c>0)m*=1-0.37*c;bad=m>T(6.69,3.42)}
  if(!bad)return [ax,az]
  // rotate previous direction by at most ~15.5deg toward wanted
  const a0=Math.atan2(qx,qz),a1=Math.atan2(wx,wz),d=clamp(angd(a1,a0),-0.27,0.27),a=a0+d
  return [Math.sin(a)*L,Math.cos(a)*L]
 }
 commit(acts){ // clamp + remember inputs
  for(let i=0;i<2;i++){const a=acts[i];let L=hyp(a.x,a.z);if(L>1){a.x/=L*1.0000001;a.z/=L*1.0000001}
   if(!Number.isFinite(a.x)||!Number.isFinite(a.z)){a.x=0;a.z=0}
   if(!a.raw){const [x,z]=this.safe(i,a.x,a.z);a.x=x;a.z=z}
   delete a.raw;L=hyp(a.x,a.z);if(L>1){a.x/=L*1.0000001;a.z/=L*1.0000001}
   this.prev[i]={x:a.x,z:a.z}}
  return acts
 }
 pnode(pi){const p=this.P[pi];return this.nav.node(p.center.x,p.center.z,p.groundY??p.center.y-0.62)}
 // dynamic obstacles for navigation of player pi, ignoring ids in skip
 dynFor(pi,skip){
  const l=[],me=this.P[pi];let top=null;for(const q of this.P)if(q.heldItemId)(top=top||[]).push(this.obj.get(q.heldItemId))
  const onTop=o=>{if(top)for(const t of top)if(t&&t.id!==o.id&&o.bottomY>t.bottomY+0.2&&this.dist(t,o.center.x,o.center.z)<0.2)return true;return false}
  for(const o of this.st.items){if(!this.live(o)||skip&&skip.has(o.id)||o.id===me.heldItemId||top&&onTop(o))continue
   const h=this.shape.get(o.shapeId).height,hvy=o.kg>28||this.hardIds&&this.hardIds.has(o.id);let q=0;for(const poly of this.polys(o))l.push({heavy:hvy,hard:o.kg>45,poly,y0:o.bottomY,y1:o.bottomY+h,id:o.id+'#'+q++,key:o.center.x.toFixed(2)+','+o.center.z.toFixed(2)+','+o.yaw.toFixed(2)+','+o.bottomY.toFixed(1)})}
  for(const o of this.st.animals){if(!this.live(o)||skip&&skip.has(o.id)||o.id===me.heldItemId)continue
   const h=this.shape.get(o.shapeId).height;for(const poly of this.polys(o))l.push({heavy:o.kg>200,poly,y0:o.bottomY,y1:o.bottomY+h})}
  for(const c of this.st.changes.clutter){if(!c.active)continue
   const slip=c.type==='peel'||c.type==='soap',r=c.radius+(slip?0.12:0)
   const p=[];for(let i=0;i<8;i++)p.push([c.center.x+r*Math.cos(i*Math.PI/4),c.center.z+r*Math.sin(i*Math.PI/4)]);l.push({poly:hull(p),y0:c.center.y-0.3,y1:c.center.y+0.3,reach:slip?0.7:0.5,heavy:slip,id:c.id,key:c.center.x.toFixed(1)+','+c.center.z.toFixed(1)})}
  const dr=this.drop;if(dr&&dr.i!==pi&&this.st.tick<dr.t1){const p=[];for(let i=0;i<10;i++)p.push([dr.x+dr.r*Math.cos(i*Math.PI/5),dr.z+dr.r*Math.sin(i*Math.PI/5)]);l.push({poly:hull(p),y0:0,y1:2,reach:0.7,heavy:true})}
  const q=this.P[1-pi];if(!skip||!skip.has('mate')){const p=[];for(let i=0;i<8;i++)p.push([q.center.x+0.35*Math.cos(i*Math.PI/4),q.center.z+0.35*Math.sin(i*Math.PI/4)]);l.push({poly:hull(p),y0:q.center.y-0.6,y1:q.center.y+0.6,reach:0.6})}
  return l
 }
 // follow a node path with look-ahead; returns direction
 follow(pi,path,r,maxLook=5){
  const p=this.P[pi],nav=this.nav,x=p.center.x,z=p.center.z,y=p.groundY??p.center.y-0.62
  const N=path.nodes;let bi=0,bd=1e9
  for(let i=path.i||0;i<Math.min(N.length,(path.i||0)+40);i++){const d=hyp(nav.nx_(N[i])-x,nav.nz_(N[i])-z)+Math.abs(nav.h[N[i]]-y)*0.5;if(d<bd-1e-6){bd=d;bi=i}}
  path.i=bi;path.off=bd
  let best=Math.min(N.length-1,bi+2)
  const hi=Math.min(N.length-1,bi+Math.round(maxLook/CELL))
  for(let i=hi;i>bi+2;i=i-Math.max(1,Math.round((i-bi)*0.18))){
   if(nav.los(x,z,y,nav.nx_(N[i]),nav.nz_(N[i]),r,nav.eff[N[bi]],nav.eff[N[i]])!==null){best=i;break}
  }
  const tx=nav.nx_(N[best]),tz=nav.nz_(N[best]);let dx=tx-x,dz=tz-z;const d=hyp(dx,dz)
  if(d<1e-6)return [0,0,0]
  const e=nav.eff[N[bi]];if(e<r-0.06){let b=N[bi],be=e;for(let q=0;q<8;q++){const u=nav.nb[N[bi]*8+q];if(u>=0&&nav.eff[u]>be+0.02){be=nav.eff[u];b=u}}if(b!==N[bi]){const gx=nav.nx_(b)-nav.nx_(N[bi]),gz=nav.nz_(b)-nav.nz_(N[bi]),gl=hyp(gx,gz),k=0.9*(r-e)/r;dx=dx/d+gx/gl*k;dz=dz/d+gz/gl*k;const m=hyp(dx,dz)||1;return [dx/m,dz/m,(N.length-1-bi)*CELL]}}
  return [dx/d,dz/d,(N.length-1-bi)*CELL]
 }
}

// ---------- (x,z,heading) planner for carried loads (resumable, exact start pose) ----------
const U16=2*Math.PI/16
const DIR16=[];for(let k=0;k<16;k++){const s=Math.sin(k*U16),c=Math.cos(k*U16);const r=v=>Math.abs(v)>0.6?2*Math.sign(v):Math.abs(v)>0.3?Math.sign(v):0;DIR16.push([r(s),r(c)])}
const LEN16=DIR16.map(d=>hyp(d[0],d[1])*CELL)
class Planner{
 constructor(nav,NH=16){
  this.nav=nav;this.NH=NH;const S=nav.N*NH
  this.g=new Float32Array(S);this.from=new Int32Array(S);this.mode=new Uint8Array(S);this.stamp=new Int32Array(S);this.done=new Int32Array(S);this.gen=0
  this.vs=new Int32Array(S);this.vv=new Float32Array(S);this.vp=new Float32Array(S)
  this.cap=700000;this.hp=new Int32Array(this.cap+8);this.hk=new Float32Array(this.cap+8)
 }
 // start {n,x,z,a}; spec: discs [{x,z,r,p}] local, v, w, auto, spin, lift, grips; goal {box(a)->[x0,x1,z0,z1],minX,maxX,minZ,maxZ}
 begin(start,spec,goal,T,o={}){
  const nav=this.nav,NH=this.NH,MK=NH-1,HQ=NH/16,U=2*Math.PI/NH,{g,from,mode,stamp,done,hp,hk,vs,vv,vp}=this,gen=++this.gen
  const eff=Float32Array.from(nav.eff),{first,h,nx,nz,cellOf}=nav,clr=Float32Array.from(nav.hcl||nav.clr),x0=nav.x0,z0=nav.z0
  if(spec.lift<0.1){const dc=nav.dragClr();for(let n=0;n<nav.N;n++)if(dc[n]<clr[n])clr[n]=dc[n]}
  if(spec.lift<0.1)for(let n=0;n<nav.N;n++)if(clr[n]<eff[n])eff[n]=clr[n]
  let k0=Math.round(start.a/U);const phi=start.a-k0*U;k0=((k0%NH)+NH)%NH
  const ox=clamp(start.x-nav.nx_(start.n),-0.12,0.12),oz=clamp(start.z-nav.nz_(start.n),-0.12,0.12)
  const D=[],B=[],F=[],cap=this.cap,feet=spec.feet&&(spec.lift??0.3)>=0.1?spec.feet:null
  for(let k=0;k<NH;k++){const an=k*U+phi,c=Math.cos(an),s=Math.sin(an);D.push(spec.discs.map(q=>[q.x*c+q.z*s,-q.x*s+q.z*c,q.r,q.p?1:0]));B.push(goal.box(an));if(feet)F.push(feet.map(q=>[q[0]*c+q[1]*s,-q[0]*s+q[1]*c]))}
  const v=spec.v,w=spec.w,m0=o.margin??0.05,hv=v/(o.W??1.25),hoff=o.hoff??1.2,lift=spec.lift??0.3
  const maxPop=o.maxPop||9000,cw=o.cw??0.12
  const calc=(s,n,k)=>{ // summed violation (metres) and comfort penalty
   const c0=cellOf[n],X=x0+(c0%nx+.5)*CELL+ox,Z=z0+(((c0/nx)|0)+.5)*CELL+oz,L=D[k],y=h[n];let vm=0,pen=0
   for(let i=0;i<L.length;i++){const q=L[i];let m=-1
    if(q[0]===0&&q[1]===0)m=n
    else{const a=((X+q[0]-x0)/CELL)|0,b=((Z+q[1]-z0)/CELL)|0;if(a<0||b<0||a>=nx||b>=nz){vm+=2;continue}
     const kk=b*nx+a
     if(q[3]){let bd=1.3;for(let u=first[kk];u<first[kk+1];u++){const d=Math.abs(h[u]-y);if(d<bd){bd=d;m=u}}}
     else{let hi=-1e9;for(let u=first[kk];u<first[kk+1];u++){const d=h[u]-y;if(d>lift+0.03){if(d<1.2){vm+=0.4+0.2*d}continue}if(d>-1.9&&d>hi){hi=d;m=u}}}
     if(m<0){vm+=1.2;continue}}
    const r=q[2]+(q[3]?0:m0);let e=eff[m],cl=clr[m]
    if(e<r+0.12&&e>r-0.14){ // refine near-contact clearance by bilinear interpolation
     const fx=(X+q[0]-x0)/CELL-0.5,fz=(Z+q[1]-z0)/CELL-0.5,ia=Math.floor(fx),ib=Math.floor(fz),tx=fx-ia,tz=fz-ib
     if(ia>=0&&ib>=0&&ia+1<nx&&ib+1<nz){const a0=nav.at(ib*nx+ia,h[m],0.3),a1=nav.at(ib*nx+ia+1,h[m],0.3),a2=nav.at(ib*nx+nx+ia,h[m],0.3),a3=nav.at(ib*nx+nx+ia+1,h[m],0.3)
      if(a0>=0&&a1>=0&&a2>=0&&a3>=0){const w0=(1-tx)*(1-tz),w1=tx*(1-tz),w2=(1-tx)*tz,w3=tx*tz;e=eff[a0]*w0+eff[a1]*w1+eff[a2]*w2+eff[a3]*w3;cl=clr[a0]*w0+clr[a1]*w1+clr[a2]*w2+clr[a3]*w3}}
    }
    if(e<r){if(cl<r)vm+=r-Math.min(cl,e);pen+=(r-e)*3}
    else if(e<r+0.3)pen+=(r+0.3-e)*cw
   }
   if(feet){const f=F[k];for(let i=0;i<f.length;i++){const a=((X+f[i][0]-x0)/CELL)|0,b=((Z+f[i][1]-z0)/CELL)|0;if(a<0||b<0||a>=nx||b>=nz)continue;const kk=b*nx+a;for(let u=first[kk];u<first[kk+1];u++){const d=h[u]-y;if(d>lift-0.06&&d<1.2){vm+=0.1+0.3*d;break}}}}
   vs[s]=gen;vv[s]=vm;vp[s]=pen
  }
  let sz=0
  const push=(n,f)=>{if(sz>=cap)return;let i=sz++;while(i>0){const p=(i-1)>>1;if(hk[p]<=f)break;hk[i]=hk[p];hp[i]=hp[p];i=p}hk[i]=f;hp[i]=n}
  const pop=()=>{const t=hp[0],n=hp[--sz],f=hk[sz];let i=0;for(;;){let q=2*i+1;if(q>=sz)break;if(q+1<sz&&hk[q+1]<hk[q])q++;if(hk[q]>=f)break;hk[i]=hk[q];hp[i]=hp[q];i=q}hk[i]=f;hp[i]=n;return t}
  const H=n=>Math.max(0,T[n]-hoff)/hv
  const s0=start.n*NH+k0;g[s0]=0;from[s0]=-1;stamp[s0]=gen;push(s0,H(start.n))
  calc(s0,start.n,k0);const vst=vv[s0]>0?vv[s0]+0.02:0
  let found=-1,pops=0,bestS=-1,bestH=1e9,cs=0,pv=0
  const relax=(nn,k2,cost,md)=>{const ns=nn*NH+k2;if(done[ns]===gen)return;const f=g[cs]+cost;if(stamp[ns]===gen&&f>=g[ns]-1e-6)return
   if(vs[ns]!==gen)calc(ns,nn,k2)
   const q=vv[ns];if(q>0&&q>pv+0.004&&!(q<=vst&&g[cs]<0.35))return
   const f2=f+vp[ns]*(cost+0.02)*2+(q>0?0.4+4*q:0);if(stamp[ns]===gen&&f2>=g[ns]-1e-6)return;g[ns]=f2;stamp[ns]=gen;from[ns]=cs;mode[ns]=md;push(ns,f2+H(nn))}
  const tr=U/w,auto=spec.auto,spin=spec.spin
  let GR=null,rc=tr+0.03/HQ
  if(!auto){GR=[];for(let k=0;k<NH;k++){const an=k*U+phi,c=Math.cos(an),s=Math.sin(an);GR.push(spec.grips.map(q=>[q.x*c+q.z*s,-q.x*s+q.z*c]))}
   const lm=Math.max(...spec.grips.map(q=>hyp(q.x,q.z)));rc=lm*U/v+0.06/HQ}
  // heading index closest to each move direction (phi shifted)
  const DK=DIR16.map((_,q)=>((Math.round((q*U16-phi)/U)%NH)+NH)%NH)
  const self=this
  const run=budget=>{const lim=pops+budget;if(self.gen!==gen)return {done:true,res:null,stale:true}
  while(sz){
   if(pops>=lim)return {done:false,res:null}
   const s=pop();if(done[s]===gen)continue;done[s]=gen;pops++
   const n=(s/NH)|0,k=s%NH,c=cellOf[n],i=c%nx,j=(c/nx)|0
   {const X=x0+(i+.5)*CELL+ox,Z=z0+(j+.5)*CELL+oz,e=B[k];if(Z+e[2]>=goal.minZ&&X+e[0]>goal.minX&&X+e[1]<goal.maxX&&Z+(goal.ref?0:e[3])<goal.maxZ){found=s;break}}
   if(pops>maxPop)break
   const hh=T[n];if(hh<bestH){bestH=hh;bestS=s}
   if(vs[s]!==gen)calc(s,n,k)
   pv=vv[s];cs=s
   const kp=(k+1)&MK,km=(k+MK)&MK
   relax(n,kp,rc,3);relax(n,km,rc,4)
   for(let q=0;q<16;q++){
    const d=DIR16[q],a=i+d[0],b=j+d[1];if(a<0||b<0||a>=nx||b>=nz)continue
    const mk=(j+(d[1]>>1))*nx+i+(d[0]>>1);const mn=nav.at(mk,h[n],0.45);if(mn<0||clr[mn]<0.28&&clr[mn]<clr[n])continue
    const m=nav.at(b*nx+a,h[mn],0.45);if(m<0||T[m]>1e5)continue
    const len=LEN16[q]+Math.abs(h[m]-h[n])*0.4
    if(auto){
     let dl=DK[q]-k;if(dl>NH/2)dl-=NH;if(dl<-NH/2)dl+=NH;const ad=Math.abs(dl)
     if(ad<=HQ)relax(m,DK[q],Math.max(len/v,ad*tr),1)
     if(spin){relax(m,k,len/(v*0.8)+0.01,2);const cr=Math.max(len/(v*0.85),tr*1.1)+0.01;relax(m,kp,cr,5);relax(m,km,cr,6)}
     else if(ad>HQ){const sg=dl>0?1:-1,tv=len/(v*(ad>4*HQ?0.6:0.8)),nr=Math.max(1,Math.min(ad,Math.round(tv/tr)));relax(m,(k+sg*nr+NH*4)&MK,Math.max(tv,nr*tr),1)
      relax(m,k,len/(v*0.78)+0.01,2)}
    }else{
     relax(m,k,len/v,1)
     const G0=GR[k],dx=d[0]*CELL,dz=d[1]*CELL
     for(let u=0;u<2;u++){const k2=u?km:kp,G1=GR[k2];let mx=0;for(let e=0;e<2;e++){const l=hyp(dx+G1[e][0]-G0[e][0],dz+G1[e][1]-G0[e][1]);if(l>mx)mx=l}
      relax(m,k2,Math.max(mx,len)/v+0.01,u?6:5)}
    }
   }
  }
  self.pops=pops
  let e=found;if(e<0){if(o.partial===false||bestS<0)return {done:true,res:null};e=bestS}
  const P=[];for(let s=e;s>=0;s=from[s])P.push(s);P.reverse()
  return {done:true,res:{s:P.map(s=>{const n=(s/NH)|0,k=s%NH;return {n,k,m:mode[s],x:nav.nx_(n)+ox,z:nav.nz_(n)+oz,y:h[n],a:k*U+phi}}),cost:g[e],ok:found>=0,pops}}}
  return {run}
 }
}

// ---------- brain: task selection and execution ----------
const VEMPTY=5.4, GRAV=22
const bigTurn=(o,c)=>{const s=c.shape.get(o.shapeId);return Math.max(s.width,s.depth)>=1.45}
const p0=p=>p.canControl&&!p.heldItemId
class Bot{
 constructor(map,opt){
  this.map=map;this.c=new Core(map);this.nav=this.c.nav;this.opt=opt||{};this.L=map.levelId
  this.job=[null,null];this.bad=new Map();this.duo=null;this.T=null;this.Tt=-999
  this.dbg=this.opt.debug?(...a)=>this.opt.debug(...a):null
  const t=map.truck,n=this.nav;this.starts=[];{const NH=this.L===2?32:16;this.planners=[new Planner(this.nav,NH),new Planner(this.nav,NH)]};this.planner=this.planners[0]
  for(let x=t.minX+0.6;x<t.maxX-0.55;x+=0.15){const k=n.at(n.cell(x,t.minZ-0.25),0.05,0.4);if(k>=0)this.starts.push(k)}
  this.stat={};this.wins=this.L===3&&!this.opt.nothrow?this.initWins():[]
 }
 // ---------- throwing out of windows onto a cushion ----------
 initWins(){
  const m=this.map,out=[]
  for(const p of m.passages){if(p.type!=='window'||p.floor<2)continue
   for(const s of m.surfaces){if(s.material!=='cushion')continue
    const cx=s.center.x,cz=s.center.z,fl=m.floors[p.floor-1].groundY;let bd=1e9,w=null
    const P=p.points,seg=[];for(let i=0;i<P.length;i++)for(let k=i+1;k<P.length;k++){const d=hyp(P[i].x-P[k].x,P[i].z-P[k].z);if(d<0.9)seg.push([P[i],P[k]])}
    for(const [a,e] of seg)for(let f=0;f<=1;f+=0.1){const x=a.x+(e.x-a.x)*f,z=a.z+(e.z-a.z)*f;if(Math.min(...[p.start,p.end].map(q=>hyp(q.x-x,q.z-z)))<0.7)continue;const d=hyp(cx-x,cz-z);if(d<bd){bd=d;w={x,z}}}
    if(!w||bd>4.2)continue
    const a=Math.atan2(cx-w.x,cz-w.z);out.push({id:p.id,glass:p.glassId,floor:p.floor,y:fl,x:w.x,z:w.z,a,nx:Math.sin(a),nz:Math.cos(a),cu:{x:cx,z:cz,y:s.topY??0.33},F:new Map()})}}
  for(const w of out)this.winField(w,0.42)
  return out
 }
 winOpen(W){if(W.open)return true;if(this.c.walls.some(q=>q.glassId===W.glass&&q.off)||this.c.walls.some(q=>q.off&&q.kind==='glass'&&hyp(q.poly[0][0]-W.x,q.poly[0][1]-W.z)<1&&Math.abs(q.y0-W.y-0.25)<0.3))W.open=true;return !!W.open}
 corridor(W){ // items standing right in front of a window
  if(W.ct===this.t)return W.cb;W.ct=this.t;const S=[];for(const o of this.st.items){if(!this.c.live(o)||o.holders.length||Math.abs(o.bottomY-W.y)>1.0||o.kg>this.capFor(0)||((this.thrown||{})[o.id]||0)>=3||(this.bad.get(o.id)||0)>this.t+60)continue;let d=9;for(let k=0.1;k<=1.9;k+=0.3)d=Math.min(d,this.c.dist(o,W.x-W.nx*k,W.z-W.nz*k));if(d<0.62)S.push(o.id)}
  return W.cb=S
 }
 winField(W,r){ // distance to the standing spot of a window
  const key=Math.round(r*20);let T=W.F.get(key);if(T)return T
  const nav=this.nav;nav.setDyn([]);const s=nav.node(W.x-W.nx*1.1,W.z-W.nz*1.1,W.y);nav.path(-1,-1,{starts:[s],flood:true,r:key/20,c:key/20+0.35,k:1.2})
  T=new Float32Array(nav.N);for(let n=0;n<nav.N;n++)T[n]=nav.done[n]===nav.gen&&Math.abs(nav.h[n]-W.y)<1?nav.g[n]:1e6
  W.F.set(key,T);return T
 }
 throwH(o,q){const M=this.thM||78.8,s=clamp(Math.sqrt(1.25/(1+2.35*o.kg/M)),0.46,1.12);return [(3.4+4.7*q)*s,(3.7+3.6*q)*Math.sqrt(s)]}
 fallT(V,drop){let y=0,v=V,t=0;while(y>-drop&&t<3){v+=(-GRAV-0.55*v)/60;y+=v/60;t+=1/60}return t}
 aim(i,j,a,o){ // final phase at the window: line up, charge, release. true while in control
  const W=j.thr,p=this.P[i],c=this.c,s=c.shape.get(o.shapeId),dx=o.center.x-p.center.x,dz=o.center.z-p.center.z,hd=hyp(dx,dz),th=Math.atan2(dx,dz)
  const dl=angd(o.yaw,th),half=Math.abs(Math.cos(dl))*s.depth/2+Math.abs(Math.sin(dl))*s.width/2,open=this.winOpen(W)
  j.ds=Math.max(0.8,hd+half+0.08)
  const u=W.x-p.center.x,w=W.z-p.center.z,al=u*W.nx+w*W.nz,la=u*W.nz-w*W.nx // distance to the wall and lateral offset
  const ea0=angd(W.a,th)
  if(!j.am){if(Math.abs(la)<0.55&&al<j.ds+0.45&&al>0.3&&Math.abs(p.center.y-0.62-W.y)<0.5&&(Math.abs(ea0)<0.55||j.path&&j.path.i>=j.path.s.length-2&&this.t-(j.pe=j.pe||this.t)>20)){j.am=this.t}else return false}
  if(this.t-j.am>1200){j.am=0;j.thr=null;j.path=null;this.log('P'+(i+1),'aim timeout',o.id);return false}
  const want=open?Math.max(0.5,Math.min(j.ds,hd-0.1)):j.ds,ef=al-want,ea=angd(W.a,th)
  a.x=0;a.z=0
  if(j.ch===undefined){
   const rot=Math.abs(ea)>0.3&&!j.rd;if(!rot&&!j.rd){j.rd=1;j.sb=undefined}
   const sc=rot?Math.abs(ea):Math.max(0,Math.abs(ef)-0.12);if(j.sb===undefined||sc<j.sb-0.02){j.sb=sc;j.as=this.t}
   const stall=this.t-j.as>(rot?Math.abs(ea)<0.8?30:90:30)
   if(this.dbg&&(this.t-j.am)%30===0)this.log('   aim P'+(i+1),o.id,'al',al.toFixed(2),'la',la.toFixed(2),'ea',ea.toFixed(2),'ef',ef.toFixed(2),'ds',j.ds.toFixed(2),'hd',hd.toFixed(2),'v',hyp(o.velocity.x,o.velocity.z).toFixed(2),'st',stall?1:0,'free',(j.bd??9).toFixed(2))
   if(rot&&stall){j.rd=1;j.sb=undefined}
   if(!stall&&rot){a.spin=ea>0?1:-1;if(al<j.ds+0.1){a.x=-W.nx*0.4;a.z=-W.nz*0.4}return true}
   const v=hyp(o.velocity.x,o.velocity.z)
   if(!stall&&(ef>0.12||ef<-0.18||Math.abs(la)>0.5)){const f=clamp(ef*2.2,-0.6,0.8),l=Math.abs(la)>0.5?clamp(la*1.5,-0.6,0.6):0;a.x=W.nx*f+W.nz*l;a.z=W.nz*f-W.nx*l;a.lock=true;return true}
   if(v>0.6&&this.t-j.as<60)return true
   // choose a free landing point
   const all=[...this.st.items,...this.st.animals].filter(q=>c.live(q)&&q.id!==o.id&&hyp(q.center.x-W.cu.x,q.center.z-W.cu.z)<3&&q.center.y<1.6),m=this.P[1-i];let best=null
   const drop=o.bottomY-W.cu.y,hs1=hyp(s.width,s.depth)*0.46,hsm=Math.max(s.width,s.depth)/2,dh=Math.max(0,o.bottomY-W.y-0.25),hn=Math.abs(W.nx*Math.cos(o.yaw)-W.nz*Math.sin(o.yaw))*s.width/2+Math.abs(W.nx*Math.sin(o.yaw)+W.nz*Math.cos(o.yaw))*s.depth/2,need=(W.x-o.center.x)*W.nx+(W.z-o.center.z)*W.nz+hn+0.3
   const Rg=[];for(let q=0;q<=1.001;q+=0.1){const [H,V]=this.throwH(o,q),U=H+0.35;Rg.push({q,U,R:U*(open?1:0.93)*(1-Math.exp(-0.55*this.fallT(V,drop)))/0.55,tc:(V+Math.sqrt(V*V+2*GRAV*dh))/GRAV})}
   const j2=this.job[1-i],o2=j2&&c.obj.get(j2.id),h2=m.heldItemId
   for(let gx=-1.44;gx<=1.45;gx+=0.36){const ux0=W.cu.x+gx-o.center.x,uz0=W.cu.z-o.center.z,ul=hyp(ux0,uz0)||1,ux=ux0/ul,uz=uz0/ul,ct=ux*W.nx+uz*W.nz
    for(const g of Rg){const X=o.center.x+ux*g.R,Z=o.center.z+uz*g.R,out=Math.max(0,Math.abs(X-W.cu.x)+hsm-1.95)+Math.max(0,Math.abs(Z-W.cu.z)+hsm-1.95),pen=Math.max(0,need-(open?g.U:g.U*0.68)*ct*g.tc*0.92);if(hyp(X-W.cu.x,Z-W.cu.z)>1.9)continue
     let d=2;for(const q of all){const r=c.shape.get(q.shapeId);for(const bk of [0,0.45,-0.35])d=Math.min(d,hyp(q.center.x-X+ux*bk,q.center.z-Z+uz*bk)-hyp(r.width,r.depth)*0.46-hs1)}
     if(m.center.y<1.8){for(const f of [0,0.5,1])d=Math.min(d,hyp(m.center.x+m.velocity.x*f-X,m.center.z+m.velocity.z*f-Z)-(h2?1.0:0.5)-hs1);if(o2&&hyp(o2.center.x-W.cu.x,o2.center.z-W.cu.z)<3.2)d=Math.min(d,hyp(o2.center.x-X,o2.center.z-Z)-1.15-hs1)}
     const v=clamp(d,-0.6,0.3)*5-out*6-pen*9+(Z-W.cu.z)*0.2+(o.kg>this.capFor(1-i)?Math.abs(X-W.cu.x)*0.9:-Math.abs(X-W.cu.x)*0.1);if(!best||v>best.v)best={v,d,X,Z,q:g.q}}}
   if(!best)best={v:0,d:1,X:W.cu.x,Z:W.cu.z,q:0.3}
   j.bd=best.d
   if(best.d<(o.fragile&&o.value>300?0.2:0.02)){let rk=o.fragile?o.value:o.value*0.1;for(const q of all){const r=c.shape.get(q.shapeId);if(hyp(q.center.x-best.X,q.center.z-best.Z)<(hyp(r.width,r.depth)+hyp(s.width,s.depth))*0.46+0.05)rk+=q.value*(q.fragile?0.6:0.1)}
    const can=all.some(q=>q.center.y<1.6&&q.type!=='animal'&&q.kg<=this.capFor(1-i)&&hyp(q.center.x-W.cu.x,q.center.z-W.cu.z)<2.6)||o2||hyp(m.center.x-W.cu.x,m.center.z-W.cu.z)<2.6 // waiting only helps if the partner can clear something
    if(this.t-j.am<(!can?(o.fragile?200:60):rk>300&&this.t<14500?900:240))return true}
   const D=hyp(best.X-o.center.x,best.Z-o.center.z),bq=best.q
   j.ch=0;j.cn=Math.max(1,Math.round(bq*60/1.26));j.dir=[(best.X-o.center.x)/D,(best.Z-o.center.z)/D];j.tq=bq;j.tg=best;this.c.drop={i,x:best.X,z:best.Z,r:0.55+hyp(s.width,s.depth)*0.46,t1:this.t+j.cn+100}
  }
  if(j.ch<j.cn){j.ch++;a.charge=true;a.lock=true;if(j.ch>=j.cn){a.x=j.dir[0];a.z=j.dir[1];a.lock=false}return true}
  a.charge=false;a.lock=false;a.x=j.dir[0];a.z=j.dir[1]
  this.log('P'+(i+1),'THROW',o.id,o.name,o.kg,'v',o.value,'q',j.tq.toFixed(2),'took',((this.t-j.t0)/60).toFixed(1),'est',j.est.toFixed(1),'to',j.tg.X.toFixed(1),j.tg.Z.toFixed(1),'open',open)
  this.thrown=this.thrown||{};this.thrown[o.id]=(this.thrown[o.id]||0)+1;this.bad.set(o.id,this.t+80);this.job[i]=null;return true
 }
 log(...a){if(this.dbg)this.dbg(this.t,...a)}
 capFor(i){return this.P[i].capacityKg}
 field(){ // cost from truck line to every node, for loaded movement
  if(this.t-this.Tt<90&&this.T)return this.T
  const nav=this.nav;nav.setDyn(this.staticDyn());nav.path(-1,-1,{starts:this.starts,flood:true,r:0.42,c:0.95,k:2})
  const T=this.T||(this.T=new Float32Array(nav.N));for(let n=0;n<nav.N;n++)T[n]=nav.done[n]===nav.gen?nav.g[n]:1e6
  this.Tt=this.t;return T
 }
 fieldFor(r){ // static distance field for a load needing clearance r
  const key=Math.round(r*20);this.ff=this.ff||new Map();let T=this.ff.get(key);if(T)return T
  const nav=this.nav;nav.setDyn([]);nav.path(-1,-1,{starts:this.starts,flood:true,r:key/20,c:key/20+0.35,k:1.2})
  T=new Float32Array(nav.N);for(let n=0;n<nav.N;n++)T[n]=nav.done[n]===nav.gen?nav.g[n]:1e6
  this.ff.set(key,T);return T
 }
 halfWidth(discs){let w=9;for(let k=0;k<8;k++){const a=k*Math.PI/8,c=Math.cos(a),s=Math.sin(a);let lo=1e9,hi=-1e9;for(const q of discs){const u=q.x*c+q.z*s;lo=Math.min(lo,u-q.r);hi=Math.max(hi,u+q.r)}w=Math.min(w,(hi-lo)/2)}return clamp(w,0.36,1.3)}
 staticDyn(){const l=this.c.dynFor(0,new Set(['mate']));return l}
 // -------- item evaluation for a single carrier
 soloSpeed(i,o){const cap=this.capFor(i);if(o.kg>cap)return 0.8;const base=o.kg<=0.6*cap?1:0.5;const sk=this.P[i].equipment.skates?1.25:1
  return base===1?(5.1-0.02*o.kg)*sk:2.85*sk}
 pickNodes(i,o,best,TT){ // nodes from which o can be grabbed, minimising approach+carry time
  const nav=this.nav,c=this.c,T=TT||this.T,s=c.shape.get(o.shapeId),R=1.12,rad=Math.max(s.width,s.depth)*0.72+R
  const v1=VEMPTY*(this.P[i].equipment.skates?1.25:1),v2=this.soloSpeed(i,o)
  let bn=-1,bt=best??1e9
  const j0=Math.floor((o.center.z-rad-nav.z0)/CELL),j1=Math.ceil((o.center.z+rad-nav.z0)/CELL),i0=Math.floor((o.center.x-rad-nav.x0)/CELL),i1=Math.ceil((o.center.x+rad-nav.x0)/CELL)
  const hs=s.height/2
  for(let j=Math.max(0,j0);j<=Math.min(nav.nz-1,j1);j++)for(let q=Math.max(0,i0);q<=Math.min(nav.nx-1,i1);q++){
   const k=j*nav.nx+q
   for(let n=nav.first[k];n<nav.first[k+1];n++){
    if(nav.done[n]!==nav.gen)continue
    const y=nav.h[n];if(o.center.y-hs-y>1.2||o.center.y-hs-y<-1.2)continue
    const x=nav.nx_(n),z=nav.nz_(n)
    const app=nav.g[n]/v1,car=T[n]/v2;let t=app+car
    if(t>=bt)continue
    if(o.type==='animal'){if(hyp(o.center.x-x,o.center.z-z)>s.width/2+0.95)continue}
    const [px,pz,d]=c.nearest(o,x,z);if(d>R||d<0.3)continue
    // swing penalty: angle between item direction and carry direction
    const nx=this.down(n,T);if(nx>=0){const a=Math.atan2(o.center.x-x,o.center.z-z),b=Math.atan2(nav.nx_(nx)-x,nav.nz_(nx)-z);const da=Math.abs(angd(a,b));t+=da*(0.13+0.004*o.kg)}
    if(t>=bt)continue
    if(d>0.05&&c.segBlocked(x,z,px,pz,c.isHigh(o,y)?Math.max(y+0.62,o.center.y-hs+0.06):y+0.62))continue
    bt=t;bn=n
   }
  }
  return bn<0?null:{n:bn,t:bt}
 }
 down(n,TT){ // a few steps down the truck field
  const nav=this.nav,T=TT||this.T;let m=n
  for(let s=0;s<5;s++){let b=m;for(let q=0;q<8;q++){const u=nav.nb[m*8+q];if(u>=0&&T[u]<T[b])b=u}if(b===m)break;m=b}
  return m===n?-1:m
 }
 usable(o){
  if(!this.c.live(o)||o.holders.length||o.state==='charge')return false
  const b=this.bad.get(o.id);if(b&&b>this.t)return false
  return true
 }
 claimed(i,id){const j=this.job[1-i];return j&&j.id===id||this.duo&&this.duo.id===id}
 candidates(){return [...this.st.items,...this.st.animals]}
 roleUp(){ // which player stays upstairs throwing things out
  if(!this.wins.length||this.upOff)return -1;if(this.upT===this.t)return this.upR;this.upT=this.t
  let v=0,n=0;const cap=this.capFor(0);for(const o of this.st.items){if(!this.c.live(o)||o.holders.length||o.kg>cap||((this.thrown||{})[o.id]||0)>=2)continue;const b=this.bad.get(o.id);if(b&&b>this.t+1200)continue;if(!this.wins.some(q=>Math.abs(o.bottomY-q.y)<1.3))continue;v+=o.value;n++}
  const upst=this.P[0].center.y>3,left=(18000-this.t)/60;return this.upR=left>14&&(v>2500||upst&&v>250)?0:-1
 }
 choose(i,soft){
  const nav=this.nav,c=this.c;this.field()
  nav.setDyn(c.dynFor(i));const a=c.pnode(i);if(a<0)return null
  nav.path(a,-1,{flood:true,r:0.36,c:0.55,k:1.5,soft:!!soft})
  let best=null
  const left=(18000-this.t)/60
  const cargoLeft=this.st.items.filter(o=>c.live(o)).length,up=this.roleUp()
  for(const o of this.candidates()){
   if(!this.usable(o)||this.claimed(i,o.id))continue
   if(o.kg>this.capFor(i)||this.duoOnly(o))continue
   if(o.type!=='animal'&&cargoLeft<=2&&this.st.animals.some(q=>c.live(q)&&q.kg<200)&&left>12)continue
   let r=this.pickNodes(i,o),W=null
   if(this.wins.length&&o.type!=='animal'&&((this.thrown||{})[o.id]||0)<2&&o.kg<=this.capFor(i)){const w=this.wins.find(q=>Math.abs(o.bottomY-q.y)<1.3);if(w){const q=this.pickNodes(i,o,undefined,this.winField(w,0.42));if(q&&(!r||q.t+3.6<r.t)){r=q;W=w}}}
   if(!r||up===i&&!W&&!soft)continue
   let t=r.t+(W?4.0:0.7);if(t>left-0.3)continue
   let v=o.value;if(o.species==='ram')v*=1.6
   if(W&&!this.winOpen(W)&&o.fragile)v*=0.15
   if(W){const cb=this.corridor(W);if(cb.length)v*=cb.includes(o.id)?1.6:0.06;if(!this.winOpen(W))v*=o.kg<0.6*this.capFor(i)?1.3:0.6}
   if(this.L===1&&o.kg>0.6*this.capFor(i)){if(o.bottomY>2&&o.kg>50){v*=bigTurn(o,c)?0.06:0.3;t*=1.6}else if(bigTurn(o,c)){v*=0.65;t*=1.4}}
   if(up>=0&&up!==i&&o.bottomY<1.6&&o.type!=='animal'&&this.wins.some(q=>hyp(q.cu.x-o.center.x,q.cu.z-o.center.z)<2.5)){const jj=this.job[1-i];v*=1.5*(jj&&jj.am&&jj.bd<0.02?2:1)}
   if(this.topped(o)>100)v*=0.2
   let s=v/(t+0.4);if(up>=0&&up!==i&&o.bottomY>6)s*=0.05
   if(W&&up===i&&o.kg>this.capFor(1-i))s*=0.05 // the partner cannot clear it: throw it late
   if(!best||s>best.s)best={s,id:o.id,n:r.n,t:r.t+0.7,W}
  }
  return best
 }
 climb(i,W){const nav=this.nav,n=nav.node(W.x-W.nx*1.1,W.z-W.nz*1.1,W.y);return nav.done[n]===nav.gen?nav.g[n]/VEMPTY:0}
 // --------- single player execution
 startSolo(i,b){this.job[i]={k:'solo',id:b.id,ph:0,n:b.n,t0:this.t,est:b.t,thr:b.W||null};this.log('P'+(i+1),'go',b.id,this.c.obj.get(b.id).name,'est',b.t.toFixed(1))}
 fail(i,why,sec=8){const j=this.job[i];if(j){const f=this.sf=this.sf||{};f[j.id]=(f[j.id]||0)+1;sec*=Math.min(8,Math.pow(1.8,f[j.id]-1));this.bad.set(j.id,this.t+sec*60);this.log('P'+(i+1),'FAIL',j.id,why)}this.job[i]=null}
 solo(i,a){
  const j=this.job[i],c=this.c,nav=this.nav,p=this.P[i],o=c.obj.get(j.id)
  if(!c.live(o)){this.job[i]=null;return}
  if(j.ph===0){
   if(p.heldItemId){ // grabbed something
    if(p.heldItemId===j.id){j.ph=1;j.path=null;j.t1=this.t}
    else{ // wrong object: just deliver it
     this.log('P'+(i+1),'wrong grab',p.heldItemId,'wanted',j.id);const w=c.obj.get(p.heldItemId);if(w&&w.type!=='animal'&&(w.kg>0.6*this.capFor(i)||w.value<250)&&(j.wg||0)<2){j.wg=(j.wg||0)+1;a.use=true;j.use=this.t+12;return}
     if((j.wg||0)>=2)this.bad.set(j.id,this.t+900);this.job[i]={k:'solo',id:p.heldItemId,ph:1,t0:this.t,t1:this.t,est:5};return this.solo(i,a)}
   }else{
    if(o.holders.length){this.job[i]=null;return}
    if(j.thr&&Math.abs(o.bottomY-j.thr.y)>1.3||j.y0!==undefined&&j.y0-o.bottomY>2){this.job[i]=null;return}
    if(j.y0===undefined)j.y0=o.bottomY
    if(this.t-j.t0>(j.est+6)*60){return this.fail(i,'approach timeout')}
    if(j.refine===undefined){const s=c.shape.get(o.shapeId);j.refine=!j.thr&&o.type!=='animal'&&Math.max(s.width,s.depth)>=1.45?this.grabList(i,o):[];j.qi=0}
    if(j.qi<j.refine.length)this.refineGrab(i,j,o)
    const moved=j.ox===undefined||hyp(o.center.x-j.ox,o.center.z-j.oz)>0.35
    if(!j.path||(this.t-j.tp)>=24||moved||j.path.off>0.6){
     if(!j.fix&&(moved&&j.ox!==undefined||j.n<0||(this.t-(j.tn||j.t0))>90)){ // recompute grab node
      this.field();nav.setDyn(c.dynFor(i));const s=c.pnode(i);nav.path(s,-1,{flood:true,r:0.36,c:0.55,k:1.5,maxCost:o.type==='animal'?14:1e9});const r=this.pickNodes(i,o,undefined,j.thr?this.winField(j.thr,0.42):null);if(!r){return this.fail(i,'no grab node',4)}j.n=r.n;j.tn=this.t
     }
     j.ox=o.center.x;j.oz=o.center.z
     nav.setDyn(c.dynFor(i));j.path=nav.path(c.pnode(i),j.n,{r:0.36,c:0.55,k:1.5});j.tp=this.t
     if(!j.path){return this.fail(i,'no path',4)}
    }
    const [x,z,rem]=c.follow(i,j.path,0.36);{const s=this.steer(i,x,z);a.x=s[0];a.z=s[1]}
    if(this.t>=(j.use||0)){
     const q=c.canGrab(i,j.id,o.type==='animal'||this.t-j.t0>(j.est+3)*60)
     if(q){const lim=rem<0.45?1.31:o.type==='animal'?1.3:1.0
      // grab as soon as in reach when we are close to the chosen spot, or already past the ideal
      if(q.d<lim||rem<0.3){a.use=true;a.lock=q.lock;j.use=this.t+3}}
     else if(rem<0.2){j.stuck=(j.stuck||0)+1;if(j.stuck===6&&o.type!=='animal'){nav.setDyn(c.dynFor(i));const f=c.findGrab(i,j.id,p.center.x,p.center.z);if(f){j.n=f.n;j.fix=true;j.path=null;this.log('P'+(i+1),'shift',j.id)}}if(o.type!=='animal'){const d=hyp(o.center.x-p.center.x,o.center.z-p.center.z);a.x=(o.center.x-p.center.x)/d*0.5;a.z=(o.center.z-p.center.z)/d*0.5}if(j.stuck>50){return this.fail(i,'cannot grab')}}
    }
   }
  }
  if(j.ph===1){
   if(p.heldItemId!==j.id){const f=this.slips=this.slips||{};f[j.id]=(f[j.id]||0)+1;if(f[j.id]>1)this.bad.set(j.id,this.t+240*f[j.id]);this.job[i]=null;return}
   this.carry(i,j,a,o)
  }
 }
 grabList(i,o){ // diverse standing spots around a large object with approach estimates
  const nav=this.nav,c=this.c;this.field();nav.setDyn(c.dynFor(i));const s=c.pnode(i);nav.path(s,-1,{flood:true,r:0.36,c:0.55,k:1.5})
  const v=this.soloSpeed(i,o),L=this.gripSpots(o,0.75).filter(q=>nav.done[q.n]===nav.gen).map(q=>({...q,app:nav.g[q.n]/VEMPTY,e:nav.g[q.n]/VEMPTY+this.T[q.n]/v})).sort((a,b)=>a.e-b.e),out=[]
  for(const q of L){if(out.every(r=>hyp(r.x-q.x,r.z-q.z)>0.5))out.push(q);if(out.length>=10)break}
  return out
 }
 refineGrab(i,j,o){ // evaluate the carry plan for each candidate grab spot, spread over steps
  const c=this.c,nav=this.nav,r=j.refine[j.qi]
  if(!j.ev){const hd=hyp(o.center.x-r.x,o.center.z-r.z),th=Math.atan2(o.center.x-r.x,o.center.z-r.z);nav.setDyn(c.dynFor(i,new Set([o.id])));const q=this.soloSpec(i,o,clamp(hd+0.1,0.4,2.7),angd(o.yaw,th),o.kg<=0.6*this.capFor(i)?'carry':'strain');j.ev=this.planners[i].begin({n:r.n,x:r.x,z:r.z,a:th},q.spec,q.goal,q.T,{maxPop:45000,margin:0.04,cw:0.3})}
  const q=j.ev.run(9000);if(!q.done)return
  j.ev=null;j.qi++;if(q.res&&q.res.ok){const s=q.res.cost+r.app;if(j.bs===undefined||s<j.bs-0.1){j.bs=s;j.n=r.n;j.fix=true;j.path=null}}
  if(j.qi>=j.refine.length)this.log('P'+(i+1),'grab side',o.id,(j.bs??-1).toFixed(1),'of',j.refine.length)
 }
 soloSpec(i,o,hold,dl,style,W){
  const c=this.c,t=this.map.truck,p=this.P[i],drag=style==='drag',sk=p.equipment.skates?1.2:1
  const discs=[{x:0,z:0,r:0.36,p:1},...this.localDiscs(o,0,hold,dl)]
  const spec={discs,v:drag?0.85:style==='strain'?2.85*sk:4.9*sk,w:this.omega(o,style),auto:true,lift:drag?0.05:style==='strain'?0.26:0.45,hold,feet:this.L===1||this.L===3?this.feet(o,0,hold,dl):null}
  spec.spin=discs.length>10||hold>1.25||style==='strain'
  if(W){const s=c.shape.get(o.shapeId),ds=Math.max(0.8,hold+Math.abs(Math.cos(dl))*s.depth/2+Math.abs(Math.sin(dl))*s.width/2+0.1),X=W.x-W.nx*ds,Z=W.z-W.nz*ds;return {spec,T:this.winField(W,this.halfWidth(discs)-0.04),goal:{box:a=>Math.abs(angd(a,W.a))<0.35?[0,0,0,0]:[1e9,1e9,-1e9,0],minX:X-0.35,maxX:X+0.35,minZ:Z-0.2,maxZ:Z+0.35,ref:1}}}
  const lead=drag?-0.02:0.35
  return {spec,T:this.fieldFor(this.halfWidth(discs)-0.04),goal:{box:a=>{const e=c.boxExt(o,a+dl);return [e.x0+Math.sin(a)*hold,e.x1+Math.sin(a)*hold,e.z0+Math.cos(a)*hold,0]},minX:t.minX+0.05,maxX:t.maxX-0.05,minZ:t.minZ-lead,maxZ:t.maxZ-0.5,ref:1}}
 }
 deliverGoal(o,e){ // node goal in front of truck where item footprint fits
  const t=this.map.truck,m=0.12
  return {x0:t.minX-e.x0+m,x1:t.maxX-e.x1-m}
 }
 feet(o,cx,cz,dl){ // corners and long-edge points of the footprint
  if(o.type==='animal')return null;const s=this.c.shape.get(o.shapeId),out=[],cy=Math.cos(dl),sy=Math.sin(dl)
  for(const q of (s.parts&&s.parts.length?s.parts:[{offset:{x:0,y:0,z:0},width:s.width,depth:s.depth}])){const a=(q.width??s.width)/2-0.05,b=(q.depth??s.depth)/2-0.05,U=a>0.5?[-1,0,1]:[-1,1],V=b>0.5?[-1,0,1]:[-1,1]
   for(const e of U)for(const f of V){if(!e&&!f)continue;const u=q.offset.x+e*a,v=q.offset.z+f*b;out.push([cx+u*cy+v*sy,cz-u*sy+v*cy])}}
  return out
 }
 localDiscs(o,cx,cz,dl){ // discs covering the object, centre (cx,cz) in local frame, yaw offset dl
  const s=this.c.shape.get(o.shapeId),out=[]
  if(o.type==='animal')return [{x:cx,z:cz,r:s.width/2}]
  const cy=Math.cos(dl),sy=Math.sin(dl)
  const add=(u,v,r)=>out.push({x:cx+u*cy+v*sy,z:cz-u*sy+v*cy,r})
  for(const q of (s.parts&&s.parts.length?s.parts:[{offset:{x:0,y:0,z:0},width:s.width,depth:s.depth}])){
   const w=q.width??s.width,d=q.depth??s.depth,ox=q.offset.x,oz=q.offset.z,m=Math.min(w,d),r=m/2,L=Math.max(w,d)/2-r
   if(L<0.02)add(ox,oz,r+0.02)
   else{const n=Math.max(1,Math.ceil(L/0.32));for(let k=-n;k<=n;k++){const t=L*k/n;add(ox+(w>d?t:0),oz+(w>d?0:t),r+0.02)}}
   if(m>0.45)for(const [a,e] of [[-1,-1],[1,-1],[1,1],[-1,1]])add(ox+a*(w/2-0.1),oz+e*(d/2-0.1),0.125)
  }
  return out
 }
 omega(o,style){const K=style==='carry'?6.1:style==='strain'?4.1:2.5;return clamp(K/(1+2.15*o.kg/70)*0.8,0.5,4.2)}
 released(i,o,force){ // is dropping now going to land the footprint inside the truck
  const t=this.map.truck,h=Math.max(0,o.bottomY-t.groundY),vy=o.velocity.y,tf=(vy+Math.sqrt(Math.max(0,vy*vy+2*GRAV*h)))/GRAV
  if(o.bottomY>=1.2)return false
  if(o.fragile&&!force&&h+Math.max(0,vy)*vy/40>0.405)return false
  const w=o.type==='animal'?0:(o.angularVelocity&&Number.isFinite(o.angularVelocity.y)?o.angularVelocity.y:0),e0=this.c.boxExt(o),e1=Math.abs(w)>0.05?this.c.boxExt(o,o.yaw+w*(tf+0.06)):e0
  const e={x0:Math.min(e0.x0,e1.x0),x1:Math.max(e0.x1,e1.x1),z0:Math.min(e0.z0,e1.z0),z1:Math.max(e0.z1,e1.z1)}
  const big=e.x1-e.x0>1.4||e.z1-e.z0>1.4,m=big?0.05:0.02,vx=o.velocity.x*tf,vz=o.velocity.z*tf
  const za=o.center.z+Math.min(vz*0.75,vz*1.2),zb=o.center.z+Math.max(vz*0.75,vz*1.3),xa=o.center.x+Math.min(vx*0.8,vx*1.2),xb=o.center.x+Math.max(vx*0.8,vx*1.2)
  return za+e.z0>t.minZ+0.02+m&&zb+e.z1<t.maxZ-0.02&&xa+e.x0>t.minX+0.02+m&&xb+e.x1<t.maxX-0.02-m&&o.center.z+e.z1<t.maxZ&&o.center.z+e.z0>t.minZ-1.0
 }
 steer(i,dx,dz,mag=1){ // direction -> input, compensating drift on low grip
  const p=this.P[i],d=hyp(dx,dz);if(d<1e-6)return [0,0];dx/=d;dz/=d
  if(p.grip>0.6)return [dx*mag,dz*mag]
  const vt=4.6*mag,ex=dx*vt-p.velocity.x,ez=dz*vt-p.velocity.z,e=hyp(ex,ez);if(e<0.05)return [dx*mag,dz*mag]
  const g=Math.min(1,e/0.8);return [ex/e*g,ez/e*g]
 }
 vin(wx,wz,vx,vz,kg=0){ // wanted velocity -> input (input acts like acceleration)
  const K=0.3*(1+Math.min(kg,90)/90),x=0.03*wx+K*(wx-vx),z=0.03*wz+K*(wz-vz),l=hyp(x,z);return l>1?[x/l,z/l]:[x,z]
 }
 vctl(dx,dz,ex,ez,vx,vz,vm,s,kg=0,add=0){ // tangent, lateral error, current velocity -> input
  const l=hyp(dx,dz);let wx=0,wz=0;if(l>1e-6){const k=(ex*dx+ez*dz)/(l*l);ex-=k*dx;ez-=k*dz;s=Math.max(0,s+add);wx=dx/l*s;wz=dz/l*s}
  wx+=ex*5;wz+=ez*5;const m=hyp(wx,wz);if(m>vm){wx*=vm/m;wz*=vm/m}
  return this.vin(wx,wz,vx,vz,kg)
 }
 track(pl,x,z,th,look,lm=0.12){ // nearest index and look-ahead on planned states
  const S=pl.s;let bi=pl.i||0,bd=1e9
  for(let q=pl.i||0;q<Math.min(S.length,(pl.i||0)+14);q++){const d=hyp(S[q].x-x,S[q].z-z)+Math.abs(angd(S[q].a,th))*lm;if(d<bd-1e-9){bd=d;bi=q}}
  pl.i=bi;pl.off=hyp(S[bi].x-x,S[bi].z-z)
  let q=bi,acc=0;while(q+1<S.length&&acc<look){if(S[q+1].m===3||S[q+1].m===4){if(acc>0.1)break}acc+=hyp(S[q+1].x-S[q].x,S[q+1].z-S[q].z);q++}
  return {bi,q,acc}
 }
 carry(i,j,a,o){
  const c=this.c,nav=this.nav,p=this.P[i],t=this.map.truck
  if(j.thr&&this.aim(i,j,a,o))return
  if(!j.thr&&o.fragile&&(j.nb||0)<3&&!this.released(i,o)&&this.released(i,o,true)){ // too high for a fragile load: step back and come again
   j.hi=(j.hi||0)+1;if(j.hi>10){j.hi=0;j.nb=(j.nb||0)+1;j.back=this.t+42;j.path=null;j.pj=null;this.log('P'+(i+1),'back off',o.id,o.bottomY.toFixed(2))}}
  if(j.back){if(this.t<j.back&&p.center.z>t.minZ-1.6){a.x=0;a.z=-0.8;a.lock=true;j.st=this.t;return}j.back=0;j.path=null;j.np=0}
  if(!j.thr&&this.released(i,o,(j.nb||0)>=3)){a.use=true;a.x=0;a.z=-1;this.job[i]=null;this.log('P'+(i+1),'drop',o.id,o.value,'took',((this.t-j.t0)/60).toFixed(1),'est',j.est.toFixed(1));this.bad.set(o.id,this.t+70);return}
  const dx=o.center.x-p.center.x,dz=o.center.z-p.center.z,hd=hyp(dx,dz),th=Math.atan2(dx,dz)
  const style=p.carryStyle||'carry',drag=style==='drag'
  if(!j.pj&&((!j.path&&this.t>=(j.np||0))||j.path&&(this.t-j.tp>=(j.path.ok?clamp(j.path.pops/60,45,240):40)||j.path.off>(j.spec&&j.spec.spin?0.8:0.5)&&this.t-j.tp>(j.spec&&j.spec.spin?25:8)||this.t%10===0&&this.blockedAhead(j,i)))){
   this.field();const sq=this.soloSpec(i,o,clamp(hd,0.4,2.7),angd(o.yaw,th),style,j.thr),spec=sq.spec,goal=sq.goal,discs=spec.discs;j.T=sq.T
   nav.setDyn(c.dynFor(i));const n=c.pnode(i)
   j.nspec=spec;const big=discs.length>10||style==='strain',big0=discs.length>10;j.pj=this.planners[i].begin({n,x:p.center.x,z:p.center.z,a:th},spec,goal,j.T,{maxPop:big?(j.path||!j.mg?60000:130000):spec.spin?50000:16000,margin:big?(j.mg||(this.L===1&&p.center.y>1.7&&!j.m2?0.2:0.09)):0.05,cw:big?0.5:0.12});j.tp=this.t
  }
  if(j.pj){const r=j.pj.run(9000);if(r.done){j.pj=null;const pl=r.res;j.spec=j.nspec;j.tp=this.t;if((j.spec.discs.length>10||j.spec.spin&&style==='strain')&&!(pl&&pl.ok)&&!j.mg){if(this.L===1&&p.center.y>1.7&&!j.m2)j.m2=1;else j.mg=0.04;if(!j.path)j.np=0;return}
   if(pl&&pl.s.length>1){j.path=pl;pl.i=0;this.blockedAhead(j,i)}else{j.np=this.t+15;j.nopath=(j.nopath||0)+1;if(!j.path){if(j.nopath>4){a.use=true;return this.fail(i,'no carry plan',20)}}}
  }}
  const bgL=!!(j.spec&&j.spec.spin);if(j.sx===undefined||hyp(p.center.x-j.sx,p.center.z-j.sz)>0.35||Math.abs(angd(th,j.sth||0))>(bgL?0.25:0.5)){j.sx=p.center.x;j.sz=p.center.z;j.sth=th;j.st=this.t}
  {const st=this.t-j.st,lim=drag?200:bgL?110:60
  if(st>lim+300){a.use=true;this.log('P'+(i+1),'stuck carry',o.id,p.center.x.toFixed(1),p.center.z.toFixed(1));return this.fail(i,'stuck',6)}
  if(st>lim){const u=st-lim,ph=Math.floor(u/50),f=u%50;if(f===1)j.path=null;if(f<24){const an=th+Math.PI+(ph%2?1:-1)*(0.5+0.6*Math.floor(ph/2));a.x=Math.sin(an);a.z=Math.cos(an);a.lock=ph%3===0;a.spin=a.lock?0:(ph%2?1:-1);j.path=null;j.pj=null;j.np=this.t+3;return}}}
  {const n0=c.pnode(i),T0=j.T||this.T,tv=n0>=0?T0[n0]:1e6;if(j.wT===undefined||tv<j.wT-0.5){j.wT=tv;j.wt=this.t}else if(this.t-j.wt>(drag?900:bigTurn(o,c)?600:330)){a.use=true;this.log('P'+(i+1),'no progress',o.id);return this.fail(i,'no progress',o.type==='animal'?3:12)}}
  if(!j.path){a.x=0;a.z=0;return}
  const S=j.path.s,bigL=!!(j.spec&&j.spec.spin),tr=this.track(j.path,p.center.x,p.center.z,th,bigL?0.33:hyp(p.velocity.x,p.velocity.z)>3?0.6:0.42,bigL?1.0:0.12)
  let q=S[tr.q],nx=S[Math.min(S.length-1,tr.bi+1)]
  if(tr.acc<0.02&&(nx.m===3||nx.m===4)){ // rotate in place
   a.spin=nx.m===3?1:-1;a.x=0;a.z=0;if(bigL&&p.grip>0.5){const u=this.vin(clamp((nx.x-p.center.x)*4,-1.2,1.2),clamp((nx.z-p.center.z)*4,-1.2,1.2),p.velocity.x,p.velocity.z,o.kg);a.x=u[0];a.z=u[1];if(hyp(a.x,a.z)<0.06){a.x=0;a.z=0}}
  }else{
   let ux=q.x-p.center.x,uz=q.z-p.center.z
   if(!j.thr&&tr.q>=S.length-1&&j.path.ok){ // run through the goal into the truck
    ux=clamp(q.x-p.center.x,-0.3,0.3);uz=0.8}
   const be=c.boxExt(o),slowIn=tr.q>=S.length-1&&j.path.ok&&be.z1-be.z0>1.7?0.45:1
   if(bigL&&p.grip>0.6&&(j.thr||!(tr.q>=S.length-1&&j.path.ok))){const s0=S[tr.bi],s1=S[Math.min(S.length-1,tr.bi+2)],vm=style==='strain'?2.85:4.9,tg=S[Math.min(S.length-1,tr.bi+1)].tight||s0.tight,eh=Math.abs(angd(s0.a,th)),sp=(tg?(style==='strain'?0.8:0.6):style==='carry'&&(o.value>2500||o.fragile)?0.72:1)*(tg?clamp(1.25-eh/0.24,0,1):clamp(1.6-eh/0.5,0.2,1)),u=this.vctl(s1.x-s0.x,s1.z-s0.z,s0.x-p.center.x,s0.z-p.center.z,p.velocity.x,p.velocity.z,vm*1.15,vm*sp,o.kg);a.x=u[0];a.z=u[1];const l=hyp(a.x,a.z);if(l>1){a.x/=l;a.z/=l}}
   else{const [x,z]=this.steer(i,ux,uz);a.x=x;a.z=z
    let vc=this.speedCap(o,S,tr.bi,style);if(slowIn<1)vc=Math.min(vc,2.6);if(this.guard(i,o)<1)vc=Math.min(vc,2.8);if(vc<90&&p.grip>0.3){const d=hyp(ux,uz)||1,u=this.vin(ux/d*vc,uz/d*vc,p.velocity.x,p.velocity.z,o.kg);a.x=u[0];a.z=u[1]}}
   let lk=0,nn=0;for(let u=tr.bi+1;u<=Math.min(S.length-1,tr.bi+2);u++){nn++;if(S[u].m===2)lk++}
   a.lock=nn>0&&lk===nn
   if(bigL){const w=S[Math.min(S.length-1,tr.bi+1)],wy=o.angularVelocity&&o.angularVelocity.y||0,e=angd(w.a,th+wy*0.08),al=Math.abs(angd(w.a,Math.atan2(ux,uz)));a.lock=false
    if(Math.abs(e)>0.07)a.spin=e>0?1:-1;else if(al>0.3)a.lock=true
}
  }
  if(this.t-j.t1>60*45){a.use=true;return this.fail(i,'carry timeout',30)}
 }
 speedCap(o,S,bi,style){ // careful speed for fragile or valuable goods near walls
  if(style!=='carry')return 99;const v=o.value;if(o.fragile?v<250:v<1500)return 99;let near=false;for(let q=bi;q<Math.min(S.length,bi+6);q++)if(S[q].cl<0.36){near=true;break}
  return o.fragile?(near?3.9:4.9):near?3.35:99
 }
 stateBlocked(s,discs){const nav=this.nav,c=Math.cos(s.a),n=Math.sin(s.a)
  for(const d of discs){const m=nav.at(nav.cell(s.x+d.x*c+d.z*n,s.z-d.x*n+d.z*c),s.y,0.75);if(m>=0&&nav.eff[m]<d.r-0.12&&nav.clr[m]>=d.r-0.02)return true}return false}
 clearOf(s,discs){const nav=this.nav,c=Math.cos(s.a),n=Math.sin(s.a);let b=9;for(const d of discs){const m=nav.at(nav.cell(s.x+d.x*c+d.z*n,s.z-d.x*n+d.z*c),s.y,0.75);if(m>=0){const e=Math.min(nav.clr[m],nav.eff[m]+0.05)-d.r;if(e<b)b=e}}return b}
 tight(s,discs){const nav=this.nav,c=Math.cos(s.a),n=Math.sin(s.a);for(const d of discs){const m=nav.at(nav.cell(s.x+d.x*c+d.z*n,s.z-d.x*n+d.z*c),s.y,0.75);if(m>=0&&nav.clr[m]<d.r+0.13)return true}return false}
 blockedAhead(j,i){ // did NEW dynamic obstacles appear on the next planned states
  if(!j.path||!j.spec)return false;const nav=this.nav,S=j.path.s;nav.setDyn(this.c.dynFor(i,j.duo?new Set(['mate',j.id]):null))
  if(!j.path.blk){j.path.blk=new Set();for(let q=0;q<S.length;q++){const s=S[q];s.cl=this.clearOf(s,j.spec.discs);s.tight=s.cl<0.13;if(!s.tight&&j.spec.feet)for(let u=q+1;u<Math.min(S.length,q+4);u++)if(Math.abs(S[u].y-s.y)>0.12){s.tight=true;break}}for(let q=0;q<S.length;q++)if(this.stateBlocked(S[q],j.spec.discs))j.path.blk.add(q);return false}
  for(let q=(j.path.i||0)+2;q<Math.min(S.length,(j.path.i||0)+10);q++)if(!j.path.blk.has(q)&&this.stateBlocked(S[q],j.spec.discs))return true
  return false
 }
 // ---------- two-player carrying ----------
 gripSpots(o,far=0.55){ // candidate standing points around an object with their contact points
  const c=this.c,nav=this.nav,out=[]
  for(let k=0;k<24;k++){const th=k*Math.PI/12
   for(let d=2.6;d>0.3;d-=0.05){const x=o.center.x-Math.sin(th)*d,z=o.center.z-Math.cos(th)*d,[px,pz,q]=c.nearest(o,x,z);if(q<=far){
     const y=o.bottomY,n=nav.at(nav.cell(x,z),y,0.7);if(n<0||nav.clr[n]<0.3)break
     if(c.segBlocked(x,z,px,pz,y+0.62)||c.ambig(o,x,z,px,pz,q))break
     out.push({x,z,px,pz,n,k});break}}}
  return out
 }
 com(o){ // centre of mass of the compound shape in world coordinates
  const s=this.c.shape.get(o.shapeId);if(!s.parts||s.parts.length<2)return o.center
  let m=0,x=0,z=0;for(const q of s.parts){const v=q.width*q.depth*(q.height||1);m+=v;x+=v*q.offset.x;z+=v*q.offset.z}x/=m;z/=m
  const c=Math.cos(o.yaw),n=Math.sin(o.yaw);return {x:o.center.x+x*c+z*n,z:o.center.z-x*n+z*c}
 }
 duoPairs(o){
  const S=this.gripSpots(o),out=[],C=this.com(o)
  for(let a=0;a<S.length;a++)for(let b=0;b<S.length;b++){if(a===b)continue;const A=S[a],B=S[b],dx=B.px-A.px,dz=B.pz-A.pz,L2=dx*dx+dz*dz;if(L2<0.3)continue
   const f=((C.x-A.px)*dx+(C.z-A.pz)*dz)/L2;if(f<0.27||f>0.73)continue
   const e=hyp(A.px+dx*f-C.x,A.pz+dz*f-C.z);if(e>0.26)continue
   if(hyp(A.x-B.x,A.z-B.z)<1.2)continue
   out.push({A,B,q:e+Math.abs(f-0.5)})}
  return out
 }
 duoCap(){return this.P[0].capacityKg+this.P[1].capacityKg}
 evalDuo(o,G){ // G: cost arrays per player; returns ranked list of diverse pairs
  const cap=this.duoCap();if(o.kg>cap&&o.type!=='animal')return null
  const pairs=this.duoPairs(o),R=[],v=o.kg>cap?1.1:o.kg<=0.6*cap?4.4:2.7
  for(const p of pairs){const ta=G[0][p.A.n],tb=G[1][p.B.n];if(ta>1e5||tb>1e5)continue
   const app=Math.max(ta,tb)/VEMPTY,car=Math.min(this.T[p.A.n],this.T[p.B.n])+0.3;if(car>1e5)continue
   R.push({t:app+car/v+p.q*1.2,app,p})}
  R.sort((a,c)=>a.t-c.t);const out=[]
  for(const r of R){if(out.every(q=>hyp(q.p.A.x-r.p.A.x,q.p.A.z-r.p.A.z)+hyp(q.p.B.x-r.p.B.x,q.p.B.z-r.p.B.z)>0.9))out.push(r);if(out.length>=12)break}
  return out.length?{t:out[0].t,list:out,id:o.id}:null
 }
 startDuo(id,list,t){
  this.duo={k:'duo',id,ph:0,list,p:list[0].p,qi:0,t0:this.t,est:t,duo:true,path:null};this.job=[this.duo,this.duo];this.log('DUO go',id,this.c.obj.get(id).name,this.c.obj.get(id).kg,'est',t.toFixed(1))
 }
 endDuo(why,sec){const d=this.duo;if(!d)return;if(why){this.log('DUO FAIL',d.id,why);this.bad.set(d.id,this.t+(sec||10)*60);const f=this.nfail=this.nfail||{};f[d.id]=(f[d.id]||0)+1;if(f[d.id]>3)this.bad.set(d.id,this.t+3600)}this.duo=null;this.job=[null,null]}
 duoSpec(o,g,style){ // planner spec in the object's own frame; g = grips (player offsets)
  const discs=[...this.localDiscs(o,0,0,0),...g.map(q=>({...q,r:0.36,p:1}))]
  const up=(this.L===1||this.L===3)&&o.bottomY>1.2&&style!=='drag' // on stairs the load hangs near the level of the upper carrier
  return {discs,grips:g,v:style==='drag'?0.8:2.7,w:1,auto:false,lift:style==='drag'?0.03:up?0.7:style==='strain'?0.26:0.45,feet:!up&&(this.L===1||this.L===3)?this.feet(o,0,0,0):null}
 }
 duoPlan(o,spec,maxPop,margin=0.04){
  const c=this.c,nav=this.nav,t=this.map.truck
  const drag=spec.v<1,lead=drag?-0.02:0.1,goal={box:a=>{const e=c.boxExt(o,a);return [e.x0,e.x1,e.z0,e.z1]},minX:t.minX+0.05,maxX:t.maxX-0.05,minZ:t.minZ-lead,maxZ:t.maxZ}
  nav.setDyn(c.dynFor(0,new Set(['mate',o.id])));const cy=this.P[0].heldItemId===o.id?(this.P[0].groundY??this.P[0].center.y-0.62):o.bottomY
  let n=nav.at(nav.cell(o.center.x,o.center.z),cy,0.8);if(n<0)n=nav.node(o.center.x,o.center.z,cy)
  return this.planners[0].begin({n,x:o.center.x,z:o.center.z,a:o.yaw},spec,goal,this.fieldFor(this.halfWidth(spec.discs)-0.04),{maxPop,margin,hoff:0.2,cw:0.25})
 }
 toLocal(o,x,z){const u=x-o.center.x,w=z-o.center.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw);return {x:u*c-w*s,z:u*s+w*c}}
 runDuo(A){
  const d=this.duo,c=this.c,nav=this.nav,o=c.obj.get(d.id),P=this.P,t=this.map.truck
  if(!c.live(o)){return this.endDuo()}
  const h0=P[0].heldItemId,h1=P[1].heldItemId
  if(d.ph===0){
   if(h0===d.id&&h1===d.id){d.ph=1;d.t1=this.t;d.path=null}
   else{
    if(h0&&h0!==d.id||h1&&h1!==d.id){for(const i of [0,1])if(P[i].heldItemId&&P[i].heldItemId!==d.id)A[i].use=true;d.ug=(d.ug||0)+1;if(d.ug>3)return this.endDuo('wrong object',3);return}
    if(this.t-d.t0>(d.list[0].app+7)*60)return this.endDuo('approach timeout',12)
    if(d.ox!==undefined&&hyp(o.center.x-d.ox,o.center.z-d.oz)>(o.type==='animal'?0.3:0.45)&&!h0&&!h1){
     if(o.type!=='animal'||this.t-d.t0>1200)return this.endDuo('moved',0.1)
     const f0=this.floodFor(0),f1=f0&&this.floodFor(1),e=f1&&this.evalDuo(o,[f0,f1]);if(!e)return this.endDuo('moved',1)
     d.list=e.list;d.p=e.list[0].p;d.pa0=d.pa1=null;d.ox=o.center.x;d.oz=o.center.z}
    if(d.ox===undefined){d.ox=o.center.x;d.oz=o.center.z}
    if(d.qi<d.list.length&&!h0&&!h1&&o.kg<=this.duoCap()){ // refine the choice of grips with the real planner
     const r=d.list[d.qi];if(!d.ev){const g=[this.toLocal(o,r.p.A.x,r.p.A.z),this.toLocal(o,r.p.B.x,r.p.B.z)],sp=this.duoSpec(o,g,o.kg<=0.6*this.duoCap()?'carry':'strain');d.ev=this.duoPlan(o,sp,this.L===2?(o.value>4000?120000:80000):50000,d.mg0||0.08)}
     const q=d.ev.run(16000);if(q.done){d.qi++;d.ev=null;const pl=q.res;if(pl&&pl.ok){d.nok=(d.nok||0)+1;if(d.nok>=5)d.qi=d.list.length;const s=pl.cost*(o.kg<=0.6*this.duoCap()?0.8:1)+r.app;if(d.bs===undefined||s<d.bs-0.15){d.bs=s;d.p=r.p;d.pa0=d.pa1=null}}
     if(d.qi===d.list.length&&d.bs===undefined&&!d.mg0){d.mg0=0.035;d.qi=0}
     else if(d.qi===d.list.length){this.log('duo pair cost',(d.bs??-1).toFixed(1),d.mg0||0.08);if(d.bs===undefined&&o.kg<=this.duoCap())return this.endDuo('no feasible pair',60)}}
    }
    const S=[d.p.A,d.p.B],rdy=[false,false]
    for(let i=0;i<2;i++){
     const p=P[i];if(!p.canControl)continue
     if(p.heldItemId===d.id){rdy[i]=true;continue}
     const dist=hyp(S[i].x-p.center.x,S[i].z-p.center.z)
     if(dist>0.5){
      const key='pa'+i;if(!d[key]||this.t-d['pt'+i]>=20||d[key].off>0.6){nav.setDyn(c.dynFor(i));d[key]=nav.path(c.pnode(i),S[i].n,{r:0.36,c:0.55,k:1.5});d['pt'+i]=this.t;if(!d[key])return this.endDuo('no path',8)}
      const [x,z]=c.follow(i,d[key],0.36);const s=this.steer(i,x,z);A[i].x=s[0];A[i].z=s[1]
     }else{const k=Math.min(1,dist*3);if(dist>0.08){A[i].x=(S[i].x-p.center.x)/dist*k;A[i].z=(S[i].z-p.center.z)/dist*k}}
     const q=c.canGrab(i,d.id);if(q&&(dist<0.45)){rdy[i]=true;d['lk'+i]=q.lock}
     else if(!q&&dist<0.12){const k='nr'+i;d[k]=(d[k]||0)+1;if(d[k]>12&&d[k]%30===13){nav.setDyn(c.dynFor(i));const f=c.findGrab(i,d.id,p.center.x,p.center.z);if(f){d.p={...d.p,[i?'B':'A']:{...S[i],x:f.x,z:f.z,n:f.n}};this.log('shift P'+(i+1),d.id,f.x.toFixed(2),f.z.toFixed(2))}}}
    }
    if(rdy[0]&&rdy[1]&&this.t>=(d.use||0)&&(d.bs!==undefined||o.kg>this.duoCap()||h0||h1)){
     if(o.type!=='animal'&&o.kg<=this.duoCap()&&!h0&&!h1&&(d.bw||0)<80){ // both contact points must give a balanced lift from where the players really stand
      const q=P.map(p=>{const x=p.center.x+p.velocity.x/60,z=p.center.z+p.velocity.z/60,e=c.nearest(o,x,z);return [e[0],e[1],c.ambig(o,x,z,e[0],e[1],e[2])]}),C=this.com(o),dx=q[1][0]-q[0][0],dz=q[1][1]-q[0][1],f=((C.x-q[0][0])*dx+(C.z-q[0][1])*dz)/(dx*dx+dz*dz||1e-6),e=hyp(q[0][0]+dx*f-C.x,q[0][1]+dz*f-C.z)
      if(f<0.2||f>0.8||e>0.36||q[0][2]||q[1][2]){d.bw=(d.bw||0)+1;return}}
     d.use=this.t+4;for(let i=0;i<2;i++)if(P[i].heldItemId!==d.id){A[i].use=true;A[i].lock=!!d['lk'+i]}d.tries=(d.tries||0)+1;if(d.tries>12)return this.endDuo('grab',10)}
    return
   }
  }
  if(d.ph===1){
   if(h0!==d.id||h1!==d.id){ // lost one grip
    d.lost=(d.lost||0)+1;if(d.lost>4){for(const i of [0,1])if(P[i].heldItemId)A[i].use=true;this.redo={id:d.id,t:this.t+170};return this.endDuo('lost grip',0.01)}return}
   d.lost=0
   if(o.fragile&&P[0].carryStyle==='carry'&&this.t-d.t1>30&&o.center.z>t.minZ-2.5&&o.center.x>t.minX-0.6&&o.center.x<t.maxX+0.6){
    let r=-1,rs=9;for(let i=0;i<2;i++){if(this.capFor(i)<o.kg)continue;const s=Math.abs(Math.atan2(o.center.x-P[i].center.x,o.center.z-P[i].center.z))-(o.kg>0.6*this.capFor(i)?0.8:0);if(s<rs){rs=s;r=i}}
    if(r>=0){A[1-r].use=true;this.log('HAND OVER',o.id,'to P'+(r+1));this.duo=null;this.job=[null,null];this.job[r]={k:'solo',id:o.id,ph:1,t0:d.t0,t1:this.t,est:d.est,ho:1};return}}
   if(o.bottomY>2)d.fu=1
   if(this.L===1&&d.fu&&o.bottomY<1.2&&o.center.x<19.9&&(P[0].groundY??9)<1.1&&(P[1].groundY??9)<1.1){ // foot of the stairs: one strong carrier goes on alone
    const r=[0,1].filter(i=>this.capFor(i)>=o.kg).sort((a,b)=>this.capFor(b)-this.capFor(a))[0]
    if(r!==undefined){A[1-r].use=true;this.log('HAND OVER',o.id,'to P'+(r+1));this.duo=null;this.job=[null,null];this.job[r]={k:'solo',id:o.id,ph:1,t0:d.t0,t1:this.t,est:d.est,ho:1};return}}
   if(this.released(0,o,true)){A[0].use=A[1].use=true;for(let i=0;i<2;i++){A[i].z=-1}this.log('DUO drop',o.id,o.value,'took',((this.t-d.t0)/60).toFixed(1),'est',d.est.toFixed(1));this.bad.set(o.id,this.t+70);this.duo=null;this.job=[null,null];return}
   const style=P[0].carryStyle||'strain',drag=style==='drag',strain=style!=='carry'
   if(drag&&o.kg<=this.duoCap()){d.dr=(d.dr||0)+1;if(d.dr>40){A[0].use=A[1].use=true;return this.endDuo('unbalanced',1)}}
   const cx=o.center.x,cz=o.center.z,th=o.yaw,g=[this.toLocal(o,P[0].center.x,P[0].center.z),this.toLocal(o,P[1].center.x,P[1].center.z)]
   if(!d.pj&&((!d.path&&this.t>=(d.npt||0))||d.path&&(this.t-d.tp>=(d.path.ok?clamp(d.path.pops/60,60,300):40)||d.path.off>0.6&&this.t-d.tp>10||this.t%12===0&&this.blockedAhead(d,0)))){
    d.nspec=this.duoSpec(o,g,style);d.ng=g;d.pj=this.duoPlan(o,d.nspec,d.path||!d.mg?60000:130000,d.mg||0.08);d.tp=this.t}
   if(d.pj){const r=d.pj.run(14000);if(r.done){d.pj=null;const pl=r.res;d.tp=this.t;d.spec=d.nspec;if(!(pl&&pl.ok)&&!d.mg){d.mg=0.035;d.npt=0;if(!d.path)return}
    if(pl&&pl.s.length>1){d.path=pl;pl.i=0;d.g=d.ng;this.blockedAhead(d,0)}else{d.npt=this.t+15;d.np=(d.np||0)+1;if(d.np>4){A[0].use=A[1].use=true;return this.endDuo('no plan',20)}}
   }}
   if(d.sx===undefined||hyp(cx-d.sx,cz-d.sz)>0.3||Math.abs(angd(th,d.sth))>0.25){d.sx=cx;d.sz=cz;d.sth=th;d.st=this.t}
   const st=this.t-d.st,lim=drag?200:75
   if(st>lim+260){A[0].use=A[1].use=true;return this.endDuo('stuck',5)}
   if(st>lim){const u=st-lim,ph=Math.floor(u/50),f=u%50;if(f===1)d.path=null;if(f<26){const an=(ph*2.4+this.t/900)%6.283,w=[Math.sin(an),Math.cos(an)],r=ph%2?1:-1;for(let i=0;i<2;i++){const l=d.g?d.g[i]:g[i],px=l.x*Math.cos(th)+l.z*Math.sin(th),pz=-l.x*Math.sin(th)+l.z*Math.cos(th),m=hyp(px,pz)||1;A[i].x=w[0]*0.6+r*pz/m*0.6;A[i].z=w[1]*0.6-r*px/m*0.6}d.npt=this.t+3;d.path=null;d.pj=null;return}}
   {const T0=this.fieldFor(0.9),nn=nav.at(nav.cell(cx,cz),(P[0].groundY??0),0.8),tv=nn>=0?T0[nn]:1e6;if(d.wT===undefined||tv<d.wT-0.5){d.wT=tv;d.wt=this.t}else if(this.t-d.wt>(drag?1200:o.value>4000?1100:700)){A[0].use=A[1].use=true;return this.endDuo('no progress',0.6)}}
   if(!d.path)return
   const S=d.path.s,lm=Math.max(hyp(d.g[0].x,d.g[0].z),hyp(d.g[1].x,d.g[1].z))
   let bi=d.path.i||0,bd=1e9;for(let q=d.path.i||0;q<Math.min(S.length,(d.path.i||0)+12);q++){const e=hyp(S[q].x-cx,S[q].z-cz)+Math.abs(angd(S[q].a,th))*lm*0.8;if(e<bd-1e-9){bd=e;bi=q}}
   d.path.i=bi;d.path.off=bd
   const look=S[Math.min(S.length-1,bi+2)].tight?0.24:0.42;let q=bi,acc=0;while(q+1<S.length&&acc<look){acc+=Math.max(hyp(S[q+1].x-S[q].x,S[q+1].z-S[q].z),Math.abs(angd(S[q+1].a,S[q].a))*lm);q++}
   const G=S[q],co=Math.cos(G.a),si=Math.sin(G.a),end=q>=S.length-1&&d.path.ok,U=[]
   for(let i=0;i<2;i++){const l=d.g[i],c0=Math.cos(th),s0=Math.sin(th);U.push([G.x-cx+l.x*(co-c0)+l.z*(si-s0),G.z-cz-l.x*(si-s0)+l.z*(co-c0)+(end?0.7:0)])}
   d.dbg=[G.x,G.z,G.a]
   const mx=Math.max(0.2,hyp(...U[0]),hyp(...U[1]))
   if(end){const vm=strain?2.8:3.4;for(let i=0;i<2;i++){const u=this.vin(U[i][0]/mx*vm,U[i][1]/mx*vm,P[i].velocity.x,P[i].velocity.z,o.kg/2);A[i].x=u[0];A[i].z=u[1]}}
   else{const s0=S[bi],s1=S[Math.min(S.length-1,bi+2)],vm=strain?2.8:3.7,sp=S[Math.min(S.length-1,bi+1)].tight?0.7:strain?1:o.value>1500?0.88:1,D=[],R=[]
    const wp=(s,l)=>{const c1=Math.cos(s.a),n1=Math.sin(s.a);return [s.x+l.x*c1+l.z*n1,s.z-l.x*n1+l.z*c1]}
    for(let i=0;i<2;i++){const l=d.g[i],q0=wp(s0,l),q1=wp(s1,l);D.push([q1[0]-q0[0],q1[1]-q0[1]]);R.push([q0[0]-(cx+l.x*Math.cos(th)+l.z*Math.sin(th)),q0[1]-(cz-l.x*Math.sin(th)+l.z*Math.cos(th))])}
    const mxd=Math.max(0.05,hyp(...D[0]),hyp(...D[1])),I=[]
    for(let i=0;i<2;i++){const l=hyp(...D[i])||1,j=1-i,lj=hyp(...D[j])||1,ti=(R[i][0]*D[i][0]+R[i][1]*D[i][1])/l,tj=(R[j][0]*D[j][0]+R[j][1]*D[j][1])/lj,ex=(ti-tj)/2;const u=this.vctl(D[i][0],D[i][1],R[i][0],R[i][1],P[i].velocity.x,P[i].velocity.z,vm*1.2,vm*sp*l/mxd,o.kg/2,ex*4);I.push(u)}
    const ml=Math.max(1,hyp(...I[0]),hyp(...I[1]));for(let i=0;i<2;i++){A[i].x=I[i][0]/ml;A[i].z=I[i][1]/ml}}
   if(this.t-d.t1>40*60){A[0].use=A[1].use=true;return this.endDuo('carry timeout',3)}
  }
 }
 guard(i,o){ // slow down when the held object is about to hit something hard
  const c=this.c,vx=o.velocity.x,vz=o.velocity.z,v=hyp(vx,vz);if(v<3.0)return 1
  const nav=this.nav,y=this.P[i].groundY??this.P[i].center.y-0.62;const polys=c.polys(o)
  let hit=false
  for(const q of this.localDiscs(o,0,0,o.yaw)){for(const f of [0.1,0.2]){const x=o.center.x+q.x+vx*f,z=o.center.z+q.z+vz*f;const m=nav.at(nav.cell(x,z),y,0.75);if(m>=0&&nav.eff[m]<q.r-0.05){hit=true;break}}if(hit)break}
  return hit?0.55:1
 }
 duoOnly(o){ // bulky multi-part exhibits are carried by two
  if(this.L!==2||o.type==='animal'||o.kg<25&&this.c.shape.get(o.shapeId).parts.length===3)return false;const s=this.c.shape.get(o.shapeId);return s.parts&&s.parts.length>1&&Math.max(s.width,s.depth)>=2.3&&((this.nfail||{})[o.id]||0)<3
 }
 floodFor(i){const nav=this.nav,c=this.c;nav.setDyn(c.dynFor(i,new Set(['mate'])));const a=c.pnode(i);if(a<0)return null;nav.path(a,-1,{flood:true,r:0.36,c:0.55,k:1.5});const G=new Float32Array(nav.N);for(let n=0;n<nav.N;n++)G[n]=nav.done[n]===nav.gen?nav.g[n]:1e6;return G}
 topped(o){ // value of small goods still standing on this piece of furniture
  if(this.L!==1||o.type==='animal'||o.holders.length)return 0
  const s=this.c.shape.get(o.shapeId),top=o.bottomY+s.height;let v=0
  for(const q of this.st.items){if(q.id===o.id||q.holders.length||!this.c.live(q)||Math.abs(q.bottomY-top)>0.15||hyp(q.center.x-o.center.x,q.center.z-o.center.z)>Math.max(s.width,s.depth)*0.6)continue;v+=q.value*(q.fragile?1:0.4)}
  return v
 }
 bestDuo(){
  this.field();const c=this.c,left=(18000-this.t)/60;let G=null,best=null;this.duoT=this.t
  for(const o of this.candidates()){
   if(!this.usable(o)||this.opt.force&&o.id!==this.opt.force)continue
   const solo=Math.max(this.capFor(0),this.capFor(1));if(o.kg<=solo&&this.opt.force!==o.id&&!(o.kg>0.6*solo&&o.value>2500)&&!this.duoOnly(o))continue
   if(!G){G=[this.floodFor(0),this.floodFor(1)];if(!G[0]||!G[1])return null}
   const e=this.evalDuo(o,G);if(!e)continue
   const t=e.t+1.6;if(t>left-0.5)continue
   const s=o.value/(2*t+0.5)*(this.topped(o)>100?0.2:1);if(!best||s>best.s)best={s,t,value:o.value,list:e.list,p:e.list[0].p,id:o.id}
  }
  return best
 }
 wantJump(i){ // leave an upper floor through an open window onto the cushion
  const p=this.P[i];if(!this.wins.length||this.opt.nojump||p.center.y<3||p.heldItemId||this.t<(this.noJump||0))return null
  if(this.roleUp()===i)return null
  const W=this.wins.find(w=>Math.abs(p.center.y-0.62-w.y)<0.6&&this.winOpen(w));if(!W)return null
  const b=this.choose(i);if(!b||this.c.obj.get(b.id).center.y>2.2)return null
  return W
 }
 jump(i,a){
  const j=this.job[i],W=j.W,p=this.P[i],nav=this.nav,c=this.c
  if(p.center.y<1.6){this.log('P'+(i+1),'jumped, took',((this.t-j.t0)/60).toFixed(1));this.job[i]=null;return}
  if(this.t-j.t0>540){this.noJump=this.t+1800;this.job[i]=null;return}
  const u=W.x-p.center.x,w=W.z-p.center.z,al=u*W.nx+w*W.nz,la=u*W.nz-w*W.nx
  if(al>1.5||Math.abs(la)>0.6&&al>0.2){if(!j.path||this.t-j.tp>=20){nav.setDyn(c.dynFor(i));j.path=nav.path(c.pnode(i),nav.node(W.x-W.nx*1.1,W.z-W.nz*1.1,W.y),{r:0.36,c:0.55,k:1.5});j.tp=this.t}
   if(!j.path){this.job[i]=null;this.noJump=this.t+600;return}const [x,z]=c.follow(i,j.path,0.36),s=this.steer(i,x,z);a.x=s[0];a.z=s[1];return}
  const f=al<-0.6?0.25:0.8;a.x=W.nx*f+W.nz*clamp(la,-0.4,0.4);a.z=W.nz*f-W.nx*clamp(la,-0.4,0.4);if(al<0.75&&al>0.3&&p.grounded&&this.t%8===0)a.jump=true
 }
 fetchEquip(i,kind){const pk=this.st.changes.pickups.find(q=>q.id===kind);if(!pk||!pk.active||pk.owner)return false
  this.job[i]={k:'equip',kind,x:pk.center.x,z:pk.center.z,y:pk.center.y,t0:this.t};return true}
 equip(i,a){
  const j=this.job[i],p=this.P[i],nav=this.nav,c=this.c,pk=this.st.changes.pickups.find(q=>q.id===j.kind)
  if(!pk.active||p.equipment[j.kind]||this.t-j.t0>480){this.job[i]=null;return}
  if(!j.path||this.t-j.tp>=20){nav.setDyn(c.dynFor(i));j.path=nav.path(c.pnode(i),nav.node(j.x,j.z,j.y),{r:0.36,c:0.55,k:1.5});j.tp=this.t}
  if(!j.path){if(this.t-j.t0>150)this.job[i]=null;else j.tp=this.t-12;return}
  const [x,z,rem]=c.follow(i,j.path,0.36);const s=rem<0.3?[clamp((j.x-p.center.x)*4,-0.7,0.7),clamp((j.z-p.center.z)*4,-0.7,0.7)]:this.steer(i,x,z);a.x=s[0];a.z=s[1]
 }
 next(st){
  this.st=st;this.t=st.tick;this.P=st.players;const c=this.c;c.begin(st)
  const A=[ACT(),ACT()]
  if(this.opt.hook)this.opt.hook(this,st)
  if(this.t===0&&!this.opt.noequip){this.fetchEquip(0,'glove');this.fetchEquip(1,'skates')}
  const free=[0,1].map(i=>!this.job[i]&&this.P[i].canControl)
  if(this.redo){const r=this.redo,o=c.obj.get(r.id);if(this.t>r.t||!c.live(o))this.redo=null;else if(free[0]&&free[1]&&!this.P[0].heldItemId&&!this.P[1].heldItemId){this.redo=null;const keep=this.opt.force;this.opt.force=r.id;const d=this.bestDuo();this.opt.force=keep;if(d&&d.t<14)this.startDuo(d.id,d.list,d.t)}else if(this.P.some(p=>!p.canControl))return c.commit(A)}
  if(!this.opt.noequip&&this.t>60&&this.t<9000&&this.t%7===0)for(let i=0;i<2;i++)if(!this.job[i]&&!this.duo&&p0(this.P[i])&&!this.P[i].equipment.glove&&!(this.job[1-i]&&this.job[1-i].kind==='glove')){const k=this.st.changes.pickups.find(q=>q.id==='glove');if(k&&k.active&&!k.owner&&(this.gf||0)<3&&hyp(k.center.x-this.P[i].center.x,k.center.z-this.P[i].center.z)<14&&Math.abs(k.center.y-this.P[i].center.y)<1.5){this.gf=(this.gf||0)+1;this.fetchEquip(i,'glove');free[i]=false}}
  // joint decision
  if(!this.duo&&!this.opt.noduo&&(free[0]||free[1])){
   if(free[0]&&free[1]&&!this.P[0].heldItemId&&!this.P[1].heldItemId){
    const d=this.roleUp()>=0?null:this.bestDuo(),s0=this.choose(0),s1=this.choose(1);const sr=Math.max(s0?s0.s:0,s1?s1.s:0)*0.5+Math.min(s0?s0.s:0,s1?s1.s:0)*0.5
    if(d&&(d.s>=sr*0.9||this.opt.force||this.hold&&this.hold.id===d.id&&d.s>sr*0.6))this.startDuo(d.id,d.list,d.t)
   }else if(!this.hold){ // one is free: should we wait for the partner for a much better joint job
    const i=free[0]?0:1,o=this.job[1-i]
    if(!this.P[i].heldItemId&&o&&o.k==='solo'&&o.ph===1&&this.t-(this.duoT||-99)>20&&this.roleUp()<0){const q=1-i,n=c.pnode(q),T0=o.T||this.T,rem=n>=0&&T0&&T0[n]<1e5?T0[n]/(this.P[q].carryStyle==='carry'?4.6:2.6)+0.5:9
     if(rem<3.2){const d=this.bestDuo(),s=this.choose(i);if(d&&(!s||d.value/(2*d.t+rem+0.5)>s.s*1.2)){this.hold={i,id:d.id,p:d.p,t:this.t,lim:(rem+1.5)*60};this.log('hold P'+(i+1),d.id,rem.toFixed(1))}}}
   }
  }
  if(this.hold){const h=this.hold,o=c.obj.get(h.id);if(this.duo||this.t-h.t>(h.lim||300)||!this.usable(o)||this.job[h.i]){this.hold=null}}
  if(this.duo)this.runDuo(A)
  else for(let i=0;i<2;i++){
   const p=this.P[i]
   if(!p.canControl){if(this.job[i]&&this.job[i].path)this.job[i].path=null;continue}
   if(this.hold&&this.hold.i===i&&!this.job[i]){ // walk to my side and wait
    const h=this.hold,S=i===0?h.p.A:h.p.B,d=hyp(S.x-p.center.x,S.z-p.center.z);if(d>0.4){if(!h.path||this.t-h.tp>=20){this.nav.setDyn(c.dynFor(i));h.path=this.nav.path(c.pnode(i),S.n,{r:0.36,c:0.55,k:1.5});h.tp=this.t}if(h.path){const [x,z]=c.follow(i,h.path,0.36),s=this.steer(i,x,z);A[i].x=s[0];A[i].z=s[1]}}
    continue}
   if(!this.job[i]&&this.wantJump(i))this.job[i]={k:'jump',W:this.wantJump(i),t0:this.t}
   if(!this.job[i]){
    if(p.heldItemId){this.job[i]={k:'solo',id:p.heldItemId,ph:1,t0:this.t,t1:this.t,est:5}}
    else if(!this.wait||this.wait[i]===undefined||this.t>=this.wait[i]){const b=this.choose(i)||this.choose(i,true);if(b)this.startSolo(i,b);else{this.wait=this.wait||[];this.wait[i]=this.t+30}}
   }
   if(this.job[i]){const k=this.job[i].k;if(k==='equip')this.equip(i,A[i]);else if(k==='jump')this.jump(i,A[i]);else this.solo(i,A[i])}
  }
  return c.commit(A)
 }
}
function createBot(map,opt){
 const b=new Bot(map,opt)
 const next=s=>{
  let A=null
  try{A=b.next(s)}catch(e){ // never let a rare state abort the level: drop all plans and carry on
   b.errs=(b.errs||0)+1;b.lastErr=e
   b.job=[null,null];b.duo=null;b.hold=null;b.redo=null;b.wait=null
   try{b.T=null;b.Tt=-1e9;b.c.drop=null}catch(e2){}
   A=null
  }
  if(!A||!A[0]||!A[1])A=[ACT(),ACT()]
  for(const a of A){if(!Number.isFinite(a.x))a.x=0;if(!Number.isFinite(a.z))a.z=0}
  return A
 }
 return {next,bot:b}
}
return createBot
})(Math,Float32Array,Int32Array,Uint8Array,Map,Set,Array,Number,isFinite)
