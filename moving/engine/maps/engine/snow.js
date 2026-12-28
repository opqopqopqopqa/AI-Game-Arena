import {clamp,H} from './mechanics.js'

// 米制松雪层。人物脚底由下方硬地支撑，积雪在小腿周围产生阻力。
// 冰场边缘与车厢边缘平滑过渡到深雪。场馆内外使用同一张雪深图。
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
// 展台和中央冰面保留各自的名称，共享连续的冰面和雪沿。
export function iceBounds(map){
 const rooms=map.floors[0].objects
 const stage=rooms.find(o=>o.id==='rm_001'),ice=rooms.find(o=>o.id==='rm_002')
 return {left:ice.x/4,right:(ice.x+ice.w)/4,north:stage.y/4,south:(ice.y+ice.d)/4}
}
export function snowField(map){
 const truck=map.floors[0].objects.find(o=>o.type==='truck')
 const {left,right,north,south}=iceBounds(map)
 const x0=truck.x/4,x1=(truck.x+truck.w)/4,z0=truck.y/4,z1=(truck.y+truck.d)/4
 const depth=(x,z)=>{
 const rink=Math.max(left-x,x-right,north-z,z-south)
 const bed=Math.max(x0-x,x-x1,z0-z,z-z1)
 const edge=Math.min(x-1,z-1,map.width/4-1-x,map.depth/4-1-z)
 if(rink<=0||bed<=0||edge<=0)return 0
 const rim=ease(edge/.24)*ease(rink/.38)*ease(bed/.4)
 const banks=.035*Math.cos(2.1*x+.7*z)+.021*Math.sin(3.6*z-.9*x)+.012*Math.sin(5.2*x+4.5*z)
 return rim*(.292+banks)
 }
 return {depth,left,right,north,south,x0,x1,z0,z1}
}
export function sinkStep(game,p){
 const pos=p.b.translation(),u=p.b.linvel()
 const s=p.powder??={phase:0,effort:0}
 s.depth=game.snow.depth(pos.x,pos.z)
 s.level=p.grounded?clamp(s.depth/.32,0,1):0
 const speed=Math.hypot(u.x,u.z)
 const active=s.level>0&&!p.downTicks
 const moving=active&&speed>.075
 s.effort+=(moving?Math.min(1,speed*1.75)-s.effort:-s.effort)*Math.min(1,H*15)
 if(!moving){s.pulse=0;return}
 const previous=s.phase
 // 抬腿过雪，脚掌落下时才传递主要蹬地力。一次完整摆动对应左右两步。
 s.phase+=H*Math.min(12,3.2+speed*3.4)
 s.pulse=Math.cos(2*s.phase)
 if(Math.floor(previous/Math.PI)!==Math.floor(s.phase/Math.PI)&&s.depth>.065){
 const side=Math.cos(s.phase)>0?-1:1
 const x=pos.x+side*Math.cos(p.face)*.19+u.x*.065
 const z=pos.z-side*Math.sin(p.face)*.19+u.z*.065
 game.onSnowStep?.(x,z,p.face,game.time)
 }
}
