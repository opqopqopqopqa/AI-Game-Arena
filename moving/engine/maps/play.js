import {setupMatch} from '../../viewer/match.js'
import {mixed,autoplay,tracked,blocked,setupLabels,partnerSession,pinName,hint} from '../../viewer/partners.js'
import {replaying,makePlayer} from '../../viewer/playback.js'
import {scoreSummary} from './balance.js'
import {furnish} from './pieces.js'
import {poolPanel,readSeed} from './seed-ui.js'
import {rollMap} from './pools.js'
import {impactSound} from './impact-view.js'
import {gearSignal,equipmentStatus} from './gear-art.js'
import {junkSound} from './knickknacks.js'
import {loadGallery} from './exhibits.js'
import {loadHarbour} from './harbour.js'
import {loadCollection} from './collection.js'
import {readyPair} from './practice.js'
import {maps,circle,levelAt,small,smallIce} from './maps.js'
import {playContact,burst,damageMark} from './effects.js'
import {viewer} from './render.js'

import {TestArena,init} from './engine/arena.js'
import {esc} from './draw.js'
import {minutes} from './rules.js'
import {hit} from './model.js'

const $=id=>document.getElementById(id)
const keyNames=['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','KeyJ','ShiftLeft','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Comma','Period','ShiftRight','Slash','Space','Enter','KeyF','KeyK','KeyM','Numpad0']
function direction(g){
 const a=g?.aim
 return a?['↓','↘','→','↗','↑','↖','←','↙'][(Math.round(Math.atan2(a.x,a.z)*4/Math.PI)+8)%8]+' ':''
}
async function play(baseMap,practice=false){
 const map=!practice&&(baseMap.wide||baseMap.round||baseMap.expandedIce)?rollMap(baseMap,readSeed()):baseMap
 const host=$('play'),dlg=$('info')
 const keys=new Set()
 const pool=poolPanel(keys,furnish);pool.update(map)
 let ctx,tourStart=null,shot=-1
 const id=map.number
 const other=$('variant')
 other.hidden=false
 other.textContent=map.round?'对比方塔 ↗':'切换圆塔 ↗'
 other.onclick=()=>location.hash=map.round?'03s':'03'
 if(id===2){
 other.textContent=map.wide?'对比原馆 ↗':'切换奇物馆 ↗'
 other.onclick=()=>location.hash=map.wide?'02s':'02'
 }
 if(id===4){
 other.textContent=map.expandedIce?'对比原冰场 ↗':'切换扩建冰场 ↗'
 other.onclick=()=>location.hash=map.expandedIce?'04s':'04'
 }
 document.body.dataset.scene=id
 document.title=practice?'双人投掷练习':map.name+' · 搬运大赛'
 document.querySelector('.brand small').textContent=id===2?(map.wide?'02　/　奇物馆':'02　/　原馆'):'0'+id+'　/　场地试玩'
 document.querySelector('h1').textContent=id===3?(map.round?'海滨螺旋灯塔 · 海港版':'海滨灯塔 · 方塔'):map.name.split('·').at(-1)
 $('worth').textContent=map.total.toLocaleString()
 $('lifts').hidden=id!==3
 if(map.expandedIce)document.querySelector('h1').textContent='冰雪大世界 · 蓝冰场'
 if(practice)document.querySelector('h1').textContent='双人投掷练习'
 const brief=map.expandedIce?'冰面摩擦 10%。高速松键、急转或反向容易滑倒。倒地后会撞人、反弹，减速后自动起身。F1 跟随，F4 近看。':practice?'两人已抬好沙发，默认向上投。按住 J 和右 Shift，分别用 WASD 和方向键瞄准。试试一起松手，再试反向投。按 R 重来。':map.round?'靠近蓝窗，对准橙白气垫。按住 J 蓄力，松开破窗投掷。轻件先试 30%。':[null,null,'先搬广场上的小件。靠近异形展品的实边抓取，Q E 转向，按 F 让搭档换到另一侧。','沿右侧外梯上楼。二楼南侧有货运滑梯，橙白靶心可保护落下的货物。','冰面抓地 10%，主展台 12%，木栈道 90%。提前松键，绕开冰柱。'][id]
 $('brief').textContent=map.wide?'从「查看场地」看展品特写。工字柜过门时，先把门框套进凹槽，再旋转另一端。':brief
 for(const b of document.querySelectorAll('[data-stage]')){
 const n=+b.dataset.stage
 b.classList.toggle('on',n===id)
 b.onclick=()=>{if(practice||n!==id)location.hash='0'+n;else restart()}
 }
 window.addEventListener('hashchange',()=>location.reload())
 const sites=({
 2:{living:['中央广场',0],vault:['双口珍宝室',0],west:['西侧展厅',0],east:['东侧展厅',0]},
 3:map.round?{warehouse:['一楼仓库',0],lounge:['二楼起居室',1],chart:['三楼海图室',2],lamp:['四楼灯室',3],living:['东侧楼梯与滑梯',0],turn:['北侧转角',2],pier:['南码头',0],berth:['西侧泊位',0],lantern:['塔顶灯笼室',3],exterior:['灯塔全貌',3]}:{living:['东侧楼梯与滑梯',0],turn:['北侧转角',2],lamp:['四楼灯室',3],pier:['南码头',0]},
 4:{living:['中央冰面',0],stage:['冰雕主展台',0],deck:[map.expandedIce?'西侧雪道':'西侧木栈道',0]}
 })[id]
 if(map.wide)Object.assign(sites,{exterior:['奇物馆全貌',0],crown:['穹顶近景',0],hub:['旋转中转厅',0],exitWest:['西厅门口',0],exitEast:['东厅门口',0],bronze:['05 · 展翼圣甲虫',0],jade:['06 · 金镶玉佩',0],panel:['03 · 宝石屏风',0],piano:['04 · 演奏钢琴',0],sun:['01 · 太阳系雕塑',0],sofa:['02 · 丝绒卡座',0],bench:['广场 · 珊瑚展凳',0],temple:['广场 · 袖珍神庙',0]})
 if(map.wide)for(const [i,k] of ['bench','temple','sun','sofa','panel','piano','bronze','jade'].entries())sites[k][0]=map.floors[0].objects.find(o=>o.id==='blk_0'+(43+i)).name
 if(map.expandedIce)Object.assign(sites,{blue:['冰面倒影',0],crystal:['棱晶冰柱',0],shore:['冰雪交界',0],snow:['踩雪跟拍　F4',0]})

 $('outside').hidden=!map.round&&!map.wide
 $('outside').textContent=map.wide?'奇物馆全貌　F4':'灯塔全貌'
 $('outside').onclick=()=>focus('exterior')
 Object.assign(sites,{truck:['侧开门货车',0],ramp:['装货口近景',0]})
 $('visit').replaceChildren(new Option('查看场地…',''),...Object.entries(sites).map(([k,[name]])=>new Option(name,k)))
 const itinerary=map.wide?['exterior','crown','living','bench','temple','sun','sofa','panel','piano','hub','bronze','jade','vault','map']:[...Object.keys(sites),'map']
 function theatre(show=true){
   host.classList.toggle('film',show);resize()
   if(parent!==window)parent.postMessage({type:'compact',show},'*')
   if(!show&&tourStart!==null){
     tourStart=null;shot=-1;switchView(null);focus('map')
   }
 }
 function tourFrame(t){
 const elapsed=Math.max(0,t-tourStart)/3600
 const part=Math.floor(elapsed)
 if(part>=itinerary.length){theatre(false);return}
 if(part!==shot){
 shot=part;focus(itinerary[shot])
 if(itinerary[shot]==='map')switchView(null)
 }
 screen.pan(elapsed-part,part%2?1:-1)
 }
 const activate=()=>{if(!ctx&&window.AudioContext)ctx=new AudioContext();if(ctx?.state==='suspended')ctx.resume()}
 let playback=null,partners=null,rankable=false,submitted=false
 setupLabels()
 let arena,screen,raf=0,ready=false,started=false,paused=false,end='',time=0,acc=0,next=0,last=0,closed=false
 const resize=()=>screen?.resize()
 function detail(){
 keys.clear()
 next=0
 $('infoTitle').textContent='搬运货单'
 const row=a=>'<div class="row">'+a.map(t=>'<span>'+t+'</span>').join('')+'</div>'
 $('detail').innerHTML='<p>满分 '+map.total.toLocaleString()+'　·　已装车 '+arena.done+' / '+arena.cargo.length+'　·　损失 '+arena.loss+(arena.caught?'　·　其中动物 '+arena.caught+' 只，得 '+arena.animalScore+' 分':'')+'</p>'+row(['初始位置','名称','重量','余值','状态'])+arena.animals.map(q=>row(['室外',esc(q.name),q.kg+' kg',q.value,q.state==='in'?'已装车 +'+q.value:q.grips.length?'抓捕中':'待抓捕'])).join('')+map.floors.flatMap((f,j)=>f.objects.filter(o=>o.type==='block').map(o=>{
 const cargo=arena.items.find(t=>t.kind===o.id),room=f.objects.find(q=>q.type==='room'&&hit(q,o.x+.5,o.y+.5))
 return row([esc(o.poolRoom||room?.name||'室外'),esc(o.name)+(o.fragile?' <b>易碎</b>':''),cargo?o.kg+' kg':'—',cargo?cargo.value:'—',!cargo?'固定':cargo.state==='in'?'已装车':cargo.state==='broken'?'破碎':cargo.grips.length?'搬运中':'待搬'])
 })).join('')
 dlg.showModal();dlg.scrollTop=0
 }
 function msg(s,n=1.6){
 $('prompt').textContent=s;next=time+n
 }
 function signal(s,o,event){
 if(s==='holdOnly')return msg('动物只能抓放，带到绿色车厢后松手')
 if(s==='caught')msg(o.name+' 已上车　+'+o.value+'　·　抓捕 '+event.count+' / '+event.total+' 只',1.7)
 if(s==='bleat')return msg('小心绵羊！往红色箭头两侧躲',1.04)
 if(s==='combo'||s==='bank'){impactSound(ctx,event.n||0,s==='bank');return}
 if(s==='equip'||s==='wrap')return gearSignal(ctx,msg,s,o,event)
 if(s==='junk'){junkSound(ctx,o);return}
 if(s==='tooHeavy')return msg('先把货物抬离地面，拖动时无法起跳')
 if(s==='pairJump')return msg('合抬跳跃　·　两人同时按 K 和 M')
 if(s==='spring'||s==='jump'){
  if(ctx){
   const bounce=s==='spring',t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain()
   const base=bounce?(event.spring==='床垫'?168:134):295
   osc.type=bounce?'triangle':'sine'
   osc.frequency.setValueAtTime(base,t)
   osc.frequency.exponentialRampToValueAtTime(base*(bounce?3.6:1.75),t+(bounce?.105:.075))
   if(bounce)osc.frequency.exponentialRampToValueAtTime(base*1.5,t+.23)
   gain.gain.setValueAtTime(.0001,t)
   gain.gain.exponentialRampToValueAtTime(bounce?.076:.033,t+.012)
   gain.gain.exponentialRampToValueAtTime(.0001,t+(bounce?.29:.14))
   osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.31)
  }
  return
 }
 if(s==='rub'){burst(o,event.point,false);playContact(ctx,'rub',event.intensity);return}
 if(s==='damage'||s==='broken'){
 damageMark(o,event)
 if(event.reason!=='scrape'){burst(o,event.point,true);playContact(ctx,event.reason)}
 }
 if(s==='glass'){
 playContact(ctx,'break')
 if(event?.point)burst({ground:event.point.y-.2},event.point,true,true)
 }
 if((s==='in'||s==='caught')&&ctx)for(const [i,hz] of [523,659,784].entries()){
 const osc=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime+i*.073
 osc.frequency.value=hz;v.gain.setValueAtTime(.046,t);v.gain.exponentialRampToValueAtTime(.0001,t+.21)
 osc.connect(v);v.connect(ctx.destination);osc.start(t);osc.stop(t+.23)
 }
 if(s==='cushion')msg('充气垫接住了'+o.name)
 if(s==='glass')msg('破窗成功，这扇窗可以直接投掷了')
 if(s==='in')msg('已装车　'+o.name+'　+'+o.value)
 if(s==='protected')msg(o.name+' · 防撞套挡住了剐蹭')
 if(s==='damage')msg(o.name+' 受损，剩余 '+o.value)
 if(s==='broken')msg(o.name+' 碎了')
 if(s==='grab'&&o.animal)return msg((o.canLift?'抱住':'牵住')+o.name+'　¥'+o.value+'　·　带到车厢松手')
 if(s==='grab')msg('抓住'+o.name+'　'+o.mass+' kg')
 if(s==='miss')msg('请靠近物品后抓取')
 if(s==='firstThrow')msg('P'+(event.player+1)+' 已出手，P'+(event.remaining+1)+' 仍在抓握',.45)
 if(s==='throw'&&event?.team)msg('双人投掷　·　'+(event.delay<.001?'同时出手':'相差 '+Math.round(event.delay*1000)+' 毫秒'),1.2)
 if(s==='missedThrow')msg('错过合投时机，另一端还在手里')
 if(s==='fall'){
 const reason=event.reason
 const label=({'急刹':'急刹前扑','急转':'转弯侧翻','反向失衡':'反向蹬地，仰面摔倒','撞墙':'撞墙弹开','合抬失衡':'没及时松手，被带倒了'})[reason]||reason
 msg('P'+(o.i+1)+' · '+label,1.35)
 playContact(ctx,'fall')
 }
 if(s==='slip')msg('抓点太远，已松手')
 if(s==='assist')msg('搭档正在靠近另一端')
 if(s==='separateFloors')msg('请让 P2 先走到同一楼层')
 if(s==='need')msg('请在大件旁按 F')
 if(s==='ground'||s==='two')msg('先让物品完全离地')
 }
 function switchView(i){arena.view=i;hud()}
 function hud(){
 
 $('tour').hidden=started||paused
 const left=map.seconds-Math.floor(time)
 if(!replaying)$('timeLeft').textContent=map.seconds?(left<=0?'0:00':minutes(left)):'不限时'
 if(!replaying)$('timeLeft').classList.toggle('urgent',!!map.seconds&&left<=10)
 $('pointsNow').textContent=arena.score.toLocaleString()
 $('miniValue').textContent=$('pointsNow').textContent
 if(!replaying){
   $('miniTime').textContent=$('timeLeft').textContent
   $('miniTime').classList.toggle('urgent',left<=10)
 }
 $('delivered').textContent=arena.done+' / '+arena.cargo.length
 const caught=$('caughtCount')
 if(caught){caught.hidden=!arena.caught;caught.textContent='动物上车　'+arena.caught+' / '+arena.animals.length+'　+'+arena.animalScore}
 $('damage').textContent=arena.loss.toLocaleString()
 $('falls').textContent=arena.ps.reduce((v,p)=>v+p.falls,0)
 const view=arena.view??levelAt(arena,arena.ps[arena.followIndex??tracked].air?arena.ps[arena.followIndex??tracked].flightY:arena.ps[arena.followIndex??tracked].b.translation().y-.62)
 for(const [i,p] of arena.ps.entries()){
 const node=$('pin'+i)
 equipmentStatus($('gear'+i),p)
 const o=p.grip?.o
 const locked=p.lock||p.grip?.o.grips.some(g=>g.p.lock)
 node.textContent=pinName(i)+(p.downTicks?(p.curl?' · 滑行 '+p.slideDistance.toFixed(1)+' m':p.downTicks<=17?' · 起身':' · '+p.fallReason):p.stumble?' · 踉跄':p.air?(p.bouncing?' · 回弹':' · 跳跃'):p.charge&&o?' · '+direction(p.grip)+'蓄力 '+Math.round(p.charge*100)+'%':o?' · '+o.name+(o.padded?' · 防刮':'')+' '+Math.round(o.pace*(locked?.85:1)*100)+'%':locked?' · 锁向 85%':'')
 const loc=p.b.translation(),room=arena.room(loc.x,loc.z,Math.round((loc.y-.62)/arena.level))
 const snow=p.powder?.depth??0
 $('load'+i).textContent=(snow>.02?'积雪 '+Math.round(snow*100)+' cm':(p.onStairs?'楼梯':room?.name||'室外')+' · '+Math.round(p.traction*100)+'% 摩擦')+'　'+(o?o.name+' '+o.mass+' kg':'空手')
 }
 for(const [i,b] of [...host.querySelectorAll('[data-level]')].entries())b.classList.toggle('on',i===(arena.view==null?0:arena.view+1))
 $('roundFloor').textContent=map.round&&['exterior','lantern'].includes($('visit').value)?'整塔':'当前 '+(view+1)+'F'
 if(time>=next){
 if(screen.eye.active){
   const p=arena.ps[screen.eye.seat]
   $('prompt').textContent=p.grip||p.downTicks||p.stumble||p.air?$('pin'+screen.eye.seat).textContent:''
 }
 else if(!started&&mixed)$('prompt').textContent=hint
 else if(!started)$('prompt').textContent=''
 else{
 const fallen=arena.ps.find(p=>p.downTicks&&p.curl)
 if(fallen){
 $('prompt').textContent='P'+(fallen.i+1)+'　冰面滑行　'+fallen.slideDistance.toFixed(1)+' 米　·　减速后自动起身'
 return
 }
 const a=arena.ps[tracked],o=a.grip?.o||arena.near(a)?.o
 if(mixed){
   const grip=tracked?'回车':'空格'
   $('prompt').textContent=autoplay?'AI 同场　·　P 暂停　·　C 全景':!o?'靠近货物，面向它按'+grip+'抓取':o.name+'　'+o.mass+' kg　·　'+grip+(a.grip?'放下':'抓取')+(o.heavy?'　·　AI 自主决定是否合抬':'')
   return
 }
 $('prompt').textContent=o?.animal?o.name+'　¥'+o.value+'　'+o.mass+' kg　·　'+(a.grip?'车内松手加分，车外松手放走':'空格抓捕')+(o.heavy?'　F 合作':''):a.grip&&o.grips.length===2?'P1　J + WASD　　P2　右 Shift + 方向键　　各自松键投掷':!o?'滚轮缩放 · 右键平移 · 按 0 跟随 P1 切层':a.grip?o.name+'　'+o.mass+' kg　'+(o.deliver?'余值 '+o.value:'无需装车')+'　·　空格放下':o.name+'　'+o.mass+' kg　·　空格抓取'+(o.b.translation().y-o.h/2-o.ground>.23&&arena.near(a,true)?.o.surface?'　Shift + 空格搬桌子':'')+(o.heavy?'　F 合抬':'')
 }
 }
 }
 function recordFinish(){
   if(!rankable||submitted||!started||!end||parent===window)return
   submitted=true
   const info=arena.getGameState()
   parent.postMessage({type:'finished',level:+info.levelId,seed:info.seed,score:arena.score,seconds:map.seconds,ticks:info.tick},'*')
 }
 function modal(){
 if(end&&host.classList.contains('film'))theatre(false)
 $('screenCover').hidden=!(paused||end)
 $('freezeTest').textContent=paused?'继续':'暂停';$('freezeTest').disabled=!!end
 $('endTitle').textContent=end||'试玩已暂停'
 $('endText').textContent=scoreSummary(arena)
 if(!replaying && parent!==window){
   if(!$('boardBtn')){
     const btn=document.createElement('button');btn.id='boardBtn';btn.textContent='查看排行榜'
     btn.onclick=()=>parent.postMessage({type:'see-board'},'*')
     $('doneRetry').after(btn)
   }
   $('boardBtn').hidden=!submitted
 }
 $('resumeTest').hidden=!!end
 }
 function pause(){if(end)return;partners?.clear();theatre(false);paused=!paused;keys.clear();last=performance.now();modal()}
 function blur(){if(playback)return;keys.clear();if(started&&!paused&&!end&&!$('layout').open)pause()}
 function input(i){
 const offset=i?8:0,read=k=>Number(keys.has(keyNames[offset+k]))
 const x=read(1)-read(0),z=read(3)-read(2),l=Math.hypot(x,z)||1
 return {...screen.eye.movement(i,x/l,z/l),spin:read(4)-read(5),charge:!!read(6),lock:!!read(7)}
 }
 function focus(mode){
 const first=mode==='eye1'||mode==='eye2'
 arena.followIndex=first?Number(mode==='eye2'):tracked
 if(first){
   arena.view=null
   $('visit').value=''
   screen.reset(mode);hud()
   if(!replaying)msg('左键拖动看四周　·　双击回正　·　C 返回全景',2.5)
   return
 }
 const room=!['map','track','plan'].includes(mode)
 if(room)switchView(sites[mode][1])
 else if(mode==='track'||(mode==='map'||mode==='plan'&&map.round)&&$('visit').value)switchView(null)
 $('visit').value=room?mode:''
 screen.reset(mode);hud()
 }
 function press(e){
 if(playback && !dlg.open && !['KeyH','KeyC','KeyV','Digit7','Digit8','Digit0','Digit1','Digit2','Digit3','Digit4','F1','F2','F3','F4'].includes(e.code)){
   if(e.code==='Space'&&!e.repeat){e.preventDefault();playback.toggle()}
   return
 }
 if(pool.dlg.open)return
 if(tourStart!==null){e.preventDefault();if(!e.repeat)theatre(false);return}
 if(e.code==='KeyH'&&!e.repeat&&!dlg.open&&!$('layout').open&&!end&&!paused){e.preventDefault();theatre(!host.classList.contains('film'));return}
 if(e.target===$('visit')&&['ArrowDown','ArrowUp','Enter','Space'].includes(e.code))return
 if($('layout').open||e.ctrlKey||e.metaKey||e.altKey)return
 e.preventDefault();e.stopImmediatePropagation()
 const k=e.code
 if(e.repeat||!ready)return
 if(dlg.open){if(k==='Escape'||k==='KeyV')dlg.close();return}
 if(k==='KeyV')return detail()
 if(k==='Digit7'||k==='Digit8')return focus(k==='Digit7'?'eye1':'eye2')
 if(k==='Escape')return pause()
 if(k==='F4'&&map.wide)return focus('exterior')
 if(k==='F4'&&map.expandedIce)return focus('snow')
 if(k==='F3')return focus('living')
 if(k==='F1'||k==='F2')return focus(k==='F1'?'track':'plan')
 if(k==='KeyR')return restart()
 if(k==='KeyP')return pause()
 if(id===3&&/^Digit[0-4]$/.test(k)){if(screen.eye.active||$('visit').value)focus('map');return switchView(k==='Digit0'?null:+k.at(-1)-1)}
 if(k==='KeyC')return focus('map')
 if(paused||end)return
 if(autoplay&&k==='Space'&&!started){
  activate();if(!screen.eye.active)focus('track');last=performance.now();started=true;return
 }
 if(blocked(k))return
 if(!keyNames.includes(k))return
 if(['lantern','exterior','crown'].includes($('visit').value))focus('track')
 if(!started){if($('visit').value&&$('visit').value!=='snow')focus('track');activate();last=performance.now();started=true}
 keys.add(k)
 if(k==='KeyK')arena.ps[0].jumpTap=true
 if(k==='KeyM'||k==='Numpad0'){arena.manual();arena.ps[1].jumpTap=true}
 if(keyNames.slice(8,16).includes(k))arena.manual()
 if(k==='Space'||k==='Enter'){
   if(partners)partners.tap(+(k==='Enter'))
   else arena.toggle(+(k==='Enter'),keys.has(k==='Enter'?'Slash':'ShiftLeft'))
 }
 if(k==='KeyF')arena.partner()
 }
 function release(e){
 if(playback||blocked(e.code))return
 e.stopImmediatePropagation()
 if(!partners&&!paused&&!end&&keys.has(e.code)&&['KeyJ','ShiftRight'].includes(e.code)){
 const i=+(e.code==='ShiftRight')
 arena.toss(i,input(i))
 }
 keys.delete(e.code)
 }
 function frame(t){
 if(closed)return
 if(playback){
   if(!dlg.open && !pool.dlg.open)playback.frame(t)
   raf=requestAnimationFrame(frame)
   return
 }
 if(tourStart!==null)tourFrame(t)
 if(!partners&&!paused&&!end&&started&&!pool.dlg.open&&!dlg.open&&!$('layout').open){
 acc+=Math.max(0,Math.min(.25,(t-last)/1000))
 while(acc>=1/60){
 arena.step([input(0),input(1)])
 acc-=1/60
 if(paused||end)break
 time=Math.round(arena.time*60)/60
 if(map.seconds&&time>=map.seconds)end='时间到'
 else if(arena.cargo.length&&arena.cargo.every(o=>o.state!=='floor'))end=arena.done===arena.cargo.length?'全部装车！':'本次搬运结束'
 if(end){recordFinish();keys.clear();modal();break}
 }
 hud()
 }
 last=t;raf=requestAnimationFrame(frame)
 }
 function restart(){
 tourStart=null;$('doneRetry').textContent='重开';if(!replaying&&host.classList.contains('film'))theatre(false);$('visit').value='';$('resumeTest').textContent='继续'
 keys.clear();started=false;paused=false;end='';time=0;acc=0;next=0
 submitted=false;rankable=!replaying&&!practice&&!!(baseMap.wide||baseMap.round||baseMap.expandedIce)
 partners?.close();partners=null
 screen?.dispose();arena?.free();arena=screen=null
 arena=new TestArena(map,signal)
 window.getMapInfo=()=>arena?.getMapInfo()??null
 window.getGameState=()=>arena?.getGameState()??null
 if(!$('caughtCount')){const n=document.createElement('div');n.id='caughtCount';n.hidden=true;n.style.cssText='text-align:center;color:#ffdf84;font-weight:700;padding:4px 0';$('load1').after(n)}
 if(practice){readyPair(arena);next=0}
 const box=$('testStage')
 box.innerHTML='<div class="pin pin0" id="pin0">P1</div><div class="pin pin1" id="pin1">P2</div>'
 screen=viewer(box,arena)
 if(practice)screen.reset("duo")
 $('placeBtn').textContent='显示房间名';$('placeBtn').classList.remove('on')
 if(mixed){
   arena.followIndex=tracked
   partners=partnerSession(arena,{
     read:input,
     active:()=>started&&!paused&&!end&&!closed&&!pool.dlg.open&&!dlg.open&&!$('layout').open,
     after(){
       time=Math.round(arena.time*60)/60
       if(map.seconds&&time>=map.seconds)end='时间到'
       else if(arena.cargo.length&&arena.cargo.every(o=>o.state!=='floor'))end=arena.done===arena.cargo.length?'全部装车！':'本次搬运结束'
       hud()
       if(end){recordFinish();partners.close();keys.clear();modal()}
     },
     fail(reason){end='AI 搭档未能继续';keys.clear();modal();$('endText').textContent=reason}
   })
 }
 last=performance.now();hud();modal()
 }
 try{
 await Promise.all([init(),map.number===2&&loadGallery(),map.number===3&&loadCollection(),map.round&&loadHarbour()])
 $('load').hidden=true
 $('listBtn').onclick=()=>detail()
 $('closeInfo').onclick=()=>dlg.close()
 $('placeBtn').onclick=()=>{arena.labels=!arena.labels;$('placeBtn').classList.toggle('on',arena.labels);$('placeBtn').textContent=arena.labels?'隐藏房间名':'显示房间名'}
 $('visit').onchange=e=>{if(e.target.value)focus(e.target.value);e.target.blur()}
 $('clean').onclick=()=>theatre()
 $('stopVisit').onclick=()=>theatre(false)
 window.addEventListener('message',e=>{
  if(e.source===parent&&e.data?.type==='lens'&&['map','track','eye1','eye2'].includes(e.data.value)&&ready&&!dlg.open&&!paused&&!end){
   focus(e.data.value);window.focus()
  }
  if(e.source===parent&&e.data?.type==='toggleHud'&&!end&&!paused&&!pool.dlg.open&&!dlg.open&&!$('layout').open){
   theatre(!host.classList.contains('film'))
   window.focus()
  }
 })
 $('miniToggle').onclick=()=>playback?.toggle()
 $('tour').onclick=()=>{if(started||paused)return;keys.clear();theatre();tourStart=performance.now()}
 setupMatch(host,keys)
 for(const b of document.querySelectorAll('[data-camera]'))b.onclick=()=>focus(b.dataset.camera)
 $('retryTest').onclick=$('doneRetry').onclick=restart
 $('freezeTest').onclick=$('resumeTest').onclick=pause
 for(const b of host.querySelectorAll('[data-level]'))b.onclick=()=>{if($('visit').value)focus('map');switchView(b.dataset.level===''?null:+b.dataset.level)}
 restart();ready=true
 if(replaying){
   playback=makePlayer({
     getArena:()=>arena,
     reset:()=>{
       const mode=document.querySelector('#lensBar .on[data-camera]')?.dataset.camera||'track'
       restart();focus(mode)
     },
     hud:()=>{time=arena.time;hud()}
   })
   focus('track')
 }
 window.addEventListener('keydown',press,true);window.addEventListener('keyup',release,true)
 window.addEventListener('resize',resize);window.addEventListener('blur',blur)
 raf=requestAnimationFrame(frame)
 }catch(e){$('load').hidden=false;$('load').textContent=e.message;throw e}
}
const id=location.hash.slice(1)||document.body.dataset.initial||'02'
if(id==='duo')play(circle,true)
else play(id==='04s'?smallIce:id==='02s'?small:id==='03s'?maps[1]:+id===3?circle:maps.find(m=>m.number===+id)||maps[0])
