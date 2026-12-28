#!/usr/bin/env node
'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const {fork}=require('node:child_process')
const {names,limits,Analyzer}=require('./analysis.cjs'),{parse,csv,actions,fail}=require('./input.cjs')
const session=require('./internal/session.cjs')
const {parseText}=require('./input.cjs')
const usage=require('./internal/mechanics.cjs')
const reports=require('./internal/reporting.cjs')
const diag=require('./internal/diagnostics.cjs')
const version={engine:'博物馆调整版 cargo-8',api:'1.0',tool:'1.5.1'}
const budget={initMs:5000,stepMs:1000,maxHeapMB:192}
const start=performance.now(),now=()=>performance.now(),fix=x=>+x.toFixed(3)
const json=v=>JSON.stringify(v,null,2)+'\n',hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const pretty=s=>String(s??'—').replace(/[\r\n|<>]/g,' ')
function integer(s,lo,hi,key){
 if(!/^\d+$/.test(s)||+s<lo||+s>hi)throw Error(key+' 必须为 '+lo+' 到 '+hi+' 的整数')
 return +s
}
function options(){
 const o={}
 for(let i=2;i<process.argv.length;i++){
  const f=process.argv[i]
  if(!/^--(ai|replay|level|seconds|seed|seeds|out|jobs|states|no-diagnostics|debug-log|ticks|states-every|from-tick|to-tick|progress|no-progress|collision-log)$/.test(f)||Object.hasOwn(o,f))throw Error('未知或重复参数 '+f)
  if(f==='--collision-log'||f==='--progress'||f==='--no-progress'||f==='--debug-log'||f==='--states'||f==='--no-diagnostics')o[f]=true
  else{const v=process.argv[++i];if(!v||v.startsWith('--'))throw Error('缺少参数值 '+f);o[f]=v}
 }
 if(!!o['--ai']===!!o['--replay'])throw Error('--ai 与 --replay 必须且只能选择一个')
 if(o['--seeds']&&o['--seed'])throw Error('--seed 与 --seeds 冲突')
 if(o['--ticks']&&(o['--seconds']||o['--ai']))throw Error('--ticks 只用于按步回放，不能与 --seconds 同用')
 if(o['--debug-log']&&o['--replay'])throw Error('--debug-log 仅适用于 --ai')
 const seeds=(o['--seeds']??o['--seed']??'2026').split(',').map(v=>integer(v,0,4294967295,'seed'))
 if(o['--seed']&&seeds.length!==1||new Set(seeds).size!==seeds.length)throw Error('种子重复或格式错误')
 const levels=o['--level']==='all'?[1,2,3,4]:[integer(o['--level'],1,4,'level')]
 const mode=o['--ai']?'ai':'replay',file=path.resolve(o['--'+mode])
 const stat=fs.statSync(file,{throwIfNoEntry:false})
 if(!stat||!stat.isFile()&&!(mode==='replay'&&stat.isDirectory()))throw Error('输入文件不存在或类型不正确 '+file)
 if(mode==='replay'&&stat.isFile()&&(levels.length>1||seeds.length>1))throw Error('多局回放请提供目录')
 const ticks=o['--ticks']?integer(o['--ticks'],1,18000,'ticks'):integer(o['--seconds']??'300',1,300,'seconds')*60
 if(o['--progress']&&o['--no-progress'])throw Error('--progress 与 --no-progress 冲突')
 if(o['--states']&&o['--states-every'])throw Error('--states 与 --states-every 冲突')
 const sampled=o['--states-every']?integer(o['--states-every'],1,18000,'states-every'):o['--states']?1:0
 const fromTick=integer(o['--from-tick']??'0',0,ticks,'from-tick')
 const toTick=integer(o['--to-tick']??String(ticks),fromTick,ticks,'to-tick')
 const logging={collisionLog:!!o['--collision-log'],states:!!sampled,statesEvery:sampled,fromTick,toTick,range:!!(o['--from-tick']||o['--to-tick']),progress:!o['--no-progress']}
 const jobs=integer(o['--jobs']??'4',1,16,'jobs')
 const out=path.resolve(o['--out']??'runs/test')
 const tasks=[]
 for(const seed of seeds)for(const level of levels){
  let src=file
  if(stat.isDirectory()){
   const p=path.join(file,String(seed),'level'+level,'inputs.csv')
   src=fs.existsSync(p)||seeds.length>1?p:path.join(file,'level'+level+'.csv')
  }
  tasks.push({seed,level,src,mode,ticks,diagnostics:!o['--no-diagnostics'],...logging,debugLog:!!o['--debug-log']})
 }
 return {tasks,out,levels,seeds,jobs:Math.min(jobs,tasks.length),ticks,mode,diagnostics:!o['--no-diagnostics'],...logging,debugLog:!!o['--debug-log']}
}
function reserve(dir){
 fs.mkdirSync(path.dirname(dir),{recursive:true})
 for(let i=0;;i++){const p=dir+(i?'-'+i:'');try{fs.mkdirSync(p);return p}catch(e){if(e.code!=='EEXIST')throw e}}
}
function single(o,update){
 const launch=Date.now()
 return new Promise(resolve=>{
  const child=fork(__filename,[],{stdio:['ignore','ignore','pipe','ipc'],execArgv:[]})
  let text='',report
  child.stderr.on('data',b=>{text=(text+b.toString()).slice(-800)})
  child.on('message',v=>{
   if(v.kind==='progress')update(v)
   else if(v.kind==='warning')console.error(v.text)
   else report=v
  })
  child.on('error',e=>{text=e.message})
  child.on('close',()=>resolve(report??{seed:o.seed,level:o.level,status:'failed',error:{message:text||'模拟进程中断'},summaryPath:o.rel}))
  child.send({...o,launch})
 })
}
async function main(){
 const o=options(),out=reserve(o.out),started=new Date().toISOString(),results=[]
 let pointer=0
 const live=new Map()
 const batch=diag.register(o.jobs)
 function show(){
  const lines=[...live.entries()].map(([key,q])=>key+' '+q.phase+' '+(q.tick/60).toFixed(1)+'/'+(o.ticks/60).toFixed(1)+' 秒，得分 '+q.score)
  console.log('[进度] 已用 '+Math.floor((now()-start)/1000)+' 秒，结束 '+results.filter(Boolean).length+'/'+o.tasks.length+'，运行 '+live.size+'，等待 '+(o.tasks.length-pointer)+'\n'+lines.join('\n'))
 }
 const timer=o.progress?setInterval(show,5000):null
 if(o.progress)console.log('批次目录 '+out)
 async function worker(){
  while(pointer<o.tasks.length){
   const j=pointer++,opt=o.tasks[j],rel=opt.seed+'/level'+opt.level
   live.set(rel,{phase:'准备',tick:0,score:0})
   const v=await single({...opt,jobs:o.jobs,batchPid:process.pid,rel,dir:path.join(out,rel)},v=>live.set(rel,v))
   live.delete(rel)
   results[j]=v
   if(v.error?.timeout)console.error(diag.timeoutText(v.error.timeout))
   console.log([v.status,'关卡 '+v.level,'种子 '+v.seed,'得分 '+(v.score??'—'),'耗时 '+(v.wallSec??'—')+' s','异常 '+(v.anomalyCount??'—'),path.join(out,rel)].join(' | '))
   if(v.error)console.error('中断 · '+(v.error.phase??'进程')+' '+(v.error.failedTick??'')+' '+(v.error.playerId??'')+' '+(v.error.field??'')+' '+pretty(v.error.message).slice(0,300)+pretty(reports.location(v.error)))
  }
 }
 try{await Promise.all(Array.from({length:o.jobs},worker))}finally{clearInterval(timer);batch.clear()}
 const bySeed=o.seeds.map(seed=>{
  const list=results.filter(v=>v.seed===seed),missing=[1,2,3,4].filter(n=>!list.some(v=>v.level===n))
  const failed=list.filter(r=>r.status==='failed').map(v=>v.level)
  const complete=!missing.length&&!failed.length&&list.every(v=>v.status==='complete')
  return {seed,missing,failed,complete,total:complete?list.reduce((s,v)=>s+v.score,0):null}
 })
 const {tasks,out:unused,...params}=o
 params.otherBatchesAtStart=batch.start
 const meta={...version,started,params,program:path.basename(tasks[0].src),machine:{os:os.platform()+' '+os.release(),cpu:os.cpus()[0]?.model,threads:os.availableParallelism(),ramGiB:fix(os.totalmem()/2**30),node:process.version},results,bySeed,batchSec:fix((now()-start)/1000)}
 reports.metrics(out,results,version.tool)
 const md=['# 模拟批次','', '[逐局指标 CSV](metrics.csv)','',version.engine+' · API '+version.api+' · 工具 '+version.tool,started+' · '+pretty(meta.program)+' · '+o.mode+' · 每局上限 '+o.ticks+' 步 · 并发 '+o.jobs+' · 整批 '+meta.batchSec+' 秒','','|种子|关卡|状态|得分|满分|游戏秒|墙钟秒|异常|报告|','|---|---|---|---:|---:|---:|---:|---:|---|',
 ...results.map(v=>'|'+[v.seed,v.level,v.status,v.score??'—',v.fullScore??'—',v.gameSec??'—',v.wallSec??'—',v.anomalyCount??'—',fs.existsSync(path.join(out,v.summaryPath,'report.md'))?'[查看]('+v.summaryPath+'/report.md)':'无单局报告'].join('|')+'|'),'',
 ...bySeed.map(v=>'种子 '+v.seed+' · 四关总分 '+(v.total??'未结算')+' · 缺关 '+(v.missing.join(',')||'无')+' · 失败 '+(v.failed.join(',')||'无'))]
 md.push('','## 结束原因','',...results.map(v=>v.seed+' · 第 '+v.level+' 关 · '+(v.stopReason?diag.outcome(v):'进程中断')+'  '))
 md.push('','## 机制使用与每分钟新增分','','|种子|关卡|起跳|弹起|投出|拾取|合抬档段数|第 1 至 5 分钟新增分|末段无入账秒|','|---|---|---:|---:|---:|---:|---:|---|---:|')
 for(const v of results){
  const m=v.mechanics
  md.push('|'+[v.seed,v.level,...(m?[m.jumps,m.springs,m.throws,m.equips,m.teamLift.episodes,m.byMinute.map(x=>x.points).join(' / ')||'—',m.scorelessTailSec.toFixed(2)]:Array(7).fill('—'))].join('|')+'|')
 }
 md.push('','只列已运行时段，末段可能不满一分钟。四项动作按全队事件条数计，双人同持、楼层和逐段边界见单局报告。')
 fs.writeFileSync(path.join(out,'summary.md'),md.join('\n')+'\n')
 fs.writeFileSync(path.join(out,'summary.json'),json(meta))
 console.log('批次 '+meta.batchSec+' s | '+out)
 if(results.some(v=>v.status==='failed'))process.exitCode=1
}
function markdown(r){
 return ['# 第 '+r.level+' 关 · 种子 '+r.seed,r.status+' · '+r.stopReason+' · '+r.ticks+' 步 / '+r.gameSec.toFixed(3)+' 秒 · 诊断 '+(r.diagnostics?'开启':'关闭')+' · 阈值 '+limits.version,
 r.error?'中断 · '+r.error.phase+' · 完成 '+r.error.completedTick+' · 出错步 '+(r.error.failedTick??'不适用')+' · '+pretty(r.error.playerId)+' · '+pretty(r.error.field)+' · '+pretty(r.error.message)+pretty(reports.location(r.error)):'',
 r.error&&r.ticks?'已保存前 '+r.ticks+' 步。用 --replay 指定本局 inputs.csv，并指定 --ticks '+r.ticks+'、--level '+r.level+' 和 --seed '+r.seed+' 复查。':'',
 '得分 '+r.score+' / '+r.fullScore+' · 装车 '+r.delivered+' 件 · 动物 '+r.caught+' 只，已含 '+r.animalScore+' 分 · 损耗 '+r.loss+' · 报废 '+r.broken,
 diag.outcome(r)+'，余值 '+r.remainingCargoValue+' 分。complete 表示完整赛制运行结束，仍可能有货物未装车。',
 diag.timeoutText(r.error?.timeout),
 '未入账动物 '+r.remainingAnimals+' 只，余值 '+r.remainingAnimalValue+' 分。普通货物全部结算即结束本关。',
 '每 30 秒累计 '+(r.scoreEvery30s.map(a=>a.tick/60+'s '+a.score).join(' / ')||'—'),
 '末次得分步 '+(r.lastScoreTick??'—')+' · 最长无分区间 '+r.longestScoreGap.startTick+' 至 '+r.longestScoreGap.endTick+' 步，共 '+r.longestScoreGap.durationSec.toFixed(3)+' 秒',
 '计分核对 '+r.accounting.checks+' 次 · '+(r.accounting.firstMismatch?'引擎核对异常 '+JSON.stringify(r.accounting.firstMismatch):'一致'),
 '','|角色|摔倒及原因|倒地秒|受阻次数|受阻秒|最长秒|可控无输入秒|抓取|松手|持物秒|','|---|---|---:|---:|---:|---:|---:|---:|---:|---:|',
 ...Object.entries(r.players).map(([id,p])=>'|'+[id,p.falls+' '+Object.entries(p.fallReasons).map(([k,v])=>k+'×'+v).join(' '),p.downSec.toFixed(2),p.blockStarts,p.blockedSec.toFixed(2),p.longestBlockSec.toFixed(2),p.idleSec.toFixed(2),p.grabs,p.releases,p.heldSec.toFixed(2)].join('|')+'|'),
 ...usage.markdown(r.mechanics),
 '','## 现象区间','各项可重叠。起点为首个计入步之前的边界。'+(r.anomalies.length>30?'仅列前 30 条，全部 '+r.anomalies.length+' 条见 [完整记录](anomalies.jsonl)。':''),Object.entries(r.anomalyCounts).map(([k,n])=>names[k]+' × '+n).join(' · ')||(r.diagnostics?'无记录':'本局关闭诊断'),'',
 '|起点|触发|末步|秒|范围|现象|证据摘要|封口|','|---:|---:|---:|---:|---|---|---|---|',
 ...r.anomalies.slice(0,30).map(a=>'|'+[a.startTick,a.triggerTick,a.endTick,a.durationSec.toFixed(2),a.playerId||'全队',a.name,reports.summary(a)+(a.count>1?' · 合并 '+a.count+' 条':''),a.endReason].join('|')+'|'),
 '','## 事件统计','',Object.entries(r.eventCounts).filter(([k])=>k!=='rub').map(([k,n])=>k+' × '+n).join(' · ')||'无其他事件',
 '摩擦提示 rub 共 '+(r.eventCounts.rub||0)+' 条，详见 events.jsonl。',r.debugTruncated?'调试日志达到长度限制，后续内容已截断。':'',
 '',diag.missText(r),
 '','## 文件与测量',Object.values(r.files).map(f=>'['+f+']('+f+')').join(' · '),
 '引擎与场景 '+r.timing.engineMs+' ms · 程序启动及初始化 '+r.timing.botStartupMs+' ms',
 ...(r.mode==='ai'?['成功交互 '+r.timing.calls.completed+' 次 · 平均 '+(r.timing.calls.avgMs??'—')+' ms · P95 '+(r.timing.calls.p95Ms??'—')+' ms · P99 '+(r.timing.calls.p99Ms??'—')+' ms · 最大 '+(r.timing.calls.maxMs??'—')+' ms',
 '最慢交互（动作步 / 毫秒） '+(r.timing.calls.slowest.map(v=>v.tick+' / '+v.totalMs).join('，')||'无'),
 '最近交互（动作步 / 毫秒） '+(r.timing.calls.recent.map(v=>v.tick+' / '+v.totalMs+(v.ok?'':' 失败')).join('，')||'无')]:[]),
 '准备 '+r.timing.prepareSec+' s · 模拟 '+r.timing.simulationSec+' s · 写盘 '+r.timing.writeSec+' s · 总墙钟 '+r.timing.wallSec+' s · 加速 '+r.timing.speedup+' 倍',
 '阈值按步和米计，详情见工具说明。','`'+JSON.stringify(r.thresholds)+'`',''].join('\n')
}
async function execute(o){
 fs.mkdirSync(o.dir,{recursive:true})
 const rows=[],events=[],files={inputs:'inputs.csv',events:'events.jsonl',anomalies:'anomalies.jsonl',report:'report.json',readme:'report.md'}
 const journal=session.journal(o,rows,events),samples=[]
 const collisions=[]
 let init=null,phase='engine',engineMs=0,lastPulse=0,lastFrame=-1,latest
 function pulse(state,force=false){
  if(!o.progress||!process.connected)return
  const t=now()
  if(force||t-lastPulse>=1000){
   lastPulse=t
   process.send({kind:'progress',tick:state?.tick??0,score:state?.score??0,phase})
  }
 }
 let log='',bytes=0,logTick=null,debugTruncated=false
 if(o.debugLog)files.debug='debug.jsonl'
 function collect(text){
  const row=JSON.stringify({tick:logTick,phase:logTick==null?'init':'next',text})+'\n'
  const size=Buffer.byteLength(row)
  if(text.length>=2048)debugTruncated=true
  if(bytes+size>65536){debugTruncated=true;return}
  bytes+=size;log+=row
 }
 files.snapshots='snapshots.csv'
 const at=f=>path.join(o.dir,f),put=(name,s)=>fs.writeFileSync(at(files[name]),s)
 const {level,seed,mode,ticks,diagnostics}=o
 let serial=null,frameFile,analyzer,engine,bot,sha=null,stopped='timeLimit',error=null,simAt=null,writeMs=0,callMs=0,botMs=0,finished=false
 const started=new Date(o.launch).toISOString()
 const record=(s,end=false)=>{
  if(frameFile==null||s.tick===lastFrame||s.tick<o.fromTick||s.tick>o.toTick)return
  if(!end&&s.tick!==o.fromTick&&s.tick!==o.toTick&&(s.tick-o.fromTick)%o.statesEvery)return
  const t=now();fs.writeFileSync(frameFile,JSON.stringify(s)+'\n');lastFrame=s.tick;writeMs+=now()-t
 }
 try{
  const engineAt=now()
  const rawWarn=console.warn;console.warn=()=>{}
  try{engine=await require('./engine.cjs').open(level,seed,o.collisionLog?{fromTick:o.fromTick,toTick:o.toTick}:null)}finally{console.warn=rawWarn}
  const map=engine.map();let state={...engine.state(),gameEvents:[]}
  latest=state;engineMs=now()-engineAt;phase='input'
  analyzer=new Analyzer(state,diagnostics)
  if(o.states){files.states='states.jsonl';frameFile=fs.openSync(at(files.states),'wx');record(state)}
  if(!fs.statSync(o.src,{throwIfNoEntry:false})?.isFile())fail('没有输入文件 '+o.src,null,'file',1)
  sha=hash(o.src)
  if(mode==='replay'){
   const saved=session.replayText(o,parseText)
   if(saved){serial=saved.moves;sha=crypto.createHash('sha256').update(saved.data).digest('hex')}
   else serial=parse(o.src,ticks,true)
  }
  else{
   const t=now()
   phase='init';pulse(state,true)
   bot=require('./internal/bot-host.cjs').create(budget,o.debugLog?collect:null,m=>{
    if(m.phase==='init')init=m
    else samples.push(m)
   })
   try{await bot.init(fs.readFileSync(o.src,'utf8'),map)}finally{botMs=now()-t}
  }
  let request=null
  function ask(snapshot){
   logTick=snapshot.tick
   const t=now()
   return bot.next(snapshot).then(value=>{callMs+=now()-t;return {value}},error=>{callMs+=now()-t;return {error}})
  }
  phase=bot?'next':'replay';pulse(state,true);simAt=now()
  for(let i=0;i<ticks;i++){
   let moves
   if(bot){
    const reply=await (request??ask(state))
    request=null
    if(reply.error)throw reply.error
    moves=actions(reply.value,i+1)
   }else{
    moves=serial[i]
    if(!moves)fail('回放缺少第 '+(i+1)+' 步',null,'tick',i+1)
   }
   phase='engine'
   const f=session.advance(engine,map,moves)
   if(o.collisionLog)collisions.push(...f.collisions)
   state=f.state
   phase=bot?'next':'replay'
   pulse(state)
   // Overlap analysis only. Never start a timed call before synchronous checkpoint/state I/O.
   const checkpoint=journal.due()
   if(bot&&!f.finished&&i+1<ticks&&!checkpoint&&frameFile==null)request=ask(state)
   analyzer.step(state,moves,f.events)
   rows.push(moves);events.push(...f.events);latest=state
   phase='output';record(state);if(checkpoint)writeMs+=journal.flush(state,sha)
   phase=bot?'next':'replay'
   if(f.finished&&state.tick<18000){stopped=state.broken?'cargoSettled':'allDelivered';finished=true;break}
  }
  if(ticks<18000&&!finished)stopped='shortTest'
 }catch(e){stopped='interrupted';error={seed,level,phase,completedTick:rows.length,failedTick:phase==='init'||phase==='output'?null:e.tick??rows.length+1,playerId:e.playerId??null,field:e.field??null,message:String(e.message??e).slice(0,4000),code:e.code??null,file:path.basename(o.src),frames:e.frames??[]}}
 finally{if(bot)bot.close();engine?.close();if(frameFile!=null){try{if(latest)record(latest,true)}finally{fs.closeSync(frameFile)}}}
 if(!analyzer)throw Error(error?.message||'引擎初始化失败')
 const stats=analyzer.finish(!!error)
 const raw=session.groupLoops(stats)
 const {missRuns,...facts}=diag.summarize(events,latest)
 Object.assign(stats,facts,{missRunCount:missRuns.length,longestMissRuns:missRuns.filter(q=>q.count>1).sort((a,b)=>b.count-a.count).slice(0,5)})
 files.rawAnomalies='anomalies.raw.jsonl'
 if(o.range)files.rangeEvents='events.range.jsonl'
 if(stats.accounting.firstMismatch&&!error){error={level,seed,completedTick:rows.length,failedTick:stats.accounting.firstMismatch.tick,message:'引擎计分核对异常',code:'ENGINE_AUDIT'};stopped='accountingMismatch'}
 const writeAt=now()
 const lines=arr=>arr.map(v=>JSON.stringify(v)+'\n').join('')
 if(o.collisionLog){files.collisions='collisions.jsonl';put('collisions',lines(collisions))}
 if(missRuns.length){
  files.misses='misses.jsonl';put('misses',lines(missRuns))
  files.compactEvents='events.compact.jsonl';put('compactEvents',lines(events.filter(e=>e.type!=='miss')))
 }
 put('rawAnomalies',lines(raw))
 if(o.range)put('rangeEvents',lines(events.filter(e=>e.tick>=o.fromTick&&e.tick<=o.toTick)))
 put('inputs',csv(rows));put('events',lines(events));put('anomalies',lines(stats.anomalies))
 const status=error?'failed':ticks===18000?'complete':'short'
 const calls=session.timings(samples)
 if(error?.code==='BOT_TIMEOUT'){
  const sample=error.phase==='init'?init:calls.recent.at(-1)
  error.timeout={...sample,peers:diag.peers(o.batchPid),jobs:o.jobs??1}
 }
 const timing={engineMs:fix(engineMs),init,calls,prepareSec:fix(((simAt??writeAt)-performance.now()+Date.now()-o.launch)/1000),simulationSec:simAt?fix((writeAt-simAt-writeMs)/1000):0,botStartupMs:fix(botMs),botCallsMs:fix(callMs),avgCallMs:calls.avgMs}
 const r={...version,exportRange:{fromTick:o.fromTick,toTick:o.toTick,statesEvery:o.statesEvery},debugTruncated,started,seed,level,status,stopReason:stopped,mode,program:path.basename(o.src),sha256:sha,requestedTicks:ticks,diagnostics,budget,thresholds:limits,files,...stats,error,timing}
 put('snapshots',reports.snapshots(r))
 if(o.debugLog)put('debug',log)
 for(let pass=0;pass<2;pass++){
  timing.writeSec=fix((now()-writeAt+writeMs)/1000);timing.wallSec=(Date.now()-o.launch)/1000;timing.speedup=fix(stats.gameSec/Math.max(.001,timing.wallSec))
  put('readme',markdown(r));session.atomic(at(files.report),json(r))
 }
 journal.clear()
 return {level,seed,status,stopReason:stopped,remainingCargo:r.remainingCargo,summaryPath:o.rel,program:r.program,sha256:sha,score:r.score,fullScore:r.fullScore,ticks:r.ticks,gameSec:r.gameSec,wallSec:timing.wallSec,speedup:timing.speedup,anomalyCount:stats.anomalies.length,mechanics:r.mechanics,error}
}
if(process.send)process.once('message',v=>execute(v).then(r=>process.send(r,()=>process.disconnect())).catch(e=>{console.error(e.message);process.exit(1)}))
else main().catch(e=>{console.error(e.message);process.exitCode=1})

