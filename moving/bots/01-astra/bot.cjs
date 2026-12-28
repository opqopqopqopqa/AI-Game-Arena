'use strict'
// 01 6.3 Astra
module.exports = function createBot(map) {
  const L=Number(map.levelId), ice=L===4, tower=L===3, home=L===1, museum=L===2
  const T=map.truck, tx=(T.minX+T.maxX)/2,tz=T.minZ
  const {sqrt,abs,min,max,ceil,floor,round,sin,cos,atan2,PI}=Math
  const clamp=(x,a,b)=>x<a?a:x>b?b:x
  const len=(x,z)=>sqrt(x*x+z*z), D=(a,b)=>len(a.x-b.x,a.z-b.z)
  const V=(x,z)=>({x,z}), plus=(a,b)=>V(a.x+b.x,a.z+b.z), sub=(a,b)=>V(a.x-b.x,a.z-b.z)
  const mul=(a,s)=>V(a.x*s,a.z*s), norm=a=>len(a.x,a.z), unit=a=>mul(a,1/max(.0001,norm(a)))
  const dot=(a,b)=>a.x*b.x+a.z*b.z, perp=a=>V(-a.z,a.x)
  const mix=(a,b,v)=>V(a.x+(b.x-a.x)*v,a.z+(b.z-a.z)*v)
  const sq=x=>x*x
  const sh=Object.fromEntries(map.itemShapes.map(h=>[h.id,h]))
  const num=o=>Number(o.id.split('_')[1]), animal=o=>o.type==='animal'
  const active=o=>o&&o.value>0&&o.state!=='broken'&&o.state!=='in'
  const B=id=>'blk_'+String(id).padStart(3,'0')
  function rect(c,w,d,yaw=0){return {x:c.x,z:c.z,w:w*.5,h:d*.5,s:sin(yaw),c:cos(yaw)}}
  function boxDist(b,x,z){
    const a=x-b.x,d=z-b.z
    return len(max(0,abs(a*b.c-d*b.s)-b.w),max(0,abs(d*b.c+a*b.s)-b.h))
  }
  function boxes(o) {
    const h=sh[o.shapeId],y=o.yaw,c=cos(y),s=sin(y)
    if(animal(o)||home||h.parts.length===1)return [rect(o.center,h.width,h.depth,y)]
    return h.parts.map(b=>rect(V(o.center.x+b.offset.x*c+b.offset.z*s,o.center.z+b.offset.z*c-b.offset.x*s),b.width,b.depth,y))
  }
  function edge(o,pos){
    if(animal(o))return max(0,D(o.center,pos)-sh[o.id].width*.5)
    let d=1e5
    for(const b of boxes(o))d=min(d,boxDist(b,pos.x,pos.z))
    return d
  }
  function bound(o) {
    const h=sh[o.id]
    if(animal(o))return V(h.width/2,h.depth/2)
    const c=abs(cos(o.yaw)),s=abs(sin(o.yaw))
    return V((c*h.width+s*h.depth)/2,(c*h.depth+s*h.width)/2)
  }
  // 只保留跨步决策所需的量，所有动态字段随快照刷新。
  let S,tick,objs,live,byId,pickups,disabled
  const agents=[0,1].map(i=>({i,sign:i?-1:1,phase:'start',skip:{},failed:{},lastId:null,
    history:[],lastJump:-600,wait:0,avoidUntil:-1,lastInput:V(0,0),lastUse:-100,
    gripTick:0,stall:0,travel:0,carryTime:0,nextPlan:0,cooldown:0}))
  function note(a,k,...info){
    console.log(tick,a.i+1,k,...info)
  }
  const short=a=>[round(a.x*10)/10,round(a.z*10)/10].join(',')


  // 欧氏距离场。墙、家具体与活动箱体分开建层。
  const G=5,W=158,H=146,N=W*H
  const idx=(x,z)=>clamp(round(z*G),1,H-2)*W+clamp(round(x*G),1,W-2)
  const at=i=>V(i%W/G,floor(i/W)/G)
  const offsets=[-1,1,-W,W,-W-1,-W+1,W-1,W+1]
  function paint(field,b,lim=1.7,adj=0){
    const r=b.w*abs(b.c)+b.h*abs(b.s)+lim,q=b.h*abs(b.c)+b.w*abs(b.s)+lim
    const x1=max(0,ceil((b.x-r)*G)),x2=min(W-1,floor((b.x+r)*G))
    const z1=max(0,ceil((b.z-q)*G)),z2=min(H-1,floor((b.z+q)*G))
    for(let z=z1;z<=z2;++z)for(let x=x1,i=z*W+x1;x<=x2;++x,++i){
      let d=boxDist(b,x/G,z/G)+adj
      if(d<field[i])field[i]=d
    }
  }
  const staticLayers={}
  function layer(f){
    let key=f+':'+S.changes.disabledObstacleIds.length
    if(staticLayers[key])return staticLayers[key]
    const y=(f-1)*3.5,field=new Float32Array(N).fill(3),walls=[]
    for(let o of map.obstacles){
      if(o.bottomY>=y+1.55||o.topY<=y+.14||disabled.has(o.id))continue
      if(o.type==='boundary')continue
      if(!o.width||!o.depth)continue
      let b=rect(o.center,o.width,o.depth,o.yaw||0)
      walls.push(b)
      paint(field,b,2)
    }
    if(home&&f===1)paint(field,rect(V(21.4,15.6),4.8,2.7),1.4)
    if(tower&&f===1)paint(field,rect(V(16.5,19.45),3,5.4),1.4)
    if(tower&&f>1){
      for(let i=0;i<N;++i){
        let p=at(i),r=len(p.x-13.5,p.z-13.5)
        if(r>4.45)field[i]=0
      }
    }
    if(home&&f===2){
      for(let i=0;i<N;++i){
        let p=at(i)
        if((p.z>7.5&&p.x<18)||p.z>12.9)field[i]=0
      }
    }
    return staticLayers[key]={field,walls}
  }
  const dist=new Float64Array(N),prev=new Int32Array(N),closed=new Uint8Array(N)
  const heap=new Int32Array(N*5),key=new Float64Array(N*5)
  let count
  function push(i,v){
    let n=++count
    while(n>1&&v<key[n>>1]){key[n]=key[n>>1];heap[n]=heap[n>>1];n>>=1}
    key[n]=v;heap[n]=i
  }
  function pop(){
    let id=heap[1],i=heap[count],v=key[count--],n=1,j=2
    while(j<=count){
      if(j<count&&key[j+1]<key[j])++j
      if(key[j]>=v)break
      heap[n]=heap[j];key[n]=key[j];n=j;j*=2
    }
    heap[n]=i;key[n]=v
    return id
  }
  function flood(cost,from,to){
    let start=idx(from.x,from.z),end=to?idx(to.x,to.z):-1
    let ex=end%W,ez=floor(end/W)
    count=0;dist.fill(1e9);closed.fill(0);dist[start]=0;prev[start]=-1;push(start,0)
    while(count){
      let i=pop()
      if(i===end)break
      if(closed[i])continue
      closed[i]=1
      if(i<W||i>=N-W||i%W===0||i%W===W-1)continue
      for(let k=0;k<8;k++){
        let n=i+offsets[k]
        if(closed[n])continue
        let alt=dist[i]+cost[n]*(k<4?1:1.414214)
        if(alt>=dist[n])continue
        dist[n]=alt;prev[n]=i
        let x=abs(n%W-ex),z=abs(floor(n/W)-ez)
        push(n,alt+(to?1.04*(max(x,z)+.4142*min(x,z)):0))
      }
    }
    if(!to)return
    let path=[to],cur=end
    while(cur!==start&&path.length<N){cur=prev[cur];if(cur!==start)path.push(at(cur))}
    return path.reverse()
  }
  const dyn=new Float32Array(N),haz=new Float32Array(N),cost=new Float32Array(N)
  function prepare(a,f,skip,holding,ignoreTeam=false) {
    let own=a.p,other=agents[1-a.i].p,y=(f-1)*3.5
    dyn.fill(3);haz.fill(3)
    for(let o of live){
      if(o.id===skip||o.center.y<y-.15||o.bottomY>y+1.4)continue
      let adj=animal(o)?.05:0
      if(sh[o.id].height<.38)adj+=.12
      for(let b of boxes(o))paint(dyn,b,1.45,adj)
    }
    if(!ignoreTeam&&other&&abs(other.center.y-own.center.y)<1.35){
      paint(dyn,rect(other.center,.73,.73),1.7)
      let v=plus(other.center,mul(other.velocity,.23))
      paint(dyn,rect(v,.7,.7),1.5,.18)
    }
    for(let o of S.changes.clutter){
      if(o.active&&!o.spent&&abs(o.center.y-y)<1&&(o.type==='peel'||o.type==='soap'||o.name==='咸鱼')){
        paint(haz,rect(o.center,.35,.35),1.2)
      }
    }
    const field=layer(f).field
    let ox=0,oz=0,rad=0
    if(holding){
      let o=holding,r=bound(o),rel=sub(o.center,own.center)
      ox=round(G*rel.x);oz=round(G*rel.z)
      rad=clamp(min(r.x,r.z)*.6+max(r.x,r.z)*.4,.26,1.14)
    }
    let off=ox+oz*W
    for(let i=0;i<N;i++){
      let r=field[i],v=dyn[i],h=haz[i]
      let c=1+(r<.27?150:r<.38?12:r<.48?1.2:r<.65?.21:0)
        +(v<.27?6:v<.4?2.5:v<.5?.65:v<.7?.15:0)+(h<.47?4:h<.61?.43:0)
      if(holding){
        let w=field[i+off]-rad,d=dyn[i+off]-rad
        c+=w<-.11?13:w<0?4.8:w<.1?1.5:w<.25?.32:0
        c+=d<-.09?4:d<.05?1.3:d<.2?.32:0
      }
      cost[i]=c
    }
    return cost
  }


  function navigate(a,goal,f=1,target=null,holding=null,hard=false){
    let p=a.p,loc=p.center,gap=D(goal,loc),period=holding?18:22
    let plan=a.plan
    if(!plan||plan.f!==f||tick>=plan.expire||D(plan.goal,goal)>.6||a.stall>30&&tick%9===3){
      prepare(a,f,target?.id,holding,hard)
      let route=flood(cost,loc,goal)
      plan=a.plan={goal,f,route,expire:tick+period}
    }
    let path=plan.route
    let k=0,near=1e3
    for(let j=0;j<min(14,path.length);j++){
      let d=D(path[j],loc)
      if(d<near){near=d;k=j}
    }
    if(k)path.splice(0,k)
    let eye=(p.grip<.55?1.35:p.equipment.skates?1.09:.90)
    if(holding)eye=p.carryStyle==='drag'?.75:.93
    if(a.stall>19)eye*=.68
    let j=0
    while(j+1<path.length&&D(path[j],loc)<eye)j++
    let goal1=j===path.length-1?goal:path[j]
    let steer=sub(goal1,loc),ahead=path[min(path.length-1,j+5)]
    let next=unit(sub(ahead,goal1)),dir=unit(steer)
    let turn=norm(next)>.1?1-dot(next,dir):0
    let approach=(path.length<=ceil(6*G)&&gap<5)
    return {dir,turn,approach,gap,point:goal1,left:path.length/G}
  }
  function surfaceSpeed(p){
    let v=(p.equipment.skates?7.58:5.75)*p.pace
    if(ice&&p.snowDepth>.01)v=min(v,2.32*p.pace)
    return v
  }
  function drive(a,dir,speed=1,opt={}){
    const p=a.p,v=p.velocity,move=unit(dir),u=unit(v),sp=norm(v),prev=unit(p.moveInput)
    let mag=min(1,max(0,speed)),out=mul(move,mag)
    // 先做侧向制动。低抓地力时提前补偿，保持意图每步的转角受限。
    if(mag>.02&&!opt.raw){
      let side=sub(v,mul(move,dot(v,move)))
      let gain=p.grip<.65?.28:p.equipment.skates?.118:.104
      let adj=sub(move,mul(side,gain))
      out=mul(unit(adj),mag)
    }
    if(sp>1.8&&p.grounded&&p.canControl){
      let r=unit(out),c=dot(u,r),slide=clamp((1-p.grip)/.9,0,1)
      let load=a.o?min(1,a.o.kg/(55*max(1,a.o.holders.length))):0
      let factor=1-.3*load
      if(mag<=.05&&sp>(6.6-2.95*slide)*factor)out=mul(u,.065)
      else if(mag>.05&&c<.85&&dot(r,prev)<.967&&sp>(5.9-3.3*slide)*factor){
        let base=norm(prev)>.8?prev:u
        let d=dot(base,r),s=dot(perp(base),r)>=0?1:-1
        if(d<.968){
          let turn=plus(mul(base,.968),mul(perp(base),s*.25))
          out=mul(turn,c<-.25?.075:min(mag,.68))
        }
      }
    }
    const n=max(1,norm(out))
    return {x:out.x/n,z:out.z/n}
  }
  function follow(a,nav,speed,opt={}){
    let p=a.p
    if(nav.turn>.36&&a.stall<25)speed=min(speed,p.grip<.55?.61:p.equipment.skates?.69:.78)
    if(!a.o&&p.equipment.skates)speed=min(speed,.86)
    let b=agents[1-a.i],d=sub(b.p.center,p.center),r=norm(d)
    if(abs(b.p.center.y-p.center.y)<1.22&&r<2.25&&r>.05&&!opt.ignore){
      let dir=unit(d),toward=dot(nav.dir,dir)
      if(toward>.57&&dot(sub(p.velocity,b.p.velocity),dir)>2.5){
        if(!a.o||b.o)speed=min(speed,.29)
        if(r<1.65&&toward>.8&&!a.o)nav.dir=unit(plus(nav.dir,mul(perp(nav.dir),.94)))
      }
    }
    if(ice&&p.grip<.68&&a.stall<8){
      let v=p.velocity,sp=norm(v),x=p.center
      let jump=false
      if(sp>2.25){
        let next=plus(x,mul(v,.21)),far=plus(x,mul(v,.36)),field=layer(1).field
        if(sp>3.64&&(field[idx(next.x,next.z)]<.49||field[idx(far.x,far.z)]<.38))speed=min(speed,.205)
        if(sp>3.55&&r<3.8&&D(next,plus(b.p.center,mul(b.p.velocity,.21)))<.89)speed=min(speed,.18)
        if(p.grounded&&!a.o&&tick-a.lastJump>88&&sp>2.73){
          for(let o of S.changes.clutter)if(o.active&&!o.spent&&(o.type==='peel'||o.type==='soap')&&D(o.center,next)<.64&&dot(v,sub(o.center,x))>.46){
            jump=true;a.lastJump=tick;break
          }
        }
      }
      if(jump)return {...drive(a,nav.dir,speed,opt),jump:true}
    }
    return drive(a,nav.dir,speed,opt)
  }


  function reset(a,id=null) {
    a.target=id;a.since=tick;a.plan=null;a.hist=[];a.stall=0;a.tries=0;a.attempt=0
    a.best=1e3;a.lastProgress=tick;a.travel=0;a.escape=null;a.nudge=0
    a.lastPoint=a.p.center
  }
  function fail(a,id,delay=720,n=1){
    if(!id)return
    a.skip[id]=tick+delay
    a.failed[id]=(a.failed[id]||0)+n
  }
  function progress(a,costNow,pos){
    if(costNow<a.best-.24){
      a.best=costNow;a.lastProgress=tick
    }
    a.hist.push(pos)
    if(a.hist.length>40)a.hist.shift()
    let dr=D(a.hist[0],pos)
    if(a.hist.length>22&&dr<.19&&a.p.canControl)a.stall++
    else if(dr>.28||!a.p.canControl)a.stall=0
    a.travel+=D(a.lastPoint,a.p.center);a.lastPoint=a.p.center
    return tick-a.lastProgress
  }
  function obstructed(a,nav) {
    let avoid=V(0,0),count=0
    for(let c of S.contacts[a.p.id]){
      if(dot(c.normal,nav.dir)>.05&&abs(c.normal.y)<.85){
        avoid=plus(avoid,c.normal);count++
      }
    }
    return count?unit(avoid):nav.dir
  }
  function dodge(a,nav,carry){
    if(a.escape&&tick<a.escape.end){
      let d=drive(a,a.escape.dir,a.escape.speed)
      d.lock=!!a.escape.lock
      if(a.escape.spin)d.spin=a.escape.spin
      return d
    }
    const p=a.p
    if(a.stall>(carry?(p.carryStyle==='drag'?67:29):14)){
      a.plan=null;a.hist=[];a.stall=0
      let side=a.nudge++%2?1:-1
      const block=obstructed(a,nav),along=perp(block)
      if(abs(dot(nav.dir,along))>.18&&a.nudge%3!==0)side=Math.sign(dot(nav.dir,along))
      if(!carry&&p.grounded&&tick-a.lastJump>69&&a.nudge%2===1){
        a.lastJump=tick
        return {...drive(a,nav.dir,1),jump:true}
      }
      let dir=unit(plus(mul(block,carry?-.68:-.35),mul(along,side)))
      a.escape={dir,speed:carry?.83:.75,lock:carry&&a.nudge%2===1,end:tick+(p.carryStyle==='drag'?37:carry?21:15)}
      return drive(a,dir,.75)
    }
  }
  function goPoint(a,goal,f=1){
    let nav=navigate(a,goal,f)
    progress(a,nav.left,a.p.center)
    return dodge(a,nav,false)||follow(a,nav,min(1,.2+nav.gap*.64))
  }
  function pickup(a,name){
    let h=pickups.find(q=>q.id===name)
    if(!h?.active||tick>250)return null
    return goPoint(a,h.center)
  }


  let baseDist=null,baseVersion=''
  function groundRoutes(){
    const f=layer(1).field
    if(baseDist&&baseVersion===f)return
    for(let i=0;i<N;i++)cost[i]=1+(f[i]<.31?160:f[i]<.43?5:f[i]<.53?.35:0)
    flood(cost,V(tx,tz+.8),null)
    baseVersion=f;baseDist=dist.slice()
  }
  function routeLen(table,pos,r=.92){
    let x=round(pos.x*G),z=round(pos.z*G),R=round(r*G),d=1e5
    for(let j=-R;j<=R;++j)for(let i=-R;i<=R;++i){
      if(i*i+j*j>R*R||x+i<1||z+j<1||x+i>=W||z+j>=H)continue
      let q=table[(z+j)*W+x+i]
      d=min(d,(q+len(i,j))/G)
    }
    return d
  }
  function choose(a){
    const p=a.p,other=agents[1-a.i]
    groundRoutes()
    prepare(a,1,null,null)
    flood(cost,p.center,null)
    let best=0,id=null
    for(let o of live){
      let n=num(o),h=sh[o.id]
      if(tower&&a.i===1&&o.kg>55&&!animal(o)&&o.center.z<19.06&&tick<9400)continue
      if(o.holders.length||o.id===other.target||o.bottomY>1.38||o.bottomY<-.7||a.skip[o.id]>tick)continue
      if(o.state==='charge')continue
      if(animal(o)&&o.kg>150&&(tick<160||tick<cowPause||cowTries>=2))continue
      let back=routeLen(baseDist,o.center),out=routeLen(dist,o.center,1.38)
      if(out>68||back>60)continue
      if(museum&&n===46&&o.center.x>25.48&&abs(o.yaw)<.1&&tick<12100)continue
      if(museum&&n===45&&o.kg>80&&o.center.x<5.6&&tick<11800)continue
      if(museum&&a.i&&tick<8200&&(o.center.z<8.48||!animal(o)&&[47,48].includes(n)))continue
      let heavy=o.kg>p.capacityKg,strain=o.kg>.6*p.capacityKg
      let price=o.value,weight=1
      let secs=1+out/(ice?3.5:5.2)+back/(heavy?(ice?.69:.96):strain?(ice?1.82:2.57):ice?2.95:4.6)
      if(animal(o)){
        if(o.kg>200){weight*=1.3;secs+=3}
        else weight*=1.25
      }else if(museum&&n>=45&&n<=50){
        weight*=n<=46?.24:.029
      }
      if(museum&&[43,44].includes(n)&&tick<1200)weight*=8
      if(ice){
        if(n===41&&tick<1200)weight*=5
        if(n===44&&tick<3200)weight*=1.42
        if(heavy&&o.kg<=80&&other.p.equipment.glove&&tick<10000)weight*=.48
        if(n===33)weight*=.93
      }
      if(home){
        if([80,79,81].includes(n)&&tick<2400)weight*=2.1
        if(n===71)weight*=1.42
        if(max(h.width,h.depth)>1.52&&o.center.x<10.5)weight*=.7
      }
      if(tower&&o.center.z<18.8&&!animal(o))weight*=tick<3550?(heavy?.013:.07):heavy?.58:1
      if(tower&&o.center.z>19&&o.center.x>9&&o.center.x<15&&!animal(o))weight*=6.5
      if(o.center.z>tz-1.3&&abs(o.center.x-tx)<3.15)weight*=2.55
      if((o.center.x-tx)*a.sign>1)weight*=1.19
      if(a.failed[o.id])weight/=1+1.04*a.failed[o.id]
      if(other.skip[o.id]>tick)weight*=.5
      if(tick+secs*60>18070)weight*=.25
      let val=weight*price/(.8+secs)
      if(val>best){id=o.id;best=val}
    }
    if(id)note(a,'T',id,short(p.center),short(byId[id].center))
    reset(a,id)
    return id
  }
  function grabbing(a,o){
    let p=a.p,pos=p.center,d=edge(o,pos)
    let nav=navigate(a,o.center,1,o)
    let stuck=progress(a,nav.left,pos)
    if(stuck>248||tick-a.since>850||a.nudge>6){
      note(a,'lost',o.id,short(pos),short(o.center),stuck)
      fail(a,o.id,900)
      reset(a)
      return {}
    }
    let danger=p.grip<.65
    let want=animal(o)?1.06:1.21
    let v=norm(p.velocity),far=nav.left>3.4||nav.gap>3.25
    let cap=danger?1.85:p.equipment.skates?3.82:4.04
    if(d<want&&!far&&tick-a.lastUse>4&&p.grounded&&
        (v<cap||a.tries>3||d<.47&&v<4.4)){
      a.lastUse=tick;a.tries++
      return {...drive(a,nav.dir,.09),use:true,lock:o.bottomY<.15&&a.tries%3!==0}
    }
    let avoid=dodge(a,nav,false)
    if(avoid)return avoid
    let mag=1
    if(!far){
      let room=d-want
      mag=clamp((danger?.21:.30)+room*(danger?.48:.85),.2,1)
      if(v>cap&&room<.37)mag=.08
      if(a.tries>1&&d<.5)mag=.55
    }
    return follow(a,nav,mag)
  }


  function canDeposit(o,d){
    const c=o.center,v=o.velocity,r=bound(o),speed=norm(v)
    const margin=animal(o)?.13:.07,air=clamp(sqrt(max(0,o.bottomY-T.groundY)*.098)+v.y*.04,.015,.23)
    let x=c.x+air*v.x,z=c.z+air*v.z
    return c.z>tz+r.z-.08&&z>tz+r.z+margin&&
      x>T.minX+r.x+margin&&x<T.maxX-r.x-margin&&
      (speed<3.05||z<T.maxZ-r.z-.62&&z>tz+r.z+.08)&&
      (z<T.maxZ-r.z-.05||v.z<.45)
  }
  function deliver(a,o){
    const p=a.p,pos=p.center,c=o.center,v=o.velocity,relative=sub(c,pos),r=bound(o)
    const drag=p.carryStyle==='drag',large=max(r.x,r.z)>1.03
    let lock=!drag&&a.nudge<2
    let lane=tx+a.sign*(home?.76:ice?.96:tower?1.27:1.32)
    if(large)lane=tx+a.sign*.75
    if(ice&&c.z<tz-2.8)lane=12.5+a.sign*.65
    if(c.z>tz-.8&&abs(c.x-tx)<2.6-r.x)lane=c.x
    if(canDeposit(o)){
      note(a,'drop',o.id,short(o.center),short(o.velocity))
      a.wait=tick+(drag?8:18)
      a.deposited=o.id
      reset(a)
      return {use:true}
    }
    let gx=clamp(lane-relative.x*.86,T.minX+.56,T.maxX-.56)
    let gz=clamp(tz+max(1.01,r.z+.36)-relative.z,tz-.25,T.maxZ-.4)
    let goal=V(gx,gz)
    let nav=navigate(a,goal,1,o,o)
    let age=tick-a.gripTick
    let remaining=nav.left*.65+.35*D(c,V(lane,tz+1.1))
    let stuck=progress(a,remaining,c)
    if(stuck>(drag?435:283)||age>(drag?2380:1140)||a.nudge>(drag?5:6)){
      note(a,'jam',o.id,short(pos),short(c),stuck,p.carryStyle)
      fail(a,o.id,660)
      a.wait=tick+9;reset(a)
      return {use:true}
    }
    let avoid=dodge(a,nav,true)
    if(avoid)return avoid
    let mag=1
    if(!drag&&c.z>tz-1.6&&abs(c.x-tx)<3.6&&nav.left<4){
      let amount=tz+max(1.02,r.z+.38)-c.z
      if(c.z>tz-.35&&abs(c.x-tx)<2.7-r.x&&amount>.05){
        nav.dir=unit(V((lane-c.x)*.54,amount))
      }
      let cap=p.pace<1?2.9:p.equipment.skates?5.95:4.63
      mag=clamp((2.17+max(0,amount-.62)*1.22)/cap,.3,1)
      if(norm(v)>3.21&&amount<.92)mag=.21
      if(large&&amount<1.35)mag=min(mag,.54)
    }
    if(animal(o)&&o.kg>150){
      let d=norm(relative)
      mag=clamp((1.96-d)*.74,.055,.71)
      if(d>1.66&&dot(relative,nav.dir)<-.65)mag=.08
      if(norm(p.velocity)>2&&d>1.34)mag=.09
    }
    if(age<4&&p.grip<.65)mag=min(.2,mag)
    return {...follow(a,nav,mag),lock}
  }
  function acquire(a){
    let o=a.o
    if(o){
      let wrong=a.target!==o.id
      if(wrong)note(a,'got',o.id,'wanted',a.target)
      reset(a,o.id);a.gripTick=tick
      a.wrong=wrong
      a.deposited=null
    }else{
      let dropped=a.lastId
      if(dropped&&active(byId[dropped])&&a.target===dropped){
        reset(a,dropped)
        if(a.p.downSec>0)a.wait=tick+7
      }
    }
  }


  const conn=id=>map.connections.find(z=>z.id===id)?.centerline||[]
  let climb=[V(22,21),V(19,19),...conn('st_009'),...conn('landing-2'),...conn('st_024'),...conn('landing-3'),...conn('st_037'),...conn('landing-4'),V(11.78,16.14),V(12.1,15.98)]
  function steps(a,path,r=.69,end=.29){
    let p=a.p,x=p.center
    while(path.length&&D(x,path[0])<(path.length===1?end:r))path.shift()
    if(path.length){
      let d=sub(path[0],x)
      return mul(d,1/max(norm(d),path.length===1?1.42:.42))
    }
  }
  let stage=0,beg=0,countShots=0
  function opening(a){
    if(!tower||a.i!==0)return null
    let p=a.p,x=p.center
    if(tick>1340){stage=4;return null}
    if(!stage){
      let u=steps(a,climb)
      if(u)return u
      stage=1;beg=tick
    }
    if(stage===1){
      if(a.o){stage=2;beg=tick}
      else{
        let goal=countShots?V(12.47,13.14):V(12.23,16)
        let d=sub(goal,x)
        return {...mul(d,1/max(.98,norm(d))),use:D(x,goal)<.35&&norm(p.velocity)<1.5&&tick%6===0}
      }
    }
    if(stage===2){
      if(!a.o){stage=3;beg=tick;countShots++;return {}}
      let c=a.o.center,age=tick-beg
      if(countShots===1&&age<118&&c.z<16.43)return {...drive(a,sub(V(11.88,17.25),x),.75),lock:true}
      if(countShots===1&&age<118)beg=tick-118
      let f=countShots===1?163:49,g=countShots===1?44:32
      if(age<f-1)return {lock:true,charge:age>=f-g}
      let aim=unit(sub(V(12.38,21),c))
      return age===f-1?{...aim,charge:true,lock:true}:{lock:true}
    }
    if(stage===3&&tick-beg>90&&countShots<2)stage=1
    if(stage===3&&countShots>=2&&tick-beg>20){stage=4;return null}
    return {}
  }
  let chainSince=0,runFloor=0,tripTick=0
  function toFloor(a,v,from){
    upper=v
    let e=[null,null,V(16.67,10.33),V(10.35,10.35),V(10.35,16.65)]
    let inside=[null,null,V(15.9,11.12),V(11.08,11.08),V(11.08,15.92)]
    let outside=[null,null,V(17.45,9.55),V(9.55,9.55),V(9.55,17.45)]
    let stageAt=[null,null,conn('st_009'),conn('st_024'),conn('st_037')]
    if(from>v){
      let way=conn('landing-'+from)
      chain=from===4?[inside[4],e[4],outside[4],...way.slice(0,4).reverse()]:[inside[3],e[3],outside[3],...way.slice(0,3).reverse()]
      chain.push(...stageAt[from].slice().reverse())
    }else{
      chain=[V(14.12,23.49),V(18.77,23.23),V(19.27,18.34)]
      for(let f=2;f<=v;f++)chain.push(...stageAt[f],...conn('landing-'+f).slice(0,f<v?7:4))
    }
    chain.push(outside[v],e[v],inside[v])
    enter(a,'stairs');chainSince=tick
    note(a,'walk',from,v,short(a.p.center))
  }
  function runStairs(a){
    let x=a.p.center
    if(chain.length){
      if(chain[0].x===14.12&&x.z<22.96){
        if(x.x>18.4||x.x>15.24&&x.y>1.05)chain.shift()
        else return drive(a,sub(V(13.83,23.59),x),1)
      }
      let step=steps(a,chain,.62,.72)
      if(step){
        if(chain.length<=3&&norm(a.p.velocity)<.75&&tick-a.lastJump>92&&a.p.grounded){
          a.lastJump=tick;step.jump=true
        }
        if(tick-chainSince>285&&tick%60===1)step.jump=true
        if(tick-chainSince>340&&a.p.blockedSec>.4&&chain.length>1)chain.shift()
        if(tick-chainSince>820&&D(x,chain[0])>2.2&&x.y<1.28){enter(a,'base');return {}}
        return step
      }
    }
    note(a,'arrived',upper,short(x),round(x.y*10))
    enter(a,'find');target=null;tripTick=tick
    return {}
  }
  function padPoint(a,o){
    let best=-1e9,pt=V(11.9,21)
    for(let g of [V(11.7,20.9),V(10.72,20.14),V(12.68,21.58),V(10.82,21.69),V(12.58,20.16)]){
      let clear=2
      for(let obj of live)if(!obj.holders.length&&obj.bottomY<2.8){
        clear=min(clear,D(obj.center,g)-sh[obj.id].width*.48)
      }
      let q=min(1.44,clear)-.18*D(g,V(11.8,20.84))
      if(q>best){pt=g;best=q}
    }
    return {pt,best}
  }
  // 灯塔上层：在窗边稳住货物，按层高和负载分配投掷冲量。
  let upper=4,chain=[],mode='start',starts=0,ready=0,target=null,goal,shots=0,lastLaunch=0
  const attempted={},pending={},recovery={}
  function enter(a,m){
    mode=m;starts=tick;ready=0;reset(a)
  }
  function topPick(a){
    let p=a.p,x=p.center,best=-1,item=null
    for(let o of live){
      if(o.holders.length||o.kg>p.capacityKg||o.bottomY<3.5*(upper-1)-.25||o.bottomY>3.5*(upper-1)+1.46)continue
      let v=o.value/(1+.15*D(x,o.center)+.1*D(o.center,V(13,16.9)))
      if(o.center.z>15.45)v*=2.05
      if(upper===3&&num(o)===73)v*=16
      if(upper===3&&num(o)===315)v*=11
      if(upper===3&&num(o)===77)v*=2.65
      if(upper===2&&num(o)===68)v*=7
      if(attempted[o.id])v*=.58
      if((attempted[o.id]||0)>=3||tick<(pending[o.id]||0))continue
      if(o.center.z>18.35||o.center.z>17.95&&abs(o.center.x-13.5)>1.5)continue
      if(v>best){best=v;item=o}
    }
    return item
  }
  function takeUpper(a){
    let p=a.p,x=p.center,o=byId[target]
    if(a.o){
      if((attempted[a.o.id]||0)>=5){
        if(target!==a.o.id){pending[target]=tick+445;attempted[target]=(attempted[target]||0)+1}
        pending[a.o.id]=tick+900
        enter(a,'bail');return {use:true}
      }
      enter(a,'carry')
      target=a.o.id
      attempted[target]=(attempted[target]||0)+1
      note(a,'^',upper,target,short(x),short(a.o.center))
      return {lock:true}
    }
    if(!active(o)||o.holders.length||abs(o.bottomY-(upper-1)*3.5)>1.5||tick-starts>201){
      if(o){attempted[o.id]=(attempted[o.id]||0)+1;pending[o.id]=tick+145}
      target=null;mode='find'
      return {}
    }
    let cg=o.center
    if(x.z>17.15&&cg.z>x.z&&edge(o,x)>1.3)return drive(a,V(0,-1),.6)
    let n=navigate(a,cg,upper,o)
    if(recovery[o.id]&&tick-starts<136){
      let side=cg.x>13.34?-1:1
      let point=V(clamp(cg.x+side*.98,10.8,16.15),cg.z-1)
      if(D(point,x)>.18){
        let delta=sub(point,x)
        if(x.z>cg.z-.12&&abs(cg.x-x.x)<.94)delta=V(side,-.09)
        return drive(a,delta,clamp(norm(delta)*1.19,.17,.76))
      }
    }
    let d=edge(o,x)
    progress(a,n.left,x)
    if(d<1.25&&tick-a.lastUse>5&&p.grounded&&norm(p.velocity)<3.25){
      a.lastUse=tick
      return {...drive(a,n.dir,.08),use:true}
    }
    if(x.z>16.58){
      if(a.stall>34&&p.grounded){pending[o.id]=tick+310;attempted[o.id]=(attempted[o.id]||0)+1;enter(a,'find');return {z:-.7}}
      if(n.dir.z>0&&x.z>17.17)return drive(a,V(n.dir.x*.75,-.45),.45)
      return follow(a,n,d<1.65?.29:.63)
    }
    return dodge(a,n,false)||follow(a,n,d<1.65?.31:.89)
  }
  function throwUpper(a){
    let o=a.o,p=a.p,x=p.center
    if(!o){enter(a,'find');target=null;return {}}
    let c=o.center,off=sub(c,x),age=tick-starts
    if(mode==='release'){
      lastLaunch=tick;shots++;pending[o.id]=tick+138
      note(a,'shot',upper,o.id,short(c),short(off),round(p.charge*100))
      enter(a,'rest')
      return {lock:true}
    }
    if(mode==='aim'){
      let {pt:dest,best}=padPoint(a,o)
      if(best<.75&&age<160||upper===3&&tick-lastLaunch<79&&age<93)return {lock:true}
      let strength=sqrt(1.25/(1+2.35*o.kg/76)),t=[0,0,.64,.825,.955][upper]
      if(upper===4&&o.kg>=50)dest=V(12.65,21.45)
      if(upper===3&&o.kg>48)dest=V(12.72,21.33)
      let v=mul(sub(dest,c),1/t),H=(3.4+4.7*p.charge)*strength
      let q=clamp((norm(v)/strength-3.4)/4.7+.11,.39,.99)
      if(p.charge<q-.016||age<14||norm(o.velocity)>.48&&age<60)return {charge:true,lock:true}
      let input=mul(v,1/max(norm(v),H))
      mode='release'
      return {...input,charge:true,lock:true}
    }
    let aim=upper===4&&o.kg>=50?V(13.22,17.26):V(upper===2?12.31:upper===3&&o.kg>48?13.29:13.06,upper===3&&o.kg>48?17.26:16.98)
    let rel=off.z<-.42
    let gp=V(clamp(aim.x-off.x,11.47,15.31),min(17.26,aim.z-off.z)),delta=sub(gp,x)
    let good=c.z>16.46&&c.x>11.93&&c.x<(upper===4?14.58:13.79)
    if(good&&off.z>-.5&&D(c,aim)<.56)ready++;else ready=0
    if(attempted[o.id]<=4&&off.z<-.5&&age>88&&c.z>15.12&&upper>=2&&age<142){
      goal=V(clamp(c.x+(c.x<13.4?1.45:-1.45),10.65,16.35),c.z-.57)
      enter(a,'side')
      return {use:true}
    }
    if(ready>=4&&(upper!==4||o.kg<50||c.z>=17.035)&&(o.kg<=48||upper!==3||c.z>=17.09)||good&&off.z>-.43&&age>138||c.z>16.19&&age>203){
      enter(a,'aim')
      return {lock:true}
    }
    if(age>257||p.carryStyle==='drag'&&age>20){
      note(a,'jamT',upper,o.id,short(x),short(c))
      enter(a,'rest');pending[o.id]=tick+125
      return {use:true}
    }
    let lock=off.z>-.16||age<9
    if(age>154&&c.z<16)lock=false
    let n=navigate(a,gp,upper,o,o)
    progress(a,n.left,c)
    if(n.gap<1.27||age>135)n.dir=unit(delta)
    let u=follow(a,n,clamp(norm(delta)*.99,.11,.99))
    if(off.z<-.16&&age<100){
      u=drive(a,V(clamp(aim.x-c.x,-.45,.45),1),c.z<15?.62:.25)
    }
    if(off.z<.06&&age>8&&age<112&&o.kg<45)return {...u,lock:true,spin:off.x>0?-1:1}
    return {...u,lock}
  }
  function top(a){
    if(mode==='rest'&&a.o)return {use:true,z:-.25}
    if(mode==='start'||mode==='rest'&&tick-starts>9)enter(a,'find')
    if(mode==='find'){
      let item=topPick(a)
      if(!item&&tick-tripTick<4600&&upper===4){
        let cargo=live.filter(t=>t.bottomY>=10.35&&t.bottomY<11.7&&t.value>=2350&&t.kg<=79&&!t.holders.length&&t.center.z<=17.48&&t.center.z>11&&!recovery[t.id])
        item=cargo.sort((x,y)=>y.value-x.value)[0]
        if(item){recovery[item.id]=true;pending[item.id]=0;attempted[item.id]=1;note(a,'salvage',item.id)}
      }
      if(!item||tick-tripTick>(upper===4?5400:upper===3?5350:4050)){
        if(upper>2){toFloor(a,upper-1,upper);return {}}
        upper=1;enter(a,'base');return {}
      }
      target=item.id;enter(a,'get')
    }
    if(mode==='bail'){
      if(tick-starts<36)return drive(a,sub(V(14,13),a.p.center),.87)
      enter(a,'find')
    }
    if(mode==='side'){
      let x=a.p.center,o=byId[target]
      if(tick-starts<90&&D(x,goal)>.27){
        if(o&&x.z>o.center.z+.1&&abs(x.x-o.center.x)<1.07){
          let dir=x.x<o.center.x-.15?-1:x.x>o.center.x+.15?1:goal.x<o.center.x?-1:1
          goal.x=o.center.x+dir*1.39
          return drive(a,V(dir,.03),.62)
        }
        return drive(a,sub(goal,x),.68)
      }
      enter(a,'get')
    }
    if(mode==='get')return takeUpper(a)
    if(mode==='rest')return {}
    return throwUpper(a)
  }
  function special(a){
    if(!tower||a.i!==0)return null
    if(stage<4){
      let cmd=opening(a)
      if(cmd)return cmd
    }
    let x=a.p.center
    if(mode==='stairs')return a.o?{use:true}:runStairs(a)
    if(mode!=='base'&&x.y<(upper-1)*3.5-.72&&a.p.grounded){
      if(a.o)return {use:true}
      enter(a,'base')
    }
    if(mode==='base'){
      if(x.y<1.5){
        if(upper>1&&tick<13800&&a.p.grounded){if(a.o)return {use:true};toFloor(a,upper,1);return {}}
        return null
      }
      return drive(a,sub(x.x<15.97&&x.z<18?V(16.28,15.95):V(16.53,23.2),x),.85)
    }
    return top(a)
  }

  // 当最重的观星镜仍在顶楼，两人从同一侧楼梯错时回去，横向夹持后合投。
  let haul=null,finishedPair=false,sweptThird=false
  function ascent(a,phase,targetFloor){
    let x=a.p.center
    if(!phase.path){
      let path=[]
      if(x.y<1.5&&x.z<22.7&&x.x<15.0)path.push(V(13.35,22.75))
      if(x.x<18.33||x.z>22.7)path.push(V(14.13,23.24),V(18.93,23.16))
      path.push(V(19.24,18.51))
      let stairs=['','','st_009','st_024','st_037']
      for(let f=2;f<=targetFloor;f++){
        let seg=conn(stairs[f])
        path.push(...seg,...conn('landing-'+f).slice(0,f===targetFloor?4:7))
      }
      if(targetFloor===4)path.push(V(9.54,17.46),V(10.36,16.67),V(11.34,15.64))
      if(targetFloor===3)path.push(V(9.57,9.58),V(10.38,10.37),V(11.32,11.19))
      phase.path=path;phase.last=tick;phase.size=path.length
    }
    let path=phase.path
    let step=steps(a,path,.61,.69)
    if(!step){phase.arrived=true;return {}}
    if(phase.size>path.length){phase.last=tick;phase.size=path.length}
    let gap=path[0],stuck=tick-phase.last
    if(x.y<1.55&&x.z<22.75&&x.x<14.94)step=unit(sub(V(13.55,23.53),x))
    if(x.y<1.51&&x.z>18.67&&x.z<22.68&&x.x<14.55&&stuck>178){
      if(!phase.west&&x.x<11.02)phase.west=true
      if(!phase.west)step=unit(sub(V(10.34,x.z-.22),x))
      else step=unit(sub(V(10.56,23.31),x))
      if(phase.west&&x.z>22.24){
        while(path.length>1&&path[0].z>22&&path[0].x<14.2)path.shift()
        phase.last=tick
      }
    }
    if(x.z>22.6&&x.x>14.72&&x.x<18.8&&gap.x>=18.75)step=unit(V(1,(23.16-x.z)*1.4))
    let cmd=drive(a,step,(a.i?.69:1)*norm(step),{raw:!a.i})
    if(stuck>50&&a.p.grounded&&tick-a.lastJump>72){
      a.lastJump=tick;cmd.jump=true
    }
    if(stuck>180&&path.length>1&&D(gap,x)<1.2){path.shift();phase.last=tick}
    return cmd
  }
  function pairMode(a){
    if(!tower||sweptThird)return null
    let p=a.p,x=p.center
    if(!haul){
      if(stage<4||upper!==1||mode!=='base'||tick<10650||tick>15440)return null
      let obj=byId[B(80)],to=4
      if(finishedPair||!active(obj)||obj.center.y<10||obj.kg<=80||obj.kg>135||obj.value<2700){
        if(aid||tick<(finishedPair?14800:11680)||agents.some(q=>q.o||q.p.center.y>1.5))return null
        if(live.some(q=>q.center.y<1.7&&q.value>1860))return null
        let remain=live.filter(q=>q.kg>80&&q.kg<=135&&q.value>1750&&q.bottomY>=6.83&&q.bottomY<7.54&&q.center.z<15.6)
        if(!remain.length)return null
        obj=remain.sort((u,w)=>w.value-u.value)[0];to=3
      }else if(tick>14880)return null
      if(agents.some(q=>q.p.center.y>1.55||q.o&&tick<12300))return null
      if(a.i!==0)return null
      haul={floor:to,id:obj.id,mode:'go',start:tick,which:[{},{}],last:tick,tries:0}
      for(let q of agents){reset(q);q.wait=0}
      note(a,'pairUp',obj.id)
    }
    let h=haul,o=byId[h.id],c=o.center,m=h.which[a.i],b=agents[1-a.i],gx=(h.floor-1)*3.5
    const set=(what)=>{h.mode=what;h.last=tick;note(a,what,h.id,short(c))}
    let age=tick-h.start,duration=tick-h.last
    if(h.mode!=='exit'&&(!active(o)||c.y<gx-.6||age>2420||tick>17100||age>1500&&x.y<gx-2))set('exit')
    if(h.mode==='exit'){
      if(m.landed)return null
      if(a.o)return {use:true}
      if(x.y<1.41&&p.grounded){
        m.landed=true
        if(h.which.every(u=>u.landed)){if(h.floor===3)sweptThird=true;else finishedPair=true;haul=null}
        return null
      }
      if(a.i===1&&tick-h.last<53)return drive(a,sub(V(14.7,14.4),x),.5)
      let goal=x.z<15.6?V(13.48,16.55):V(12.96,21)
      if(x.y<4&&x.z>18)goal=V(12.78,23.72)
      let u=drive(a,sub(goal,x),a.i?.67:.88)
      if(x.z>15.66&&p.grounded&&tick-a.lastJump>57){a.lastJump=tick;u.jump=true}
      return u
    }
    const large=sh[h.id].width>1.6,spread=large?1.56:1.02
    const spot=V(clamp(c.x+spread*a.sign,10.16,17.43),c.z+.03)
    function approachThird(){
      if(a.i||m.past)return spot
      if(x.x>c.x+spread-(large?.25:.52))m.past=true
      if(m.past)return spot
      if(large)return x.z<c.z+1.34&&x.x<c.x+1.09?V(c.x-.51,c.z+1.86):V(c.x+1.56,c.z+1.53)
      return V(17.16,13.23)
    }
    if(h.mode==='go'){
      if(a.o)return {use:true}
      if(!m.arrived){
        if(a.i&&age<120)return {}
        return ascent(a,m,h.floor)
      }
      let want=h.floor===3?approachThird():V(clamp(c.x+1.21*a.sign,10.21,16.4),c.z+.12)
      if(h.which.every(u=>u.arrived))set('grab')
      return drive(a,sub(want,x),clamp(D(want,x)*.87,0,.7))
    }
    if(h.mode==='grab'){
      if(a.o&&a.o!==o)return {use:true}
      let aim=h.floor===3?approachThird():V(clamp(c.x+1.17*a.sign,10.21,16.48),c.z+.07)
      if(a.o){
        if(b.o===o&&p.carryStyle!=='drag'&&b.p.carryStyle!=='drag'){
          h.carry=tick;set('move')
        }
        if(tick-h.last>180){h.tries++;set('reset');return {use:true}}
        return {}
      }
      if(tick-h.last>280){set('exit');return {}}
      const d=D(aim,x)
      if((h.floor!==3||D(spot,x)<.255)&&d<.235&&tick-a.lastUse>6&&norm(p.velocity)<1.6&&p.grounded){
        a.lastUse=tick
        return {use:true}
      }
      return drive(a,sub(aim,x),min(.7,d*.86))
    }
    if(h.mode==='reset'){
      if(tick-h.last>28)set(h.tries>2?'exit':'grab')
      return a.o?{use:true}:{}
    }
    if(h.mode==='move'){
      if(!a.o||a.o!==o||p.carryStyle==='drag'){h.tries++;set('reset');return {}}
      if(h.floor===3){
        let wide=c.x>13.94
        let dest=V(13.11,wide?14.61:16.14)
        let v=sub(dest,c),error=sub(plus(c,V(a.sign*spread,0)),x),dv=plus(v,mul(error,.46))
        let sp=o.yaw<-.07?1:o.yaw>.05?-1:0
        if(!a.i&&((c.z>15.18&&c.x<13.87)||tick-h.carry>264)){
          set('toss3');return {charge:true}
        }
        return {...drive(a,dv,min(a.i?.56:.78,norm(dv)*1.1)),spin:sp}
      }
      let pt=V(12.57,14.76),d=sub(pt,c)
      let delta=plus(d,mul(sub(plus(c,V(a.sign*1.09,0)),x),.52))
      if(tick-h.carry>47&&(norm(d)<.245||c.z>16.12&&tick-h.carry>195)&&!a.i){
        set('charge')
      }else if(tick-h.carry>365){set('exit');return {use:true}}
      else {
        let roll=agents[1].p.center.z-agents[0].p.center.z
        let spin=roll>.11?-1:roll<-.16?1:0
        if(a.i&&roll>.29)delta.z-=.52
        return {...drive(a,delta,clamp(norm(delta)*.56,0,a.i?.33:.59)),spin}
      }
    }
    if(h.mode==='toss3'){
      let spin=o.yaw<-.07?1:o.yaw>.05?-1:0
      if(duration<46)return {charge:true,spin,jump:duration===30,z:duration>21?.24:0}
      let u=unit(V((large?13.08:12.69)-c.x-o.velocity.x,5.14))
      if(a.i)set('exit')
      return u
    }
    if(h.mode==='charge'){
      if(tick-h.last<21&&c.z<17.23){
        let spin=agents[1].p.center.z-agents[0].p.center.z>.02?-1:0
        if(norm(p.velocity)>2.98&&c.z<17.26)return {...mul(unit(p.moveInput),.235),charge:true,spin}
        return {charge:true,spin}
      }
      let u=unit(sub(V(11.15,21.15),c))
      if(a.i)set('exit')
      return u
    }
    return {}
  }
  // 负重箱卡在安全垫的高差时，从另一侧增加抓点。
  let aid=null,later=0
  function baseAssist(a){
    if(tick<12850||tick<later||haul||mode!=='base'||upper!==1)return null
    const p=a.p,x=p.center,b=agents[1-a.i]
    if(!aid){
      if(a.i||agents.some(q=>q.p.center.y>1.37))return null
      let lead=agents.find(q=>q.o&&q.o.kg>80&&q.o.kg<=135&&q.o.center.z>17.58&&q.o.center.z<19.36&&tick-q.gripTick>=84)
      if(!lead||agents[1-lead.i].o)return null
      let o=lead.o,rel=sub(lead.p.center,o.center)
      aid={start:tick,id:o.id,lead:lead.i,sign:rel.x>0?-1:1,together:0}
      note(a,'assist',o.id,lead.i,short(o.center));reset(agents[1-lead.i],o.id)
    }
    let h=aid,o=byId[h.id],c=o.center,r=D(c,x),age=tick-h.start
    if(!active(o)||age>610||age>15&&!o.holders.length||a.o&&a.o!==o||c.z>22.5&&o.holders.length<2){
      later=tick+98;aid=null;return null
    }
    if(a.o===o){
      if(o.holders.length===2){
        if(!h.together){h.together=tick;note(a,'double',h.id,p.carryStyle)}
        if(p.carryStyle==='drag'&&tick-h.together>36){
          if(a.i!==h.lead){h.together=0;h.sign=-h.sign;return {use:true}}
          return {}
        }
        if(c.z>tz+1.06&&abs(c.x-tx)<2.18){
          reset(a);a.wait=tick+12;return {use:true}
        }
        let dx=clamp((13.12-c.x)*.82,-.64,.64)
        let mag=a.i?.64:.8
        return drive(a,V(dx,1),c.z>tz-.15?mag*.76:mag)
      }
      return {}
    }
    let u=unit(sub(b.p.center,c)),side=perp(u),delta=sub(x,c)
    if(age%145===144)h.sign=-h.sign
    let offset=dot(unit(delta),u),right=dot(delta,side)
    let other=plus(c,mul(u,-1.16))
    if(offset>.21)other=plus(c,mul(side,(abs(right)>.29?Math.sign(right):h.sign)*1.36))
    else if(offset>-.52)other=plus(other,mul(side,(right<0?-1:1)*.85))
    let d=D(x,other)
    if(r<1.64&&offset<-.47&&tick-a.lastUse>8&&norm(p.velocity)<2.6&&p.grounded){
      a.lastUse=tick;return {use:true}
    }
    let act=r>2.34?goPoint(a,other):drive(a,sub(other,x),min(.68,.98*d))
    if(age%82===77&&p.grounded&&r<2.3&&offset>-.36)act.jump=true
    return act
  }

  // 奶牛需要在坡口补上第二个抓点。靠车的一人向前拉，另一人跟在牛后。
  let herd=null,cowPause=0,cowTries=0
  function bovine(a) {
    let o=S.animals.find(q=>q.kg>200),p=a.p,b=agents[1-a.i]
    if(!active(o)){
      if(herd){herd=null;for(let agent of agents)if(agent.target===o?.id)reset(agent)}
      return null
    }
    let x=p.center,c=o.center,r=D(c,x),side=home?1:-1,d=(c.x-tx)*side
    if(!herd&&a.o===o&&tick>=cowPause)herd={lead:a.i,start:tick,aligned:false}
    if(!herd){
      if(a.o===o){reset(a);a.wait=tick+10;return {use:true}}
      return null
    }
    if(tick-herd.start>1950){
      herd=null;cowPause=tick+3000;cowTries++
      for(let ag of agents)if(!ag.o||ag.o===o)reset(ag)
      if(a.o===o)return {use:true}
      return null
    }
    let lead=herd.lead===a.i
    if(a.o&&a.o!==o)return null
    let aimX=tx+side*.73
    if(d<2.06&&d>-2.21)herd.aligned=true
    if(d>2.57||d<-2.75)herd.aligned=false
    if(!a.o){
      if(!lead&&!home&&d>4.34&&tick-herd.start<310)return null
      if(a.target!==o.id)reset(a,o.id)
      let rel=sub(x,c),other=sub(b.p.center,c),opp=b.o===o?dot(unit(rel),unit(other)):0
      if(r<1.61&&tick-a.lastUse>4&&norm(p.velocity)<3.24&&opp<.69&&p.grounded){
        a.lastUse=tick
        return {...drive(a,sub(c,x),.08),use:true}
      }
      let goal=c
      if(opp>=.69&&r<2.55){
        let lr=dot(perp(other),rel)>=0?1:-1
        goal=plus(c,mul(perp(unit(other)),lr*1.24))
      }else if(!lead&&herd.aligned&&x.z<c.z-.12)goal=V(c.x,c.z-.75)
      let n=navigate(a,goal,1,o)
      progress(a,n.left,x)
      if(a.stall>31){a.plan=null;a.hist=[];a.stall=0;return drive(a,perp(n.dir),.66)}
      return follow(a,n,clamp((r-1.4)*.69+.21,.25,1),{ignore:true})
    }
    if(c.z>tz+.69&&abs(c.x-tx)<2.56){
      reset(a);a.wait=tick+12
      return {use:true}
    }
    let dest,mag=1
    if(herd.aligned){
      dest=V(aimX+clamp((aimX-c.x)*.48,-.58,.58),tz+2.85)
    }else{
      let z=home?tz-1.38:tz-1.78
      let dx=-side
      if(d<0)dx=side
      if(c.z>tz-(home?.36:.67)&&d>3.25){
        dest=V(tx+side*(home?5.55:4.65),z-.35)
        if((x.x-tx)*side<(home?5.45:4.1))dest.x+=side*.36
      }else dest=V(aimX,z-.13)
      if(home&&d>3.2&&d<6.18&&c.z>tz-.9)dest=V(tx+3,z-.34)
    }
    if(b.o!==o){
      mag=clamp((2.06-r)*.93,.06,1)
      if(r>1.65&&norm(p.velocity)>1.4)mag=.08
      if(herd.aligned&&r<1.7)mag=max(mag,.55)
    }
    return drive(a,sub(dest,x),mag)
  }


  // 庭院折梯。先走到踏步中线，转角在两段楼梯之间的平台上完成。
  let upstairs=null,houseDelay=0
  function roomJob(a){
    const p=a.p,x=p.center
    let h=upstairs
    if(!h){
      if(tick<4770||tick<houseDelay||tick>16800||a.o||!p.equipment.glove||herd)return null
      let best=0,obj=null
      for(let o of live){
        if(o.bottomY<3.2||o.kg>p.capacityKg||a.skip[o.id]>tick||o.holders.length)continue
        if((a.failed[o.id]||0)>1)continue
        if(max(sh[o.id].width,sh[o.id].depth)>2.1)continue
        let v=o.value*(o.center.x>18.5?1.26:1)*(o.kg>48?.89:1)
        if(v>best&&o.value>420){best=v;obj=o}
      }
      if(!obj)return null
      note(a,'up',obj.id,short(x))
      upstairs=h={goal:obj.id,start:tick,phase:0,stuck:0,way:[],last:tick}
      reset(a,obj.id)
    }
    const o=byId[h.goal]
    function stageH(n,way=[]){
      h.way=way;h.phase=n;h.last=tick;h.stuck=0;h.best=100
      reset(a,h.goal)
    }
    function finish(delay){
      if(a.o)a.gripTick=tick
      if(h.phase===4)houseDelay=tick+85
      if(delay){fail(a,h.goal,delay);houseDelay=tick+65}
      note(a,'endH',h.goal,h.phase,short(x),round(x.y*10))
      upstairs=null;reset(a,a.o?.id)
    }
    if(h.phase===0){
      if(D(x,V(17,15.57))>.63&&tick-h.start<345)return goPoint(a,V(17,15.57))
      stageH(1,[V(19.35,15.58),V(22.24,15.58),V(22.24,11.57),V(21,10.71)])
    }
    if(h.phase===1&&!h.way.length)stageH(2)
    if(h.phase===2){
      if(a.o){
        if(a.o.kg>80||sh[a.o.id].width>2.1){
          fail(a,a.o.id,4950);fail(a,h.goal,5390)
          stageH(4,[V(21.07,7.27),V(21,10.8),V(22.18,11.7),V(22.18,15.61),V(17,15.58)])
          return {use:true}
        }
        h.goal=a.o.id
        note(a,'takeH',h.goal,short(x),short(a.o.center))
        let way=[]
        if(x.x<18.35)way.push(V(17.15,4.88),V(19.6,4.88))
        if(x.z<7.4)way.push(V(21.13,6.43))
        if(x.z<10.7)way.push(V(21.06,10.73))
        way.push(V(21.69,11.68),V(21.56,15.24),V(20.15,15.52),V(17.1,15.53))
        stageH(3,way)
      }else if(!active(o)||o.bottomY<3||tick-h.last>445||o.kg>80||x.y<3.4){
        fail(a,h.goal,1900)
        stageH(4,[V(21,10.8),V(22.18,11.7),V(22.18,15.61),V(17,15.58)])
        if(x.x<18)h.way.unshift(V(17,4.9),V(19.61,4.9),V(21,6.5))
      }else{
        let n=navigate(a,o.center,2,o),d=edge(o,x)
        progress(a,n.left,x)
        if(d<1.2&&p.grounded&&norm(p.velocity)<3.52&&tick-a.lastUse>6){
          a.lastUse=tick
          return {...drive(a,n.dir,.08),use:true,lock:o.bottomY<3.73}
        }
        return dodge(a,n,false)||follow(a,n,d<1.87?.35:.94)
      }
    }
    if(h.phase>=3&&((x.x<18.46&&x.y<1.14)||!h.way.length)){
      finish(0);return null
    }
    if(h.phase===3&&!a.o){
      if(x.y>3.61&&active(o)&&o.bottomY>3.14){stageH(2);return {}}
      h.phase=4
    }
    let g=h.way[0]
    if(!g)return {}
    let d=D(g,x)
    if(d<(a.o?.43:.48)){
      h.way.shift()
      h.best=100;h.last=tick;h.stuck=0
      if(h.way.length){g=h.way[0];d=D(g,x)}
    }
    if(d<h.best-.14){h.last=tick;h.best=d}
    let stalled=tick-h.last
    if(stalled>85&&stalled%78<21){
      let toward=unit(sub(g,x)),side=dot(sub(a.o?.center||x,x),perp(toward))
      return {...drive(a,plus(mul(toward,-.22),mul(perp(toward),side<0?1:-1)),.82),spin:side<0?1:-1}
    }
    if(stalled>(a.o&&num(a.o)===86?358:201)||tick-h.start>(a.o&&num(a.o)===86?2100:1720)&&a.o){
      note(a,'stuckH',h.phase,short(x),short(g),a.o?.id)
      if(a.o){
        fail(a,a.o.id,1750);h.phase=4;h.last=tick
        return {use:true}
      }
      if(x.y<1.2){finish(1200);return {}}
      h.way.shift();h.last=tick
    }
    let delta=sub(g,x),act=drive(a,delta,(p.carryStyle==='carry'?.86:1))
    if(a.o&&x.z>11.9&&x.x>20.7&&x.y>2.71)act=drive(a,delta,.94)
    if(a.o&&a.o.kg>48&&x.z>11.75&&x.x>20.7&&x.y>2.58){
      let c=a.o.center
      let steer=clamp(22.29-c.x,-.75,.75)
      act=drive(a,V(steer+clamp(21.82-x.x,-.42,.42),1),.99)
      if(c.x-x.x>.31&&x.z<12.18&&c.z<x.z-.74){act.spin=1;act.lock=true;h.brake=tick+12}
      if(tick<h.brake)act.lock=true
    }
    if(stalled>32&&tick-a.lastJump>=68&&!a.o&&p.grounded){act.jump=true;a.lastJump=tick}
    return act
  }
  // 主卧。左右两侧夹住双人床，送出面向中庭的开口。
  let sleepMove=null,bedDone=false
  function transportBed(a){
    if(bedDone||tick<12800||herd)return null
    let o=byId[B(85)],p=a.p,x=p.center,b=agents[1-a.i],c=o.center
    if(!sleepMove){
      if(a.i||upstairs||!active(o)||c.y<3.1||tick>15400||agents.some(q=>q.p.center.y>1.2||q.o&&tick<14400))return null
      if(!p.equipment.glove||o.kg>135)return null
      sleepMove={start:tick,mode:'walkB',since:tick,crew:[{},{}],attempts:0}
      for(let q of agents){reset(q);q.wait=0}
      note(a,'bed',short(x),short(c))
    }
    let h=sleepMove,m=h.crew[a.i],sign=a.i?1:-1,age=tick-h.start,dur=tick-h.since
    function change(mode){
      h.mode=mode;h.since=tick;note(a,mode,short(x),short(c),round(o.yaw*10))
    }
    if(!active(o)||age>3490||tick>17980){bedDone=true;return null}
    if(h.mode==='walkB'){
      if(a.o)return {use:true}
      if(a.i&&age<108)return {}
      if(!m.route){
        let g=V(17.22,15.57)
        if(D(x,g)>.59&&age<430)return goPoint(a,g)
        m.route=[V(19.66,15.59),V(22.18,15.59),V(22.17,11.53),V(21.02,10.56),V(21.04,7.1),V(19.53,4.94),V(17.04,4.97)]
        if(!a.i)m.route.push(V(14.28,6.21),V(10.92,6.06))
        else m.route.push(V(15.53,4.88))
        m.mark=tick
      }
      let l=m.route.length,v=steps(a,m.route,.54,.5)
      if(l!==m.route.length)m.mark=tick
      if(v){
        let cmd=drive(a,v,a.i?.69:.94)
        if(tick-m.mark>43&&tick-a.lastJump>64&&p.grounded){a.lastJump=tick;cmd.jump=true}
        if(tick-m.mark>164&&D(x,m.route[0])<1.32){m.mark=tick;m.route.shift()}
        if(age>1230)change('backB')
        return cmd
      }
      m.arrived=true
      if(h.crew.every(q=>q.arrived)){change('takeB');return {}}
      else return drive(a,sub(V(c.x+sign*(a.i?1.64:1.41),c.z+.12),x),.36)
    }
    if(h.mode==='takeB'){
      if(a.o&&a.o!==o){a.wait=tick+23;return {use:true}}
      if(tick-h.since>465){change('backB');return a.o?{use:true}:{}}
      if(a.o){
        if(b.o===o){
          if(p.carryStyle!=='drag'){change('alignB');return {}}
          h.attempts++;change('resetB');return {use:true}
        }
        return {}
      }
      let aim=V(clamp(c.x+sign*(a.i?1.57:1.43),10.89,16.91),c.z+.06)
      let d=D(x,aim)
      if(d<.29&&norm(p.velocity)<1.4&&tick-a.lastUse>7&&p.grounded){
        a.lastUse=tick;return {use:true,lock:true}
      }
      let act=drive(a,sub(aim,x),min(.57,d*.97))
      if(d>.54&&dur>65&&tick-a.lastJump>82&&p.grounded){act.jump=true;a.lastJump=tick}
      return act
    }
    if(h.mode==='resetB'){
      if(dur>24)change(h.attempts<4?'takeB':'backB')
      return a.o?{use:true}:{}
    }
    if(h.mode==='alignB'){
      if(!a.o||p.carryStyle==='drag'){h.attempts++;change('resetB');return {}}
      let dest=V(14.39,6.24),err=sub(dest,c)
      let force=plus(err,mul(sub(plus(c,V(sign*1.53,0)),x),.42))
      if(!a.i&&(dur>25&&c.x>13.34&&c.z>4.78||dur>234)){
        change('tossB');return {charge:true}
      }
      return {...drive(a,force,min(a.i?.54:.78,norm(force)*1.22)),spin:o.yaw<-.08?1:o.yaw>.05?-1:0}
    }
    if(h.mode==='tossB'){
      if(dur<48)return {charge:true,jump:dur===30,spin:o.yaw<-.07?1:o.yaw>.07?-1:0,z:dur>30?.24:0}
      let d=unit(V((14.56-c.x)*1.37-o.velocity.x*.82,4.17))
      if(a.i)change('backB')
      return d
    }
    if(h.mode==='backB'){
      if(a.o)return {use:true}
      if(x.y<1.2&&p.grounded){
        m.down=true
        if(h.crew.every(q=>q.down)){change('floorB');for(let u of agents)reset(u,o.id)}
        return {}
      }
      if(dur>36&&dur<468&&c.y>3.89&&c.z>6.7&&x.y>3.7&&x.z<7.6){
        let d=V(clamp(c.x+sign*.58,12.47,16.03)-x.x,clamp(c.z-x.z,.15,1))
        if(x.z<5.51||abs(x.x-c.x)>.95&&x.z>6.4)d=sub(V(c.x+sign*.64,5.97),x)
        let cmd=drive(a,d,.93)
        if(p.grounded&&x.z>5.44&&tick-a.lastJump>62){cmd.jump=true;a.lastJump=tick}
        return cmd
      }
      if(x.x>18.05&&x.z>9.7)return drive(a,sub(V(17.05,15.55),x),.85)
      let goal=x.x>17.96?V(16.54,4.91):x.z<5.35?V(14.2+sign*.93,6.33):V(14.42+sign*1.16,10.24)
      let dir=drive(a,sub(goal,x),a.i?.62:.9)
      if(p.grounded&&x.z>5.62&&tick-a.lastJump>58){dir.jump=true;a.lastJump=tick}
      return dir
    }
    if(h.mode==='floorB'){
      if(c.y>2){if(dur>165)bedDone=true;return {}}
      let rel=sub(x,c),axis=V(sin(o.yaw),cos(o.yaw)),tan=V(axis.z,-axis.x),front=sign*dot(rel,axis),dx=dot(rel,tan)
      if(!a.o){
        if(front>1.36&&abs(dx)<(dur>480?.62:.32)&&edge(o,x)<1.24&&p.grounded&&tick-a.lastUse>8&&norm(p.velocity)<2.3){
          a.lastUse=tick;return {use:true}
        }
        let side=m.side||(m.side=dx>=0?1:-1)
        let ahead=1.86,wide=0
        if(front<1.32){
          if(front<-.08&&abs(dx)<1.51){
            wide=side*1.96;ahead=front<-.72?-1.76:1.8
          }else if(front<.85){wide=side*1.73;ahead=1.68}
          else if(abs(dx)>1.35){wide=side*.48;ahead=2.25}
        }
        let goal=plus(c,plus(mul(axis,sign*ahead),mul(tan,wide)))
        if(front>.62&&rel.z*sign>1.05)goal=plus(c,mul(axis,sign*1.92))
        if(c.z>10.7&&sign>0&&x.z>11.87&&abs(rel.x)>1.03)goal=V(14.59,13.45)
        if(c.z<9.5&&sign<0&&x.z<8.54&&abs(rel.x)>1.02)goal=V(14.62,7.14)
        let cmd=drive(a,sub(goal,x),min(.62,D(x,goal)*.9))
        if(dur>51&&norm(p.velocity)<.55&&p.grounded&&tick-a.lastJump>70&&(front<1.1||abs(dx)>.69)){
          a.lastJump=tick;cmd.jump=true
        }
        return cmd
      }
      if(a.o!==o)return {use:true}
      if(b.o!==o){
        if(c.z>10.47&&a.i===0)return drive(a,V(clamp((14.61-c.x)*1.8,-.43,.43),-1),.84)
        if(c.z<9.76&&a.i===1)return drive(a,V(clamp((14.61-c.x)*1.8,-.43,.43),1),.76)
        return {spin:o.yaw<-.05?1:o.yaw>.05?-1:0}
      }
      if(!h.double){h.double=tick;note(a,'haulB',p.carryStyle,short(c),round(o.yaw*100))}
      if(p.carryStyle==='drag'&&tick-h.double>28){
        if(a.i){h.double=0;return {use:true}}
        return {}
      }
      if(c.z>tz+1.33){a.wait=tick+15;return {use:true}}
      let goalX=c.z<14.15?14.62:14.35,err=goalX-c.x
      let correction=err*2.49+(goalX-x.x)*.64-sign*o.yaw*1.26
      let sp=o.yaw<-.023?1:o.yaw>.023?-1:0
      let speed=c.z<13.84&&(abs(err)>.085||abs(o.yaw)>.07)?.09:1
      let go=V(correction,speed)
      if(c.z>10.62&&c.z<12.56&&speed<.5)go.z=-.42
      return {...drive(a,go,norm(go)<.25?.19:a.i?.66:.84),spin:sp}
    }
    return {}
  }

  function moveWing(a,f,o){
    const p=a.p,x=p.center,c=o.center,n=num(o),y=o.yaw
    let dx,dz,sp=0
    if(n===45){
      if(c.x<6.9){
        dx=1;dz=(18.21-c.z)*1.72
        sp=y<-.58?0:-1
        if(c.x>6.24&&y>-.52){dx=.46;dz=.59}
      }else if(c.x<7.83){
        let tg=Math.min(18.69,18.41+(c.x-6.9)*.46)
        dx=.8;dz=1.85*(tg-c.z);sp=y>-1.07?-1:0
        if(y>-1.05){dx=.57;dz=1}
        if(c.x>7.52&&c.z>18.74){dx=.96;dz=-.41;sp=-1}
        if(y<-1.24){dx=.62;dz=-1;sp=1}
      }else if(c.x<8.48){
        let tg=18.58-(c.x-8)*.61
        dx=1;dz=.08;sp=y>-1.25?-1:1
        if(y>-.96){dz=.86;dx=.55}
      }else{
        dx=1;dz=(17.87-c.z)*1.48;sp=y<-.84?1:0
      }
      if(x.x>15.18||f.stage===4||c.z>20.26&&c.x>=10.5){
        f.stage=4
        dz=1
        dx=(15.42-x.x)*1.31+(15.06-c.x)*.75
        sp=y>-.76?-1:y<-1.47?1:0
        if(c.z>20&&c.z<22.54){dx=1.17*(15.33-x.x)}
        if(c.z>22.54){dx=1.33*(14.95-x.x)+.75*(15.05-c.x);sp=y<-1.58?1:-1}
      }
      return {dx,dz,sp}
    }
    if(n===47){
      dx=1;dz=(11.25-x.z)*1.48
      sp=y<.69?1:y>.92?-1:0
      if(c.x>6.73&&c.x<7.86){
        dx=.83;dz=(10.73-c.z)*3
        if(c.z>11.12&&c.x>6.91){dx=.24;dz=-1}
      }
      if(c.x>=7.86&&c.x<8.88){dx=.94;dz=(11.76-c.z)*2.8}
      if(c.x>=8.88){dx=1;dz=(11.12-c.z)*1.2}
      if(x.x>14.9||c.z>12.3||f.stage===4){
        f.stage=4;dx=(15.04-x.x)*1.13;dz=1
        sp=y>-1.25?-1:y<-1.47?1:0
        if(c.z>17&&c.z<21.3)dx=(14.61-x.x)*1.34+(15.4-c.x)*.68
        if(c.z>21.3){dx=(14.35-x.x)*1.37;dz=1;sp=y>-1.41?-1:1}
      }
    }else{
      dx=-1;dz=(11-x.z)*1.48
      sp=y<.16?1:y>.34?-1:0
      if(c.x<24.02&&c.x>21.6){
        sp=y<.75?1:-1
        if(c.x>22.62)dz=(11.14-x.z)*1.8
        else{
          dx=c.z<11.42?-.46:-1
          dz=(11.78-c.z)*3
          if(y<.58)dz=max(.72,dz)
        }
      }
      if(c.x<=21.6&&c.x>20.4){dz=(11.03-c.z)*3;sp=y<.88?1:0;dx=-.64}
      if(c.x<=20.4){dz=(11.21-c.z)*1.35;sp=0}
      if(x.x<14.96||c.z>13.1||f.stage===4){
        f.stage=4;dx=(14.55-x.x)*1.6;dz=1;sp=y<1.61?1:-1
        if(c.z>12.96)dx=(15.01-c.x)*1.36+(14.82-x.x)*.8
        if(c.z>17){dx=(14.62-x.x)*1.25+(15-c.x)*.75;dz=1;sp=y<1.56?1:-1}
      }
    }
    return {dx,dz,sp}
  }
  let spec=null
  function exhibit(a){
    let p=a.p,x=p.center,f=spec
    if(a.i){
      if(!f||a.o)return null
      let z=byId[f.id].center.z
      if(z>17&&z<24.13&&abs(x.x-tx)<1.46&&x.z>20.55){
        return drive(a,V(x.x>tx?1:-1,x.z>22?-0.31:0),.63)
      }
      return null
    }
    if(!f){
      if(a.o||herd||tick<1200||tick>15300)return null
      let options=live.filter(o=>!animal(o)&&!o.holders.length&&([49,50].includes(num(o))&&o.center.z<6.8||[47,48].includes(num(o))&&abs(o.center.x-15)>8.2&&o.value>1800)&&!(a.skip[o.id]>tick)&&(!a.failed[o.id]||a.failed[o.id]<2))
      let ast=byId[B(45)]
      if(!options.length&&active(ast)&&ast.kg>80&&!ast.holders.length&&ast.center.x<5.3&&!(a.skip[ast.id]>tick)&&(!a.failed[ast.id]||a.failed[ast.id]<2))options.push(ast)
      let pottery=byId[B(46)]
      if(!options.length&&active(pottery)&&pottery.center.x>25.48&&abs(pottery.yaw)<.1&&!pottery.holders.length&&!(a.skip[pottery.id]>tick)&&(!a.failed[pottery.id]||a.failed[pottery.id]<2))options.push(pottery)
      let o=options.sort((a,b)=>(b.value+(num(b)>=49?2400:0))-(a.value+(num(a)>=49?2400:0)))[0]
      if(!o)return null
      let side=num(o)===49?1:-1
      spec=f={id:o.id,side,stage:0,start:tick,last:tick,maxZ:4,lastPt:x,phase:0}
      note(a,'H',o.id,o.kg,short(x));reset(a,o.id)
    }
    let o=byId[f.id],sg=f.side
    function end(d=0){
      note(a,'Hend',o.id,short(o.center),round(o.yaw*57),d)
      if(d)fail(a,o.id,d)
      spec=null;reset(a,a.o?.id);a.gripTick=tick
    }
    if(!active(o)||a.o&&a.o!==o||o.holders.length&&!a.o){end(620);return null}
    let bx=11.5,nm=num(o),wing=nm<49
    if(!a.o){
      if(f.phase>1||tick-f.start>679){end(500);return null}
      let goal=nm===46?V(23,18.25):nm===45?V(6.65,17.94):wing?(nm===47?V(6.61,11.69):V(23.39,10.57)):V(15-2.89*sg,6.59)
      let n=navigate(a,goal,1,o)
      progress(a,n.left,x)
      if(n.gap>.45&&!f.phase)return dodge(a,n,false)||follow(a,n,clamp(n.gap*.86,.42,1))
      f.phase=1
      let g=nm===46?plus(o.center,V(-1.89,.88)):nm===45?plus(o.center,V(1.84,-.77)):wing?plus(o.center,nm===47?V(1.83,.78):V(-1.83,-.56)):V(o.center.x+sg*.868,o.center.z+1.66),delta=sub(g,x)
      let grab=D(x,g)<(nm===45?.05:nm===46?.04:.086)&&tick-a.lastUse>4&&p.grounded&&norm(p.velocity)<2.95
      if(grab)a.lastUse=tick
      return {...drive(a,delta,min(1,norm(delta)/1.2)),use:grab}
    }
    if(nm===46){
      let c=o.center,y=o.yaw,st=f.stage
      if(f.phase===1){f.phase=2;f.last=tick;f.lastPt=c;note(a,'gripU',short(sub(x,c)))}
      if(D(c,f.lastPt)>.28){f.lastPt=c;f.last=tick}
      if(tick-f.last>260||tick-f.start>2400){end(1240);return null}
      if(c.x>20.68&&st!==4){
        let dx=-.18,dz=(18.15-c.z)*.17,spin=y>-.47?-1:0
        let d=c.x-22
        if(d<1.76||st) {
         st=1
         dx=-.23;dz=(18.22-x.z)*.71;spin=y>-.52?-1:1
         if(d<1.24){dx=-.21;dz=.42;spin=1}
         if(d<.62){dx=-.38;dz=(19.1-c.z)*.64;spin=1}
         if(d<.25){dx=-.45;dz=(18.98-c.z)*1.11;spin=y>.58?-1:1}
         if(d<.25&&y<.37){dx=-.05;dz=.79;spin=1}
        if(d<.12&&y>=.37||f.stage===2){
          st=2
          if(y<.62){dx=.21;dz=-.37;spin=1}
          else {dx=-.08;dz=-.46;spin=y>.83?-1:1}
          if(d>-.22&&y>.24){dx=-.43;dz=.03;spin=1}
          if(c.z<18.98&&d>-.55){dx=-.38;dz=.19;spin=1}
        }
         if(d<-.61&&y>=.5){dx=-.14;dz=-.51;spin=y>.74?-1:1}
         if(d<-1.25){dx=-.39;dz=(18.02-c.z)*.27;spin=1}
        }
        f.stage=st;return {x:dx,z:dz,spin,lock:true}
      }
      f.stage=4
      if(canDeposit(o)||c.z>24.24&&abs(c.x-15)<1.32){
        end();reset(a);a.wait=tick+24;return {use:true}
      }
      let pt=V(14.86,18.65),sp=y<.37?1:y>.84?-1:0
      if(c.x<17.48||x.x<15.57||c.z>20.54){
        pt=V(14.76,25.64)
        sp=y<1.42?1:y>1.66?-1:0
      }
      let d=sub(pt,c),u=unit(d),dd=mul(u,min(.42,norm(d)*.33))
      if(pt.z>24&&c.z<22)dd.x+=clamp((15-x.x)*.087,-.15,.15)
      return {...dd,spin:sp,lock:true}
    }
    if(wing){
      let c=o.center
      if(f.phase===1){f.phase=2;f.last=tick;f.lastPt=c;note(a,'grip',short(sub(x,c)))}
      if(D(c,f.lastPt)>.26){f.lastPt=c;f.last=tick}
      let lost=tick-f.last
      if(lost>408||tick-f.start>3670){end(930);return null}
      let {dx,dz,sp}=moveWing(a,f,o)
      if(p.carryStyle==='drag'&&c.z>20.1&&c.z<22.64){
        let r=(tick-a.gripTick)%222;dx=r<75?-.8:r<188?1.1:-1.1;dz=.82;sp=dx>0?1:-1
      }
      if(lost>110&&c.z<19){
        let r=(lost-110)%140
        if(r<38){dz=-.28*dz+.9;dx=-.3*dx-.18;sp=1}
        else if(r<94){dz-=1.06;sp=-1}
      }
      if(c.z>23.95){
        let r=bound(o)
        if(c.z>tz+r.z+.012&&abs(c.x-tx)+r.x<3.22||lost>132){
          end();a.wait=tick+24;reset(a)
          return {use:true}
        }
        if(c.z>24.02&&x.z>25.74){dx=-1;dz=.25;sp=-1}
      }
      let mag=p.pace<.3?1:p.pace<.8?.78:.40
      return {...drive(a,V(dx,dz),mag,{raw:true}),spin:sp}
    }
    let c=V(15+(o.center.x-15)*sg,o.center.z),stage=f.stage,dx,dz
    x=V(15+(x.x-15)*sg,x.z)
    if(f.phase===1){f.phase=2;f.last=tick;note(a,'grip',short(sub(x,c)))}
    if(c.z>f.maxZ+.12){f.last=tick;f.maxZ=c.z}
    let lost=tick-f.last
    if(lost>465||tick-f.start>5100){end(1200);return null}
    dx=(bx-x.x)*1.35;dz=1.2
    let y=o.yaw*sg,sp=0
    let z=c.z-8.5
    if(y>.715&&z>0)stage=2
    if(z>=-1.65&&z<1.58){
     if(z<-.06){
       let target= Math.min(.53,Math.max(.25,.41-.15*(z+.38)))
       if(y<-.54)target=.32
       dx=(bx+.65-c.x)*.28+(-target-y)*4
       if(z<-1.07&&c.x>bx+.18)dx-=.62
       dz=1
       if(y<-.5){sp=1;dx=Math.max(dx,.67);dz=.52}
       if(y>-.28){sp=-1;dx=Math.min(dx,-.35)}
       if(z<-0.86&&z>-1.15&&c.x<bx+.54){dx=1;sp=-1;dz=.26}
       if(z<-.34&&y>-.36){dx=-.5;dz=1;sp=-1}
       if(z<-.18&&y<=-.31&&z>-1.17&&c.x<bx+.77){dx=.96;sp=-1;dz=.65}
     }else if(stage!==2&&z<1.0){
       dx=1;dz=Math.min(.74,(.48-z)*4);sp=1
       if(y>.33)dz=-.5
     }else{
       dx=(bx-.22-c.x)*2;dz=1;sp=1
     }
    }
    if(z>=1.58||stage>=3){
     if(stage<3)stage=3
     if(x.x>=14.89||c.z>12.28)stage=4
     if(stage===3){dx=15.42-x.x;dz=12.32-x.z;sp=-1}
     if(stage===4){
       dx=(15.21-x.x)*1.35;dz=1.15
       if(c.z>12.08&&c.z<16.03)dx=.87*(15.78-x.x)+1.67*(15.05-c.x)
       sp=y>.12?-1:y<-.05?1:0
     }
     if(c.z>17.1){dx=1.4*(15.59-x.x)+.86*(15-c.x);dz=1;sp=y>.09?-1:y<-.10?1:0}
    
      if(c.z>23.75){
        let r=bound(o)
        if(c.z>tz+r.z+.025&&abs(c.x-tx)+r.x<3.18||lost>100){
          end();a.wait=tick+23;reset(a)
          return {use:true}
        }
        if(x.z>25.76){dx=1;dz=.17;sp=1}
      }
    }
    if(p.carryStyle==='drag'&&c.z>20.34&&c.z<22.64){let r=(tick-a.gripTick)%222;dx=r<75?-.8:r<188?1.1:-1.1;dz=.86;sp=dx>0?1:-1}
    if(lost>159){
      let t=(lost-160)%165
      if(t<38){dx=sin((lost-160)/54)*.83;dz=-.9;sp=1}
      else if(t<102){dx=cos(lost/85)*1.12;dz=.83;sp=-1}
    }
    f.stage=stage
    let mag=p.pace<.3?1:p.pace<.8?.78:.41
    if(c.z>18&&p.pace>.4)mag=p.pace<.8?.95:.65
    return {...drive(a,V(dx*sg,dz),mag,{raw:true}),spin:sp*sg}
  }

  function act(a){
    let p=a.p,other=agents[1-a.i]
    if(!p.canControl)return {}
    if(tower){let pair=pairMode(a)||baseAssist(a);if(pair)return pair}
    if(home){let bed=transportBed(a);if(bed)return bed}
    if(a.wait>tick)return drive(a,V(0,0),0)
    if(tower&&a.i===0){let task=special(a);if(task)return task;a.phase='work'}
    if(a.phase==='start'){
      let cmd=pickup(a,a.i?'skates':'glove')
      if(cmd)return cmd
      a.phase='work';reset(a)
    }

    if(home||museum){let c=bovine(a);if(c)return c}
    if(museum){let cmd=exhibit(a);if(cmd)return cmd}
    if(home&&a.i===0){let cmd=roomJob(a);if(cmd)return cmd}
    if(a.o){
      if(tower&&a.wrong&&a.o.kg>p.capacityKg&&a.skip[a.o.id]>tick&&a.o.center.z<19.5){
        a.wait=tick+10;reset(a);return {use:true,z:.7}
      }
      return deliver(a,a.o)
    }
    let target=byId[a.target]
    if(!active(target)||target.holders.length||a.skip[a.target]>tick){
      if(tick>=a.nextPlan)choose(a)
      target=byId[a.target]
      if(!target){
        if(a.nextPlan<=tick)a.nextPlan=tick+35
        let to=V(tx+a.sign*2.24,tz+1.8)
        return D(p.center,to)<.55?{}:goPoint(a,to)
      }
    }
    return grabbing(a,target)
  }
  return {next(s){
    S=s;tick=s.tick
    objs=s.items.concat(s.animals);live=objs.filter(active)
    byId=Object.fromEntries(objs.map(o=>[o.id,o]))
    pickups=s.changes.pickups;disabled=new Set(s.changes.disabledObstacleIds)
    for(let a of agents){
      a.p=s.players[a.i];a.o=byId[a.p.heldItemId]
      if(!tick)reset(a)
      if(a.p.heldItemId!==a.lastId)acquire(a)
      a.lastId=a.p.heldItemId
    }
    return agents.map(a=>{
      const cmd=act(a)
      const m=len(cmd.x||0,cmd.z||0)
      if(m>1+1e-12){cmd.x=(cmd.x||0)/m;cmd.z=(cmd.z||0)/m}
      return cmd
    })
  }}
}
