'use strict'
const fs=require('node:fs'),path=require('node:path')
const usage=require('./mechanics.cjs')
const {names}=require('../analysis.cjs')
function table(cols,rows){
 const escape=v=>{
  const s=String(v??'')
  return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
 }
 return [cols,...rows].map(row=>row.map(escape).join(',')).join('\r\n')+'\r\n'
}
function metrics(out,results,version){
 const types=Object.keys(names)
 const cols=['tool','seed','level','status','stopReason','ticks','score','fullScore','scorePct','delivered','caught','animalScore','loss','broken','lastScoreTick','longestScoreGapSec','P1_falls','P2_falls','wallSec','diagnostics',...types,...usage.columns]
 const rows=results.map(v=>{
  const file=path.join(out,v.summaryPath,'report.json')
  let r
  try{r=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
  const ok=r&&r.status===v.status
  if(!ok)return [version,v.seed,v.level,v.status,...Array(cols.length-4).fill(null)]
  return [version,r.seed,r.level,r.status,r.stopReason,r.ticks,r.score,r.fullScore,r.fullScore?(100*r.score/r.fullScore).toFixed(3):null,r.delivered,r.caught,r.animalScore,r.loss,r.broken,r.lastScoreTick,r.longestScoreGap.durationSec,r.players.P1.falls,r.players.P2.falls,r.timing.wallSec,r.diagnostics,...types.map(t=>r.diagnostics?r.anomalyCounts[t]??0:null),...usage.cells(r.mechanics)]
 })
 fs.writeFileSync(path.join(out,'metrics.csv'),table(cols,rows))
}
function snapshots(r){
 return table(['tool','seed','level',...r.snapshotColumns.slice(0,5),...['P1','P2'].flatMap(p=>r.playerColumns.map(c=>p+'_'+c))],
 r.snapshots.map(s=>[r.tool,r.seed,r.level,...s.slice(0,5),...s[5],...s[6]]))
}
function summary(a){
 const e=a.evidence
 switch(a.type){
 case 'LOCAL_LOOP':return '路程 '+e.travelM.toFixed(2)+' m，半径 '+e.radiusM.toFixed(2)+' m，净移 '+e.netM.toFixed(2)+' m'
 case 'INPUT_LOOP':return '反向 '+e.reversals+' 次，净移 '+e.netM.toFixed(2)+' m'
 case 'REPEATED_BLOCK':return '首次命中 '+e.starts.length+' 次'
 case 'LONG_BLOCK':return [e.reason,...e.blockerIds].join(' ')
 case 'TEAM_BLOCK':return e.teammateId+' · '+e.contact.source
 case 'SCORE_GAP':return '起点 '+e.scoreAtStart+' 分'
 case 'IDLE':return '可控、着地、无输入'
 default:return e.objectId??'—'
 }
}
function location(error){
 const p=error?.frames?.[0]
 return p?' · '+error.file+':'+p.line+(p.column?':'+p.column:''):''
}
// Work on report events only. Never write to the game state.
function annotate(events,map,state){
 for(let i=0;i<events.length;i++){
  const e=events[i]
  if(e.type==='slip'){
   const r=events[i-1]
   if(r?.type==='release'&&r.reason==='slip'&&r.tick===e.tick){
    e.playerId=r.playerId;e.objectId=r.objectId;e.reason='slip'
    e.position=r.position;e.positionSource='release'
   }
  }else if(e.type==='broken'&&e.objectId!=null){
   for(let j=i-1;j>=0;j--){
    const r=events[j]
    if(r.type!=='release'||r.objectId!==e.objectId||r.tick!==e.tick)break
    if(r.reason==='unknown')r.reason='broken'
   }
  }else if(e.type==='glass'&&e.objectId!=null&&(!e.position||!Number.isFinite(e.position.y))){
   const panel=map.obstacles.find(q=>q.glassId===e.objectId)
   if(panel){e.position={...panel.center};e.positionSource='panelCenter'}
  }
 }
}
module.exports={metrics,snapshots,summary,location,annotate}
