import R from '@dimforge/rapier3d-deterministic-compat'
import {CENTER,R as ROOM,MID,OUT,shell,rails,steps,landingParts,slideLip,sector} from '../round.js'
function prism(poly,y,h){
 const xyz=[]
 for(const [x,z] of poly)for(const v of [y,y+h])xyz.push(x,v,z)
 return R.ColliderDesc.convexHull(new Float32Array(xyz))
}
export function floorArc(g,i){
 const floor=d=>g.floors.push(g.world.createCollider(d.setFriction(1).setFrictionCombineRule(R.CoefficientCombineRule.Multiply).setCollisionGroups(0x1000e)))
 const y=g.level*i
 floor(R.ColliderDesc.cylinder(.067,ROOM).setTranslation(CENTER,y-.067,CENTER))
 for(const poly of landingParts(i))floor(prism(poly,y-.134,.134))
 if(i===1)floor(prism(slideLip,y-.134,.134))
}
export function arcWalls(g,f,i,fixed){
 for(const {x,z,yaw,length,o} of shell(f)){
 if(o)g.apertures.push({o,index:i,x,z,length,yaw,arc:true})
 const panel=(a,b)=>fixed(x,z,length+.005,.084,b-a,i*g.level+a,true,yaw)
 if(!o)panel(0,g.level)
 else if(o.type==='door')panel(o.height/4,g.level)
 else{
 panel(0,o.sill/4);panel((o.sill+o.height)/4,g.level)
 if(o.mode==='glass'){
 const wall=panel(o.sill/4,(o.sill+o.height)/4)
 const pane=g.glass.get(o.id)??{o,broken:false,parts:[]}
 pane.parts.push({wall,block:g.walls.at(-1)});g.glass.set(o.id,pane)
 }
 }
 }
 for(const r of rails(i)){
 const wall=fixed(r.x,r.z,r.length+.015,.065,1,i*g.level+r.h-.16,true,r.yaw)
 const flight=f.objects.find(s=>s.arc)
 g.fixedTags.set(wall.handle,{type:'guardrail',connectionId:r.h>0?flight?.id:'landing-'+(i+1),step:r.h>0?Math.round(r.h/g.level*flight.steps):null})
 }
}
export function arcSteps(g,s){
 s.len=s.span*Math.PI/180*MID;s.wide=OUT-ROOM
 const create=(desc,groups)=>g.world.createCollider(desc.setCollisionGroups(groups).setFriction(.7))
 const flight=steps(s);s.arcGeometry={cx:CENTER,cz:CENTER,inner:ROOM,outer:OUT}
 for(const [i,{poly,height}] of flight.entries()){
 const block=Math.min(height,.56)
 s.parts.push(create(prism(poly,s.base+height-block,block),i%2?0x400028:0x100028))
 if(height>1.03)create(prism(poly,s.base,s.index?Math.min(height-1.03,.35):height-1.03).setTranslation(0,s.index?Math.max(0,height-1.38):0,0),0x10006)
 }
 const last=flight.at(-1)
 s.landing=create(prism(sector(last.lo,last.lo+4.8,ROOM-.008,OUT),s.top-.08,.08),0x1000020)
}
