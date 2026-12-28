// Deliberately simple two-player example. It has no obstacle routing or floor planning.
module.exports = function createBot(map) {
 const truck=map.truck
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 const memory=[{},{}]
 return {next(s){
   const reserved=new Set(s.players.map(p=>p.heldItemId))
   return s.players.map((p,i)=>{
     if(!p.canControl)return {}
     const m=memory[i]
     const here=p.center
     let target
     if(p.heldItemId){
       target={x:truck.minX+(truck.maxX-truck.minX)*(i?.7:.3),z:truck.minZ+1.25}
       if(distance(here,target)<.55){m.wait=s.tick+60;return {use:true}}
     }else{
       if(s.tick<m.wait)return {}
       const cargo=s.items.filter(o=>o.type==='cargo'&&o.state==='floor'&&!o.holders.length&&o.floor===p.floor&&o.kg<=p.capacityKg&&!reserved.has(o.id))
       const item=cargo.sort((a,b)=>distance(a.center,here)-distance(b.center,here))[0]
       if(!item)return {}
       reserved.add(item.id)
       target=item.center
     }
     const d=distance(here,target),den=Math.max(.6,d)
     return {x:(target.x-here.x)/den,z:(target.z-here.z)/den,use:!p.heldItemId&&d<1.45&&s.tick%15===0}
   })
 }}
}
