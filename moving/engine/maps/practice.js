// 练习开场只移动沙发和两人，再通过正式抓取与抬升逻辑就位。
export function readyPair(game){
 const o=game.items.find(t=>t.kind==='blk_064')
 const [a,b]=game.ps,x=6,z=21.8
 o.b.setTranslation({x,y:o.h/2+.005,z},true)
 o.ground=0
 for(const p of [a,b]){
 p.b.setTranslation({x:x+(p.i?1:-1)*(o.w/2+.58),y:.62,z},true)
 game.toggle(p.i)
 p.grip.travel={x:0,z:-1}
 }
 const rest={x:0,z:0,spin:0}
 for(let i=0;i<48;i++)game.step([rest,rest])
 game.time=0
 return o
}
