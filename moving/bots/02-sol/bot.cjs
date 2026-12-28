'use strict'

// AI 笨贼大作战 · 02
// Static routes come from the map. Re-evaluate value, mass and current grips each turn.
module.exports = function createBot(map) {
  const {abs,min,max,sqrt,hypot,sin,cos,atan2,PI,round,floor,ceil} = Math
  const level=+map.levelId, truck=map.truck, tx=(truck.minX+truck.maxX)/2,tz=truck.minZ
  const shape=Object.fromEntries(map.itemShapes.map(a=>[a.id,a]))
  const clamp=(x,a,b)=>max(a,min(x,b))
  const point=(x,z)=>({x,z})
  const len=v=>sqrt(v.x*v.x+v.z*v.z)
  const dist=(a,b)=>sqrt((a.x-b.x)**2+(a.z-b.z)**2)
  const add=(a,b,k=1)=>point(a.x+k*b.x,a.z+k*b.z)
  const sub=(a,b)=>point(a.x-b.x,a.z-b.z)
  const norm=(v,k=1)=>{let r=k/max(.0001,len(v));return point(v.x*r,v.z*r)}
  const dot=(a,b)=>a.x*b.x+a.z*b.z
  const angle=a=>atan2(a.x,a.z)
  const wrap=a=>a-2*PI*round(a/(2*PI))
  const dir=a=>point(sin(a),cos(a))
  const animal=o=>o.type==='animal'
  const active=o=>o.state!=='in'&&o.state!=='broken'
  const size=o=>shape[o.shapeId]
  const C=o=>o.center
  const V=o=>o.velocity
  const speed=o=>len(V(o))
  const playerRadius=.35
  let s,items,byId,players
  const truckCenter=point(tx,tz+1.65)
  // Signed distance to each oriented rectangle, and dynamic grab geometry
  function rect(p,c,y,w,d){
    let x=p.x-c.x,z=p.z-c.z,co=cos(y),si=sin(y)
    let u=abs(x*co-z*si)-w/2,v=abs(z*co+x*si)-d/2
    return u<=0||v<=0?max(u,v):sqrt(u*u+v*v)
  }
  function boxes(o){
    let a=size(o),c=C(o),y=o.yaw
    if(level===1||a.parts.length===1) return [[c,y,a.width,a.depth]]
    let co=cos(y),si=sin(y)
    return a.parts.map(b=>{
      let {x,z}=b.offset
      return [point(c.x+x*co+z*si,c.z+z*co-x*si),y,b.width,b.depth]
    })
  }
  function edge(p,o) {
    if(animal(o))return dist(p,C(o))-size(o).width*.5
    let r=Infinity
    for(let b of boxes(o))r=min(r,rect(p,...b))
    return r
  }

  // A cost grid in the XZ plane. Keep wall clearance separate from variable costs.
  const R=5,W=ceil((map.bounds.maxX+1)*R),H=ceil((map.bounds.maxZ+1)*R),N=W*H
  const X=j=>j%W/R,Z=j=>floor(j/W)/R,position=j=>point(X(j),Z(j))
  const index=p=>clamp(round(p.z*R),1,H-2)*W+clamp(round(p.x*R),1,W-2)
  function stamp(arr,c,y,w,d,pad,fn){
    let co=cos(y),si=sin(y)
    let dx=abs(co)*w*.5+abs(si)*d*.5+pad,dz=abs(si)*w*.5+abs(co)*d*.5+pad
    let x0=max(0,ceil((c.x-dx)*R)),x1=min(W-1,floor((c.x+dx)*R))
    let z0=max(0,ceil((c.z-dz)*R)),z1=min(H-1,floor((c.z+dz)*R))
    for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
      let j=iz*W+ix,x=ix/R-c.x,z=iz/R-c.z
      let u=abs(x*co-z*si)-w/2,v=abs(z*co+x*si)-d/2
      let gap=u<=0||v<=0?max(u,v):sqrt(u*u+v*v)
      if(gap<pad)arr[j]=fn(arr[j],gap,j)
    }
  }
  function terrain(ground){
    let wall=new Float32Array(N).fill(5)
    for(let o of map.obstacles){
      if(o.topY<ground+.15||o.bottomY>ground+1.31||!o.width)continue
      stamp(wall,o.center,o.yaw||0,o.width,o.depth,1.6,min)
    }
    // Edges are outside the arena
    for(let j=0;j<N;j++)if(j<W||j>=N-W||j%W===0||j%W===W-1)wall[j]=-1
    return wall
  }
  const base=terrain(0)
  const heap=new Int32Array(N*4),priority=new Float64Array(N*4)
  const costs=new Float32Array(N),prev=new Int32Array(N),seen=new Uint8Array(N)
  const deltas=[1,-1,W,-W,W-1,W+1,-W-1,-W+1]
  let count
  function push(j,v){
    let i=++count
    while(i>1&&priority[i>>1]>v){
      heap[i]=heap[i>>1];priority[i]=priority[i>>1];i>>=1
    }
    heap[i]=j;priority[i]=v
  }
  function pop(){
    const j=heap[1],e=heap[count],v=priority[count--]
    let i=1
    while(i*2<=count){
      let k=i*2
      if(k<count&&priority[k+1]<priority[k])k++
      if(priority[k]>=v)break
      heap[i]=heap[k];priority[i]=priority[k];i=k
    }
    heap[i]=e;priority[i]=v
    return j
  }
  function search(start,end,wall,dyn,radius=.6,range=0){
    const a=index(start),b=end?index(end):0
    let best=a,bd=Infinity
    costs.fill(1e8);seen.fill(0);count=0
    costs[a]=0;prev[a]=-1;push(a,0)
    let gx=b%W,gz=floor(b/W)
    while(count){
      let j=pop()
      if(seen[j])continue
      seen[j]=1
      if(end){
        let d=sqrt((j%W-gx)**2+(floor(j/W)-gz)**2)
        if(d<bd){best=j;bd=d}
        if(d<=range*R)break
      }
      for(let k=0;k<8;k++){
        let h=j+deltas[k],w=wall[h]
        if(w<.337||seen[h])continue
        let weight=1+max(0,radius-w)*2.9+(dyn?dyn[h]:0)
        let v=costs[j]+weight*(k<4?1:1.4142)
        if(v>=costs[h])continue
        costs[h]=v;prev[h]=j
        let dx=abs(h%W-gx),dz=abs(floor(h/W)-gz)
        push(h,v+(end?1.14*(max(dx,dz)+.4*min(dx,dz)):0))
      }
    }
    if(!end)return costs.slice()
    let path=[]
    for(let j=best;j>=0;j=prev[j])path.push(position(j))
    return path.reverse()
  }
  let fromTruck=search(truckCenter,null,base,null)
  const homeDist=p=>{let d=fromTruck[index(p)]/R;return d<100?d:dist(p,truckCenter)+6}
  function route(b,goal,wall=base){
    let {p,h,t}=b,q=C(p),dyn=new Float32Array(N)
    let radius=h?min(1.28,max(size(h).width,size(h).depth)/2+.28):.64
    for(let o of items){
      if(o===t||o===h||abs(C(o).y-q.y)>1.45||o.bottomY>q.y+.5)continue
      let avoid=o.holders.length>0?6:h?4:2
      for(let box of boxes(o))stamp(dyn,...box,radius+.18,(v,d)=>max(v,avoid*clamp((radius+.18-d)*2,0,1)))
    }
    for(let o of s.changes.clutter)if(o.active&&abs(C(o).y-q.y)<1.4){
      stamp(dyn,C(o),0,0,0,o.radius+.62,(v,d)=>v+(o.type==='peel'||o.type==='soap'?4:1.1)*min(1,(o.radius+.62-d)*6))
    }
    let other=players[1-b.i]
    if(abs(C(other).y-q.y)<1.5)stamp(dyn,add(C(other),V(other),.16),0,0,0,1.15,(v,d)=>v+max(0,1.15-d)*5)
    let path=search(q,goal,wall,dyn,radius,b.pick?.1:0)
    b.path=path;b.lastPath=s.tick;b.goal=goal;b.wall=wall
  }
  function steer(b,goal,wall=base){
    let {p,h}=b,q=C(p)
    if(!b.path||s.tick-b.lastPath>=14||dist(goal,b.goal)>.6||wall!==b.wall||b.refresh)route(b,goal,wall)
    b.refresh=false
    let path=b.path
    let pred=add(q,V(p),p.grounded?(level===4?.17:h?.16:.12):.23)
    let start=0,bd=Infinity
    for(let i=0;i<min(path.length,20);i++){
      let d=dist(pred,path[i])
      if(d<bd){bd=d;start=i}
    }
    let target=path[min(start+(level===4?6:5),path.length-1)]
    if(dist(target,goal)<.42||path.length<3)target=goal
    if(dist(q,goal)<1.1&&path.length<10)target=goal
    b.way=target
    return sub(target,pred)
  }

  // Reserve targets until delivered or abandoned. Escalate only after real lack of progress.
  const crew=[0,1].map(i=>({
    i,id:i?'P2':'P1',gear:i?'skates':'glove',bans:{},tries:{},lastUse:-10,
    job:null,since:0,gripTick:0,lastJump:-90,stuck:0,best:Infinity
  }))
  function setJob(b,id){
    b.job=id;b.wrong=0;b.since=s.tick;b.stuck=0;b.best=Infinity;b.path=null;b.nudge=null
  }
  function giveUp(b,delay=500){
    if(b.job){
      b.bans[b.job]=s.tick+delay
      b.tries[b.job]=(b.tries[b.job]||0)+1
    }
    setJob(b,null)
  }
  // Independent jobs: combine haul distance, initial approach, gear and recent failures.
  function choose(b){
    let {p,i}=b,q=C(p),mate=crew[1-i],best=0,winner=null
    for(let o of items){
      if(level===4&&o.kg>80&&!triedDuo.has(o.id)&&s.tick<13500||s.tick-b.dropTick<5&&C(o).z>tz-.65||!o.value||o.kg>p.capacityKg&&!dragAllowed(i,o)||o.id===mate.job||o.holders.length||level!==3&&level!==1&&C(o).y>2.2||b.bans[o.id]>s.tick||b.job!==o.id&&crew[1-i].bans[o.id]>s.tick&&crew[1-i].dropTick>s.tick-56&&C(o).z>tz-.6)continue
      let c=C(o),a=size(o),d=dist(q,c),home=homeDist(c)
      let bulk=max(a.width,a.depth)
      let difficult=bulk>1.65?2:bulk>1.15?1.26:1
      let speed=o.kg>p.capacityKg?.23:o.kg>p.capacityKg*.6?.5:1
      let cost=5+d+home*difficult/speed
      if(upstairs(o)){cost=13+d*.4+home*.52;if(i&&s.tick<7150)cost*=8;if(!i&&s.tick>3350)cost*=.72}
      if(level===3&&story(o)>0){if(i&&story(o)>1&&s.tick<9000)continue;if(!i&&story(o)===1&&s.tick<5700)continue;cost=16+story(o)*6+dist(q,c)*.2;if(floor(q.y/3.5)===story(o)&&story(o)!==0)cost*=.55;if(s.tick<840&&i)cost*=4}
      let priority=o.value**.84/cost/(1+(b.tries[o.id]||0)*.9)
      if(level===3){
        let top=story(o)===3,open=s.changes.brokenGlass.includes('wn_047')
        if(top&&i&&s.tick<14000)continue
        if(o.id==='blk_079'&&top&&!i&&o.value>5400&&s.tick>3200&&s.tick<5400)priority*=80
        if(!i&&top&&s.tick<7000){
          priority*=story(p)===3?17:6
          if(!open&&o.fragile)priority*=.012
          if(!open&&o.id==='blk_320')priority*=85
          if(!open&&o.id==='blk_319')priority*=.27
          if(!open&&o.id==='blk_085'&&o.kg<22)priority*=16
          if(o.id==='blk_078'&&open)priority*=30
          if(o.kg>p.capacityKg)priority*=.02
        }
        if(story(o)===2&&bulk>1.5&&s.tick<12000)priority*=.48
        if(C(o).z>18.5&&C(o).y<2&&abs(C(o).x-13.5)<4.8&&o.value>700)priority*=2.4
      }
      if(level===3&&story(o)>0&&p.capacityKg>55&&s.tick>130)priority*=1.8;if(o.kg>50&&level===3&&story(o)>0)priority*=story(o)===2&&!i?1:.13
      if(animal(o))priority*=1.25
      if(level===1&&c.x>18&&c.z>14&&i===1)priority*=.55
      if(level===2&&bulk>1.6){
        if(!i&&/^blk_0(49|50)$/.test(o.id)&&o.kg<=p.capacityKg&&c.z<7.8)priority*=2.25
        priority*=size(o).width>=2.45&&o.kg<=p.capacityKg&&c.z<8&&bulk>2.4&&i===0?1.35:.6
      }
      if(level===3&&dist(c,point(13.5,13.5))<5)priority*=.95
      if(level===4){
        if(o.kg>p.capacityKg)priority*=.78
        if(!i&&o.kg>55&&o.kg<=80)priority*=2.13
        if(c.z>12.4&&abs(c.x-12.5)<2.4&&o.kg<=p.capacityKg)priority*=3
        if(b.tries[o.id]&&o.kg>80)priority*=1.7
      }
      if(o.kg>300)priority*=2.55; if(priority>best){best=priority;winner=o.id}
    }
    if(winner)setJob(b,winner)
  }
  function update(b){
    let {p,h}=b
    if(h&&h.id!==b.prevHeld){
      b.gripTick=s.tick;b.path=null;b.best=Infinity;b.stuck=0;b.nudge=null
      if(h.id!==b.job){
        if(h.value&&(h.kg<=p.capacityKg||dragAllowed(b.i,h))){if(crew[1-b.i].job===h.id&&crew[1-b.i].h!==h)setJob(crew[1-b.i],null);setJob(b,h.id)}
      }
    }
    if(!h&&b.prevHeld){
      if(b.dropTick===s.tick-1)b.bans[b.prevHeld]=s.tick+40
      b.path=null;b.best=Infinity;b.stuck=0
      if(b.prevHeld===b.job&&b.dropTick===s.tick-1)setJob(b,null)
    }
    b.prevHeld=p.heldItemId
    if(b.job&&!byId[b.job])setJob(b,null)
    if(!b.job&&!h)choose(b)
    b.t=byId[b.job]
  }
  function grab(p,t){
    let top=null,score=1.32,low=null,lowScore=1.32
    for(let o of items){
      if(o.holders.length||dist(C(p),C(o))>3.4||C(o).y-size(o).height*.5-C(p).y>.63)continue
      let a=animal(o)
      let d=edge(C(p),o)
      if(d>=1.315||a&&d>1.11)continue
      let high=!a&&C(o).y-size(o).height*.5-C(p).y>-.39
      if(a)d+=.12
      if(d-(high?.57:0)<score){top=o;score=d-(high?.57:0)}
      if(d+(high?1.29:0)<lowScore){low=o;lowScore=d+(high?1.29:0)}
    }
    if(top===t)return {use:true}
    if(low===t)return {use:true,lock:true}
    return {}
  }
  function fits(o,c,margin=0){
    let a=size(o),co=abs(cos(o.yaw)),si=abs(sin(o.yaw))
    let w=animal(o)?a.width/2:(a.width*co+a.depth*si)/2
    let d=animal(o)?a.depth/2:(a.depth*co+a.width*si)/2
    return c.x>truck.minX+w+margin&&c.x<truck.maxX-w-margin&&c.z>tz+d+margin&&c.z<truck.maxZ-d-margin
  }
  function ready(b){
    let {h,p}=b,q=C(h),v=V(h)
    if(q.z<tz-.7||q.y>2.6)return false
    let pred=add(q,v,animal(h)?.14:.21)
    return fits(h,pred,.09)&&q.z>tz-.05||fits(h,q,.03)&&v.z>-.15
  }
  function unloadGoal(b){
    let {p,h}=b,q=C(p),c=C(h),a=size(h)
    let side=b.i?-1:1
    if(abs(q.x-tx)>2.3&&q.z<tz)side=q.x>tx?1:-1
    let lane=tx+side*(a.width>1.55||a.depth>1.55?.65:1.16)
    if(q.z>tz-1.2&&abs(q.x-tx)>2.7&&c.z<tz+.4)return point(lane,tz-.94)
    let goal=point(lane,tz+1.65)
    if(q.z>tz-.85&&abs(q.x-tx)<2.85){
      goal.x-=clamp((c.x-q.x)*.78,-1.1,1.1)
      goal.z=clamp(tz+1.65-(c.z-q.z),tz+.87,truck.maxZ-.54)
    }
    return goal
  }
  function progress(b,goal){
    let {p,h}=b
    if(!p.canControl)return
    let d=dist(C(p),goal)+(level===3?abs(C(p).y-(h?.62:C(b.t).y))*1.8:0)
    if(d<b.best-.23){b.best=d;b.stuck=0}
    else b.stuck++
    if(b.stuck===75||b.stuck===154){
      b.refresh=true
      let ang=angle(sub(goal,C(p)))+(b.stuck===75?1:-1)*(b.i?1:-1)*2
      b.nudge=add(C(p),dir(ang),1.15)
      b.until=s.tick+22
    }
  }
  function drive(b,v,k=1,jump=false){
    let {p,h}=b,u=norm(v),w=V(p),speed=len(w)
    let slide=1-p.grip,load=h?min(1,h.kg/55):0
    // Limit changes of direction before braking, based on actual body velocity.
    if(speed>1.82&&p.grounded){
      let a=angle(w),diff=wrap(angle(u)-a)
      let threshold=(6.18-3.45*slide)*(1-.28*load)
      if(speed>threshold&&dot(u,w)<speed*.85){
        let ref=b.last||w
        let da=wrap(angle(ref)-a)
        if(da*diff<0&&abs(diff)>2.65)diff+=diff<0?2*PI:-2*PI
        u=dir(a+clamp(diff,da-.26,da+.26))
        k=min(k,.46)
      }
    }
    if(jump&&p.grounded&&s.tick-b.lastJump>15)b.lastJump=s.tick
    return {...norm(u,clamp(k,0,1)),jump:b.lastJump===s.tick}
  }

  // Lighthouse: use the short slide in both directions, then the outer spiral.
  const upPath=[
    [16.5,0,23.64],[16.5,0,22.52],[16.5,3.5,18.05],[16.26,3.5,16.89],
    [15.53,3.5,15.32],[15.48,3.5,11.7],[16.65,3.5,10.35],[16.55,3.5,8.76],
    [14.25,4.9,7.95],[12.1,6.16,8.05],[10.65,7,8.7],[9.34,7,9.34],
    [8.64,7,10.63],[8.02,8.32,12.75],[8.12,9.8,15.08],[8.77,10.5,16.55],
    [9.52,10.5,17.45],[10.36,10.5,16.66],[11.42,10.5,15.68]
  ].map(([x,y,z])=>({x,y,z}))
  const floors=[0,4,11,18]
  const towerWalls=level===3?[base,terrain(3.5),terrain(7),terrain(10.5)]:[]
  function story(o){return clamp(round((C(o).y-.6)/3.5),0,3)}
  function stairs(b,dest){
    let {p,h}=b,c=C(p)
    let dx=c.x-13.5,dz=c.z-13.5,r=sqrt(dx*dx+dz*dz)
    let f=story(p),y=c.y-.62
    if(f===dest&&(f===0&&y<.45&&(c.z>=22.45||c.x<15||c.x>18.1)||f!==0&&r<3.96&&abs(y-3.5*f)<1.5))return null
    if(f===0&&y<.5&&(c.x<15.2||c.x>17.8||c.z>22.45)){
      let to=point(16.5,23.48)
      if(dest===0)return null
      if(abs(c.x-16.5)>.65||c.z<22.97&&!(c.z>22.46&&abs(c.x-16.5)<.64))return {v:steer(b,to),jump:b.stuck===37}
    }
    if(f!==dest&&f!==0&&r<4.86&&abs(y-3.5*f)<1.45){
      let k=f===3?17:f===2?11:dest===0?3:6
      let door=upPath[k],u=norm(sub(door,point(13.5,13.5)))
      let v=sub(add(door,u,.92),add(c,V(p),.125))
      if(dist(c,door)>1.35&&r<4.08)v=steer(b,add(door,u,-.65),towerWalls[f])
      else b.path=null
      return {v,jump:!h&&p.grounded&&r<2.95&&dist(c,door)>2.15}
    }
    let n=floors[dest],best=1e6,j=0
    for(let k=0;k<upPath.length;k++){
      let a=upPath[k],score=dist(c,a)**2+(.66*(y-a.y))**2
      if(score<best){best=score;j=k}
    }
    if(f===dest&&dest===2&&r<5.77&&j>=10&&j<=12){
      let g=abs(dx-dz)<.49||r<4.04?point(11.55,11.55):point(9.55,9.55)
      return {v:sub(g,add(c,V(p),.13)),jump:false}
    }
    if(j===n){if(n===0||r<4)return null;j=n+(n===18?-1:1)}
    let sign=j<n?1:-1
    let g=upPath[j]
    if(dist(c,g)<1.42||dot(sub(c,g),sub(upPath[j+sign],g))>0)g=upPath[j+sign]
    let v
    if(j>=7&&j<=16){
      let theta=atan2(dz,dx),a=angle(sub(g,point(13.5,13.5)))
      let rho=5.58
      if(j<15&&j>7){
        g=add(point(13.5,13.5),dir(a),rho)
      }
    }
    if(j===6&&sign===-1&&r>4.65){
      g=abs(dx+dz)<.32?point(15.4,11.6):point(17.32,9.68)
    }
    if(j===7&&sign===-1)g=dist(c,point(17.35,9.65))>.55?point(17.35,9.65):point(16.2,10.8)
    if(j===16&&sign===1&&r>4.5&&c.z<17.0)g=upPath[16]
    if(j===11&&sign===-1)g=c.z>9.72?point(9.38,9.24):point(11.22,8.3)
    let jump=!h&&p.grounded&&(j<=2&&c.z<22.59&&c.z>18.7||j>=4&&j<=6&&r<3.15&&c.z>11.4||r<3.9&&b.stuck>30&&s.tick%33===5||false)
    v=sub(g,add(c,V(p),.14))
    if(j<=2&&c.z>18.7&&c.z<22.45)v=point((16.5-c.x-V(p).x*.13)*1.5,sign>0?-1:1)
    b.path=null
    return {v,jump}
  }

  const loft=level===1?terrain(3.5):null
  function upstairs(o){return level===1&&C(o).y>3.13}
  function homeStairs(b){
    let {p,h,t}=b,c=C(p)
    let up=!h&&upstairs(t)
    if(!(up||h&&c.y>1.8||!up&&(c.y>1.95||c.x>19&&c.z>12.7&&c.z<17&&c.y>.75)))return null
    let ladder=point(22.23,11.52),bottom=point(17.5,15.54)
    let on=c.x>18.86&&c.z>12.22&&c.z<17.55,exit=point(22.22,15.62)
    if(c.y>3.85&&!on&&c.z<12.57&&(up||dist(c,ladder)>.56&&!(c.z>11.11&&abs(c.x-22.23)<.85))){
      return up?null:{v:steer(b,ladder,loft),jump:false}
    }
    if(up&&!on&&c.y<1.1&&c.x<17.32&&dist(c,bottom)>.86||up&&c.y<1.08&&abs(c.z-15.55)>1.21&&c.x<19.1)return {v:steer(b,bottom),jump:b.stuck===43}
    if(!up&&!on&&c.y<1.1)return null
    let target=exit
    if(up&&c.x>21.61||!up&&c.z<13.5)target=ladder
    if(!up){
      if(c.z<12.68&&abs(c.x-22.2)>.93)target=ladder
      else target=c.z>15.24||c.x<21.46&&c.z>14.62?point(16.55,15.7):exit
    }
    if(c.y>3.9&&!on&&c.z<12.57&&up)return null
    let v=sub(target,add(c,V(p),.14))
    let jump=!up&&p.grounded&&c.y>3.66&&c.z>10.98&&c.z<13.18&&b.stuck>17&&s.tick%31===4||up&&p.grounded&&(c.x>18.96&&c.x<20.65||c.z<14.97&&c.z>13.2&&c.x>21.2)
    b.path=null
    return {v,jump}
  }

  function dragAllowed(i,o){
    if(level===3&&i===0&&C(o).y<1.5)return s.tick>6100&&o.kg>80
    if(level===4)return s.tick>5350&&(i===0||s.tick>10800&&!crew[0].h)
    if(o.kg>300&&level<=2)return s.tick>(level===1?300:4800)&&i===level-1&&s.tick<13900
    return false
  }
  // Get the leader past the ramp before bringing in the second handler.
  function cow(b){
    let {p,h}=b,q=C(p),c=C(h)
    if(fits(h,c,.07)){
      b.bans[h.id]=s.tick+72;b.dropTick=s.tick;return {use:true}
    }
    let g=level===1?point(20.82,18.51):point(10.46,21.24)
    if(level===1){
      if(c.z<19.94||c.x<19.97)g=point(14.15,18.73)
      if(c.x<18.23)g=point(14.5,19.51)
      if(c.x<16.76)g=point(14.7,tz+2.75)
    }else{
      if(c.z<22.63||c.x>11)g=point(15.7,21.23)
      if(c.x>12.97||c.x>12.2&&c.z<21.91)g=point(15.53,tz+2.56)
    }
    if(c.z>tz-.91&&abs(c.x-tx)<2.55)g=point(tx+1.9*sin(.038*s.tick),tz+3.24)
    if(!b.check||s.tick-b.check.t>120){
      if(b.check&&dist(b.check.c,c)<.32)b.frozen=(b.frozen||0)+1
      else b.frozen=0
      b.check={c,t:s.tick}
    }
    if(b.frozen>=4||s.tick-b.gripTick>2350){giveUp(b,800);b.check=null;return {use:true}}
    let v=sub(g,q)
    if(b.frozen&&s.tick%105<30)v=dir(angle(v)+1.54*(s.tick%210<105?1:-1))
    return drive(b,v,dist(c,q)>1.76?.28:.9)
  }

  function southBay(b){
    let {p,h}=b,q=C(p),c=C(h),a=s.tick-b.gripTick
    let side=clamp(c.x-13,-1.5,.96)
    let g=point(13.43,16.93),pred=add(q,V(p),.18)
    if(c.z<14.23&&a<105&&abs(q.x-13.5)>1.32)g=point(13.51,14)
    let v=sub(g,pred),u=drive(b,v)
    let glass=!s.changes.brokenGlass.includes('wn_034')
    let fire=p.charge>.97&&c.z>(glass?16.94:16.45)||a>144&&c.z>15.05
    let aim=norm(sub(point(13.36,25.57),add(c,V(h),.33)))
    if(c.z>16.1&&a>35)u=aim
    if(fire){b.dropTick=s.tick;b.bans[h.id]=s.tick+634;b.lastUse=s.tick+28;return aim}
    if(a>200){b.bans[h.id]=s.tick+480; b.dropTick=s.tick; return {use:true}}
    return {...u,charge:true}
  }

  function skylight(b){
    let {p,h}=b,c=C(h),q=C(p),v=V(h),wt=h.kg
    let first=!s.changes.brokenGlass.includes('wn_047')
    if(b.flung===h.id&&s.tick-b.fling<30)return {use:true}
    if(h.id!==b.throwId||b.shootStart<b.gripTick){
      b.throwId=h.id;b.shootStart=s.tick;b.phase=0;b.line=false
    }
    let age=s.tick-b.shootStart
    if(first&&h.fragile&&age>1){
      b.bans[h.id]=s.tick+410;b.dropTick=s.tick;return {use:true}
    }
    // Straighten the grip on the axis of the fourth-storey southern opening.
    let x=13.38,pred=add(q,V(p),.19)
    if(!b.phase&&age<97&&(!first||h.id!=='blk_320')){
      let g=point(x,13.5)
      if(dist(pred,g)>.55&&c.z<16.3&&wt>=22)return {...drive(b,sub(g,pred),.75),charge:true}
    }
    b.phase=1
    let v0=point(clamp((x-pred.x)*.86+(x-c.x)*.28,-.54,.54),1)
    let aim=norm(sub(point(13.63,26.85),add(c,v,.17)))
    let range=wt<12?15.9:wt<=24?16.78:17.23
    if(first)range=17.16
    if(first&&h.id!=='blk_320'&&age>40&&q.z>15.17&&p.grounded&&c.z<16.97&&s.tick-b.lastJump>56){
      b.lastJump=s.tick
      return {...norm(v0),jump:true,charge:true}
    }
    if(h.id==='blk_078'){
      range=16.52
      // When the sill is clear, shorten the horizontal impulse to land on the mat.
      if(c.z>16.31&&v.z>2.1&&!items.some(o=>o!==h&&C(o).y>10.4&&C(o).z>16.66&&C(o).z<18.25&&abs(C(o).x-c.x)<1.15)){
        aim=norm(sub(point(12.58,24.35),add(c,v,.22)),.675)
      }
    }
    if(wt<28&&!first&&wt<22){
      range=16.61
      if(!b.line&&age<112&&c.z<16.96){
        let jump=age>50&&c.z>15.25&&p.grounded&&speed(p)<1.6&&s.tick-b.lastJump>55
        return drive(b,sub(point(13.35,16.7),pred),.82,jump)
      }
      b.line=true
      let target=h.fragile?point(12.4,22.48):point(13.7,25.55)
      aim=norm(sub(target,add(c,v,.51)))
      let value=clamp(((target.z-17.22)*1.12/sqrt(1.25/(1+2.35*wt/82))-3.4)/4.7,.35,1)
      if(!p.charge||p.charge<value&&age<165)return {...norm(aim,.125),charge:true}
      b.flung=h.id;b.fling=s.tick;b.dropTick=s.tick;b.bans[h.id]=s.tick+740;b.lastUse=s.tick+24
      return aim
    }
    let fire=p.charge>.96&&c.z>=range||age>153||age>60&&c.z>16.4&&speed(h)<.36
    if(fire){b.flung=h.id;b.fling=s.tick;b.dropTick=s.tick;b.bans[h.id]=s.tick+740;b.lastUse=s.tick+14}
    let heading=c.z>range-.46||age>144?aim:v0
    return {...norm(heading,len(heading)<.76?.675:1),charge:!fire}
  }

  // Turn the crossbars obliquely and thread the web through the doorway.
  function crossbars(b,t){
    let p=b.p,c=C(t),q=C(p),z=c.z
    let side=t.id==='blk_049'?1:-1,mid=15-3.5*side
    let old=s.tick-b.gripTick
    if(z<6.2&&q.z<c.z+.72)return null
    if(b.i==1&&p.capacityKg<t.kg||z>=15.78||z<2)return null
    let off=z<6?-.1:z<7.38?-.31:z<8.43?-.70:z<9.55?.66:.01
    let x=mid+off*side
    let v=point(clamp((x-c.x-V(t).x*.22)*1.65,-1.5,1.5),1)
    let a=.48*side
    if(z>=10.8){
      v=sub(point(15,13.32),add(c,V(t),.22))
      a=side*.47
      if(z>12.3||abs(c.x-15)<.63){v=sub(point(15,min(z+1.14,17.8)),add(c,V(t),.21));a=0}
    }
    let u=drive(b,v,p.pace<.7?.72:.56)
    let turn=wrap(a-t.yaw)-t.angularVelocity.y*.26
    if(b.stuck>75&&b.stuck%78<32){u=drive(b,point(-side*.4,-.91),.58);turn+=side*.38}
    u.spin=abs(turn)<.05?0:turn<0?-1:1
    u.lock=true
    return u
  }

  function act(b){
    let {p,h,i,t}=b,q=C(p)
    if(!p.canControl)return {}
    if(level===3&&h&&story(p)===2&&q.y>7.15&&dist(q,point(13.5,13.5))<4.62&&(!h.fragile||s.tick-b.gripTick<125)&&b.i===0&&s.tick-b.gripTick<245){return southBay(b)}
    if(level===3&&h&&story(p)===3&&q.x>9.8&&q.x<18&&q.z<18&&s.tick-b.gripTick<190&&b.i===0&&story(h)>1){
      return skylight(b)
    }
    let gear=s.changes.pickups.find(o=>o.id===b.gear&&o.active&&s.tick<200)
    if(gear&&!h)return drive(b,steer(b,C(gear)))
    if(h&&h!==t&&level===3&&q.y>9.7&&story(h)===3&&q.z<18&&b.i===0)return skylight(b)
    if(h&&h!==t){
      b.lastUse=s.tick
      if((b.wrong=(b.wrong||0)+1)>5){giveUp(b,720);b.wrong=0}
      return {use:true}
    }
    if(!t)return {}
    if(level===3&&!h&&t&&story(t)>=2&&q.y>9.5&&abs(q.x-13.5)<4.6&&q.z<18.2&&dist(q,C(t))>5.2)b.path=null
    let goal=h?unloadGoal(b):C(t)
    if(h&&h.kg>300&&h===t)return cow(b)
    if(h&&ready(b)){
      b.bans[h.id]=s.tick+72;b.dropTick=s.tick
      return {...drive(b,V(p),.2),use:true}
    }
    progress(b,goal)
    if(level===2&&h&&/^blk_0(49|50)$/.test(h.id)&&b.stuck<335&&s.tick-b.since<1130){
      let a=crossbars(b,h)
      if(a)return a
    }
    if(level===1){
      let step=homeStairs(b)
      if(step&&b.stuck<320&&s.tick-b.since<1450){
        if(b.stuck>42&&b.stuck%87<22)step.v=dir(angle(step.v)+(s.tick%174<87?1:-1)*2.38)
        return drive(b,step.v,1,step.jump)
      }
    }
    if(level===3&&!(story(t)===0&&q.y<1.96)){
      let dest=h?0:story(t)
      let a=stairs(b,dest)
      if(a&&s.tick-b.since<1780&&b.stuck<515){
        if(b.stuck>50&&p.grounded&&s.tick%96<17){
          a.v=dir(angle(a.v)+(s.tick%192<96?1:-1)*2.55)
          a.jump=!h&&s.tick%96===10
        }
        return drive(b,a.v,1,a.jump)
      }
    }
    if(b.stuck>(level===3?560:235)||s.tick-b.since>(h&&h.kg>p.capacityKg?3000:1900)){
      giveUp(b,900)
      return {use:!!h}
    }
    if(b.until>s.tick&&b.nudge&&dist(q,b.nudge)>.3)return drive(b,sub(b.nudge,q))
    let v=steer(b,goal,level===3?towerWalls[story(p)]:upstairs(p)?loft:base),d=dist(q,goal),k=1
    let jump=b.stuck===34||b.stuck===120||b.stuck===180
    let action={}
    if(!h){
      if(dist(q,C(t))<3.4){
        if(t.kg>300||level===4&&edge(q,t)<2.5)k=.32
        if(s.tick-b.lastUse>=4&&abs(q.y-.62-(C(t).y-size(t).height/2))<1.24)action=grab(p,t)
        if(!action.use&&edge(q,t)<.66&&b.stuck>15&&b.stuck%8===0)action.use=true
        if(action.use)b.lastUse=s.tick
        if(level===4&&edge(q,t)<2.2)k=.47
        if(d<1.45)v=sub(C(t),q)
      }
      if(level===4&&d>2.7&&dot(norm(v),V(p))>1.7&&s.tick-b.lastJump>42)jump=true
    }else{
      if(p.carryStyle==="drag"){jump=false;k=dist(C(p),C(h))>1.65?.53:1}
      if(d<1.4)k=clamp(d*.7,.22,1)
      if(t.fragile&&s.tick-b.gripTick<14)k=min(k,.54)
    }
    return {...drive(b,v,k,jump),...action}
  }
  const triedDuo=new Set()
  let target=null,dualStart=-1,chosen=null,limit=0,deadline=0,pairCount=0

  // On the ice use the existing grip to decide which side is free.
  function icePick(b,t,held){
    const {p,h,i}=b,q=C(p),c=C(t)
    if(h){
      if(!b.waitSince)b.waitSince=s.tick
      if(s.tick-b.waitSince>285&&c.z<8)return {use:true}
      let far=dist(c,q)>1.5
      return drive(b,sub(point(12.55,c.z+3.18),c),far?.36:.75)
    }
    b.waitSince=0
    let sign=i?-1:1,r=size(t)
    let u=point(sign*(r.width*.5+.56),0)
    if(held[1-i]){
      let away=norm(sub(c,C(players[1-i])),r.width*.5+.55)
      if(dist(c,q)>2.7)u=add(norm(u,.66),away,.42)
      else u=norm(add(u,away,.75),r.width*.5+.55)
    }
    let goal=add(c,u)
    b.t=t;b.duo=true
    let radius=edge(q,t),d=dist(c,q)
    let ang=dot(norm(sub(q,c)),norm(sub(C(players[1-i]),c)))
    let k=radius<2?.62:1
    let v=d<2.25?sub(goal,add(q,V(p),.27)):steer(b,goal)
    let canGrab=(!held[1-i]||ang<.25||c.z>16)&&ang<.75&&radius<1.29&&speed(p)<3.5&&s.tick-b.lastUse>5&&p.canControl
    if(canGrab)b.lastUse=s.tick
    let jump=p.grounded&&s.tick-b.lastJump>48&&d>3.67&&dot(norm(v),V(p))>1.1
    if(p.blocked&&radius>1.24)jump=true
    if(radius<.85&&speed(p)>2)k=.19
    return {...drive(b,v,k,jump),use:canGrab,lock:canGrab}
  }

  function gatePair(b,t){
    let p=b.p,i=b.i,q=C(p),c=C(t),z=c.z
    const mirror=t.id==='blk_050'?-1:1,mid=mirror===1?11.5:18.5
    let e=z<6.73?-.04:z<7.58?-.24:z<8.43?-.66:z<9.42?.66:z<10.2?.25:0
    let yaw=z<11?.485:z<16?.36:0
    let g=point(mid+e*mirror,(z<10.51?min(10.8,z+.98):11.8))
    if(z>=10.51)g=point(15+.31*mirror,12.4)
    if(z>=13||z>10.51&&abs(c.x-(15+.19*mirror))<.21)g=point(15,25)
    let v=norm(sub(g,add(c,V(t),.195)))
    if(z>12.35&&z<16.55){
      yaw=0
      v=norm(point(clamp((15-.05*mirror-c.x-V(t).x*.24)*5,-1.2,1.2),1))
    }
    let turn=clamp((wrap(yaw*mirror-t.yaw)-t.angularVelocity.y*.3)*2,-.7,.7)
    v=add(v,dir(t.yaw+PI/2),turn*(i?-1:1))
    let a=drive(b,v,t.kg>66?1:.57)
    a.spin=abs(turn)<.05?0:turn>0?1:-1
    return a
  }

  const doneBig=new Set()
  function housePair(){
    if(s.tick<9430||s.tick>16780||crew.some(b=>b.h||C(b.p).y>1.37))return null
    let list=items.filter(o=>o.kg>80&&o.kg<=crew[0].p.capacityKg+crew[1].p.capacityKg&&o.kg<=139&&C(o).y<2.2&&
      !doneBig.has(o.id)&&['blk_074','blk_062','blk_063'].includes(o.id))
    list.sort((a,b)=>b.value-a.value)
    if(!list.length)return null
    let a=list[0]
    doneBig.add(a.id);limit=s.tick+1580;deadline=s.tick+670
    crew.forEach(b=>{b.path=null;b.duo=true})
    return a.id
  }
  // Each corner has a desired cargo heading and a braking point.
  function moveHome(b,t){
    let i=b.i,p=b.p,c=C(t),q=C(p),left=c.x<12
    if(b.item!==t.id){b.item=t.id;b.corner=0}

    if(t.id==='blk_062'||t.id==='blk_063'){
      let small=t.id==='blk_063'
      let k=b.corner
      if(c.z>14.83&&k<1)k=1
      if(c.x>8.68&&k<2)k=2
      if(c.x>12.18&&k<3)k=3
      if(c.z>17.51&&k<4)k=4
      let goal=[point(small?7.41:4.89,16.28),point(9.86,15.74),point(14.35,15.65),point(14.62,19.88),point(14.63,22.34)][k]
      b.corner=k
      let yaw=k===0?0:k<3?-PI/2:0
      let turn=clamp((wrap(yaw-t.yaw)-.31*t.angularVelocity.y)*2,-.74,.74)
      let v=norm(sub(goal,add(c,V(t),.23)),.75)
      if(k===1&&c.x<6.36)v=point(.24,.035)
      if(k===2&&c.x>12.3)k=b.corner=3
      if(k===3&&abs(t.yaw)>.73)v=point(clamp((14.33-c.x)*.73,-.58,.58),-.01)
      v=add(v,dir(t.yaw+(i?PI:0)+PI/2),turn)
      let action=drive(b,v)
      action.spin=abs(turn)<.03?0:turn<0?-1:1
      return action
    }

    let north=t.id==='blk_069'||t.id==='blk_068'
    let r=t.id==='blk_074'
    let path=north?[[9,4.88],[11.83,4.88],[14.58,4.94],[14.63,7.39],[14.63,10.08],[14.58,14],[14.45,21.86]]:
      [[22.48,5.5],[21.41,6.1],[21.4,10.65],[20.25,10.82],[17.11,10.92],[14.31,10.92],[14.5,14.43],[14.73,21.72]]
    let k=b.corner
    while(k+1<path.length&&dist(c,point(...path[k]))<.52)k++
    if(c.z>13.5)k=path.length-1
    b.corner=k
    let g=point(...path[k])
    let yaw=north&&k<2?0:north?-PI/2:r&&k>=3&&k<=5?-PI/2:0
    if(r&&c.z>8.35&&k<2)k=b.corner=2
    if(r&&c.x<20&&c.z>=9.42&&k<4)k=b.corner=4
    if(north&&c.x<9.51&&c.z<4.75)g=point(8.63,5.11)
    let turn=clamp((wrap(yaw-t.yaw)-t.angularVelocity.y*.3)*2.15,-.7,.7)
    let v=norm(sub(g,add(c,V(t),.24)),.72)
    v=add(v,dir(t.yaw+(north?0:PI/2)+PI*(i?0:1)),turn*(north?1:.7))
    if(r&&c.x<15.85&&c.z<12.96){
      let err=clamp((14.55-c.x-V(t).x*.29)*2,-1.45,1.45)
      v=point(err,c.z<11.68&&(abs(c.x-14.55)>.37||abs(t.yaw)>.83)?.03:1)
    }else if(c.z>=11.92)v=norm(point(clamp((g.x-c.x-V(t).x*.25)*2,-1.3,1.3),1))
    let u=drive(b,v,north?1:.81)
    u.spin=abs(turn)<.045?0:turn>0?1:-1
    return u
  }

  // Shared jobs start at opposite grip points. Both players release on the same step.
  function link(){
    if(level===3)return null
    if(!target){
      let id=level===1?'blk_071':'blk_047'
      if(level===4){
        if(s.tick<4350||s.tick>16840||!crew[0].p.equipment.glove&&s.tick<6180)return null
        let demand=items.filter(o=>o.kg>80&&o.kg<=crew[0].p.capacityKg+crew[1].p.capacityKg&&(o.id==='blk_033'||o.value>1920)&&!o.holders.length)
        if(!demand.length||crew.some(b=>b.h&&b.h.kg<=80))return null
        demand.sort((a,b)=>b.value/(dist(C(b),truckCenter)+3)-a.value/(dist(C(a),truckCenter)+3))
        let next=demand.find(o=>!triedDuo.has(o.id))
        if(!next)return null
        triedDuo.add(next.id)
        target=next.id;limit=s.tick+1460;deadline=s.tick+735
        crew.forEach(b=>{b.path=null;b.duo=true})
      }
      let t=byId[id]
      if(level===1){
        let big=byId.blk_069
        if(pairCount&&big&&big.kg>80&&C(big).x<10.2&&big.kg<=crew[0].p.capacityKg+crew[1].p.capacityKg&&s.tick<2300&&!doneBig.has(big.id)){
          doneBig.add(big.id);target=big.id;limit=s.tick+1545;deadline=s.tick+570
          crew.forEach(b=>{b.path=null;b.duo=true})
        }
        if(s.tick>9440)target=housePair()
      }
      if(level===2){
        let exhibits=['blk_047','blk_048','blk_049','blk_050']
        if(!chosen){
          chosen=exhibits.filter(a=>byId[a]&&byId[a].kg<=135&&byId[a].value>=3200&&(byId[a].kg>80||a==='blk_047'||a==='blk_048'))
          chosen.sort((a,b)=>byId[b].value-byId[a].value)
          for(let key of ['blk_043','blk_044']){
            let y=byId[key]
            if(y&&y.kg>80&&y.kg<=135&&y.value>3200)chosen.push(key)
          }
        }
        id=chosen[pairCount]
      }
      t=byId[id]
      let cap=crew[0].p.capacityKg+crew[1].p.capacityKg
      if(level===2&&t&&pairCount&&s.tick-crew[0].dropTick<36&&(C(crew[0].p).z>tz+.2||C(crew[1].p).z>tz+.2)){
        return crew.map((b)=>drive(b,point(b.i?-1.3:1.3,-2.5),1,b.p.grounded&&s.tick-b.lastJump>27&&speed(b.p)>1.2))
      }
      if(t&&level===2&&s.tick>32&&t.kg>cap&&s.tick<(pairCount?8200:205)&&t.value>3000){
        let g=s.changes.pickups.find(o=>o.active&&o.id==='glove')
        if(g&&crew[0].p.capacityKg<80)return [drive(crew[0],steer(crew[0],C(g))),{}]
      }
      if(!target&&t&&t.kg<=cap&&pairCount<5&&s.tick>(t.kg>110&&level===2?60:40)&&
        (level===1&&!pairCount&&s.tick<140&&t.kg>80||level===2&&t.value>(pairCount?3200:2250)&&s.tick<(pairCount?8750:220))){
        target=id;limit=s.tick+(level===1?1610:id==='blk_049'||id==='blk_050'?2400:1470);deadline=s.tick+735
        crew.forEach(b=>{b.path=null;b.duo=true})
      }
    }
    let t=byId[target]
    if(!t){if(target){pairCount++;target=null;for(let b of crew)b.duo=false}return null}
    let easy=t.id==='blk_043'||t.id==='blk_044',wing=t.id==='blk_045'||t.id==='blk_046',right=t.id==='blk_048',cross=t.id==='blk_049'||t.id==='blk_050',side=t.id==='blk_049'?1:-1
    let c=C(t),a=size(t),otherIndex=[1,0]
    let across=level===1?['blk_069','blk_068'].includes(t.id):level!==1&&!cross&&!(level===4&&a.width>1.5)
    let grips=crew.map((b,i)=>add(c,dir(t.yaw+(across?PI/2*(i?-1:1):i*PI)),(across?a.width:a.depth)/2+.55))
    if(right){
      grips=[point(c.x+1.79,c.z+.21),point(c.x-1.79,c.z-.45)]
    }
    if(easy)grips=[point(c.x+1.51,c.z-.42),point(c.x-1.51,c.z-.38)]
    if(t.id==='blk_074'&&c.x>22.41){grips=[point(c.x,c.z+.72),point(c.x,c.z-.81)]}
    let held=crew.map(b=>b.h===t)
    let joined=held[0]&&held[1]
    if(joined&&fits(t,c,.05)||s.tick>limit||!joined&&s.tick>deadline&&c.z<16){
      for(let b of crew){
        b.duo=false;b.path=null;b.bans[t.id]=s.tick+1500
        setJob(b,null);b.dropTick=s.tick
      }
      target=null;pairCount++
      return held.map(h=>({use:h}))
    }
    if(!joined)dualStart=-1
    else if(dualStart<0)dualStart=s.tick
    return crew.map((b,i)=>{
      let {p,h}=b,q=C(p),sign=i?-1:1
      if(h&&h!==t)return {use:true}
      if(!p.canControl)return {}
      if(!joined&&level===4)return icePick(b,t,held)
      if(!joined){
        let across=level===1&&['blk_069','blk_068'].includes(t.id)||level===2&&!cross||level===4&&a.width<=1.5||level===3
        let goal=add(c,dir(t.yaw+(across?PI/2*sign:i*PI)),(across?a.width:a.depth)/2+.55)
        b.t=t;b.duo=true
        if(easy||wing||t.id==='blk_074'||t.id==='blk_062'||t.id==='blk_063')goal=grips[i]
        if(right){goal=grips[i];if(!i&&q.x<c.x+1.5&&q.z>c.z+.45)goal=point(c.x+1.67,c.z+1.85)}
        if(!across&&level===1&&t.id!=='blk_071'&&i&&q.z>c.z-.57){
          goal=point(c.x-1.23,c.z-.95)
        }
        if(!easy&&!wing&&!right&&!cross&&(level===1&&t.id==='blk_071'||level===2)&&i===1&&q.z>c.z-.76){
          if(level===1)goal=q.x<c.x+1.43&&q.z>c.z+.62?point(c.x+1.82,c.z+.85):point(c.x+1.68,c.z-1.14)
          if(level===2&&q.z>c.z+.6&&q.x>c.x-1.42)goal=q.x>c.x+.58?point(c.x-.16,c.z+2.02):point(c.x-1.76,c.z+1.5)
        }
        if(level===1&&t.id==='blk_069'&&i&&q.x>c.x-.76&&q.z>=c.z-.64){
          goal=q.z>c.z+1.32?point(c.x-1.08,c.z+1.83):point(c.x-1.44,c.z+1.74)
        }
        let d=dist(q,goal)
        if(h)return s.tick-b.gripTick>160?{use:true}:{}
        let v=d>(level===2?2.3:1.48)||dist(q,c)<a.width*.46?steer(b,goal):sub(goal,add(q,V(p),.146))
        if(t.id==='blk_074'&&q.z>11.87&&q.x>10.8){
          let predicted=add(q,V(p),.14)
          let g=point(14.53,10.86)
          if(q.z>16.65&&q.x>17.41){
            // Leave the narrow strip between the stairs and the yard wall via the side opening.
            if(q.z<18.06)g=q.x>18.65?point(18.46,17.58):point(18.52,15.47)
            else g=point(14.74,18.92)
          }
          else if(q.x>15.4&&q.z>12.67)g=point(14.45,14.79)
          else if(q.z>13.39&&abs(q.x-14.58)>.55)g=point(14.54,max(q.z-.63,13.47))
          v=sub(g,predicted)
        }
        if(right&&!i&&q.x>c.x-1.95&&q.z>c.z+.82)v=sub(goal,add(q,V(p),.124))
        if(cross){
        if(i&&q.z>c.z-1.55&&q.z<c.z+3.1){
          let r=q.z>c.z+1.46&&(q.x-c.x)*side<1.65?point(c.x+side*2.18,c.z+1.82):point(c.x+side*1.98,c.z-2)
          if((q.x-c.x)*side>1.4&&q.z<c.z-1.41||q.z<c.z-1.5)r=point(c.x+side*.33,c.z-2.05)
          v=sub(r,add(q,V(p),.12))
        }
        if(i&&q.z<c.z-1.55)v=sub(goal,add(q,V(p),.125))
        if(i&&(q.x-c.x)*side<1.82&&q.z>c.z+1.32&&q.z<c.z+3.51)v=sub(point(c.x+side*2.26,c.z+1.98),add(q,V(p),.13))
        }
        let k=clamp(d*(level===4?.7:1.52),level===4?.035:.046,1)
        let ready=crew.every((a,k)=>held[k]||dist(C(a.p),grips[k])<(t.id==='blk_074'?.92:level===4?.76:right?.72:.48)&&edge(C(a.p),t)<1.29&&speed(a.p)<(level===4?2:3.85)&&a.p.canControl)
        if(t.id==='blk_074'&&c.z<6&&dist(C(players[0]),grips[0])>.12)ready=false
        let u=ready&&s.tick-b.lastUse>=5&&edge(q,t)<1.312
        if(u)b.lastUse=s.tick
        return {...drive(b,v,k,b.stuck===34||!p.airborne&&level===4&&d>3.5&&s.tick-b.lastJump>45&&speed(p)>2),jump:t.id==='blk_074'&&q.z>11.93&&p.grounded&&s.tick-b.lastJump>46&&speed(p)<1.38||cross&&!!(i&&q.z>c.z-1.16&&q.z<c.z+.52&&p.grounded&&s.tick%5===2),use:u,lock:u}
      }
      if(level===1&&t.id!=='blk_071')return moveHome(b,t)
      if(level===4){
        let lane=12.57
        if(c.z>13.91){
          let dx=0
          for(let o of items){
            if(o===t||o.holders.length||C(o).z<14||C(o).z<c.z-.27||abs(C(o).x-12.6)>2.55)continue
            dx+=clamp(2.55-abs(C(o).x-12.6),0,1.2)*(C(o).x>=12.6?-1:1)
          }
          lane+=clamp(dx,-1.16,1.26)
        }
        let g=point(lane,c.z<12.4?14.1:c.z<15.4?16.37:19.51)
        let v=sub(g,add(c,V(t),.26))
        if(abs(c.x-lane)<2.35&&c.z>10.7&&c.z<13.95)v=point(clamp((lane-c.x-V(t).x*.25)*2.15,-1,1),1)
        if(c.z>15.3&&c.z<tz+.25){
          v=norm(point(clamp((lane-c.x)*1.73,-.89,.89),1))
        }
        if(!b.pairPoint||s.tick-b.pairPoint.tick>80||b.pairPoint.id!==t.id){
          if(b.pairPoint&&b.pairPoint.id===t.id&&dist(c,b.pairPoint)<.24)b.pairJam=(b.pairJam||0)+1
          else b.pairJam=0
          b.pairPoint={x:c.x,z:c.z,tick:s.tick,id:t.id}
        }
        if(b.pairJam&&s.tick%120<45)v=point(s.tick%240<120?1:-1,.15)
        let u=drive(b,v,c.z>17.68?.73:1)
        let err=wrap(t.yaw-round(t.yaw/(PI/2))*(PI/2))+t.angularVelocity.y*.25
        u.spin=abs(err)<.075?0:err<0?1:-1
        return u
      }
      if(easy){
        let v=norm(sub(point(tx,c.z<21.72?22.88:24.66),add(c,V(t),.17)))
        let turn=clamp(-wrap(t.yaw)*2.1-.43*t.angularVelocity.y,-.74,.74)
        let u=drive(b,add(v,dir(t.yaw+(i?0:PI)),turn))
        if(abs(turn)>.024)u.spin=turn>0?1:-1
        return u
      }
      if(wing){
        let sign=c.x<tx?1:-1
        let g=point(tx,c.z>20.2?24.93:18.5)
        if(abs(c.x-tx)>6)g=point(tx-4.55*sign,18.11)
        let turn=wrap((abs(c.x-tx)>5?.55:1.42)*sign-t.yaw)-.33*t.angularVelocity.y
        let v=add(norm(sub(g,add(c,V(t),.25)),.85),dir(t.yaw+PI*(i?0:1)),clamp(turn*2,-.85,.85))
        if(abs(c.x-tx)<.35||c.z>19.2)v=point(clamp((tx-c.x)*.6,-.8,.8),1)
        let u=drive(b,v);u.spin=abs(turn)<.03?0:turn>0?1:-1;return u
      }
      if(cross)return gatePair(b,t)
      let g=truckCenter
      if(level===1)g=point(c.z<9.23?14.65:14.29,min(c.z+.95,truckCenter.z))
      if(level===4&&c.z<15)g=point(12.55,min(c.z+1.05,16.1))
      if(right){
        g=c.x>23.6?point(22.9,11.41):c.x>22.16?point(21.45,11.43):c.x>19.6?point(19.1,11.08):point(14.86,11.56)
        if(c.x<15.32||c.z>12.25&&c.x<16.55)g=point(15.28,25.05)
        let v=sub(g,add(c,V(t),.235))
        let yaw=c.x>22.86?.13:c.x>19.72?.75:c.z<22?1.49:.04
        if(c.x<23.18){
          let turn=wrap(yaw-t.yaw)-.38*t.angularVelocity.y
          v=add(norm(v,.7),dir(t.yaw+PI*(i?0:1)),clamp(turn*2.57,-.92,.92))
        }
        let u=drive(b,v,t.kg<=66?.52:1),a0=wrap(t.yaw-yaw)+t.angularVelocity.y*.35
        u.spin=abs(a0)<.03?0:a0<0?1:-1
        return u
      }
      if(level===2)g=c.x<6?point(7.1,11.21):c.x<7.94?point(8.46,10.85):c.x<9.9?point(10.06,11.58):c.z<15?point(15,16):truckCenter
      if(level===2){
        if(players[1].center.x<8.56&&c.x>8.68)g=point(11,11.13)
        else if(c.x>=9.92&&c.x<14.87&&c.z<13.6)g=point(15.08,11.35)
        if(c.x>=14.87||c.z>=12.6&&c.x>13.3)g=point(15,25.05)
      }
      let v=sub(g,add(c,V(t),.24))
      if(level===2&&i&&q.x>7.51&&q.x<8.45&&q.z>11.48&&c.x<10.25)v=point(.28,-1)
      if(level===2&&c.x>8.65&&c.x<9.65&&!i)v=point(1,.31)
      if(c.x>10&&c.z<26&&level===2){
        let turn=wrap((c.z<16.9?1.39:.06)-t.yaw)-.36*t.angularVelocity.y
        let aim=dir(t.yaw+PI*(i?0:1))
        v=add(norm(v,.68),aim,clamp(turn*2.6,-.92,.92))
      }
      let u=drive(b,v,level===2&&t.kg<=66?.50:1)
      if(level<=2){let a=wrap(t.yaw-(level===2?(c.x<6.3?.22:c.x<8.2?.76:c.x<9.97?.38:c.z>17?.15:1.26):0))+t.angularVelocity.y*.29;u.spin=abs(a)<.025?0:a>0?-1:1}
      return u
    })
  }

  function animalTeam(){
    if(level>2)return null
    let i=level-1,lead=crew[i],help=crew[1-i],h=lead.h
    if(!h||h.kg<300){lead.pulling=null;return null}
    let a=C(h),p=help.p,q=C(p)
    if(a.z<tz-1.57||abs(a.x-tx)>2.8)return null
    let v=drive(lead,sub(point(tx,tz+2.85),C(lead.p)))
    let u
    if(help.h===h){
      if(fits(h,a,.07)){
        lead.dropTick=help.dropTick=s.tick;lead.bans[h.id]=s.tick+65
        u=v={use:true}
      }else{
        if(!lead.pulling)lead.pulling=s.tick
        u=drive(help,sub(point(tx+.85,tz+2.8),q))
        v=drive(lead,sub(point(tx-.85,tz+2.8),C(lead.p)))
        if(s.tick-lead.pulling>136&&a.z<tz+.22){
          let side=s.tick%244<122?-1:1
          v=drive(lead,point(.74*side,.68))
          u=drive(help,point(.52*side,.84))
          v.spin=u.spin=side
        }
        if(s.tick-lead.pulling>535){
          lead.pulling=null
          lead.bans[h.id]=s.tick+1210;help.bans[h.id]=s.tick+1210
          lead.dropTick=help.dropTick=s.tick
          return [{use:true},{use:true}]
        }
      }
    }else if(help.h)u=act(help)
    else{
      if(s.tick-lead.gripTick>2160)return null
      let g=point(a.x+.22,a.z-.79)
      if(!help.assisting){help.path=null;help.assisting=true}
      let d=dist(a,q)
      let y=d>2.35?steer(help,g):sub(a,q)
      let use=d<1.55&&s.tick-help.lastUse>=13&&p.canControl
      if(use)help.lastUse=s.tick
      u={...drive(help,y,1,d>2.5&&p.grounded&&s.tick%61===1),use}
      if(d>1.3&&a.z<tz-.69||d>1.3&&speed(h)>.35)v=act(lead)
    }
    return i?[u,v]:[v,u]
  }

  return { next(state){
    s=state;players=s.players;items=s.items.concat(s.animals).filter(active)
    byId=Object.fromEntries(items.map(o=>[o.id,o]))
    for(let b of crew){b.p=players[b.i];b.h=byId[b.p.heldItemId];update(b)}
    let duo=link()||animalTeam()
    return crew.map(b=>{
      let a=duo?duo[b.i]:act(b)
      b.pick=!b.h
      b.last=a.x||a.z?a:null
      return a
    })
  }}
}
