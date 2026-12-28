// AI 笨贼大作战 — independent entrant 03 strategy (baseline single-carry ground navigation)
module.exports = function createBot(map) {
  const RES = 0.2;
  const PI = Math.PI;
  const bounds = map.bounds;
  const truck = map.truck;
  const tcx = (truck.minX + truck.maxX) / 2;
  const tcz = (truck.minZ + truck.maxZ) / 2;
  const nx = Math.ceil((bounds.maxX - bounds.minX) / RES);
  const nz = Math.ceil((bounds.maxZ - bounds.minZ) / RES);
  const N = nx * nz;
  const shapeById = Object.create(null);
  for (const sh of map.itemShapes) shapeById[sh.id] = sh;
  const surfaceGround = map.surfaces.filter(s => s.floor === 1 && s.topY < 0.32);
  // Only obstacles that physically intersect the ground-storey body/cargo volume.
  const obs = map.obstacles.filter(o => o.topY > 0.24 && o.bottomY < 2.25).map(o => {
    const yaw = o.yaw || 0;
    return {x:o.center.x,z:o.center.z,hw:o.width/2,hd:o.depth/2,c:Math.cos(yaw),s:Math.sin(yaw),bot:o.bottomY,top:o.topY,id:o.id,type:o.type};
  });

  function insideSurface(s,x,z) {
    if (s.shape === 'box') {
      const yaw = s.yaw || 0, c = Math.cos(yaw), sn = Math.sin(yaw);
      const dx = x - s.center.x, dz = z - s.center.z;
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      return Math.abs(lx) <= s.width / 2 + 1e-6 && Math.abs(lz) <= s.depth / 2 + 1e-6;
    }
    if (s.shape === 'cylinder') {
      const dx=x-s.center.x,dz=z-s.center.z; return dx*dx+dz*dz <= s.radius*s.radius+1e-6;
    }
    if (s.vertices) {
      let inside=false;
      const v=s.vertices;
      for (let i=0,j=v.length-1;i<v.length;j=i++) {
        if (((v[i].z>z)!==(v[j].z>z)) && (x < (v[j].x-v[i].x)*(z-v[i].z)/(v[j].z-v[i].z)+v[i].x)) inside=!inside;
      }
      return inside;
    }
    return false;
  }
  function covered(x,z) {
    for (const s of surfaceGround) if (insideSurface(s,x,z)) return true;
    return false;
  }
  function circleHits(x,z,r,o) {
    const dx=x-o.x,dz=z-o.z;
    const lx=dx*o.c-dz*o.s, lz=dx*o.s+dz*o.c;
    const qx=Math.max(-o.hw,Math.min(o.hw,lx));
    const qz=Math.max(-o.hd,Math.min(o.hd,lz));
    const ex=lx-qx,ez=lz-qz;
    return ex*ex+ez*ez < r*r - 1e-9;
  }
  const cov = new Uint8Array(N);
  const clearGrid = new Float32Array(N);
  for (let j=0;j<nz;j++) for(let i=0;i<nx;i++) {
    const idx=j*nx+i,x=bounds.minX+(i+0.5)*RES,z=bounds.minZ+(j+0.5)*RES;
    if(!covered(x,z)){clearGrid[idx]=-1;continue;}
    cov[idx]=1;let best=1e9;
    for(const o of obs){const dx=x-o.x,dz=z-o.z;const lx=dx*o.c-dz*o.s,lz=dx*o.s+dz*o.c;const qx=Math.max(-o.hw,Math.min(o.hw,lx)),qz=Math.max(-o.hd,Math.min(o.hd,lz));const ex=lx-qx,ez=lz-qz,d2=ex*ex+ez*ez;if(d2<best){best=d2;if(best<1e-12)break;}}
    clearGrid[idx]=Math.sqrt(best);
  }
  const passCache = new Map();
  function getPass(r) {
    const key=Math.round(r*100);
    if (passCache.has(key)) return passCache.get(key);
    const pass=new Uint8Array(N);
    for(let idx=0;idx<N;idx++) if(cov[idx]&&clearGrid[idx]>=r-1e-9) pass[idx]=1;
    passCache.set(key,pass);
    return pass;
  }
  const passBase=getPass(0.38);
  function cellAt(x,z) {
    const i=Math.floor((x-bounds.minX)/RES),j=Math.floor((z-bounds.minZ)/RES);
    if(i<0||j<0||i>=nx||j>=nz)return -1; return j*nx+i;
  }
  function isPass(x,z,pass) { const k=cellAt(x,z); return k>=0&&pass[k]===1; }
  function extraHit(x,z,r,extras) {
    if(!extras)return false;for(const o of extras)if(circleHits(x,z,r,o))return true;return false;
  }
  function lineClear(a,b,pass,extras,clearance) {
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),steps=Math.max(1,Math.ceil(d/(RES*0.35)));
    for(let k=1;k<=steps;k++){const t=k/steps,x=a.x+dx*t,z=a.z+dz*t;if(!isPass(x,z,pass)||extraHit(x,z,clearance,extras))return false;}
    return true;
  }
  function nearestPassable(x,z,pass,maxRing) {
    const i=Math.max(0,Math.min(nx-1,Math.floor((x-bounds.minX)/RES)));
    const j=Math.max(0,Math.min(nz-1,Math.floor((z-bounds.minZ)/RES)));
    if(pass[j*nx+i]) return j*nx+i;
    let best=-1,bd=Infinity; const mr=maxRing||18;
    for(let ring=1;ring<=mr;ring++){
      for(let dj=-ring;dj<=ring;dj++) for(let di=-ring;di<=ring;di++){
        if(Math.abs(di)!==ring&&Math.abs(dj)!==ring)continue;
        const a=i+di,b=j+dj; if(a<0||b<0||a>=nx||b>=nz)continue;
        if(!pass[b*nx+a])continue;
        const x=bounds.minX+(a+0.5)*RES,z=bounds.minZ+(b+0.5)*RES,d=(x-x)*(x-x)+(z-z)*(z-z);
        if(d<bd){bd=d;best=b*nx+a;}
      }
      if(best>=0) return best;
    }
    return -1;
  }
  const DIRS=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
  function makeDynPass(state,base,r,excludeSet,noClutter) {
    const p=base.slice();
    for(const it of state.items){
      if(it.state==='in'||it.state==='broken'||it.value<=0)continue;
      if(excludeSet&&excludeSet.has(it.id))continue;
      const sh=shapeOf(it);if(!sh)continue;
      const yaw=it.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw);
      const o={x:it.center.x,z:it.center.z,hw:sh.width/2,hd:sh.depth/2,c,s};
      const rr=Math.hypot(o.hw,o.hd)+r+RES;
      const i0=Math.max(0,Math.floor((o.x-rr-bounds.minX)/RES)),i1=Math.min(nx-1,Math.floor((o.x+rr-bounds.minX)/RES));
      const j0=Math.max(0,Math.floor((o.z-rr-bounds.minZ)/RES)),j1=Math.min(nz-1,Math.floor((o.z+rr-bounds.minZ)/RES));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const idx=j*nx+i;if(!p[idx])continue;
        const x=bounds.minX+(i+0.5)*RES,z=bounds.minZ+(j+0.5)*RES;
        if(circleHits(x,z,r,o))p[idx]=0;
      }
    }
    // Slick litter (peels/soap) topples a loaded carrier even on ice. Route
    // around every still-active slip hazard with body-radius clearance.
    const clutter=state.changes&&state.changes.clutter||[];
    if(!noClutter)for(const c of clutter){
      if(!c.active||c.spent||!(c.type==='peel'||c.type==='soap'))continue;
      blockCircle(p,c.center.x,c.center.z,(c.radius||0.2)+r+0.025);
    }
    return p;
  }
  function fieldFrom(sx,sz,pass) {
    const start=nearestPassable(sx,sz,pass,18);if(start<0)return null;
    const dist=new Int32Array(N);dist.fill(-1);const parent=new Int32Array(N);parent.fill(-1);
    const q=new Int32Array(N);let qh=0,qt=0;q[qt++]=start;dist[start]=0;
    while(qh<qt){
      const cur=q[qh++],ci=cur%nx,cj=Math.floor(cur/nx);
      for(const d of DIRS){
        const ni=ci+d[0],nj=cj+d[1];if(ni<0||nj<0||ni>=nx||nj>=nz)continue;
        const n=nj*nx+ni;if(!pass[n]||dist[n]>=0)continue;
        if(d[2]>1&&(!pass[cj*nx+ni]||!pass[nj*nx+ci]))continue;
        dist[n]=dist[cur]+1;parent[n]=cur;q[qt++]=n;
      }
    }
    return {dist,parent,start};
  }
  function pathFromField(field,gx,gz,pass,sx,sz) {
    if(!field)return null;const goal=nearestPassable(gx,gz,pass,3);if(goal<0||field.dist[goal]<0)return null;
    const rev=[];let cur=goal;while(cur!==field.start&&cur>=0){rev.push(cur);cur=field.parent[cur];}
    if(cur!==field.start)return null;rev.push(field.start);rev.reverse();
    const pts=rev.map(k=>({x:bounds.minX+((k%nx)+0.5)*RES,z:bounds.minZ+(Math.floor(k/nx)+0.5)*RES}));
    if(isPass(gx,gz,pass))pts.push({x:gx,z:gz});
    const full=[{x:sx,z:sz},...pts];const out=[];let ai=0;
    while(ai<full.length-1){let aj=full.length-1;while(aj>ai+1&&!lineClear(full[ai],full[aj],pass))aj--;out.push(full[aj]);ai=aj;}
    return out;
  }
  const reachCache=new Map();
  function reachFrom(sx,sz,pass) {
    const start=nearestPassable(sx,sz,pass,18);const seen=new Uint8Array(N);if(start<0)return seen;
    const q=new Int32Array(N);let qh=0,qt=0;q[qt++]=start;seen[start]=1;
    while(qh<qt){const cur=q[qh++],ci=cur%nx,cj=Math.floor(cur/nx);
      for(const d of DIRS){const ni=ci+d[0],nj=cj+d[1];if(ni<0||nj<0||ni>=nx||nj>=nz)continue;const n=nj*nx+ni;if(!pass[n]||seen[n])continue;if(d[2]>1&&(!pass[cj*nx+ni]||!pass[nj*nx+ci]))continue;seen[n]=1;q[qt++]=n;}}
    return seen;
  }
  function truckReach(pass,r){
    const key=Math.round(r*100);if(reachCache.has(key))return reachCache.get(key);
    const f=reachFrom(tcx,tcz,pass);reachCache.set(key,f);return f;
  }
  function findPath(sx,sz,gx,gz,pass,extras,clearance) {
    const start=nearestPassable(sx,sz,pass,14), goal=nearestPassable(gx,gz,pass,14);
    if(start<0||goal<0)return null;
    const gscore=new Float32Array(N); gscore.fill(Infinity);
    const parent=new Int32Array(N); parent.fill(-1);
    const closed=new Uint8Array(N);
    const hk=[],hv=[];
    function push(k,v){let i=hk.length;hk.push(k);hv.push(v);while(i>0){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p;}hk[i]=k;hv[i]=v;}
    function pop(){const tk=hk[0],tv=hv[0];const lk=hk.pop(),lv=hv.pop();if(hk.length){let i=0;while(true){let a=2*i+1;if(a>=hk.length)break;if(a+1<hk.length&&hk[a+1]<hk[a])a++;if(hk[a]>=lk)break;hk[i]=hk[a];hv[i]=hv[a];i=a;}hk[i]=lk;hv[i]=lv;}return tv;}
    const gx0=goal%nx,gy0=Math.floor(goal/nx);
    function h(k){const dx=Math.abs(k%nx-gx0),dy=Math.abs(Math.floor(k/nx)-gy0);return (Math.max(dx,dy)+0.41421356*Math.min(dx,dy))*RES;}
    gscore[start]=0;push(h(start),start);
    let found=false;
    while(hk.length){
      const cur=pop(); if(closed[cur])continue; closed[cur]=1; if(cur===goal){found=true;break;}
      const ci=cur%nx,cj=Math.floor(cur/nx);
      for(const d of DIRS){
        const ni=ci+d[0],nj=cj+d[1]; if(ni<0||nj<0||ni>=nx||nj>=nz)continue;
        const n=nj*nx+ni; if(!pass[n]||closed[n])continue;
        if(extras&&extraHit(bounds.minX+(ni+0.5)*RES,bounds.minZ+(nj+0.5)*RES,clearance,extras))continue;
        if(d[2]>1&&(!pass[cj*nx+ni]||!pass[nj*nx+ci]||extraHit(bounds.minX+(ni+0.5)*RES,bounds.minZ+(cj+0.5)*RES,clearance,extras)||extraHit(bounds.minX+(ci+0.5)*RES,bounds.minZ+(nj+0.5)*RES,clearance,extras)))continue;
        const ng=gscore[cur]+d[2]*RES;
        if(ng<gscore[n]){gscore[n]=ng;parent[n]=cur;push(ng+h(n),n);}
      }
    }
    if(!found)return null;
    const rev=[];let cur=goal;while(cur>=0){rev.push(cur);if(cur===start)break;cur=parent[cur];}
    if(rev[rev.length-1]!==start)return null;
    rev.reverse();
    const pts=rev.map(k=>({x:bounds.minX+((k%nx)+0.5)*RES,z:bounds.minZ+(Math.floor(k/nx)+0.5)*RES}));
    if(isPass(gx,gz,pass)) pts.push({x:gx,z:gz});
    // String-pull the grid path into a few straight steering segments.
    const full=[{x:sx,z:sz},...pts];
    const out=[];let ai=0;
    while(ai<full.length-1){let aj=full.length-1;while(aj>ai+1&&!lineClear(full[ai],full[aj],pass,extras,clearance))aj--;out.push(full[aj]);ai=aj;}
    return out;
  }
  function shapeOf(it){return shapeById[it.shapeId];}
  function dynamicObstacles(state,excludeIds) {
    const out=[];const ex=excludeIds||[];
    for(const it of state.items){
      if(it.state==='in'||it.state==='broken'||it.value<=0)continue;
      if(ex.includes(it.id))continue;
      const sh=shapeOf(it);if(!sh)continue;
      const yaw=it.yaw||0;
      out.push({id:it.id,x:it.center.x,z:it.center.z,hw:sh.width/2,hd:sh.depth/2,c:Math.cos(yaw),s:Math.sin(yaw)});
    }
    return out;
  }
  function halfExt(it,sh){const c=Math.abs(Math.cos(it.yaw||0)),s=Math.abs(Math.sin(it.yaw||0));return {x:c*sh.width/2+s*sh.depth/2,z:s*sh.width/2+c*sh.depth/2};}
  function cargoClear(it){const sh=shapeOf(it);return Math.max(0.42,Math.min(sh.width,sh.depth)*0.5+0.13);}
  function cargoPass(it){return getPass(cargoClear(it));}
  function approachPoints(it) {
    const sh=shapeOf(it),c=Math.cos(it.yaw||0),s=Math.sin(it.yaw||0);
    const w=sh.width/2,d=sh.depth/2;
    const outs=[];
    let gx=tcx-it.center.x,gz=tcz-it.center.z;const gl=Math.hypot(gx,gz)||1;gx/=gl;gz/=gl;
    for(const gap of [0.54,0.66,0.82,1.0]) {
      for(const [lx,lz,qx,qz] of [[w+gap,0,w,0],[-w-gap,0,-w,0],[0,d+gap,0,d],[0,-d-gap,0,-d]]) {
        const x=it.center.x+lx*c+lz*s,z=it.center.z-lx*s+lz*c;
        if(isPass(x,z,passBase)) {
          // The segment from the carrier to the nearest point of the load must
          // not be hidden behind a wall/window (even if the spot is walkable).
          const bx=it.center.x+qx*c+qz*s,bz=it.center.z-qx*s+qz*c;
          if(segmentHitsStatic(x,z,bx,bz,0.62))continue;
          const ox=it.center.x-x,oz=it.center.z-z,ol=Math.hypot(ox,oz)||1;
          // Prefer grabbing from the truck-far side so the first pull continues forward.
          const align=(ox/ol)*gx+(oz/ol)*gz;
          outs.push({x,z,align});
        }
      }
    }
    return outs;
  }
  function segmentHitsStatic(ax,az,bx,bz,height) {
    const dx=bx-ax,dz=bz-az,d=Math.hypot(dx,dz),steps=Math.max(1,Math.ceil(d/0.035));
    for(let k=1;k<steps;k++){
      const t=k/steps,x=ax+dx*t,z=az+dz*t;
      for(const o of obs){
        if(!(o.bot<=height&&o.top>=height))continue;
        const ox=x-o.x,oz=z-o.z,lx=ox*o.c-oz*o.s,lz=ox*o.s+oz*o.c;
        if(Math.abs(lx)<o.hw&&Math.abs(lz)<o.hd)return true;
      }
    }
    return false;
  }
  function pointDist(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
  function nearRect(p,it,sh){
    const dx=p.center.x-it.center.x,dz=p.center.z-it.center.z,c=Math.cos(it.yaw||0),s=Math.sin(it.yaw||0);
    const lx=dx*c-dz*s,lz=dx*s+dz*c;
    const ex=Math.max(0,Math.abs(lx)-sh.width/2),ez=Math.max(0,Math.abs(lz)-sh.depth/2);
    return Math.hypot(ex,ez);
  }
  function pointItemDist(x,z,it,sh){
    const dx=x-it.center.x,dz=z-it.center.z,c=Math.cos(it.yaw||0),s=Math.sin(it.yaw||0);
    const lx=dx*c-dz*s,lz=dx*s+dz*c;
    const ex=Math.max(0,Math.abs(lx)-sh.width/2),ez=Math.max(0,Math.abs(lz)-sh.depth/2);
    return Math.hypot(ex,ez);
  }
  function grabPriority(x,z,it,sh,isAnimal){
    let d=pointItemDist(x,z,it,sh);
    if(isAnimal)return d+0.12;
    if(it.bottomY>0.23&&!(it.holders&&it.holders.length))d-=0.57;
    return d;
  }
  function winsGrab(x,z,target,state){
    const tsh=shapeOf(target),ts=grabPriority(x,z,target,tsh,false);
    if(ts>=1.31)return false;
    for(const o of state.items){
      if(o.id===target.id||o.state==='in'||o.state==='broken'||o.value<=0)continue;
      const sh=shapeOf(o);if(!sh)continue;
      if(grabPriority(x,z,o,sh,false)<=ts-0.006)return false;
    }
    for(const o of state.animals){
      if(o.state==='in'||o.state==='charge')continue;
      const sh=shapeOf(o);if(!sh)continue;
      if(grabPriority(x,z,o,sh,true)<=ts-0.006)return false;
    }
    return true;
  }
  function itemInsideTruck(it,sh,margin) {
    const he=halfExt(it,sh),m=margin||0.03;
    return it.center.x-he.x>=truck.minX+m && it.center.x+he.x<=truck.maxX-m && it.center.z-he.z>=truck.minZ+m && it.center.z+he.z<=truck.maxZ-m;
  }
  function findItem(state,id){return state.items.find(x=>x.id===id)||state.animals.find(x=>x.id===id);}
  function activeCargo(it){return it && it.state!=='in' && it.state!=='broken' && it.value>0 && !(it.holders&&it.holders.length);}

  // Precompute static cargo-clearance connectivity during the generous init budget.
  for(const sh of map.itemShapes){
    if(!(sh.width>0)||!(sh.depth>0))continue;
    if(sh.id.startsWith('animal_'))continue;
    const rr=Math.max(0.42,Math.min(sh.width,sh.depth)*0.5+0.13);
    truckReach(cargoPass({shapeId:sh.id}),rr);
  }
  let dynTick=-1,dynPassCache=null,dynFor=-1;
  function blockCircle(pass,x,z,rad){
    const rr=rad+RES,i0=Math.max(0,Math.floor((x-rr-bounds.minX)/RES)),i1=Math.min(nx-1,Math.floor((x+rr-bounds.minX)/RES));
    const j0=Math.max(0,Math.floor((z-rr-bounds.minZ)/RES)),j1=Math.min(nz-1,Math.floor((z+rr-bounds.minZ)/RES));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const idx=j*nx+i;if(!pass[idx])continue;const xx=bounds.minX+(i+0.5)*RES,zz=bounds.minZ+(j+0.5)*RES;if((xx-x)*(xx-x)+(zz-z)*(zz-z)<rad*rad)pass[idx]=0;}
  }
  function playerDynPass(state,k){
    if(state.tick===dynTick&&dynFor===k&&dynPassCache)return dynPassCache;
    const p=makeDynPass(state,passBase,0.38,null),other=state.players[1-k];
    blockCircle(p,other.center.x,other.center.z,0.76);
    dynTick=state.tick;dynFor=k;dynPassCache=p;return p;
  }
  const bots=[0,1].map(i=>({i,phase:'idle',target:null,path:null,pathI:0,pathPass:null,gapAt:null,releaseAt:null,retries:0,lastTick:0,lastX:0,lastZ:0,stuck:0,carryRetries:0}));
  const bannedUntil=new Map();
  const failCount=new Map();
  let logCount=0;
  function dbg(...a){if(logCount<120){logCount++;console.log(...a);}}
  let active=0;
  let lastDeclineLog=-1000;
  let assignBlockUntil=0;
  let gloveStarted=false,gloveDone=map.levelId!==4,gloveCenter=null;

  function steerAlong(p, bot, state) {
    const path=bot.path;
    if(!path||bot.pathI>=path.length) return {x:0,z:0};
    while(bot.pathI<path.length-1 && Math.hypot(p.center.x-path[bot.pathI].x,p.center.z-path[bot.pathI].z)<0.24) bot.pathI++;
    const w=path[bot.pathI]; let dx=w.x-p.center.x,dz=w.z-p.center.z; const d=Math.hypot(dx,dz);
    if(d<0.06)return {x:0,z:0};
    return {x:dx/d,z:dz/d};
  }
  function driveAlong(p,b,state,a,carry) {
    const path=b.path; if(!path||b.pathI>=path.length){a.x=0;a.z=0;return;}
    while(b.pathI<path.length-1 && Math.hypot(p.center.x-path[b.pathI].x,p.center.z-path[b.pathI].z)<0.24) b.pathI++;
    const w=path[b.pathI],dx=w.x-p.center.x,dz=w.z-p.center.z,d=Math.hypot(dx,dz);
    if(d<0.045){a.x=0;a.z=0;return;}
    let mag=1;
    const last=b.pathI===path.length-1;
    if(last){
      mag=Math.max(0.10,Math.min(1,d/1.85));
    } else {
      const n=path[b.pathI+1],ux=dx/(d||1),uz=dz/(d||1),vx=n.x-w.x,vz=n.z-w.z,vl=Math.hypot(vx,vz)||1;
      const bend=ux*(vx/vl)+uz*(vz/vl);
      if(bend<0.94 && d<1.25) mag=Math.max(0.14,Math.min(1,d/1.25));
      // Avoid a hard direction change while still carrying a large velocity.
      if(carry){
        const vx0=p.velocity.x,vz0=p.velocity.z,v0=Math.hypot(vx0,vz0);
        if(v0>0.35){const c=(vx0*vx+vz0*vz)/(v0*(d||1));if(c<-0.25)mag=Math.min(mag,0.35);}
      }
    }
    // Ice is nearly frictionless: constant throttle keeps accelerating. Track a
    // low target speed, pulse the throttle, and coast before every turn/target.
    if(p.friction<0.5||p.grip<0.5){
      const vmax=carry?2.0:2.8,targetSpeed=vmax*Math.min(1,mag),s=Math.hypot(p.velocity.x,p.velocity.z);
      if(s>=targetSpeed){a.x=0;a.z=0;return;}
      const m=Math.min(0.32,Math.max(0.015,(targetSpeed-s)*0.32));
      a.x=dx/d*m;a.z=dz/d*m;return;
    }
    // On firm ground the engine accelerates well past the balance thresholds.
    // Use a velocity target below every loaded fall threshold, with soft throttle
    // and full coasting (safe because the cap itself is below the brake limit).
    let cap=carry?(p.carryStyle==='strain'?4.25:5.0):5.8;
    if(carry&&p.heldItemId){
      const hd=findItem(state,p.heldItemId);if(hd){const hs=shapeOf(hd);if(hs&&Math.max(hs.width,hs.depth)>1.51)cap=Math.min(cap,3.15);}
    }
    const targetSpeed=cap*Math.min(1,mag),s=Math.hypot(p.velocity.x,p.velocity.z);
    if(s>=targetSpeed){a.x=0;a.z=0;return;}
    const m=Math.min(1,Math.max(0.10,(targetSpeed-s)*0.9+0.06));
    a.x=dx/d*m;a.z=dz/d*m;
  }
  function coast(p,a,k){const s=Math.hypot(p.velocity.x,p.velocity.z);if(s>0.08){a.x=p.velocity.x/s*(k||0.16);a.z=p.velocity.z/s*(k||0.16);}}
  function reset(b){b.phase='idle';b.target=null;b.path=null;b.pathI=0;b.pathPass=null;b.retries=0;b.carryRetries=0;b.stuck=0;}
  function assign(bot,p,state,k,claimed) {
    const opts=[];
    const apDbg=[];
    const bannedItems=state.items.filter(x=>x.state!=='in'&&x.state!=='broken'&&x.value>0&&(bannedUntil.get(x.id)||0)>state.tick);
    const dynPass=playerDynPass(state,k);
    const field=fieldFrom(p.center.x,p.center.z,dynPass);
    let nCand=0,nAps=0,nReach=0,nTruck=0;
    if(!field)return false;
    for(const it of state.items){
      if(!activeCargo(it))continue;
      if(claimed.has(it.id))continue;
      if((bannedUntil.get(it.id)||0)>state.tick)continue;
      if(it.holders&&it.holders.length)continue;
      if(it.kg>p.capacityKg+0.01)continue;
      if(!(it.lastFloor===1||it.center.y<2.5))continue;
      const sh=shapeOf(it);if(!sh)continue;
      if(Math.max(sh.width,sh.depth)>1.51&&map.levelId!==2)continue;
      if(map.levelId===2&&Math.max(sh.width,sh.depth)>1.51&&it.kg>80)continue;
      nCand++;
      let aps0=approachPoints(it);if(map.levelId!==3)aps0=aps0.filter(a=>winsGrab(a.x,a.z,it,state));if(!aps0.length)continue;
      aps0=aps0.filter(a=>bannedItems.every(b=>pointItemDist(a.x,a.z,b,shapeOf(b))>1.55));
      if(!aps0.length)continue;
      nAps++;
      if(map.levelId===3&&state.tick-lastDeclineLog>1000){let arr=[];for(const a of aps0){const gg=nearestPassable(a.x,a.z,dynPass,4);arr.push(a.x.toFixed(1)+','+a.z.toFixed(1)+':'+(gg<0?'blk':field.dist[gg]>=0?'ok':'other'));}apDbg.push(it.id+':'+arr.join(' '));}
      const cp=cargoPass(it),cr=cargoClear(it),reach=truckReach(cp,cr);
      const aps=[];
      for(const a of aps0){
        const gi=nearestPassable(a.x,a.z,dynPass,4);if(gi<0||field.dist[gi]<0)continue;nReach++;
        const ti=nearestPassable(a.x,a.z,cp,6);if(ti<0||!reach[ti])continue;nTruck++;
        aps.push({...a,len:field.dist[gi]*RES});
      }
      if(!aps.length)continue;
      aps.sort((a,b)=>(b.align-a.align)||(a.len-b.len));
      const bestA=aps[0];
      const carrySpeed=it.kg>33?1.4:2.8;
      const truckDist=Math.hypot(it.center.x-tcx,it.center.z-tcz);
      const est=bestA.len/4.2+truckDist/carrySpeed+1.6;
      opts.push({it,score:it.value/est,aps,bestA});
    }
    if(!opts.length&&state.tick-lastDeclineLog>180){let vis=0;for(let q=0;q<N;q++)if(field&&field.dist[q]>=0)vis++;lastDeclineLog=state.tick;const qp=(x,z)=>{const gi=nearestPassable(x,z,dynPass,4);return gi<0?'blk':field.dist[gi]>=0?'reach':'far';};dbg('DECLINE',state.tick,k,p.center.x.toFixed(2),p.center.z.toFixed(2),nCand,nAps,nReach,nTruck,'vis',vis,'startCell',field&&field.start,'oldApproach',qp(14.27,17.19),'truck',qp(tcx,tcz),'spawn0',qp(map.spawns[0].center.x,map.spawns[0].center.z),apDbg.join(' | ').slice(0,1700));}
    opts.sort((a,b)=>b.score-a.score);
    for(const o of opts){
      for(const goal of o.aps){
        const path=pathFromField(field,goal.x,goal.z,dynPass,p.center.x,p.center.z);
        if(!path)continue;
        bot.phase='goto';bot.target=o.it.id;bot.path=path;bot.pathI=0;bot.pathPass='base';bot.gapAt=null;bot.retries=0;bot.lastX=p.center.x;bot.lastZ=p.center.z;bot.stuck=0;
        dbg('A',state.tick,bot.i,o.it.id,'v',o.it.value,'kg',o.it.kg,'to',goal.x.toFixed(2),goal.z.toFixed(2),'path',path.length);
        return true;
      }
    }
    return false;
  }
  function planCarry(bot,p,it,state) {
    const sh=shapeOf(it);
    // For single-hand light carry the item sits in front; aim the carrier behind the truck centre.
    // Separate delivery lanes keep the two carriers from meeting head-on in the
    // narrow entrance. Each lane is still well inside the truck boundaries.
    const tw=truck.maxX-truck.minX,lx=truck.minX+tw*0.28,rx=truck.minX+tw*0.72,other=state.players[1-bot.i];
    const goal={x:Math.abs(other.center.x-lx)>=Math.abs(other.center.x-rx)?lx:rx,z:tcz};
    const maxd=Math.max(sh.width,sh.depth),baseClear=cargoClear(it);
    const radii=map.levelId===4?[Math.min(1.65,maxd*0.5+0.95),Math.min(1.45,baseClear+0.65),baseClear+0.40,baseClear+0.24,baseClear+0.12,baseClear]:[baseClear];
    let path=null,used='cargo';
    for(let z=0;z<radii.length;z++){
      const rr=radii[z];if(z>0&&Math.abs(rr-radii[z-1])<0.03)continue;
      const dynCargo=makeDynPass(state,getPass(rr),rr,new Set([it.id]));
      blockCircle(dynCargo,other.center.x,other.center.z,rr+0.35);
      path=findPath(p.center.x,p.center.z,goal.x,goal.z,dynCargo);
      if(path){used='r'+rr.toFixed(2);break;}
    }
    if(!path&&map.levelId===4){
      for(const rr of radii){
        const dynCargo=makeDynPass(state,getPass(rr),rr,new Set([it.id]),true);
        blockCircle(dynCargo,other.center.x,other.center.z,rr+0.35);
        path=findPath(p.center.x,p.center.z,goal.x,goal.z,dynCargo);
        if(path){used='r'+rr.toFixed(2)+'n';break;}
      }
    }
    if(path){bot.path=path;bot.pathI=0;bot.pathPass=used;bot.lastX=p.center.x;bot.lastZ=p.center.z;bot.stuck=0;bot.goalX=goal.x;bot.goalZ=goal.z;dbg('PLAN',state.tick,bot.i,it.id,used,'from',p.center.x.toFixed(2),p.center.z.toFixed(2),'to',goal.x.toFixed(2),goal.z.toFixed(2),'len',path.length);return true;}
    dbg('NOPATH',state.tick,bot.i,it.id,'clear',cargoClear(it),'from',p.center.x.toFixed(2),p.center.z.toFixed(2));
    return false;
  }

  let parking0=null;
  function ensureParking(state) {
    if(parking0)return;
    const dyn=makeDynPass(state,passBase,0.38,null),s0=map.spawns[0].center,s1=map.spawns[1].center;
    const passWithP2=dyn.slice();blockCircle(passWithP2,s1.x,s1.z,0.76);
    const r0=reachFrom(s0.x,s0.z,passWithP2);
    const base=reachFrom(s1.x,s1.z,dyn);let baseCount=0;for(let i=0;i<N;i++)baseCount+=base[i];
    const cand=[];
    for(let idx=0;idx<N;idx++){
      if(!r0[idx]||clearGrid[idx]<0.42)continue;
      const x=bounds.minX+((idx%nx)+0.5)*RES,z=bounds.minZ+(Math.floor(idx/nx)+0.5)*RES;
      if(Math.hypot(x-s1.x,z-s1.z)<1.25||Math.hypot(x-s0.x,z-s0.z)<0.9)continue;
      cand.push({x,z,d:Math.hypot(x-s0.x,z-s0.z),clear:clearGrid[idx],idx});
    }
    cand.sort((a,b)=>(a.d+Math.abs(a.clear-0.6)*0.7)-(b.d+Math.abs(b.clear-0.6)*0.7));
    let chosen=null;
    for(let q=0;q<cand.length&&q<80;q++){
      const c=cand[q],p=dyn.slice();blockCircle(p,c.x,c.z,0.77);
      const seen=reachFrom(s1.x,s1.z,p);let cnt=0;for(let i=0;i<N;i++)cnt+=seen[i];
      const tc=nearestPassable(tcx,tcz,p,3);
      if(tc>=0&&seen[tc]&&cnt>=baseCount-80){chosen=c;break;}
    }
    if(!chosen)chosen={x:s0.x,z:s0.z};
    parking0={x:chosen.x,z:chosen.z};
    dbg('PARK',parking0.x.toFixed(2),parking0.z.toFixed(2),'base',baseCount);
  }

  let p2Parking=null,p2Parked=true;
  function planP2Parking(state) {
    if(p2Parking)return p2Parking;
    const s0=map.spawns[0].center,s1=map.spawns[1].center,dyn=makeDynPass(state,passBase,0.38,null);
    const withP1=dyn.slice();blockCircle(withP1,s0.x,s0.z,0.76);
    const rP2=reachFrom(s1.x,s1.z,withP1),base=reachFrom(tcx,tcz,dyn);
    let baseCount=0;for(let i=0;i<N;i++)baseCount+=base[i];
    const cand=[];
    for(let idx=0;idx<N;idx++){
      if(!rP2[idx]||clearGrid[idx]<0.42)continue;
      const x=bounds.minX+((idx%nx)+0.5)*RES,z=bounds.minZ+(Math.floor(idx/nx)+0.5)*RES;
      if(Math.hypot(x-s0.x,z-s0.z)<1.1)continue;
      cand.push({x,z,d:Math.hypot(x-s1.x,z-s1.z),clear:clearGrid[idx]});
    }
    for(const c of cand)c.far=Math.hypot(c.x-tcx,c.z-tcz);
    cand.sort((a,b)=>(b.far-a.d*0.08)-(a.far-b.d*0.08));
    let chosen=null,bestChoice=null,bestCnt=-1,bestFar=-1;
    for(let q=0;q<cand.length&&q<160;q++){
      const c=cand[q],test=dyn.slice();blockCircle(test,c.x,c.z,0.77);
      const seen=reachFrom(tcx,tcz,test);let cnt=0;for(let i=0;i<N;i++)cnt+=seen[i];
      if(cnt>bestCnt||(cnt===bestCnt&&c.far>bestFar)){bestCnt=cnt;bestChoice=c;bestFar=c.far;}
      if(cnt>=baseCount-2){chosen=c;break;}
    }
    if(!chosen)chosen=bestChoice;
    if(!chosen)chosen={x:s1.x,z:s1.z};
    const f=fieldFrom(s1.x,s1.z,withP1);
    const path=pathFromField(f,chosen.x,chosen.z,withP1,s1.x,s1.z);
    if(!path)throw new Error('no parking path');
    p2Parking={x:chosen.x,z:chosen.z,path};
    dbg('P2PARK',chosen.x.toFixed(2),chosen.z.toFixed(2),'base',baseCount,'bestCount',bestCnt);
    return p2Parking;
  }

  return {next(state) {
    const acts=[{x:0,z:0},{x:0,z:0}];
    if(!p2Parked){
      const plan=planP2Parking(state),b=bots[1],p=state.players[1],a=acts[1];
      if(!b.path){b.path=plan.path;b.pathI=0;b.phase='parking';}
      if(Math.hypot(p.center.x-plan.x,p.center.z-plan.z)<0.22||b.pathI>=b.path.length-1&&Math.hypot(p.center.x-b.path[b.pathI].x,p.center.z-b.path[b.pathI].z)<0.12){p2Parked=true;b.phase='parked';b.path=null;a.x=0;a.z=0;}
      else driveAlong(p,b,state,a,false);
      return acts;
    }
    if(!gloveDone){
      const b=bots[0],p=state.players[0],a=acts[0];
      if(p.equipment.glove){gloveDone=true;reset(b);}
      else if(!gloveStarted){
        gloveStarted=true;
        const g=(state.changes.pickups||[]).find(x=>x.id==='glove'&&x.active);
        if(g){
          gloveCenter=g.center;const dp=playerDynPass(state,0),cands=[];
          for(const rr of [0.24,0.36,0.48])for(let q=0;q<8;q++){const ang=q*Math.PI/4,x=g.center.x+Math.cos(ang)*rr,z=g.center.z+Math.sin(ang)*rr;if(isPass(x,z,dp))cands.push({x,z,d:Math.hypot(x-p.center.x,z-p.center.z)});}
          cands.sort((a,b)=>a.d-b.d);
          for(const c of cands){const path=findPath(p.center.x,p.center.z,c.x,c.z,dp);if(path){b.phase='equip';b.path=path;b.pathI=0;b.lastX=p.center.x;b.lastZ=p.center.z;dbg('GLOVE_GO',state.tick,c.x.toFixed(2),c.z.toFixed(2),'len',path.length);break;}}
        }
      }
      if(!gloveDone){
        if(b.phase==='equip'){
          driveAlong(p,b,state,a,false);
          if(p.equipment.glove||gloveCenter&&Math.hypot(p.center.x-gloveCenter.x,p.center.z-gloveCenter.z)<0.54){dbg('GLOVE_OK',state.tick,p.equipment.glove);reset(b);gloveDone=true;}
          else if(b.pathI>=b.path.length-1&&Math.hypot(p.center.x-b.path[b.pathI].x,p.center.z-b.path[b.pathI].z)<0.08){gloveDone=true;reset(b);}
        } else gloveDone=true;
        return acts;
      }
    }
    // Reserve targets still being serviced by either carrier.
    const claimed=new Set();for(const b of bots){if(b.target&&['goto','grabWait','toTruck','releaseWait'].includes(b.phase))claimed.add(b.target);}
    for(let k=0;k<2;k++){
      const b=bots[k],p=state.players[k],a=acts[k];
      if(active!==k)continue;
      if(k!==0)continue;
      if(b.phase==='returning'){
        const sp=map.spawns[k].center;
        if(Math.hypot(p.center.x-sp.x,p.center.z-sp.z)<0.22||!b.path||!b.path.length){
          reset(b);active=0;dbg('RETREATED',state.tick);continue;
        }
        driveAlong(p,b,state,a,false);
        if(b.pathI>=b.path.length-1&&Math.hypot(p.center.x-b.path[b.pathI].x,p.center.z-b.path[b.pathI].z)<0.12){reset(b);active=0;a.x=0;a.z=0;dbg('RETREATED',state.tick);}
        continue;
      }
      let held=p.heldItemId?findItem(state,p.heldItemId):null;
      if(b.phase==='idle'){
        claimed.delete(b.target);
        if(held){
          if((bannedUntil.get(held.id)||0)>state.tick||p.carryStyle==='drag'||held.kg>p.capacityKg+0.01||!planCarry(b,p,held,state)){bannedUntil.set(held.id,Infinity);a.use=true;b.target=held.id;b.phase='releaseWait';b.releaseAt=state.tick;b.lastX=p.center.x;b.lastZ=p.center.z;claimed.add(b.target);coast(p,a);continue;}
          b.target=held.id;b.phase='toTruck';continue;
        }
        if(state.tick>=assignBlockUntil){
          if(!assign(b,p,state,k,claimed)){assignBlockUntil=state.tick+30;continue;}
        } else continue;
        claimed.add(b.target);
      }
      if(b.phase==='goto'||b.phase==='grabWait'){
        let it=findItem(state,b.target);
        if(!it||it.state==='in'||it.state==='broken'||it.value<=0){reset(b);continue;}
        if(held){
          if((bannedUntil.get(held.id)||0)>state.tick||p.carryStyle==='drag'||held.kg>p.capacityKg+0.01||!planCarry(b,p,held,state)){dbg('RELEASE_AVOID',state.tick,k,held.id);bannedUntil.set(held.id,Infinity);a.use=true;b.target=held.id;b.phase='releaseWait';b.releaseAt=state.tick;b.lastX=p.center.x;b.lastZ=p.center.z;claimed.add(b.target);coast(p,a);continue;}
          b.target=held.id;b.phase='toTruck';b.carryRetries=0;claimed.add(b.target);
          dbg('G',state.tick,k,held.id,'style',p.carryStyle,'off',(held.center.x-p.center.x).toFixed(2),(held.center.z-p.center.z).toFixed(2));
          continue;
        }
        if(b.phase==='grabWait'){
          const dt=state.tick-b.gapAt;
          if(dt>=1){
            if(dt<3)continue;
            // missed: retry the approach briefly
            b.phase='goto';b.retries++;
          }
        }
        const sh=shapeOf(it);const rd=nearRect(p,it,sh);
        const gprog=Math.hypot(p.center.x-b.lastX,p.center.z-b.lastZ);
        if(gprog>0.12){b.lastX=p.center.x;b.lastZ=p.center.z;b.stuck=0;}
        else if(!p.airborne&&p.canControl){b.stuck++;if(b.stuck>100){dbg('PICKSTUCK',state.tick,k,it.id,'at',p.center.x.toFixed(2),p.center.z.toFixed(2));bannedUntil.set(it.id,state.tick+600);reset(b);continue;}}
        const lastW=b.path&&b.path.length?b.path[b.path.length-1]:null;
        const atApproach=lastW&&b.pathI>=b.path.length-1&&Math.hypot(p.center.x-lastW.x,p.center.z-lastW.z)<0.34;
        if(b.phase==='goto'&&atApproach&&rd<1.26&&p.canControl&&!p.airborne){
          a.use=true;b.phase='grabWait';b.gapAt=state.tick;driveAlong(p,b,state,a,false);if(Math.hypot(a.x,a.z)<0.06)coast(p,a);continue;
        }
        driveAlong(p,b,state,a,false);
        continue;
      }
      if(b.phase==='toTruck'||b.phase==='releaseWait'){
        let it=findItem(state,b.target);
        if(!it||it.state==='in'||it.state==='broken'||it.value<=0){
          if(it)dbg('DONE',state.tick,k,it.id,it.state,'score',state.score,'loss',state.loss);
          reset(b);claimed.delete(b.target);
          continue;
        }
        const sh=shapeOf(it);
        if(b.phase==='releaseWait'){
          if(held){
            if(state.tick-b.releaseAt>=2){a.use=true;b.releaseAt=state.tick;}
            continue;
          }
          // Released: wait for the engine's rest/containment check to account it.
          if(state.tick-b.releaseAt>20 && it.state==='floor'){
            dbg('MISS',state.tick,k,it.id,'at',it.center.x.toFixed(2),it.center.z.toFixed(2),'v',it.value);
            claimed.delete(b.target);b.target=null;reset(b);b.phase='returning';
            const sp=map.spawns[k].center;b.path=findPath(p.center.x,p.center.z,sp.x,sp.z,playerDynPass(state,k));b.pathI=0;
            if(!b.path)reset(b);
          }
          if(state.tick-b.releaseAt>240){claimed.delete(b.target);b.target=null;reset(b);b.phase='returning';const sp=map.spawns[k].center;b.path=findPath(p.center.x,p.center.z,sp.x,sp.z,playerDynPass(state,k));b.pathI=0;if(!b.path)reset(b);}
          continue;
        }
        if(!held){
          // The grip was lost. Start over after it comes to rest.
          dbg('LOST',state.tick,k,it.id);
          const fc=(failCount.get(it.id)||0)+1;failCount.set(it.id,fc);if(fc>=2)bannedUntil.set(it.id,state.tick+900);
          reset(b);claimed.delete(b.target);continue;
        }
        const prog=Math.hypot(p.center.x-b.lastX,p.center.z-b.lastZ);
        if(prog>0.12){b.lastX=p.center.x;b.lastZ=p.center.z;b.stuck=0;}
        else {
          b.stuck++;
          if(b.stuck>120 && !itemInsideTruck(it,sh,0.035)){
            dbg('STUCK',state.tick,k,it.id,'at',p.center.x.toFixed(2),p.center.z.toFixed(2),'retry',b.carryRetries);
            if(b.carryRetries<2){b.carryRetries++;if(planCarry(b,p,it,state)){dbg('REPLAN',state.tick,k,b.pathPass,'len',b.path.length);continue;}}
            bannedUntil.set(it.id,Number.POSITIVE_INFINITY);
            a.use=true;b.phase='releaseWait';b.releaseAt=state.tick;b.lastX=p.center.x;b.lastZ=p.center.z;b.stuck=0;b.carryRetries=0;coast(p,a);continue;
          }
        }
        const ins=itemInsideTruck(it,sh,0.035);
        const hs=Math.hypot(it.velocity.x,it.velocity.z);
        if(ins&&hs<0.28){
          a.use=true;b.phase='releaseWait';b.releaseAt=state.tick;
          driveAlong(p,b,state,a,true);a.lock=true;if(Math.hypot(a.x,a.z)<0.06)coast(p,a);
          dbg('DROP',state.tick,k,it.id,'center',it.center.x.toFixed(2),it.center.z.toFixed(2));
          continue;
        }
        if(ins){ // Let momentum bleed off without pushing the cargo into a truck wall.
          a.lock=true;a.x=0;a.z=0;continue;
        }
        const gw=Math.hypot(p.center.x-b.goalX,p.center.z-b.goalZ);
        if(gw<0.55){
          const ex=b.goalX-it.center.x,ez=tcz-it.center.z,ed=Math.hypot(ex,ez);
          if(ed>0.035&&ed<2.8){a.lock=true;a.x=ex/ed*0.34;a.z=ez/ed*0.34;continue;}
        }
        driveAlong(p,b,state,a,true);a.lock=true;
        continue;
      }
    }
    return acts;
  },
  _debug:{passBase,getPass,clearGrid,makeDynPass,fieldFrom,reachFrom,obs,nx,nz,RES,bounds,nearestPassable,approachPoints,winsGrab,shapeOf,cargoClear,cargoPass,truckReach,pathFromField}};
};
