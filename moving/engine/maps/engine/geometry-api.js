import {capacityKg} from '../balance.js'
import {thresholds} from './motion-api.js'
import {RUN,RISE} from './loading.js'
export const xyz=({x,y,z})=>({x,y,z})
export const point=(x,y,z)=>({x,y,z})
const round=x=>Math.round(x*1e5)/1e5
const yawOf=c=>{const q=c.rotation();return 2*Math.atan2(q.y,q.w)}
function geometry(c){
 const center=xyz(c.translation()),shape=c.shape,yaw=yawOf(c),h=shape.halfExtents
 if(h)return {shape:'box',center,yaw,width:h.x*2,depth:h.z*2,height:h.y*2,bottomY:center.y-h.y,topY:center.y+h.y}
 if(shape.radius!=null)return {shape:'cylinder',center,radius:shape.radius,height:shape.halfHeight*2,bottomY:center.y-shape.halfHeight,topY:center.y+shape.halfHeight}
 const pts=[],a=shape.vertices
 for(let j=0;j<a.length;j+=3)pts.push(point(center.x+a[j],center.y+a[j+1],center.z+a[j+2]))
 const min=k=>Math.min(...pts.map(v=>v[k])),max=k=>Math.max(...pts.map(v=>v[k]))
 return {shape:'convexHull',vertices:pts,bottomY:min('y'),topY:max('y'),center:point(...['x','y','z'].map(k=>(min(k)+max(k))/2))}
}
function footprint(c){return c.parts.map((part,i)=>{
 const [x,z]=c.boxes[i],a=point(x-c.w/2,0,z-c.d/2)
 return {offset:xyz(a),...c.animal?{shape:'cylinder',radius:c.r,height:c.h}:{shape:'box',width:part.halfExtents().x*2,height:c.h,depth:part.halfExtents().z*2}}
})}
function connection(g,s){
 const arc=s.arcGeometry,base=s.base,top=s.top??base+s.total,wide=s.wide??(s.dir%2?s.d:s.w)/4
 const cx=(s.x+s.w/2)/4,cz=(s.y+s.d/2)/4,run=(s.dir%2?s.w:s.d)/4
 const [dx,dz]=[[0,-1],[1,0],[0,1],[-1,0]][s.dir]
 function at(u,y,offset=0){
  if(arc){
   const a=(s.start-s.span*u)*Math.PI/180,r=(arc.inner+arc.outer)/2+offset
   return point(arc.cx+Math.cos(a)*r,y,arc.cz+Math.sin(a)*r)
  }
  return point(cx+(u-.5)*run*dx-dz*offset,y,cz+(u-.5)*run*dz+dx*offset)
 }
 const start=at(0,base),end=at(1,top)
 const fromFloor=s.index+1,toFloor=fromFloor+1
 const samples=[{u:0,y:base},...s.parts.map((c,j)=>({u:(j+.5)/s.steps,y:base+(j+1)*s.rise})),{u:1,y:top}]
 const line=d=>samples.map(({u,y})=>at(u,y,d))
 return {id:s.id,type:arc?'spiral':s.slide?'slide':s.platform?'platform':'stair',fromFloor,toFloor,
  start,end,clearWidth:wide,allowedDirections:['forward','reverse'],oneWay:false,recommendedDirection:s.slide?'reverse':null,
  centerline:line(0),left:line(-wide/2),right:line(wide/2),guardrailIds:[],steps:s.parts.map((c,i)=>({id:s.id+'-step-'+(i+1),...geometry(c)})),
  landing:s.landing?geometry(s.landing):null,cargoSlope:null}
}
function openings(g,obstacles){
 const out=[]
 for(const a of g.apertures){
  const {o,x,z,yaw,length:l}=a,dx=Math.cos(yaw)*l/2,dz=-Math.sin(yaw)*l/2,y=a.index*g.level+(o.sill||0)/4
  const start=point(x-dx,y,z-dz),end=point(x+dx,y,z+dz)
  const prior=out.at(-1)
  if(a.arc&&prior?.sourceId===o.id){
   prior.points.push(end);prior.end=end;prior.clearWidth=Math.hypot(end.x-prior.start.x,end.z-prior.start.z);continue
  }
  out.push({id:'opening-'+out.length,type:o.type,sourceId:o.id,floor:a.index+1,start,end,points:[start,end],clearWidth:l,clearHeight:o.height/4,
   glassId:o.mode==='glass'?o.id:null})
 }
 // Gaps between truly collinear panels at walking height, excluding the registered doors.
 for(let floor=1;floor<=g.map.floors.length&&!g.map.round;floor++){
  const y=(floor-1)*g.level,lines=new Map()
  for(const o of obstacles){
   if(o.type!=='wall'||o.bottomY>y+.05||o.topY<=y+.1)continue
   const x=o.width>o.depth,c=x?o.center.z:o.center.x,key=String(x)+round(c),mid=x?o.center.x:o.center.z,size=x?o.width:o.depth
   if(!lines.has(key))lines.set(key,[])
   lines.get(key).push({x,c,start:mid-size/2,end:mid+size/2})
  }
  for(const arr of lines.values()){
   arr.sort((a,b)=>a.start-b.start)
   let last=arr[0].end
   for(const {x,c,start,end} of arr.slice(1)){
    if(start-last>.03){
     const pt=v=>point(x?v:c,y,x?c:v)
     const mid=pt((start+last)/2)
     if(!out.some(q=>q.floor===floor&&Math.hypot((q.start.x+q.end.x)/2-mid.x,(q.start.z+q.end.z)/2-mid.z)<.06))
      out.push({id:'gap-'+out.length,type:'corridor',floor,start:pt(last),end:pt(start),clearWidth:start-last,clearHeight:null})
    }
    last=Math.max(last,end)
   }
  }
 }
 return out
}
export function geometryMap(g,ids,registry){
 const surfaces=[],obstacles=[],connections=g.stairs.map(s=>connection(g,s)),lookup=new Map(),panes=new Map()
 const reg=(c,tag)=>registry.set(c.handle,tag)
 const floors=g.map.floors.map((f,i)=>({floor:i+1,groundY:i*g.level,surfaceIds:[],rooms:f.objects.filter(o=>o.type==='room').map(o=>({id:o.id,name:o.name})),voidRule:'outsideSurfaceUnion'}))
 const z=g.zone,bounds={minX:z.x/4,minZ:z.y/4,maxX:(z.x+z.w)/4,maxZ:(z.y+z.d)/4}
 const {L,U,B,V}=g.bed
 for(const [id,q] of g.glass)for(const pane of q.parts??[q])panes.set(pane.wall.handle,id)
 const add=(c,meta)=>{
  const rect=geometry(c),glassId=panes.get(c.handle)
  const row={id:'solid-'+obstacles.length,...rect,...meta,breakable:!!glassId}
  if(glassId)Object.assign(row,{type:'glass',glassId})
  obstacles.push(row);reg(c,{id:row.id,type:row.type})
  return row
 }
 for(const [i,{wall}] of g.solids.entries()){
  const tag=g.fixedTags.get(wall.handle)
  const o=add(wall,tag??{type:i<4?'boundary':'wall'})
  if(!tag&&!o.breakable&&o.bottomY%g.level>.3&&o.height<g.level-.6){o.type='doorFrame';registry.get(wall.handle).type=o.type}
 }
 const pads=new Set((g.pads??[]).map(p=>p.handle))
 const platformIds=new Map()
 for(const [i,c] of g.floors.entries()){
  const a=geometry(c),floor=Math.round(a.topY/g.level)+1
  const truck=g.truckCab&&i>=g.floors.length-pads.size-2&&i<g.floors.length-pads.size
  const pad=pads.has(c.handle)
  const ice=g.map.expandedIce&&!truck&&!pad
  const friction=round(c.friction()),material=pad?'cushion':truck?(a.shape==='box'?'truck':'ramp'):ice?(friction<.2?'ice':'snow'):friction<.5?'wetTile':g.map.round?'stone':'floor'
  const surface={id:'surface-'+i,...a,floor,material,friction,groundY:a.topY}
  if(g.map.round&&floor>1&&a.shape==='convexHull'){
   const list=platformIds.get(floor)??[]
   list.push(surface.id);platformIds.set(floor,list)
  }
  floors[floor-1].surfaceIds.push(surface.id)
  surfaces.push(surface);reg(c,{id:surface.id,type:'surface',support:true})
 }
 for(const [i,s] of g.stairs.entries()){
  const con=connections[i]
  const bind=(c,height)=>{if(!c)return;lookup.set(c.handle,{con,height});reg(c,{id:s.id,type:'step',support:true})}
  s.parts.forEach((c,j)=>bind(c,s.base+(j+1)*s.rise))
  bind(s.landing,con.end.y);bind(s.ramp,null)
  if(s.slide)con.cargoSlope={shape:'orientedBox',center:xyz(s.ramp.translation()),width:2*s.ramp.halfExtents().x,height:2*s.ramp.halfExtents().y,depth:2*s.ramp.halfExtents().z,rotation:{...s.ramp.rotation()},friction:s.ramp.friction()}
 }
 for(const f of floors){
  f.walkable={op:'union',surfaceIds:f.surfaceIds}
  f.holes={op:'difference',bounds,subtractSurfaceIds:f.surfaceIds}
 }
 const turn=connections.find(c=>c.type==='platform')
 if(turn){
  const first=connections.find(c=>c.type==='stair'&&c.end.y===turn.start.y)
  const second=connections.find(c=>c.type==='stair'&&c.start.y===turn.end.y)
  if(first&&second){
   turn.start=first.end;turn.end=second.start
   turn.centerline=[turn.start,point(turn.end.x,turn.start.y,turn.start.z),turn.end]
   turn.clearWidth=Math.min(first.clearWidth,second.clearWidth)
   delete turn.left;delete turn.right
   turn.links=[first.id,second.id]
  }
 }
 for(const [floor,surfaceIds] of platformIds){
  const y=(floor-1)*g.level,lower=connections.find(c=>c.type==='spiral'&&c.toFloor===floor)
  const upper=connections.find(c=>c.type==='spiral'&&c.fromFloor===floor)
  const mid=-Math.PI/4-(floor-2)*Math.PI/2
  const arc=g.stairs.find(s=>s.arc).arcGeometry
  const path=Array.from({length:7},(_,j)=>{
   const a=mid+(3-j)*15.65*Math.PI/540,r=(arc.inner+arc.outer)/2
   return point(arc.cx+Math.cos(a)*r,y,arc.cz+Math.sin(a)*r)
  })
  const start=lower.end,end=upper?.start??path.at(-1)
  path[0]=start;path[path.length-1]=end
  connections.push({id:'landing-'+floor,type:'platform',fromFloor:floor,toFloor:floor,surfaceIds:surfaceIds.slice(0,6),guardrailIds:[],start,end,
    clearWidth:arc.outer-arc.inner,centerline:path,allowedDirections:['forward','reverse'],oneWay:false,links:[lower.id,upper?.id].filter(Boolean)})
  const slide=connections.find(q=>q.type==='slide'&&q.toFloor===floor)
  if(slide&&surfaceIds.length>6){
   const a=slide.end,b=point(a.x,y,arc.cz+Math.sqrt(arc.inner**2-(a.x-arc.cx)**2))
   connections.push({id:'slide-platform',type:'platform',fromFloor:floor,toFloor:floor,surfaceIds:surfaceIds.slice(6),guardrailIds:[],start:a,end:b,
    clearWidth:slide.clearWidth,centerline:[a,b],allowedDirections:['forward','reverse'],oneWay:false,links:[slide.id]})
   for(const o of obstacles)if(o.connectionId==='landing-'+floor&&o.center.z>arc.cz)o.connectionId='slide-platform'
  }
 }
 for(const o of obstacles)if(o.type==='guardrail'){
  if(!o.connectionId){
   const d=c=>Math.min(...c.centerline.map(p=>Math.hypot(p.x-o.center.x,p.z-o.center.z,p.y-o.bottomY)))
   o.connectionId=connections.slice().sort((a,b)=>d(a)-d(b))[0]?.id
  }
  connections.find(c=>c.id===o.connectionId)?.guardrailIds.push(o.id)
 }
 g.world.forEachCollider(c=>{
  if(!registry.has(c.handle)&&!c.parent()&&(c.collisionGroups()&6))add(c,{type:'stairCore'})
 })
 const passages=openings(g,obstacles)
 const entrance={id:'truck-in',type:'loading',floor:1,start:point(L,RISE,U),end:point(B,RISE,U),clearWidth:B-L,clearHeight:null}
 passages.push(entrance)
 for(const c of connections){
  c.links=[...new Set([...(c.links||[]),...connections.filter(d=>d.links?.includes(c.id)).map(d=>d.id)])]
  c.passageIds=passages.filter(p=>p.type==='door'&&[c.fromFloor,c.toFloor].includes(p.floor)&&Math.min(...c.centerline.map(q=>Math.hypot(q.x-(p.start.x+p.end.x)/2,q.z-(p.start.z+p.end.z)/2,q.y-p.start.y)))<c.clearWidth+1).map(p=>p.id)
 }
 const spawns=g.ps.map((p,i)=>{
  const id='P'+(i+1);reg(p.b.collider(0),{id,type:'teammate'});reg(p.foot,{id,type:'support',support:true})
  return {id,center:xyz(p.b.translation()),floor:1}
 })
 const itemShapes=g.items.map(q=>{
  for(const c of q.parts)reg(c,{id:q.kind,type:q.animal?'animal':'cargo'})
  return {id:q.kind,name:q.name,kg:q.mass,initialValue:q.price,width:q.w,depth:q.d,height:q.h,parts:footprint(q),center:xyz(q.b.translation()),yaw:yawOf(q.b)}
 })
 const player=g.ps[0].b.collider(0)
 const rules={ticksPerSecond:60,substeps:2,timeLimitSec:g.map.seconds??null,playerRadius:player.radius(),playerHeight:2*(player.halfHeight()+player.radius()),capacityKg,thresholds,fullScore:g.map.total}
 const map={...ids,bounds,floors,surfaces,obstacles,passages,connections,itemShapes,spawns,rules,
  truck:{minX:L,minZ:U,maxX:B,maxZ:V,groundY:RISE,rampLength:RUN,entrance},coordinates:{origin:'grid (0,0)',x:'right',y:'up',z:'down',gridMeters:.25,yaw:'radians, +Z toward +X'}}
 return {map,lookup}
}

