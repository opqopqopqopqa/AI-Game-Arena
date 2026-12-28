// 使用正式关里的真货与角色，练习场只调整初始站位。
export function lineUp(game,x=8.45){
 const [p,mate]=game.ps
 game.pickups=[]
 game.strikePractice=true
 const row=19.37
 const place=(q,u,z=row)=>{
  q.b.setTranslation({x:u,y:q.h?q.h/2+.005:.62,z},true)
  q.b.setLinvel({x:0,y:0,z:0},true)
  q.b.setAngvel({x:0,y:0,z:0},true)
 }
 const get=id=>game.items.find(o=>o.kind==='blk_'+id)
 place(p,3.45);p.face=Math.PI/2
 place(mate,x);mate.face=-Math.PI/2
 const ball=get('082')
 place(ball,4.43)
 place(get('079'),x+1.12)
 place(get('070'),x+2.08)
 place(get('084'),x+3.05)
 const idle={x:0,z:0,spin:0}
 const wait=n=>{for(let i=0;i<n;i++)game.step([idle,idle])}
 game.world.propagateModifiedBodyPositionsToColliders()
 wait(4);game.toggle(0);wait(47)
 game.time=0
}
