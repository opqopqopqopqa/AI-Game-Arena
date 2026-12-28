// Read only action data from the local launcher. Never evaluate a bot in a web page.
export const replaying=window!==parent&&new URLSearchParams(location.search).get('replay')==='1'
export function makePlayer({getArena,reset,hud}){
 const send=(type,extra={})=>parent.postMessage({type,...extra},'*')
 const style=document.createElement('style')
 style.textContent='.foot,.left .card:has(#stages),#freezeTest,#retryTest,#showPool,#stages,#demo,#design,#strikeDemo,#springDemo,#bedDemo,#variant,#tour,#prompt,#tip{display:none!important}'
 document.head.append(style)
 let frames=[],pos=0,playing=false,speed=1,goal=null,last=0,carry=0
 const playBtn=document.getElementById('miniToggle')
 playBtn.hidden=false
 document.getElementById('miniCaption').textContent='回放剩余'
 function report(){
   const left=Math.ceil((frames.length-pos)/60)
   document.getElementById('miniTime').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
   const clock=document.getElementById('timeLeft')
   clock.textContent=document.getElementById('miniTime').textContent
   clock.classList.toggle('urgent',left<=10)
   document.getElementById('miniValue').textContent=getArena().score.toLocaleString()
   playBtn.textContent=goal!==null?'定位中':playing?'暂停':pos===frames.length?'重播':'播放'
   playBtn.disabled=goal!==null
   send('position',{pos,playing,score:getArena().score,seeking:goal!==null})
 }
 function toggle(){
   if(!frames.length||goal!==null)return
   if(pos>=frames.length){reset();pos=0}
   playing=!playing;last=0;report()
 }
 function seek(to){
   playing=false;last=carry=0
   goal=Math.max(0,Math.min(frames.length,Math.round(to)))
   if(goal<pos){reset();pos=0}
   report()
 }
 function tick(){
   const g=getArena(),pair=frames[pos]
   for(let i=0;i<2;i++)if(pair[i].use)g.toggle(i,pair[i].lock)
   for(let i=0;i<2;i++)if(pos&&frames[pos-1][i].charge&&!pair[i].charge)g.toss(i,pair[i])
   g.step(pair);pos++
 }
 function frame(t){
   if(goal!==null){
     const until=performance.now()+32
     while(pos<goal&&performance.now()<until)tick()
     if(pos>=goal)goal=null
     hud();report()
   }else if(playing){
     carry+=Math.min(.25,last?(t-last)/1000:0)*60*speed
     while(carry>=1&&pos<frames.length){tick();carry--}
     if(pos>=frames.length)playing=false
     hud();report()
   }
   last=t
 }
 window.addEventListener('message',e=>{
   if(e.source!==parent||!e.data)return
   const {type,value}=e.data
   if(type==='load'&&!frames.length&&Array.isArray(value)&&value.length>0&&value.length<=18000){
      frames=value;hud();report()
   }
   if(type==='toggle')toggle()
   if(type==='speed'&&[.25,.5,1,2,4].includes(value))speed=value
   if(type==='seek'&&Number.isInteger(value))seek(value)
 })
 send('ready')
 return {frame,toggle}
}
