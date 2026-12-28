'use strict'
;(()=>{
 const storage='moving.leaderboard.1.5.1'
 let persisted=true,records=[],local=false,current=null,recent=null
 const clean=t=>String(t||'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,40)
 const numeric=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b
 const validRow=r=>r&&typeof r.name==='string'&&typeof r.id==='string'&&numeric(r.seed,0,4294967295)&&numeric(r.seconds,1,300)&&Array.isArray(r.values)&&r.values.length===4&&r.values.every(x=>x===null||numeric(x,0,1e8))
 function restore(){
   try{
     const data=JSON.parse(localStorage.getItem(storage)||'[]')
     if(!Array.isArray(data)||!data.every(validRow))throw Error()
     records=data
     recent=records.slice().sort((a,b)=>b.time-a.time)[0]
     $('nickname').value=localStorage.getItem(storage+'.team')||''
   }catch{persisted=false}
 }
 restore()
 const format=(n,fixed=false)=>n===null?'—':n.toLocaleString('zh-CN',{minimumFractionDigits:fixed?1:0,maximumFractionDigits:1})
 function ai(id){
   const index=Number(id)
   if(numeric(index,1,8))return {id:'ai-'+index,name:names[index-1],type:'内置 AI',avatar:index}
   return {id:'starter',name:'新手示例',type:'示例程序'}
 }
 async function strategy(key,source,name){
   if(key!=='custom')return ai(key)
   const bytes=new TextEncoder().encode(source)
   const h=await crypto.subtle.digest('SHA-256',bytes)
   const code=Array.from(new Uint8Array(h).slice(0,6),v=>v.toString(16).padStart(2,'0')).join('')
   return {id:'custom-'+code,name:clean(name)||'我的 AI',type:'自定义 AI · '+code.slice(0,5)}
 }
 function begin(seats){
   const nick=clean($('nickname').value)
   try{localStorage.setItem(storage+'.team',nick)}catch{persisted=false}
   const lineup=seats.map(n=>n===0?'真人':ai(n).name).join(' + ')
   const type=seats.every(n=>!n)?'双真人':seats.every(Boolean)?'AI 组队':'人机组队'
   current={id:'live-'+seats.join('-')+'-'+nick,name:nick||lineup,type:nick?type+' · '+lineup:type,avatar:seats.find(x=>x>0&&x<=8)}
 }
 function finish(data){
   if(!current||data.seconds!==300||!numeric(data.ticks,1,18000))return
   save(current,data)
 }
 function save(player,{level,seed,seconds,score}){
   if(!numeric(level,1,4)||!numeric(seed,0,4294967295)||!numeric(seconds,1,300)||!numeric(score,0,1e8))return false
   let row=records.find(r=>r.id===player.id&&r.seed===seed&&r.seconds===seconds)
   if(!row){
     row={...player,seed,seconds,values:[null,null,null,null]}
     records.push(row)
   }
   row.name=clean(player.name);row.time=Date.now()
   if(row.values[level-1]===null||score>row.values[level-1])row.values[level-1]=score
   recent=row
   if(persisted)try{localStorage.setItem(storage,JSON.stringify(records))}catch{persisted=false}
   local=true;selectRecent()
   return true
 }
 function integers(key,values,preferred,show){
   const el=$(key),opts=[...new Set(values)]
   el.replaceChildren(...opts.map(v=>new Option(show(v),v)))
   el.value=String(opts.includes(preferred)?preferred:opts[0])
 }
 function selectRecent(){
   const seed=recent?.seed??(valid($('seed').value)?Number($('seed').value):2026)
   integers('boardSeed',[seed,...records.map(r=>r.seed)],seed,x=>'#'+x)
   times(recent?.seconds||300)
 }
 function times(preferred){
   const all=records.filter(r=>r.seed===+$('boardSeed').value).map(r=>r.seconds)
   integers('boardTime',[...new Set([...all,300,30])],preferred||all[0]||300,x=>x===300?'5 分钟全程':x+' 秒短测')
 }
 function official(){
   const round=+$('eventRound').value
   return window.eventScores.map(r=>({id:r.id,name:names[r.id-1],type:r.name,avatar:r.id,
     values:round?r.rounds[round-1]:[0,1,2,3].map(i=>r.rounds.reduce((s,a)=>s+a[i],0)/10)}))
 }
 const el=(tag,txt,cls)=>{const v=document.createElement(tag);if(txt!==undefined)v.textContent=txt;if(cls)v.className=cls;return v}
 const total=r=>r.values.includes(null)?null:Math.round(r.values.reduce((x,y)=>x+y,0)*10)/10
 function draw(){
   if(!$('boardSeed').options.length)selectRecent()
   const seed=+$('boardSeed').value,seconds=+$('boardTime').value,sort=+$('sortScore').value,avg=!local&&!+$('eventRound').value
   const rows=local?records.filter(r=>r.seed===seed&&r.seconds===seconds):official()
   const score=r=>sort===4?total(r):r.values[sort]
   rows.sort((a,b)=>((score(b)??-1)-(score(a)??-1))||b.values.filter(n=>n!==null).length-a.values.filter(n=>n!==null).length)
   active($('myBoard'),local);active($('publicBoard'),!local)
   $('matchFilter').hidden=local
   for(const id of ['seedFilter','timeFilter','addScores'])$(id).hidden=!local
   $('boardNote').textContent=local?'同一种子、同一时长，每关保留最高分。四关齐全才排总分，也可按单关排名。':avg?'每关显示十轮平均收入，总分为十轮四关合计的平均值。':'展示该轮八份正式程序的四关实得收入和合计。'
   $('boardDetail').textContent=local?(persisted?'保存在当前浏览器和本地页面中。':'存储不可用，本次成绩只在当前页面保留。')+'未完成显示「—」，零分照常记录。导入的文件仅供本地参考。': '第八轮 DeepSeek 使用同条件复测结果。真人、组队和自定义程序请切换到「本机练习」。'
   const list=$('rankRows');list.replaceChildren()
   $('boardEmpty').hidden=!!rows.length;$('scores').hidden=!rows.length
   const highs=[0,1,2,3].map(i=>Math.max(...rows.map(r=>r.values[i]??-1)))
   let rank=0,last=null
   rows.forEach((r,i)=>{
     const tr=el('tr'),v=score(r)
     if(last!==v){last=v;rank=i+1}
     const first=el('td')
     first.append(el('b',v===null?'—':rank,v!==null&&rank<=3?'medal m'+rank:''))
     const who=el('td'),person=el('div',undefined,'rankPerson')
     if(numeric(r.avatar,1,8)){const img=new Image();img.alt='';img.src=portrait(r.avatar);person.append(img)}
     else person.append(el('span',r.type?.includes('真人')?'人':'AI','rankGlyph'))
     const info=el('div');info.append(el('b',r.name),el('small',r.type));person.append(info);who.append(person)
     tr.append(first,who)
     r.values.forEach((x,j)=>tr.append(el('td',format(x,avg),x!==null&&x===highs[j]?'high':'')))
     const t=total(r),sum=el('td',format(t,avg),'sum')
     if(t===null)sum.append(el('small',r.values.filter(x=>x!==null).length+' / 4 关'))
     tr.append(sum)
     if(local&&r===recent)tr.classList.add('newScore')
     list.append(tr)
   })
 }
 function openLocal(){local=true;selectRecent();setMode('board')}
 for(let i=1;i<=10;i++)$('eventRound').add(new Option('第 '+i+' 轮',i))
 $('boardSeed').onchange=()=>{times();draw()}
 $('sortScore').onchange=$('boardTime').onchange=$('eventRound').onchange=draw
 $('publicBoard').onclick=()=>{local=false;$('boardFeedback').textContent='';draw()}
 $('myBoard').onclick=openLocal
 $('resultBoard').onclick=()=>{$('progress').close();openLocal()}
 $('toHuman').onclick=()=>setMode('human')
 $('toAI').onclick=()=>setMode('ai')
 $('addScores').onclick=()=>$('scoreFiles').click()
 $('scoreFiles').onchange=async e=>{
   const files=[...e.target.files];e.target.value=''
   let n=0
   for(const file of files)try{
     if(file.size>12000000)continue
     const txt=await file.text(),r=JSON.parse(txt)
     parse(txt)
     const seconds=r.seconds??(r.ticks%60===0?r.ticks/60:null)
     if(!numeric(seconds,1,300)||r.ticks>seconds*60)continue
     const bot=String(r.bot)
     const custom=!(/^(0?[1-8]|starter)$/.test(bot))
     const name=custom?clean(r.player):ai(bot).name
     if(!name)continue
     const player={name,type:'文件导入',id:'import-'+(custom?clean(r.entry||name):ai(bot).id)}
     if(save(player,{...r,seconds}))n++
   }catch{}
   $('boardFeedback').textContent='已读取 '+n+' / '+files.length+' 份成绩。请选择由本项目生成的 .moving.json 文件。'
   draw()
 }
 window.board={begin,finish,save,strategy,draw,openLocal}
})()
