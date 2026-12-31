'use strict'
;(()=>{
 let bot=1,own=false,local=null,busy=false,abort=null,asset=null
 const err=t=>$('aiError').textContent=t
 const title=()=>own?'我的 AI':bot==='starter'?'新手示例':names[bot-1]
 const refresh=window.refreshPractice=()=>{
   $('runAI').disabled=busy||!valid($('seed').value)||(own&&!local)
   $('runAI').textContent=own&&!local?'请先选择程序':'开始模拟　·　'+title()+'　→'
   $('roster').querySelectorAll('button').forEach((b,i)=>active(b,i+1===bot))
   active($('demo'),bot==='starter')
   $('builtin').hidden=own;$('custom').hidden=!own
   active($('own'),own);active($('built'),!own)
 }
 names.forEach((n,i)=>{
   const b=document.createElement('button'),img=new Image()
   img.src=portrait(i+1);img.alt='';b.append(img,document.createTextNode(n))
   b.onclick=()=>{bot=i+1;err('');refresh()}
   $('roster').append(b)
 })
 $('tryAI').onclick=()=>setMode('ai')
 $('demo').onclick=()=>{bot='starter';err('');refresh()}
 $('own').onclick=()=>{own=true;err('');refresh()}
 $('built').onclick=()=>{own=false;err('');refresh()}
 $('choose').onclick=()=>$('sourcefile').click()
 $('sourcefile').onchange=e=>{
   const f=e.target.files[0]
   if(!f)return
   e.target.value='';local=null;err('')
   if(!/\.cjs$/i.test(f.name)||!f.size||f.size>2*1024*1024)err('请选择 2 MiB 以内、内容非空的 .cjs 程序。回放文件请到「打开回放」中选择。')
   else local=f
   $('filename').textContent=local?local.name:'还没选文件'
   refresh()
 }
 function resources(){
   if(window.movingLab)return Promise.resolve(window.movingLab)
   if(!asset)asset=new Promise((resolve,reject)=>{
     const s=document.createElement('script')
     s.src='viewer/practice.bundle.js'
     s.onload=()=>window.movingLab?resolve(window.movingLab):reject(Error('程序包不完整，请重新解压完整目录。'))
     s.onerror=()=>{asset=null;reject(Error('找不到模拟器，请完整解压游戏后再打开 index.html。'))}
     document.head.append(s)
   })
   return asset
 }
 // Unsaved code runs in a disposable worker inside a separate, opaque-origin frame.
 // Only data packets are passed back. This is for trusted personal programs.
 function simulate(script,opts,onTick){
   return new Promise((resolve,reject)=>{
     const frame=document.createElement('iframe')
     frame.hidden=true
     frame.setAttribute('sandbox','allow-scripts')
     frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'none'"><script>
       const send=x=>parent.postMessage(x,'*')
       let proc
       onmessage=e=>{
         if(e.source!==parent)return
         if(e.data.stop){proc?.terminate();return}
         if(proc)return
         try{
           const u=URL.createObjectURL(new Blob([e.data.script],{type:'text/javascript'}))
           proc=new Worker(u)
           proc.onerror=ev=>{ev.preventDefault();send({kind:'error',text:ev.message||'无法加载这个程序，请检查语法。'})}
           proc.onmessage=ev=>send(ev.data)
           proc.postMessage(e.data.opts)
         }catch(e){send({kind:'error',text:e.message})}
       }
       send({kind:'ready'})
     <\/script>`
     let timer,ended=false
     function finish(reason,pack){
       if(ended)return
       ended=true;clearTimeout(timer);window.removeEventListener('message',receive)
       frame.contentWindow?.postMessage({stop:true},'*')
       frame.remove();abort=null
       if(reason)reject(Error(reason));else resolve(pack)
     }
     const watch=()=>{
       clearTimeout(timer)
       timer=setTimeout(()=>finish('长时间没有进展，请检查程序是否陷入循环，或换用新手示例。'),25000)
     }
     function receive(e){
       if(e.source!==frame.contentWindow||!e.data)return
       const d=e.data
       if(d.kind==='ready')frame.contentWindow.postMessage({script,opts},'*')
       if(d.kind==='error')finish(String(d.text).slice(0,300))
       if(d.kind==='update'){watch();onTick(d)}
       if(d.kind==='done'){
         try{
           const r=d.pack
           if(!r||typeof r.csv!=='string'||r.csv.length>12000000||r.level!==opts.level||r.seed!==opts.seed||r.ticks>opts.seconds*60)throw Error('无效的练习结果')
           const safe={format:'moving-1',version:'1.5.1',level:opts.level,seed:opts.seed,bot:opts.bot,ticks:r.ticks,score:r.score,csv:r.csv}
           parse(JSON.stringify(safe))
           finish(null,safe)
         }catch(ex){finish(ex.message)}
       }
     }
     abort=()=>finish('已停止模拟。')
     window.addEventListener('message',receive);watch()
     document.body.append(frame)
   })
 }
 function resultRow(pack){
   const row=document.createElement('div'),heading=document.createElement('strong'),play=document.createElement('button'),save=document.createElement('button')
   heading.textContent=levels[pack.level-1]+'　'+pack.score.toLocaleString()+' 分'
   play.textContent='看回放';save.textContent='保存回放'
   play.className='watch';play.disabled=busy
   const text=JSON.stringify(pack)
   play.onclick=()=>{$('progress').close();playRecord(text,true)}
   save.onclick=()=>{
     const a=document.createElement('a')
     a.download='AI-'+pack.bot+'-L'+pack.level+'-'+pack.seed+'.moving.json'
     a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
     a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   }
   row.append(heading,play,save);$('games').append(row)
 }
 let stopped=false
 $('progress').oncancel=e=>{if(busy){e.preventDefault();$('cancel').click()}}
 $('cancel').onclick=()=>{
    if(busy){stopped=true;abort?.()}
    else $('progress').close()
 }
 $('showResults').onclick=()=>$('progress').showModal()
 $('runAI').onclick=async()=>{
   if(busy||!valid($('seed').value)||(own&&!local))return
   $('resultBoard').hidden=true
   busy=true;stopped=false;err('');refresh()
   const seed=Number($('seed').value),seconds=+$('duration').value,list=all?[1,2,3,4]:[level],who=title(),key=own?'custom':String(bot)
   const info=who+' · 种子 '+seed+' · 每关 '+seconds+' 秒'
   $('lastRun').hidden=true;$('games').replaceChildren()
   $('meter').value=0;$('meter').hidden=false;$('keep').hidden=true
   $('task').textContent=info;$('status').textContent='正在载入本地模拟器…'
   $('cancel').textContent='停止模拟';$('progress').showModal()
   try{
     const bundle=await resources()
     const source=own?await local.text():bundle.contestants[key]
     const identity=await window.board.strategy(key,source,own?($('botname').value.trim()||local.name.replace(/\.cjs$/i,'')):who)
     const script=bundle.framework+'\nfunction loadStrategy(module,exports){\n'+source.replace(/^\uFEFF/,'').replace(/^#![^\n]*/,'')+'\n}\n'
     let total=0
     for(const [idx,map] of list.entries()){
       if(stopped)throw Error('已停止模拟。')
       $('status').textContent='准备中　'+levels[map-1]
       const pack=await simulate(script,{level:map,seed,seconds,bot:key},d=>{
         $('meter').value=(idx+d.tick/(seconds*60))/list.length
         $('status').textContent=levels[map-1]+'　已模拟 '+Math.floor(d.tick/60)+' / '+seconds+' 秒　收入 '+d.score+' 分'
       })
       pack.seconds=seconds;pack.player=identity.name;pack.entry=identity.id
       window.board.save(identity,pack)
       resultRow(pack);total+=pack.score
     }
     $('meter').value=1
     $('status').textContent=(seconds===300?'模拟完成':'试跑完成')+(list.length===4&&seconds===300?'　四关合计 '+total.toLocaleString()+' 分':'')+'。成绩已记入本机练习榜。'
   }catch(e){
      $('meter').hidden=true
      $('status').textContent=stopped?'已停止模拟。已完成的关卡仍可观看。':'模拟未完成。'+e.message
   }finally{
      busy=false
      $('games').querySelectorAll('.watch').forEach(b=>b.disabled=false)
      $('cancel').textContent='返回大厅'
      const hasGames=!!$('games').children.length
      $('resultBoard').hidden=!hasGames
      $('summary').textContent='上次模拟　'+info
      $('keep').hidden=$('lastRun').hidden=!hasGames
      refresh()
   }
 }
 refresh()
})()

;(()=>{
 const dialog=$('botTask'), command=$('taskPrompt'), notice=$('taskNotice'), seat=$('taskSeat')
 function selectSeat(){
   command.value='node competition/create-room.cjs '+seat.value
   $('promptLink').href='competition/prompts/'+seat.value+'.txt'
   notice.textContent=''
 }
 seat.onchange=selectSeat
 $('showTask').onclick=()=>{selectSeat();dialog.showModal()}
 $('closeTask').onclick=()=>dialog.close()
 $('copyTask').onclick=async()=>{
   const value=command.value
   try{
     await navigator.clipboard.writeText(value)
     if(value===command.value)notice.textContent='已复制 '+seat.value+' 号建场命令。请由主办方在 moving 目录运行。'
   }catch{
     if(value!==command.value)return
     command.focus();command.select()
     notice.textContent='已选中建场命令，请按 Ctrl+C 复制。'
   }
 }
})()
