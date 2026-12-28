// 两层在同一个 Rapier 世界里，二楼前侧的矩形楼板留空，楼梯连到一楼门厅。
export const top=3.6,high=-9.65,low=-3.85,edge=1.94,left=-14.6
const count=16,run=(low-high)/count,rise=top/count
export const stairs={high,low,top,z:3.48,width:3.08,count,run,rise}
export const stepIndex=x=>Math.min(count,Math.max(0,Math.floor((x-high)/run+1e-8)))
export const heightAt=x=>top-stepIndex(x)*rise
export const treads=Array.from({length:count},(_,i)=>({x:high+(i+.5)*run,y:top-i*rise}))
export const starts=[[-13.85,3.48],[-10.14,3.48]]
export const placements={
 piano:[-12,3.48,0,2],sofa:[-6.04,.5,0,1],
 tv:[-12.2,-3.4,.13,2],box:[-6.8,-3.22,-.11,2],vase:[-2.32,3.74,.1,2],
 radio:[-1.5,-3.22,.12,2],case:[-.16,3.8,-.11,2],
 lamp:[.23,-2.85,.2,1],crate:[-11.38,-3.08,.16,1],stool:[-1.54,-2.97,-.1,1],
 safe:[-5.14,-3.65,0,1],plant:[-13.44,.66,0,1]
}
// x,z,宽,深,可视高度,楼层
export const dividers=[
 ...[1,2].flatMap(f=>[
 [-9.39,-3.07,.24,3.65,1.65,f],[-9.39,-1.32,1.8,.22,.89,f],
 [-3.85,-3.07,.24,3.65,1.5,f],[-3.85,-1.32,1.45,.22,.79,f]
 ]),
 [-3.56,edge,.59,.22,.74,2],
 [-12.1,edge,5.0,.22,.86,1],
 [(high+low)/2,edge,low-high+.12,.22,.73,2],
 [low,3.47,.24,3.1,.72,2]
]
export const builtins=[
 ['bed',-5.32,-3.39,1.94,2.12,.88],
 ['desk',-1.37,-4.39,2.87,.81,.96]
]
export const barrier=[
 [left-.21,0,.42,10.9],[-2.7,-5.19,24.8,.66],[-2.7,5.2,24.8,.4],
 [(high+low)/2,edge,low-high+.12,.22]
]
export const upper=p=>p.y>=top-.1
export function surface(x,z,y){
 if(z>edge&&x<low)return heightAt(x)
 return y>=top-.15?top:0
}
export const onSteps=p=>p.z>edge&&p.x>high-.02&&p.x<low+.02


