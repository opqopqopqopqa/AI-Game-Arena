// 力学单位为场地单位、kg 和秒。物理步长 1/120 秒，键盘与策略仍按 60 Hz 输入。
export const H=1/120, G=20

export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),len=Math.hypot
export const v=(x,y,z)=>({x,y,z}),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
// 物理端保留 12 位角度小数，消除不同 JS 运行时反三角函数末位的差异。
export const radians=a=>Math.round(a*1e12)/1e12
export const rot=(x,z,a)=>({x:x*Math.cos(a)+z*Math.sin(a),z:z*Math.cos(a)-x*Math.sin(a)})
export const angle=b=>{const {x,y,z,w}=b.rotation();return Math.atan2(2*(y*w-x*z),1-2*(y*y+z*z))}
export function normalize(x,z,max){
 // 零牵引时既不驱动也不刹车。空闲角色的 0/0 会污染刚体和整套骨骼变换。
 if(!(max>0))return {x:0,z:0}
 const n=Math.max(1,len(x,z)/max)
 return {x:x/n,z:z/n}
}
// 滑杆分别限制地面和鞋底可传递的水平力。两者是同一处接触的两个上限。
export const footGrip=({friction,traction})=>Math.min(friction,traction)/100
export function transform(q,x,y,z){
 const u=2*(q.y*z-q.z*y),f=2*(q.z*x-q.x*z),r=2*(q.x*y-q.y*x)
 return v(x+q.w*u+q.y*r-q.z*f,y+q.w*f+q.z*u-q.x*r,z+q.w*r+q.x*f-q.y*u)
}
export function anchor(g){
 const b=g.o.b,t=b.translation(),r=transform(b.rotation(),g.ax,0,g.az)
 return v(t.x+r.x,t.y+r.y,t.z+r.z)
}
export function extent(o){
 const q=o.b.rotation(),a=transform(q,o.w/2,0,0),b=transform(q,0,o.h/2,0),c=transform(q,0,0,o.d/2)
 const sum=k=>Math.abs(a[k])+Math.abs(b[k])+Math.abs(c[k])
 return {x:sum('x'),y:sum('y'),z:sum('z')}
}
import {gloveKg,normalKg} from '../balance.js'
export const capacity=p=>p.glove?gloveKg:normalKg

