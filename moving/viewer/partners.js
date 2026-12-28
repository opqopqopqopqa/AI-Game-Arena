// Live handoff. Fields ai1/ai2 select a built-in program, never a path or arbitrary source.
const params=new URLSearchParams(location.search)
const names=['真人','Astra','Sol','DeepSeek','Kimi','Opus','Neon','豆包','MiniMax','新手示例']
export const team=[1,2].map(i=>{
 const val=params.get('ai'+i)
 return params.get('replay')!=='1'&&/^[1-9]$/.test(val)?Number(val):0
})
export const mixed=team.some(Boolean),autoplay=team.every(Boolean)
export const tracked=team[0]&&!team[1]?1:0
const label=i=>'P'+(i+1)+' · '+names[team[i]]
const $=id=>document.getElementById(id)
export const hint=autoplay?'按空格开始，两名员工将按各自的策略行动':tracked?'你是二号　·　方向键开始　·　回车抓放':'你是一号　·　WASD 开始　·　空格抓放'
const playerKeys=[
 'KeyA KeyD KeyW KeyS KeyQ KeyE KeyJ ShiftLeft KeyK Space',
 'ArrowLeft ArrowRight ArrowUp ArrowDown Comma Period ShiftRight Slash KeyM Numpad0 Enter'
].map(s=>s.split(' '))
export function blocked(key){
 return mixed&&(key==='KeyF'||team.some((id,i)=>id&&playerKeys[i].includes(key)))
}
export function setupLabels(){
 if(!mixed)return
 const style=document.createElement('style')
 style.textContent='#design,#demo,#strikeDemo,#springDemo,#bedDemo,#variant{display:none!important}.people strong{white-space:normal}.pin{white-space:nowrap}'
 document.head.append(style)
 document.querySelectorAll('.people strong').forEach((n,i)=>{if(i<2)n.textContent=label(i)})
 if(tracked)document.querySelectorAll('[data-camera]').forEach(el=>{el.innerHTML=el.innerHTML.replace('P1','P2')})
 const info=autoplay?[['空格','开始'],['C','全景'],['V','货单']]:
   tracked?[['方向键','移动'],['回车','抓放'],[', .','转向'],['/','锁向'],['M','跳跃'],['右 Shift','投掷']]:
   [['WASD','移动'],['空格','抓放'],['Q E','转向'],['左 Shift','锁向'],['K','跳跃'],['J','投掷']]
 document.querySelector('.foot').innerHTML=info.concat([['P','暂停'],['R','重开']]).map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join('')
}
export const pinName=i=>mixed?'P'+(i+1)+(team[i]?' · AI':' · 真人'):'P'+(i+1)
let shared
function loadPrograms(){
 if(!shared)shared=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='viewer/partners.bundle.js'
   script.onload=()=>resolve(window.movingPartners)
   script.onerror=()=>{shared=null;reject(Error('请完整解压游戏，未找到 AI 搭档文件。'))}
   document.head.append(script)
 })
 return shared
}
function observe(g){
 let phase=null,who=null,events=[],tick=0,score=0
 const id=i=>i===0?'P1':i===1?'P2':null
 const record=(type,playerId,objectId,pt,reason=null,details={})=>{
   const position=pt?{x:pt.x,y:pt.y,z:pt.z}:null
   events.push({type,tick,playerId,objectId,position,reason,scoreDelta:g.score-score,...details});score=g.score
 }
 const notify=g.notify,release=g.release
 g.notify=function(k,o,extra){
  if(tick&&k!=='drop'){
   if(k==='grab'){
    const p=o.grips.at(-1).p
    record('grab',id(p.i),o.kind,p.b.translation(),phase??'unknown')
   }else{
    const actor=g.ps.includes(o)
    const object=actor?null:k==='glass'?o.id:k==='junk'?'junk-'+o.id:o?.kind??null
    const role=id(actor?o.i:g.ps.includes(extra)?extra.i:extra?.player??who)
    const pos=extra?.point??o?.b?.translation()??(o?.x!=null&&o?.z!=null?o:null)??(role?g.ps[Number(role[1])-1].b.translation():null)
    if(['slip','fall','broken'].includes(k)){
     const last=events.findLast(e=>e.type==='release'&&e.reason==='unknown'&&(!role||e.playerId===role)&&(!object||e.objectId===object))
     if(last)last.reason=k
    }
    record(k,role,object,pos,extra?.reason??null,extra?.cost!=null?{lossDelta:extra.cost}:{})
   }
  }
  return notify.call(this,k,o,extra)
 }
 g.release=function(p,...args){
   const before=p.grip,r=release.call(this,p,...args)
   if(tick&&before&&p.grip!==before)record('release',id(p.i),before.o.kind,p.b.translation(),phase??(p.downTicks?'fall':'unknown'))
   return r
 }
 let previous=[]
 return {
  step(pair){
   events=[];tick++;phase='use'
   for(who=0;who<2;who++)if(pair[who].use)g.toggle(who,pair[who].lock)
   phase='throw'
   for(who=0;who<2;who++)if(previous[who]?.charge&&!pair[who].charge)g.toss(who,pair[who])
   phase=null;who=null
   g.step(pair);previous=pair
  },
  state(){
   const s=g.getGameState()
   for(const b of s.events)record(b.type,b.playerId,b.blockerIds.length===1?b.blockerIds[0]:null,b.center,b.reason,{blockerIds:b.blockerIds,startTick:b.startTick,durationSec:b.durationSec,endedBy:b.endedBy})
   return {...s,gameEvents:events}
  }
 }
}
// Exactly one response per simulated tick. A slow strategy slows game time rather than skipping input.
export function partnerSession(arena,{read,active,after,fail}){
 const observer=observe(arena)
 let worker=null,closed=false,ready=false,awaiting=false,moves=null,alarm=0,due=0,frame=0,tick=0
 const taps=[false,false]
 function clear(){taps.fill(false);due=0}
 function close(){closed=true;clearTimeout(alarm);cancelAnimationFrame(frame);worker?.terminate()}
 function stop(message){if(!closed){close();fail(message)}}
 function guard(){clearTimeout(alarm);alarm=setTimeout(()=>stop('AI 长时间没有响应，请重开或更换搭档。'),20000)}
 function request(){
   awaiting=true;guard()
   worker.postMessage({state:observer.state()})
 }
 function pump(){
   if(closed||!ready||!active()){due=0;return}
   const now=performance.now()
   if(!due)due=now
   if(!moves){if(!awaiting)request();return}
   if(now+0.25<due)return
   const inputs=moves.map((ai,i)=>ai||{...read(i),use:taps[i]})
   taps.fill(false);moves=null
   observer.step(inputs);tick++
   due=Math.max(due+1000/60,now-65)
   after()
   if(active()&&!closed)request()
 }
 function safePump(){try{pump()}catch(e){stop(e.message)}}
 function animate(){safePump();if(!closed)frame=requestAnimationFrame(animate)}
 async function boot(){
   guard()
   const bundle=await loadPrograms()
   if(closed)return
   const entries=[...new Set(team.filter(Boolean))].map(id=>{
    const src=bundle.contestants[id===9?'starter':id]
    if(!src)throw Error('选手程序不存在')
    return id+':function(module,exports){\n'+src.replace(/^\uFEFF/,'').replace(/^#![^\n]*/,'')+'\n}'
   })
   const source="'use strict';const programs={"+entries.join(',')+'};\n'+bundle.runner
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
   worker.onerror=e=>{e.preventDefault();stop(e.message||'无法启动 AI 搭档')}
   worker.onmessage=({data})=>{
    if(closed)return
    clearTimeout(alarm)
    if(data.error){stop(data.error);return}
    if(data.ready){ready=true;animate();return}
    if(data.tick!==tick||!awaiting){stop('AI 响应步号不一致，请重开。');return}
    awaiting=false;moves=data.moves;safePump()
   }
   worker.postMessage({init:true,map:arena.getMapInfo(),team})
 }
 boot().catch(e=>stop(e.message))
 return {close,clear,tap:i=>{if(!team[i])taps[i]=true}}
}
