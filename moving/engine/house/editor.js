import {cells} from './model.js'
import {segments} from './engine/world.js'
import {esc} from './draw.js'
import preset from './01.json'

const $=id=>document.getElementById(id)
const clone=structuredClone
const blocks=f=>f.objects.filter(o=>o.type==='block')
const rooms=f=>f.objects.filter(o=>o.type==='room')
const inside=(r,o,m=0)=>o.x>=r.x+m&&o.y>=r.y+m&&o.x+o.w<=r.x+r.w-m&&o.y+o.d<=r.y+r.d-m
const overlaps=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.d&&b.y<a.y+a.d
const stairs=preset.floors[0].objects.filter(o=>o.type==='stair')
const extra=[['茶杯',.65,.42,true],['台灯',1.6,2,true],['遥控器',.32,.25,false]]
function ornament(i,id){
 const [name,height,kg,fragile]=extra[i]
 return {type:'block',id,style:'crate',name,height,kg,fragile,w:1,d:1,turn:0,mask:[[0,0]],movable:true,value:0,deliver:false,extra:i}
}
function validate(f){
 const objects=blocks(f)
 for(const o of objects){
 if(![o.x,o.y,o.w,o.d].every(Number.isInteger)||Math.min(o.w,o.d)<1||Math.max(o.w,o.d)>16)return '长宽可设为 1 到 16 格'
 if(!rooms(f).some(r=>inside(r,o,1)))return '请放在房间内，离墙至少留一格'
 if(stairs.some(s=>overlaps(o,s)))return '请留出楼梯的位置'
 if(o.on){
 const base=objects.find(q=>q.id===o.on)
 if(!base?.surface||!inside(base,o)||o.surface||o.kg>25||!o.movable)return '台面放不下，请移动小件或扩大台面'
 o.lift=base.height
 }else delete o.lift
 for(const q of objects)if(o!==q&&o.on!==q.id&&q.on!==o.id&&overlaps(q,o))return o.name+' 与 '+q.name+' 重叠'
 }
 return ''
}
// Only import placement data. Geometry, masses and scores come from the bundled level.
function load(raw){
 if(raw.format!==preset.format)throw Error('请选择本关导出的 JSON')
 const m=clone(preset)
 for(const [index,f] of m.floors.entries()){
 const src=blocks(raw.floors[index])
 if(src.length>blocks(f).length+30)throw Error('每层最多增加 30 个小件')
 for(const o of src)if(Number.isInteger(o.extra)&&extra[o.extra]&&/^prop_\d+$/.test(o.id)){
 if(f.objects.some(k=>k.id===o.id))throw Error('重复的小件')
 f.objects.push(ornament(o.extra,o.id))
 }
 for(const o of blocks(f)){
 const q=src.find(t=>t.id===o.id)
 if(!q)throw Error('缺少'+o.name)
 Object.assign(o,{x:q.x,y:q.y,w:q.w,d:q.d,on:typeof q.on==='string'?q.on:undefined})
 }
 const issue=validate(f)
 if(issue)throw Error(issue)
 for(const o of blocks(f))o.mask=cells(o.w,o.d)
 }
 return m
}
export function editFurniture(map,apply){
 const dlg=$('layout'),svg=$('floorGrid'),hint=$('notice')
 let m=clone(map),floor=0,id='blk_066',drag=null
 const current=()=>m.floors[floor],items=()=>blocks(current()),pick=()=>items().find(o=>o.id===id)
 const note=(s='')=>{hint.textContent=s||'拖动家具调整位置。将小件完全拖入台面即可摆上去。';hint.classList.toggle('issue',!!s)}
 const rect=(a,color,attr='')=>'<rect x="'+a.x+'" y="'+a.y+'" width="'+a.w+'" height="'+a.d+'" fill="'+color+'" '+attr+'/>'
 const label=(x,y,s,size=1.4,col='#416a61')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+col+'" text-anchor="middle" dominant-baseline="central" pointer-events="none">'+esc(s)+'</text>'
 function paint(){
 const f=current(),all=items(),q=pick()
 let html='<defs><pattern id="mesh" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#31534b" stroke-opacity=".21" stroke-width=".065"/></pattern></defs>'
 for(const r of rooms(f)){
 html+=rect(r,r.friction===20?'#a4e2eb':r.name.includes('小院')?'#c0dec1':'#fff0d5')+rect(r,'url(#mesh)')
 const w=r.name.length*1.65+.7
 const spots=[]
 for(let y=r.y+2;y<=r.y+r.d-2;y++)for(let x=Math.ceil(r.x+w/2+1);x<=r.x+r.w-w/2-1;x++){
 if(![...stairs,...all].some(o=>overlaps(o,{x:x-w/2,y:y-1.6,w,d:3.2})))spots.push({x,y,dist:Math.hypot(x-r.x-r.w/2,y-r.y-r.d/2)})
 }
 const at=spots.sort((a,b)=>a.dist-b.dist)[0]
 if(at)html+=label(at.x,at.y,r.name,1.6)
 }
 for(const s of stairs)html+=rect(s,s.platform?'#398779':'#b18861')+label(s.x+s.w/2,s.y+s.d/2,s.platform?'平台':s.dir?'← 下':'下 ↓',1.3,'white')
 for(const {o,i,n} of segments(f)){
 if(o.type==='door')continue
 const h=o.axis==='x'
 html+=rect({x:o.x+(h?i:-.24),y:o.y+(h?-.24:i),w:h?n:.48,d:h?.48:n},o.type==='window'?'#41bdb8':'#264445')
 }
 for(const o of all.sort((a,b)=>Number(!!a.on)-Number(!!b.on))){
 const color=o.id===id?'#ffb735':o.on?'#dc5844':o.surface?'#4373aa':o.movable?'#168777':'#67716c'
 html+='<g data-id="'+o.id+'"><title>'+esc(o.name)+'</title>'+rect(o,color,'rx=".21" stroke="'+(o.id===id?'#7a4312':'#fff')+'" stroke-width=".13"')+'</g>'
 if(o.w>=3&&o.d>=2&&!all.some(t=>t.on===o.id))html+=label(o.x+o.w/2,o.y+o.d/2,o.name.replace(/^(客厅三人|固定|庭院|小院|二楼|实木|书房)/,'').slice(-3),Math.min(1.16,o.w/3.35),o.id===id?'#593e1e':'white')
 }
 svg.innerHTML=html
 $('furniture').innerHTML=items().map(o=>'<option value="'+o.id+'">'+esc(o.name)+(o.on?' · 台上':'')+'</option>').join('')
 $('furniture').value=id
 for(const k of ['x','y','w','d'])$('n'+k).value=q[k]
 $('where').textContent=(q.on?all.find(t=>t.id===q.on).name+' 上':q.surface?'可摆放小件':'地面')+'　·　'+q.w/4+' × '+q.d/4+' 米'
 $('removeProp').hidden=q.extra==null
 for(const b of dlg.querySelectorAll('[data-storey]'))b.classList.toggle('on',+b.dataset.storey===floor)
 }
 function update(patch){
 const f=clone(current()),all=blocks(f),o=all.find(t=>t.id===id)
 const dx=(patch.x??o.x)-o.x,dy=(patch.y??o.y)-o.y
 Object.assign(o,patch)
 for(const q of all)if(q.on===id){q.x+=dx;q.y+=dy}
 o.on=all.find(t=>o!==t&&t.surface&&inside(t,o))?.id
 const msg=validate(f)
 note(msg)
 if(!msg){o.mask=cells(o.w,o.d);m.floors[floor]=f}
 paint()
 }
 const pos=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
 svg.onpointerdown=e=>{
 const key=e.target.closest('[data-id]')?.dataset.id
 if(!key)return
 id=key;const a=pos(e);drag={x:a.x-pick().x,y:a.y-pick().y}
 svg.setPointerCapture(e.pointerId);note();paint()
 }
 svg.onpointermove=e=>{
 if(!drag)return
 const a=pos(e),x=Math.round(a.x-drag.x),y=Math.round(a.y-drag.y)
 if(x!==pick().x||y!==pick().y)update({x,y})
 }
 svg.onlostpointercapture=()=>drag=null
 for(const k of ['x','y','w','d'])$('n'+k).onchange=e=>update({[k]:e.target.valueAsNumber})
 $('furniture').onchange=e=>{id=e.target.value;note();paint()}
 for(const b of dlg.querySelectorAll('[data-storey]'))b.onclick=()=>{floor=+b.dataset.storey;id=floor?'blk_089':'blk_066';note();paint()}
 for(const b of dlg.querySelectorAll('[data-add]'))b.onclick=()=>{
 if(items().filter(q=>q.extra!=null).length>=30)return note('每层最多增加 30 个小件')
 const o=ornament(+b.dataset.add,'prop_'+Date.now()),all=items(),t=pick()
 const first=t.surface?t:all.find(q=>q.id===t.on)
 for(const base of new Set([first,...all.filter(q=>q.surface)])){
 if(!base)continue
 for(const [x,y] of base.mask){
 Object.assign(o,{x:x+base.x,y:y+base.y,on:base.id,lift:base.height})
 if(all.some(q=>q!==base&&overlaps(o,q)))continue
 current().objects.push(o);id=o.id;paint();note();return
 }
 }
 note('台面已满，请先腾出一格')
 }
 $('removeProp').onclick=()=>{if(pick().extra==null)return;current().objects=current().objects.filter(q=>q.id!==id);id=items()[0].id;paint();note()}
 $('defaults').onclick=()=>{m=clone(preset);id=floor?'blk_089':'blk_066';paint();note()}
 $('cancelEdit').onclick=()=>dlg.close()
 $('applyEdit').onclick=()=>{dlg.close();apply(m)}
 $('savePlan').onclick=()=>{
 const a=document.createElement('a');a.download='庭院家庭房-家具布置.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(m)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 $('loadPlan').onclick=()=>$('readPlan').click()
 $('readPlan').onchange=async e=>{
 try{const file=e.target.files[0];if(!file)return
 if(file.size>3000000)throw Error('文件过大')
 m=load(JSON.parse(await file.text()));id=floor?'blk_089':'blk_066';note();paint()
 }catch(err){note('读取失败，'+err.message)}finally{e.target.value=''}
 }
 dlg.showModal();paint();note()
}
