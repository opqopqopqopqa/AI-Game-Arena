import {cells,hit,edges} from './model.js'
export const titles={p1:'P1 出生点',p2:'P2 出生点',truck:'卡车',yard:'室外',bounds:'边界'}
export const unique=t=>['p1','p2','truck'].includes(t)
export const player=t=>t==='p1'||t==='p2'
export const limits=m=>m.bounds||{x:0,y:0,w:m.width,d:m.depth}
export const yardMap=m=>new Set(m.yard.map(String))
export const minutes=s=>s?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'不限时'
export const directions=['上侧 ↑','右侧 →','下侧 ↓','左侧 ←']
export const all=m=>m.floors.flatMap((f,index)=>f.objects.map(o=>({...o,index})))
export const getTruck=m=>m.floors[0].objects.find(o=>o.type==='truck')
export function grounds(m,index){
 const truck=getTruck(m),stairs=m.floors[0].objects.filter(o=>o.type==='stair')
 const set=new Set(m.floors[index].tiles.map(String))
 if(index){
 for(const a of stairs)for(const [i,j] of cells(a.w,a.d))set.delete([a.x+i,a.y+j].join())
 }else{
 for(const a of m.yard)set.add(a.join())
 for(const a of [...stairs,truck].filter(Boolean))for(const [i,j] of cells(a.w,a.d))set.add([a.x+i,a.y+j].join())
 }
 return set
}
export function problems(m){
 const out=[],list=all(m),t=getTruck(m),map=limits(m)
 const tiles=[grounds(m,0),grounds(m,1)]
 const within=(x,y)=>x>=map.x&&x<map.x+map.w&&y>=map.y&&y<map.y+map.d
 const occupied=[new Map(),new Map()]
 for(const o of list.filter(o=>o.type==='block')){
 for(const [dx,dy] of o.mask){
 const x=o.x+dx,y=o.y+dy,k=[x,y].join()
 if(!within(x,y))out.push(o.name+' 在边界外')
 else if(!tiles[o.index].has(k))out.push(o.name+' 下方缺少地板或室外区域')
 const stack=occupied[o.index].get(k)??[]
 if(stack.some(t=>t.on!==o.id&&o.on!==t.id))out.push(o.name+' 与其他物块重叠')
 stack.push(o);occupied[o.index].set(k,stack)
 }
 }
 const placed=[]
 for(const type of ['p1','p2','truck']){
 const a=list.find(o=>o.type===type),name=titles[type]
 if(!a){out.push('请放置'+name);continue}
 for(const [i,j] of cells(a.w,a.d)){
 const x=a.x+i,y=a.y+j,k=[x,y].join()
 if(!within(x,y))out.push(name+' 超出地图边界')
 if(occupied[a.index].has(k))out.push(name+' 与物块重叠')
 if(!tiles[a.index].has(k))out.push(name+' 下方没有地板，请铺地板或画室外区域')
 if(placed.some(b=>a.index===b.index&&hit(b,x+.5,y+.5)))out.push(name+' 与其他关卡标记重叠')
 if(list.some(o=>o.type==='stair'&&hit(o,x+.5,y+.5)))out.push(name+' 与楼梯重叠')
 }
 for(const {o,i} of edges(m.floors[a.index]).values()){
 if(o.type==='door')continue
 const x=o.x+(o.axis==='x'?i+.5:0),y=o.y+(o.axis==='y'?i+.5:0)
 if(x>a.x&&x<a.x+a.w&&y>a.y&&y<a.y+a.d)out.push(name+' 与墙或窗户重叠')
 }
 placed.push(a)
 }
 if(t){
 const {x,y,w,d,dir}=t
 const entries=cells(dir%2?1:w,dir%2?d:1).map(([i,j])=>[x+i+(dir===3?-1:dir===1?w:0),y+j+(dir===0?-1:dir===2?d:0)])
 if(!entries.some(([u,v])=>within(u,v)&&tiles[0].has([u,v].join())))out.push('卡车入口前没有可用地面，请调整方向或补画室外区域')
 }
 return [...new Set(out)]
}
