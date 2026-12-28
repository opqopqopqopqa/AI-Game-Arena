/* Private observer. Nothing from here enters getGameState or the solver. */
const xyz=({x,y,z})=>({x,y,z})
function incoming(body){
 return {v:body.linvel(),w:body.angvel(),center:body.worldCom()}
}
function at({v,w,center},p){
 const x=p.x-center.x,y=p.y-center.y,z=p.z-center.z
 return [v.x+w.y*z-w.z*y,v.y+w.z*x-w.x*z,v.z+w.x*y-w.y*x]
}
export function diagnostics(game,options){
 const {fromTick=0,toTick=18000}=options
 const velocities=new Map(),contacts=new Map(),decisions=new Map()
 let tick,substep,rows
 return {
  begin(t){
   rows=[];tick=t;substep=0
   return t>=fromTick&&t<=toTick?this:null
  },
  before(){
   substep++
   velocities.clear();contacts.clear();decisions.clear()
   for(const o of [...game.items,...game.ps])if(o.b&&(o.state==null||o.state==='floor'||game.ps.includes(o)))velocities.set(o.b.handle,incoming(o.b))
  },
  touch(o,c,point,press,normal){
   const tag=game._registry.get(c.handle),body=c.parent()
   const other=game.wear.byShape.get(c.handle)
   const relative=body?velocities.get(body.handle):null
   let relativeSpeed=null
   if(point&&velocities.has(o.b.handle)&&(relative||!body||body.isFixed())){
    const u=at(velocities.get(o.b.handle),point),v=relative?at(relative,point):[0,0,0]
    relativeSpeed=Math.hypot(...u.map((a,i)=>a-v[i]))
   }
   if(!contacts.has(o))contacts.set(o,[])
   contacts.get(o).push({otherId:tag?.id??null,otherType:other&&!other.animal&&!other.deliver?'movable':tag?.type??null,
    contactPoint:point?xyz(point):null,relativeSpeed,impulse:press,normal:xyz(normal)})
  },
  decide(o,dv,dy,offTable,raw){
   decisions.set(o,{rawDeltaV:raw,deltaV:dv,verticalDelta:dy,priorY:o.prev.y,offTable,supportImpulse:o.supportImpulse})
  },
  event(type,o,extra){
   if(type!=='damage'&&type!=='broken'&&type!=='hit')return
   const d=decisions.get(o),reason=extra?.reason??type
   const threshold=reason==='break'?{deltaVAbove:o.fragile,perchedPriorYBelow:-3.85,perchedVerticalDeltaAbove:3.8}
    :reason==='fall'?{verticalDeltaAbove:o.fragile?5:6.4}
    :reason==='impact'?{closingAtLeast:3.4}:reason==='scrape'?{slideMetersAtLeast:.5}:{deltaVAbove:2.9}
   rows.push({tick,substep,type,objectId:o.kind,reason,loss:extra?.cost??0,threshold,
    ...d,contacts:contacts.get(o)??[]})
  },
  result(){return rows}
 }
}
