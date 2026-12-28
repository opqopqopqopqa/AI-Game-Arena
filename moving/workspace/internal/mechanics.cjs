'use strict'
// Only observe completed states. The simulator never passes this accumulator to a bot.
const hz=60, minute=60*hz
const location=()=>({floorTicks:{},connectionTicks:0,airborneTicks:0,otherTicks:0})
const counter=()=>({episodes:0,ticks:0})
function whereabouts(p,out){
 if(p.grounded===false){out.airborneTicks++;return}
 if(!p.grounded){out.otherTicks++;return}
 if(p.connectionId!=null){out.connectionTicks++;return}
 if(!Number.isInteger(p.floor)){out.otherTicks++;return}
 const f=p.floor
 out.floorTicks[f]=(out.floorTicks[f]||0)+1
}
class Mechanics{
 constructor(){
  this.byPlayer={P1:location(),P2:location()}
  this.sharedHold=counter();this.teamLift=counter();this.teamDrag=counter()
  this.lastObject=null;this.lastMode=null;this.byMinute=[]
 }
 step(s,prev){
  const [p,q]=s.players
  whereabouts(p,this.byPlayer.P1);whereabouts(q,this.byPlayer.P2)
  const id=p.heldItemId!=null&&p.heldItemId===q.heldItemId?p.heldItemId:null
  let mode=null
  if(id!==null){
   const fresh=id!==this.lastObject
   if(fresh)this.sharedHold.episodes++
   this.sharedHold.ticks++
   if(p.carryStyle===q.carryStyle){
    const k=p.carryStyle
    if(k==='strain'||k==='carry')mode='teamLift'
    else if(k==='drag')mode='teamDrag'
   }
   if(mode){
    if(fresh||this.lastMode!==mode)this[mode].episodes++
    this[mode].ticks++
   }
  }
  this.lastObject=id;this.lastMode=mode
  if((s.tick-1)%minute===0)this.byMinute.push({startTick:s.tick-1,endTick:s.tick,points:0,total:prev.score})
  const m=this.byMinute.at(-1)
  m.endTick=s.tick;m.points+=s.score-prev.score;m.total=s.score
 }
 finish(s,eventCounts,lastScore){
  const timed=v=>({...v,seconds:v.ticks/hz})
  return {jumps:eventCounts.jump||0,springs:eventCounts.spring||0,throws:eventCounts.throw||0,equips:eventCounts.equip||0,
   sharedHold:timed(this.sharedHold),teamLift:timed(this.teamLift),teamDrag:timed(this.teamDrag),
   byPlayer:this.byPlayer,byMinute:this.byMinute,scorelessTailSec:(s.tick-(lastScore??0))/hz}
 }
}
const seconds=t=>(t/hz).toFixed(2)
function markdown(m){
 const pair=({episodes,ticks})=>episodes+' 段 / '+seconds(ticks)+' 秒'
 const lines=['','## 机制使用与计分节奏','',
  '|起跳 jump|弹起 spring|投出 throw|拾取 equip|双人同持|其中合抬档|其中拖行档|',
  '|---:|---:|---:|---:|---:|---:|---:|',
  '|'+[m.jumps,m.springs,m.throws,m.equips,pair(m.sharedHold),pair(m.teamLift),pair(m.teamDrag)].join('|')+'|','',
  '前四项按全队引擎事件条数统计。双人同持按步末同时持有同一对象计，合抬档含 carry 和 strain。档位不证明物品已离地。','',
  '|角色|楼层停留（秒）|连接段（秒）|离地（秒）|未归类（秒）|',
  '|---|---|---:|---:|---:|']
 for(const [id,x] of Object.entries(m.byPlayer)){
  const floors=Object.entries(x.floorTicks).map(([f,t])=>f+' 层 '+seconds(t)).join('，')||'—'
  lines.push('|'+[id,floors,seconds(x.connectionTicks),seconds(x.airborneTicks),seconds(x.otherTicks)].join('|')+'|')
 }
 lines.push('','|游戏秒（左开右闭）|本段新增分|累计分|','|---|---:|---:|')
 for(const t of m.byMinute)lines.push('|'+[seconds(t.startTick)+' – '+seconds(t.endTick),t.points,t.total].join('|')+'|')
 if(!m.byMinute.length)lines.push('|尚无已完成步|—|—|')
 lines.push('','末段连续无入账 '+m.scorelessTailSec.toFixed(2)+' 秒。只统计已完成的模拟时长。各项不影响得分。')
 return lines
}
const columns=['jumps','springs','throws','equips','sharedHoldEpisodes','teamLiftEpisodes','teamDragEpisodes','scorelessTailSec','minute1','minute2','minute3','minute4','minute5']
function cells(m){
 return [m.jumps,m.springs,m.throws,m.equips,m.sharedHold.episodes,m.teamLift.episodes,m.teamDrag.episodes,m.scorelessTailSec,...Array.from({length:5},(_,i)=>m.byMinute[i]?.points??null)]
}
module.exports={Mechanics,markdown,columns,cells}

