'use strict'
const $=id=>document.getElementById(id)
const names=['Astra','Sol','DeepSeek','Kimi','Opus','Neon','豆包','MiniMax']
const ids=['astra','sol','deepseek','kimi','opus','neon','doubao','minimax']
const portrait=i=>'assets/portraits/0'+i+'-'+ids[i-1]+'.png'
const levels=['庭院家庭房','奇形怪状博物馆','海滨螺旋灯塔','冰雪大世界']
let mode='human',level=1,all=false,rec=null,position=0,dragging=false
const valid=s=>/^\d{1,10}$/.test(s)&&Number(s)<=4294967295
const params=new URL(location.href).searchParams
if(valid(params.get('seed'))) $('seed').value=String(+params.get('seed'))
if(/^[1-4]$/.test(params.get('level')))level=+params.get('level')
$('mascots').innerHTML=[1,3,5,4,7].map(i=>'<img src="'+portrait(i)+'" alt="">').join('')
$('maps').innerHTML=levels.map((x,i)=>'<button data-level="'+(i+1)+'"><img src="assets/maps/'+(i+1)+'.jpg" alt=""><b><i>0'+(i+1)+'</i>'+x+'</b></button>').join('')
for(const k of ['p1','p2']){
 const el=$(k)
 names.forEach((n,i)=>el.add(new Option(n,String(i+1))))
 el.onchange=update
}
$('p2').value='2'
const isHuman=i=>$('h'+i).checked
const seatName=i=>isHuman(i)?'真人':(names[+$('p'+i).value-1]||'新手示例')
function teamInfo(){
 for(const i of [1,2]){
   const el=$('p'+i),h=isHuman(i)
   if(!h&&el.options.length===8)el.add(new Option('新手示例','9'))
   if(h&&el.options.length===9){
     if(el.value==='9')el.value=String(i)
     el.remove(8)
   }
   $('seat'+i).classList.toggle('robot',!h)
   $('who'+i).textContent=(i===1?'一号':'二号')+(h?' · 选外观':' · 选 AI')
   $('a'+i).src=portrait(+el.value===9?i:+el.value)
 }
 const both=isHuman(1)&&isHuman(2),auto=!isHuman(1)&&!isHuman(2)
 const robot=isHuman(1)?2:1
 $('start').textContent=auto?'观看两名 AI 同场　→':both?'开始搬家　→':'和 '+seatName(robot)+' 一起搬家　→'
 const manual=isHuman(1)?'你控制一号（WASD），':'你控制二号（方向键），'
 let tip=both?'想和 AI 组队？取消一名员工的「真人控制」，再选搭档。':auto?'两人各用所选 AI 的对应指令。进入关卡后按空格开始。':manual+seatName(robot)+' 控制'+(robot===1?'一号':'二号')+'。AI 自行决定是否合抬。'
 if(!isHuman(2)&&$('p2').value==='3')tip+=' DeepSeek 的二号通常原地待命。'
 $('pairInfo').textContent=tip
}
for(const i of [1,2])$('h'+i).onchange=update
function setMode(v){
 mode=v
 for(const k of ['ai','human','replay','board'])$(k).hidden=k!==mode
 $('settings').hidden=v==='replay'||v==='board'
 if(v==='board')window.board?.draw()
 $('all').hidden=$('aiGuide').hidden=v!=='ai'
 $('lastRun').hidden=v!=='ai'||!$('games').children.length
 document.querySelectorAll('[data-mode]').forEach(b=>active(b,b.dataset.mode===mode))
 update()
}
function active(b,on){b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}
function update(){
 const seed=$('seed').value,ok=valid(seed)
 $('range').textContent=ok?'整数范围 0 – 4294967295':'请输入 0 至 4294967295 之间的整数'
 $('range').className=ok?'':'bad'
 $('start').disabled=!ok
 document.querySelectorAll('[data-seed]').forEach(b=>active(b,ok&&+b.dataset.seed===+seed))
 const batch=all&&mode==='ai'
 document.querySelectorAll('[data-level]').forEach(b=>active(b,batch||+b.dataset.level===level))
 active($('all'),batch)
 teamInfo()
 if(window.refreshPractice)window.refreshPractice()
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode))
document.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{level=+b.dataset.level;all=false;update()})
document.querySelectorAll('[data-seed]').forEach(b=>b.onclick=()=>{$('seed').value=b.dataset.seed;update()})
$('duration').onchange=$('seed').oninput=update
$('roll').onclick=()=>{$('seed').value=String(1+Math.floor(Math.random()*4294967295));update()}
$('all').onclick=()=>{all=!all;update()}
$('about').onclick=()=>$('guide').showModal()
$('close').onclick=()=>$('guide').close()
function launch(i,seed,replay=false){
 $('lobby').hidden=true;$('arena').hidden=false;$('bar').hidden=false
 $('tools').hidden=!replay;$('keys').hidden=replay
 $('label').textContent=levels[i-1]+'　·　种子 '+seed
 const ai=Number(rec?.bot)
 const a=replay&&ai>=1&&ai<=8?ai:$('p1').value,b=replay&&ai>=1&&ai<=8?ai:$('p2').value
 const aiSeats=[1,2].map(j=>replay||isHuman(j)?0:Number($('p'+j).value))
 if(!replay)window.board?.begin( aiSeats )
 const mode=aiSeats.every(Boolean)?'空格开始':aiSeats[0]?'方向键移动':aiSeats[1]?'WASD 移动':'WASD / 方向键移动'
 $('keys').textContent='P1 '+seatName(1)+'　·　P2 '+seatName(2)+'　｜　'+mode+'　·　P 暂停'
 $('game').src='play.html?seed='+seed+'&p1='+a+'&p2='+b+'&ai1='+aiSeats[0]+'&ai2='+aiSeats[1]+'&replay='+(replay?1:0)+'#0'+i
 $('game').focus()
}
$('start').onclick=()=>{if(valid($('seed').value))launch(level,Number($('seed').value))}
$('back').onclick=()=>{
 $('bar').hidden=false;$('game').src='about:blank';$('arena').hidden=true;$('lobby').hidden=false;rec=null;position=0;dragging=false;update()
}
function replayControls(disabled){for(const k of ['toggle','next','prev','seek','speed'])$(k).disabled=disabled}
function transmit(type,value){$('game').contentWindow.postMessage({type,value},'*')}
function parse(t){
 const r=JSON.parse(t)
 if(r.format!=='moving-1'||r.version!=='1.5.1'||![1,2,3,4].includes(r.level)||!Number.isInteger(r.seed)||!valid(r.seed)||!Number.isInteger(r.ticks)||r.ticks<1||r.ticks>18000||!Number.isFinite(r.score)||typeof r.csv!=='string')throw Error('请选择 v1.5.1 生成的 .moving.json 文件')
 const lines=r.csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/),head=lines.shift()
 const cols='tick,p1_x,p1_z,p1_use,p1_lock,p1_jump,p1_charge,p2_x,p2_z,p2_use,p2_lock,p2_jump,p2_charge'
 if(![cols,cols+',p1_spin,p2_spin'].includes(head)||r.ticks!==lines.length)throw Error('步数或表头有误')
 const width=head.split(',').length
 const frames=lines.map((line,j)=>{
  const x=line.split(',')
  if(x.length!==width||x.some(v=>!v.length||!Number.isFinite(+v))||+x[0]!==j+1)throw Error('动作行不完整')
  const a=x.map(Number)
  return [1,7].map((k,i)=>{
   if(Math.hypot(a[k],a[k+1])>1+1e-12||a.slice(k+2,k+6).some(f=>f!==0&&f!==1)||![-1,0,1].includes(a[13+i]??0))throw Error('非法按键')
   return {x:a[k],z:a[k+1],use:!!a[k+2],lock:!!a[k+3],jump:!!a[k+4],charge:!!a[k+5],spin:a[13+i]??0}
  })
 })
 return {level:r.level,seed:r.seed,bot:typeof r.bot==='string'?r.bot:'',score:r.score,frames}
}
async function openFile(f){
 if(!f)return
 $('msg').textContent=''
 try{
  if(f.size>12000000)throw Error('文件过大，请选取单关回放。')
  playRecord(await f.text())
 }catch(e){$('msg').textContent='无法读取回放。'+e.message}
}
let autoWatch=false
function playRecord(raw,playNow=false){
  autoWatch=playNow
  rec=parse(raw);position=0;dragging=false;replayControls(true)
  $('seek').max=rec.frames.length;$('seek').value=0
  $('actual').textContent='载入中';$('time').textContent='';$('speed').value='1×';$('toggle').textContent='播放'
  launch(rec.level,rec.seed,true)
}
$('file').onchange=()=>{openFile($('file').files[0]);$('file').value=''}
$('drop').ondragover=e=>e.preventDefault()
$('drop').ondrop=e=>{e.preventDefault();openFile(e.dataTransfer.files[0])}
const clock=x=>[Math.floor(x/3600),Math.floor(x/60)%60,x%60].map(v=>String(v).padStart(2,'0')).join(':')
addEventListener('message',e=>{
 if(e.source!==$('game').contentWindow||!e.data||$('arena').hidden)return
 const d=e.data
 if(d.type==='compact'){$('bar').hidden=d.show===true;return}
 if(!rec&&d.type==='finished'){window.board?.finish(d);return}
 if(!rec&&d.type==='see-board'){$('back').click();window.board?.openLocal();return}
 if(d.type==='scene')$('bar').hidden=false
 if(!rec&&d.type==='scene'&&valid(d.seed)&&levels[d.level-1]){
   level=d.level;$('seed').value=d.seed;$('label').textContent=levels[level-1]+'　·　种子 '+d.seed
 }
 if(!rec)return
 if(d.type==='ready')transmit('load',rec.frames)
 if(d.type==='position'){
  replayControls(false)
  if(autoWatch){autoWatch=false;transmit("toggle")}
  position=d.pos
  if(!dragging)$('seek').value=position
  $('time').textContent=clock(position)+' / '+clock(rec.frames.length)
  $('toggle').textContent=d.seeking?'定位中':d.playing?'暂停':position===rec.frames.length?'重播':'播放'
  $('actual').hidden=d.pos!==rec.frames.length
  $('actual').textContent=d.score+' 分'+(position===rec.frames.length?(d.score===rec.score?' · 已核对':' · 报告为 '+rec.score+' 分'):'')
  $('actual').className=position===rec.frames.length&&d.score!==rec.score?'bad':''
 }
})
$('prev').onclick=()=>transmit('seek',position-1)
$('next').onclick=()=>transmit('seek',position+1)
$('toggle').onclick=()=>transmit('toggle')
$('speed').onchange=()=>transmit('speed',parseFloat($('speed').value))
$('seek').oninput=()=>{dragging=true}
$('seek').onchange=()=>{dragging=false;transmit('seek',+$('seek').value)}
window.addEventListener('keydown',e=>{
 if($('arena').hidden||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
 const lens={Digit7:'eye1',Digit8:'eye2',KeyC:'map',F1:'track'}[e.code]
 if(lens){e.preventDefault();transmit('lens',lens)}
 if(e.code==='KeyH'){
  e.preventDefault();transmit('toggleHud')
 }
})
setMode('human')
