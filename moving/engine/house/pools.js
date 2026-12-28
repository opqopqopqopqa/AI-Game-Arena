import {catalogue,rooms} from './catalogue.js'
import {furnishSlots} from './room-stock.js'

import {configureGrounds,fieldInfo} from './grounds.js'
import {priceCargo,capacityKg} from './balance.js'
export const VERSION='cargo-8'
// A few original packed goods have their contents visible in the furnished edition.
const openGoods={1:{70:'suitcase',72:'plates',73:'wine',79:'shoes',80:'bottles',84:'fan',92:'books',93:'linen'},3:{56:'anchor',57:'buoy',58:'barrel',69:'suitcase',75:'charts',76:'jewel',83:'books',85:'spool'}}
// Slot-stable mixing. No frame count, AI, system time or array order participates.
function draw(seed,stage,id,n){
 if(!seed)return 0
 let x=seed^Math.imul(stage,0x9e3779b1)^Math.imul(id,0x85ebca77)
 x=Math.imul(x^(x>>>16),0x7feb352d)
 x=Math.imul(x^(x>>>15),0x846ca68b)
 return Math.floor(((x^(x>>>16))>>>0)/4294967296*n)
}
function choices(o,raw,stage){
 const {name,kg,value,w,d,height}=o
 const out=name?[{name,kg,value,w,d,height,fragile:!!o.fragile}]:[]
 if(raw)for(const entry of raw.split('|')){
  const [label,m,p,art,size]=entry.split(' ')
  let dims=size?size.split('x').map(Number):[w,d,height]
  if(!(m>0&&p>0&&dims.every((v,i)=>v>0&&v<=[w,d,height][i])))throw Error('无效替换 '+entry)
  out.push({name:label.replace('!',''),kg:+m,value:+p,fragile:label.endsWith('!'),w:dims[0],d:dims[1],height:dims[2],art})
 }
 return out.map(raw=>{
  const priced=priceCargo(raw)
  // The premium is applied to the final weight-adjusted contest value, once.
  if(stage===2&&/^blk_0(4[3-9]|50)$/.test(o.id)){
   if(priced.w!==w||priced.d!==d||priced.height!==height)throw Error('大型展品轮廓变化 '+o.id)
   priced.value=priced.value*3/2
  }
  if(stage===4)priced.value=Math.round(priced.value*7/10)
  return priced
 })
}
export function rollMap(source,seed){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('种子超出范围')
 const map=structuredClone(source),stage=map.number||1,rows=[]
 if(map.pool)throw Error('请用原图生成货单')
 configureGrounds(map,stage)
 const additions=seed?furnishSlots(stage,map,seed):new Map()
 map.total=0
 for(const [i,f] of map.floors.entries())for(const o of f.objects){
  if(!o.deliver)continue
  const id=+o.id.slice(-3),extra=additions.get(id),raw=extra?.variants??catalogue[stage][id]
  const roomId=extra?.room??Object.keys(rooms[stage]).find(k=>{const [a,b]=rooms[stage][k];return id>=a&&id<=b})
  const cx=o.x+o.w/2,cy=o.y+o.d/2
  const r=f.objects.find(t=>t.type==='room'&&cx>=t.x&&cx<t.x+t.w&&cy>=t.y&&cy<t.y+t.d)
  if(raw===undefined||Number(roomId)!==(r?+r.id.slice(-3):0))throw Error('物品与房间不符 '+stage+' / '+o.id)
  const options=choices(o,raw,stage),pick=draw(seed,stage,id,options.length),next=options[pick]
  if(next.w!==o.w||next.d!==o.d){
   o.x=cx-next.w/2;o.y=cy-next.d/2
    o.mask=Array.from({length:next.w*next.d},(_,j)=>[j%next.w,Math.floor(j/next.w)])
    if(o.cells)o.cells=[...new Map(o.mask.map(([x,y])=>{const a=[x>>1,y>>1];return [String(a),a]})).values()]
  }
  if(pick||extra)Object.assign(o,next)
  else {o.value=next.value;o.baseValue=next.baseValue}
  if(seed&&!pick&&!extra&&openGoods[stage]?.[id])o.art=openGoods[stage][id]
  if(seed&&!extra&&openGoods[stage]?.[id])options[0].art=openGoods[stage][id]
  if(seed&&stage===4&&(id===33||(id>=42&&id<=58)))o.winterDisplay=true
  o.poolRoom=r?.name||'广场外沿'
  rows.push({id:o.id,floor:i+1,room:o.poolRoom,pick,options})
  map.total+=o.value
 }
 // Keep a two-player lift in every museum, even with the 80 kg glove.
 if(stage===2){
  const large=rows.filter(r=>/^blk_0(4[3-9]|50)$/.test(r.id))
  if(large.length!==8)throw Error('博物馆大型展品货位缺失')
  if(!large.some(r=>r.options[r.pick].kg>capacityKg.glove&&r.options[r.pick].kg<=capacityKg.teamOneGlove)){
   const r=large.find(r=>r.id==='blk_050'),o=map.floors[r.floor-1].objects.find(b=>b.id===r.id)
   const pick=r.options.findIndex(q=>q.kg>capacityKg.glove&&q.kg<=capacityKg.team)
   if(pick<0)throw Error('缺少双人展品')
   map.total+=r.options[pick].value-o.value
   r.pick=pick;Object.assign(o,r.options[pick])
  }
 }
 if(rows.length!==Object.keys(catalogue[stage]).length+additions.size)throw Error('关卡货位数量变化')
 const order=[...new Set(rows.map(r=>r.room))]
 rows.sort((a,b)=>order.indexOf(a.room)-order.indexOf(b.room))
 map.animalTotal=map.wildlife.reduce((sum,q)=>sum+q.value,0)
 map.total+=map.animalTotal
 map.pool={version:VERSION,stage,seed,rows}
 return map
}
export function readManifest(data,stage){
 const list=Array.isArray(data)?data:[data]
 const m=list.length===1?list[0]:list.find(q=>q?.stage===stage)
 if(!m||!['cargo-6','cargo-7',VERSION].includes(m.version)||![1,2,3,4].includes(m.stage)||!Number.isInteger(m.seed)||m.seed<0||m.seed>4294967295||!Array.isArray(m.cargo)||!m.cargo.length)throw Error('请选择正式赛 JSON 货单')
 if(m.stage===2&&m.version!==VERSION)throw Error('第二关尺寸和价值已更新。请按种子重新生成本版货单。')
 return {stage:m.stage,seed:m.seed}
}
export function manifest(map){
 const {version,stage,seed,rows}=map.pool
 return {version,stage,seed,total:map.total,cargoTotal:map.total-map.animalTotal,animalTotal:map.animalTotal,capacityKg,animalRule:'抓取后带入车厢，松手落稳按 value 加分，每只一次。普通货物全部结算即结束。',gridMeters:.25,...fieldInfo(map),cargo:rows.map(({floor,id,room})=>{
  const {x,y,w,d,height,lift=0,turn=0,mask,name,kg,baseValue,value,fragile}=map.floors[floor-1].objects.find(o=>o.id===id)
  return {floor,room,id,name,kg,baseValue,value,fragile:!!fragile,x,y,w,d,height,lift,turn,mask}
 })}
}
