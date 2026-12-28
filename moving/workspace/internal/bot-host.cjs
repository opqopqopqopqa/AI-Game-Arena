'use strict'
const {spawn}=require('node:child_process')
// This function is evaluated in the participant realm. No host callbacks are injected.
function runtime(){
 'use strict'
 const parse=JSON.parse,stringify=JSON.stringify,finite=Number.isFinite,str=String
 const own=Object.getOwnPropertyDescriptor,dict=Object.create,cache=dict(null)
 let bot,logs='',enabled=false
 const log=(...args)=>{
  if(!enabled||logs.length>=2048)return
  try{
   let line=''
   for(const v of args){
    const part=typeof v==='string'?v:stringify(v)
    line+=(line?' ':'')+(part??str(v)).slice(0,2048)
    if(line.length>=2048)break
   }
   logs+=(line+'\n').slice(0,2048-logs.length)
  }catch{logs+='[无法记录]\n'}
 }
 function fail(e){
  const out=dict(null)
  out.message='参赛程序抛出异常'
  try{
   const msg=typeof e==='string'?e:own(e,'message')?.value
   if(typeof msg==='string')out.message=msg.slice(0,4000)
   if(e instanceof Error&&typeof e.stack==='string')out.stack=e.stack.slice(0,4096)
  }catch{}
  return '!'+stringify(out)
 }
 function encode(k,v){
  const type=typeof v
  if(type==='number'&&!finite(v))return str(v)
  if(type==='undefined'||type==='bigint'||type==='function'||type==='symbol')return '<'+type+'>'
  return v
 }
 return Object.freeze({
  init(factory,raw,debug){
   try{
    enabled=debug
    if(enabled)globalThis.console=Object.freeze({log,info:log,debug:log,warn:log,error:log})
    const mod={exports:{}}
    factory(mod,mod.exports)
    if(typeof mod.exports!=='function')throw Error('须导出 createBot 函数')
    bot=mod.exports(parse(raw))
    if(!bot||typeof bot.next!=='function')throw Error('createBot 必须返回带 next 方法的对象')
    return ''
   }catch(e){return fail(e)}
  },
  next(raw){
   try{
    const state=parse(raw),items=state.items
    for(let j=0;j<items.length;j++){
     if(items[j]!==null)cache[j]=items[j]
     const q=cache[j]
     items[j]={...q,center:{...q.center},velocity:{...q.velocity},rotation:{...q.rotation},angularVelocity:{...q.angularVelocity},holders:[...q.holders]}
    }
    return stringify(bot.next(state),encode)
   }catch(e){return fail(e)}
  },
  drain(){const s=logs;logs='';return s}
 })
}
function host(runtime){
 'use strict'
 const vm=require('node:vm')
 const context=vm.createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false},microtaskMode:'afterEvaluate'})
 new vm.Script('const __runner=('+runtime.toString()+')()').runInContext(context)
 const drain=new vm.Script('__runner.drain()')
 let next,remaining=0
 let hostStart,compileMs,initMs
 function send(payload){
  if(remaining>0){
   const logs=drain.runInContext(context)
   if(typeof logs==='string'&&logs){payload.logs=logs.slice(0,2048);remaining-=Buffer.byteLength(payload.logs)}
  }
  payload.hostMs=performance.now()-hostStart
  if(compileMs!=null){payload.compileMs=compileMs;payload.initMs=initMs;compileMs=initMs=null}
  process.send(payload)
 }
 function failure(message,stack){
  const frames=[]
  if(typeof stack==='string')for(const match of stack.matchAll(/bot\.cjs:(\d+)(?::(\d+))?/g)){
   frames.push({line:+match[1],column:match[2]?+match[2]:null})
   if(frames.length===4)break
  }
  if(frames[0]&&!frames[0].column&&typeof stack==='string'){
   const caret=stack.split('\n')[2]?.indexOf('^')
   if(caret>=0)frames[0].column=caret+1
  }
  send({ok:false,message:typeof message==='string'?message.slice(0,4000):'参赛程序异常',frames})
 }
 process.on('message',raw=>{
  hostStart=performance.now()
  try{
   const initializing=!next
   let value
   if(initializing){
    const {source,map,debug}=JSON.parse(raw)
    remaining=debug?65536:0
    context.__packet=JSON.stringify(map)
    const code=source.replace(/^\uFEFF/,'').replace(/^#![^\n]*/, '')
    let factory
    try{
     factory=vm.compileFunction('"use strict";\n'+code,['module','exports'],{parsingContext:context,filename:'bot.cjs',lineOffset:-1})
    }catch(e){return failure(e.message,e.stack)}
    context.__factory=factory
    compileMs=performance.now()-hostStart
    const initAt=performance.now()
    value=new vm.Script('__runner.init(__factory,__packet,'+!!debug+')').runInContext(context)
    initMs=performance.now()-initAt
    next=new vm.Script('__runner.next(__packet)')
   }else{
    context.__packet=raw
    value=next.runInContext(context)
   }
   if(typeof value!=='string')return failure('动作返回值为空')
   if(value.startsWith('!')){
    const err=JSON.parse(value.slice(1))
    return failure(err.message,err.stack)
   }
   if(initializing)return send({ok:true})
   if(Buffer.byteLength(value)>32768)return failure('动作返回值超过 32 KiB（UTF-8）')
   send({ok:true,value})
  }catch{process.send({ok:false,message:'程序执行或数据转换失败'})}
 })
}

exports.create=function(budget,onLog,onTiming){
 const child=spawn(process.execPath,['--permission','--max-old-space-size='+budget.maxHeapMB,'-e','('+host.toString()+')('+runtime.toString()+')'],{env:{},serialization:'advanced',stdio:['ignore','ignore','pipe','ipc'],windowsHide:true})
 let lastItems=[]
 function packet(data){
  if(!data.items)return JSON.stringify(data)
  const items=data.items.map((q,i)=>q===lastItems[i]?null:q)
  lastItems=data.items
  return JSON.stringify({...data,items})
 }
 let pending=null,ended=null,text=''
 const stop=()=>{if(child.exitCode===null&&!child.killed)child.kill('SIGKILL')}
 const rejectAll=e=>{ended=e;if(pending){clearTimeout(pending.timer);pending.record(false);pending.reject(e);pending=null}}
 child.on('error',rejectAll)
 child.stderr.on('data',v=>{text=(text+v.toString()).slice(-700)})
 child.on('exit',(code,sig)=>rejectAll(Object.assign(Error('参赛程序退出 '+(sig||code)+' '+text),{code:'BOT_EXIT'})))
 child.on('message',m=>{
  if(!pending)return
  const {resolve,reject,record}=pending;clearTimeout(pending.timer);pending=null
   record(m.ok,m)
  if(onLog&&typeof m.logs==='string')onLog(m.logs)
  if(!m.ok)return reject(Object.assign(Error(m.message),{code:'BOT_ERROR',frames:m.frames||[]}))
  try{resolve(m.value?JSON.parse(m.value):null)}catch(e){reject(e)}
 })
 function call(data,ms){
  return new Promise((resolve,reject)=>{
   if(ended)return reject(ended)
   const start=performance.now(),raw=packet(data),sent=performance.now()
   let writeAt=null
   const record=(ok,m)=>{
    const totalMs=performance.now()-start,packetMs=sent-start,hostMs=m?.hostMs??null
    const waitMs=totalMs-packetMs
    onTiming?.({ok,totalMs,packetMs,hostMs,otherMs:hostMs==null?null:Math.max(0,waitMs-hostMs),
     budgetMs:ms,waitMs,ipcWriteMs:writeAt==null?null:writeAt-sent,...(!m?{timerLagMs:Math.max(0,waitMs-ms)}:{}),
     ...(data.source!==undefined?{phase:'init',compileMs:m?.compileMs??null,initMs:m?.initMs??null}:{phase:'next',tick:data.tick+1})})
   }
   const timer=setTimeout(()=>{rejectAll(Object.assign(Error('参赛程序超时 '+ms+' ms'),{code:'BOT_TIMEOUT'}));stop()},ms)
   pending={resolve,reject,timer,record}
   child.send(raw,e=>{writeAt=performance.now();if(e)rejectAll(e)})
  })
 }
 return {init:(source,map)=>call({source,map,debug:!!onLog},budget.initMs),next:s=>call(s,budget.stepMs),close:stop}
}
