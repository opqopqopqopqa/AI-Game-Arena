import {capacityKg,normalKg,gloveKg} from './balance.js'
import {manifest,readManifest} from './pools.js'
export function readSeed(){
 const raw=new URL(location.href).searchParams.get('seed')
 return /^\d{1,10}$/.test(raw)&&+raw<=4294967295?+raw:2026
}
import {catalogView} from './catalog-view.js'
export function poolPanel(keys,furnish){
 const button=document.createElement('button'),dlg=document.createElement('dialog')
 button.id='showPool';dlg.id='pool'
 const stages=document.querySelector('#stages')||document.querySelector('[data-stage]')?.parentElement
 if(stages)stages.before(button)
 else document.querySelector('.actions').prepend(button)
 document.body.append(dlg)
 dlg.innerHTML=`<style>
 #showPool{display:flex;justify-content:space-between;gap:4px;align-items:center;width:100%;padding:8px;margin-bottom:7px;font-size:12px;background:#b9f2cf;color:#123f40}
 #showPool b{font-size:13px;font-variant-numeric:tabular-nums}
 #pool{width:min(900px,94vw);padding:22px;max-height:92vh;overflow:auto}
 #pool[open]{display:flex;flex-direction:column;gap:12px}
 #pool header,#pool form{position:static;display:flex;align-items:center;justify-content:space-between;gap:8px;height:auto;padding:0;background:none;box-shadow:none;color:#153f3e;flex-wrap:wrap}
 #pool header{pointer-events:auto}
 #pool h2{font-size:21px}
 #pool form{justify-content:start}
 #pool button,#pool input{font-weight:700;font-family:inherit;font-size:13px;border-radius:9px;padding:9px 13px}
 #pool input{color:#174844;background:white;border:1px solid #94b7ae;width:138px;font-weight:700}
 #pool button:focus-visible{outline:2px solid #439790}
 #pool .poolNote{font-size:12px;color:#557571;line-height:1.6}
 #pool .poolNote[data-ice=yes]::after{content:' 冰场货物已再降 30%，动物原价。';color:#995028;font-weight:bold}
 #poolList{overflow:auto;min-height:130px;border-radius:11px;background:#fffdf5;scrollbar-width:thin}
 #poolList h4{position:sticky;top:0;z-index:1;background:#e1f1e6;color:#195956;font-size:13px;margin:0;padding:8px 12px}
 #poolList section{display:grid;grid-template-columns:repeat(var(--cols,4),1fr);border-bottom:1px solid #e0e6d7;padding:6px;gap:5px}
 #poolList article{padding:8px 9px;border-radius:8px;line-height:1.5;font-size:13px;min-width:0}
 #poolList article span{font-size:12px;display:block;font-variant-numeric:tabular-nums}
 #poolList article small{font-size:11px;color:#517371}
 #poolList article em{color:#bb4927;font-weight:bold;font-style:normal}
 #poolList article.hit{background:#ffebac;box-shadow:inset 0 0 0 1px #ebc060}
 @media(max-width:690px){#poolList section{grid-template-columns:repeat(2,1fr)}}
 </style>
 <header><h2>本局物品池</h2><button id="importCargo" title="按种子和关卡重新生成，四关合并货单读取当前关">导入货单</button><input hidden type="file" id="manifestFile" accept=".json"><button id="exportCargo">导出本关货单</button><button id="poolClose">关闭　×</button></header>
 <form><label>比赛种子　<input id="seed" type="text" required maxlength="10" inputmode="numeric" pattern="[0-9]{1,10}"></label>
 <button id="applySeed" class="primary">应用并重开</button><button type="button" id="randomSeed">随机换一批</button><button type="button" id="originalSeed">原版布局</button></form>
 <div class="poolNote">四关共用一个种子（0 为原版布局）。同版本、同种子生成相同货单，按 R 原样重开。<br>点击图片可放大旋转，金色为本局入选。价格已按重量折算，博物馆 8 件大型异形展品已额外加价 50%。普通承重 ${normalKg} kg，大力手套 ${gloveKg} kg，单人戴手套时双人合抬上限 ${capacityKg.teamOneGlove} kg。换种子会重新开始本关。</div>
 <div id="poolList"></div>`
 const $=s=>dlg.querySelector(s),input=$('#seed')
 const photos=catalogView(dlg,furnish)
 let current
 const apply=(seed,stage)=>{
  const u=new URL(location.href)
  if(stage)u.hash='0'+stage
  u.searchParams.set('seed',seed)
  if(u.href===location.href)location.reload()
  else location.assign(u.href)
 }
 $('form').onsubmit=e=>{e.preventDefault();if(+input.value>4294967295){input.setCustomValidity('请输入 0 到 4294967295 的整数');input.reportValidity();return}apply(+input.value)}
 input.oninput=()=>input.setCustomValidity('')
 $('#originalSeed').onclick=()=>apply(0)
 $('#randomSeed').onclick=()=>{let v;do{v=1+Math.floor(Math.random()*999999999)}while(v===readSeed());apply(v)}
 $('#poolClose').onclick=()=>dlg.close()
 const file=$('#manifestFile')
 $('#importCargo').onclick=()=>file.click()
 file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  file.value=''
  try{
   if(f.size>5000000)throw Error('文件过大')
   const m=readManifest(JSON.parse((await f.text()).replace(/^\uFEFF/,'')),current.pool.stage)
   dlg.close();apply(m.seed,m.stage)
  }catch(e){alert('无法导入货单。'+e.message)}
 }
 $('#exportCargo').onclick=()=>{
  const data=manifest(current)
  const a=document.createElement('a')
  a.download='货单-'+data.version+'-0'+data.stage+'-种子'+data.seed+'.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 button.onclick=()=>{
  keys.clear()
  const {pool,total}=current
  if(!pool){
   if(confirm('当前为练习或自定义场地。返回正式赛会重开本关，未导出的改动会丢失。继续吗？')){
    if(location.hash.endsWith('s'))location.hash=location.hash.slice(0,-1)
    else if(location.hash==='#duo')location.hash='03'
    else location.reload()
   }
   return
  }
  input.value=pool.seed;input.setCustomValidity('')
  $('h2').textContent='种子 '+pool.seed+'　·　货物 '+pool.rows.length+' 件　·　动物 '+current.wildlife.length+' 只　·　满分 '+total.toLocaleString()
  dlg.querySelector('.poolNote').dataset.ice=pool.stage===4?'yes':'no'
  let room='',html=''
  html+='<h4>室外动物　·　可选加分　¥'+current.animalTotal.toLocaleString()+'　·　抓进车厢再放手，每只计一次</h4><section data-animals style="--cols:'+current.wildlife.length+'">'
  for(const a of current.wildlife){
   const hint=a.kg>capacityKg.teamOneGlove?'只能牵走':a.kg>gloveKg?'单人牵走，双人可抬':a.kg>normalKg?'戴手套可抱，双人可抬':a.kind==='ram'?'注意冲撞':'单人可抱'
   html+='<article><b>'+a.name+'</b><span>'+a.kg+' kg　<strong style="color:#116354">¥'+a.value+'</strong></span><small>'+hint+'</small></article>'
  }
  html+='</section>'
  for(const r of pool.rows){
   if(room!==r.room){room=r.room;html+='<h4>'+r.floor+'F　'+room.replace(/^\dF/,'')+' </h4>'}
   html+='<section style="--cols:'+Math.max(4,r.options.length)+'" data-slot="'+r.id+'">'
   for(const [i,c] of r.options.entries()){
    const hint=c.kg>capacityKg.teamOneGlove?'只能拖动':c.kg>capacityKg.team?'合抬需手套':c.kg>gloveKg?'双人可抬':c.kg>normalKg?'手套或合抬':c.kg>normalKg*.6?'单人负重':'单人轻松'
    html+='<article class="'+(r.pick===i?'hit':'')+'"><b>'+c.name+'</b><span>'+c.kg+' kg　¥'+c.value+(c.fragile?'　<em>易碎</em>':'')+'</span><small>'+c.w/4+'×'+c.d/4+' m　'+(r.options.length===1?'固定出场':hint)+'</small></article>'
   }
   html+='</section>'
  }
  $('#poolList').innerHTML=html
  dlg.showModal();$('#poolList').scrollTop=0;photos(current)
 }
 return {dlg,update(m){
  current=m
  button.innerHTML=m.pool?'<span>物品池 ›</span><b>种子 '+m.pool.seed+'</b>':'返回正式赛物品池 ›'
 }}
}
