// The demonstration feeds the same 60 Hz controls as manual play. Only the starting pose is staged.
export function stageBed(arena){
 const bed=arena.items.find(o=>o.kind==='blk_085')
 const bodies=[...arena.ps,bed]
 const positions=[[22.25,4.12,10.275],[22.25,3.12,13.685],[22.25,3.906,11.98]]
 bodies.forEach(({b},i)=>{
 const [x,y,z]=positions[i]
 b.setTranslation({x,y,z},true)
 b.setLinvel({x:0,y:0,z:0},true)
 })
 arena.ps[1].face=Math.PI
 arena.view=1
 return bed
}
export function carryBed(arena,i){
 if(i===40){arena.toggle(0);arena.toggle(1)}
 const commands=arena.ps.map(p=>{
  const a=p.b.translation(),u=p.b.linvel()
  const left=a.z+u.z*.115>(p.i?16.26:15.36)||a.x<21.8
  let x=left?-1:(22.41-a.x-u.x*.17)*3
  let z=left?((p.i&&a.x>21?16.3:15.39)-a.z-u.z*.21)*3:1
  const l=Math.max(1,Math.hypot(x,z))
  return i<120||i>538?{x:0,z:0,spin:0}:{x:x/l,z:z/l,spin:i>212&&i<322?-1:0}
 })
 arena.step(commands)
 if(arena.ps[0].b.translation().z>12.64)arena.view=0
 return i>=650
}