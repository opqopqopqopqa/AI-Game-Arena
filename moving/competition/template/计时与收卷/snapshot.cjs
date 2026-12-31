'use strict'
// Windows only. The helper never parses or executes the submitted program.
// FileShare.Read refuses existing write handles, even when they allow other readers.
// Read while holding that share mode, then close before writing the response.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {spawn,spawnSync}=require('node:child_process')
const {createInterface}=require('node:readline')
const bot=path.resolve(__dirname,'../选手工作区/bot.cjs')
const dir=path.join(__dirname,'本场记录')
const exe=path.join(dir,'ReadSaved.exe')
const opts={windowsHide:true,cwd:__dirname}
const args=[]
function prepare(){
 if(fs.existsSync(exe))return
 if(process.platform!=='win32')throw Error('收卷模板需要本机 Windows 和 .NET Framework 4.x。')
 const win=process.env.SystemRoot||'C:\\Windows'
 const csc=['Framework64','Framework'].map(x=>path.join(win,'Microsoft.NET',x,'v4.0.30319','csc.exe')).find(x=>fs.existsSync(x))
 if(!csc)throw Error('未找到 Windows .NET Framework 4.x 编译器，请报告主办方。')
 fs.mkdirSync(dir,{recursive:true})
 const target=path.join(dir,'read-'+crypto.randomUUID()+'.exe')
 try{
  const p=spawnSync(csc,['/nologo','/codepage:65001','/target:exe','/optimize+','/out:'+target,path.join(__dirname,'ReadSaved.cs')],{...opts,timeout:15000,env:{...process.env,TMP:dir,TEMP:dir}})
  if(p.status!==0)throw Error('无法准备只读收卷组件，请在本机 NTFS 目录检查 .NET Framework 与权限。')
  try{fs.linkSync(target,exe)}catch(e){if(e.code!=='EEXIST')throw e}
 }finally{try{fs.unlinkSync(target)}catch{}}
}
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
function stat(limit){
 const a=fs.lstatSync(bot,{bigint:true})
 if(!a.isFile())return {reason:'not-file'}
 if(!a.size)return {reason:'empty'}
 if(Number.isFinite(limit)&&(a.mtimeNs>BigInt(limit)*1000000n||a.ctimeNs>BigInt(limit)*1000000n))return {reason:'late'}
 return {stamp:[a.dev,a.ino,a.size,a.mtimeNs,a.ctimeNs].join('/'),mtime:Number(a.mtimeNs/1000000n),mtimeNs:String(a.mtimeNs),ctimeNs:String(a.ctimeNs),bytes:Number(a.size)}
}
function probe(limit){try{return stat(limit)}catch(e){return {reason:e.code==='ENOENT'?'missing':'unavailable'}}}
function finish(a,reply,limit,now){
 if(reply==='writing'||reply==='unavailable')return {reason:reply}
 if(!reply.startsWith("ok "))return {reason:'reader'}
 try{
  const buf=Buffer.from(reply.slice(3),'base64'),b=probe(limit)
  if(b.reason)return b
  if(b.stamp!==a.stamp||buf.length!==a.bytes)return {reason:'changed'}
  return {stamp:b.stamp,data:{mtime:b.mtime,mtimeNs:b.mtimeNs,ctimeNs:b.ctimeNs,observedAt:now(),bytes:buf.length,sha256:sha(buf),data:buf.toString('base64')}}
 }catch{return {reason:'unavailable'}}
}
function read(limit,now=Date.now){
 const a=probe(limit)
 if(a.reason)return a
 try{prepare()}catch{return {reason:'reader'}}
 const p=spawnSync(exe,args,{...opts,maxBuffer:Math.max(1024*1024,a.bytes*2+4096),encoding:'utf8',input:'check\r\n',timeout:5000})
 return finish(a,p.status===0?p.stdout.trim():'',limit,now)
}
// A single warm reader per guard avoids a process launch per keystroke.
// Its stdin is a pipe owned by the guard. EOF also shuts it down on guard failure.
function reader(){
 let ch,wait
 function close(){
  const p=ch;ch=null
  if(p){p.stdin.destroy();try{p.kill()}catch{}}
  if(wait)wait('')
 }
 function open(){
  const p=ch=spawn(exe,args,{...opts,stdio:['pipe','pipe','ignore']})
  const stop=()=>{if(ch===p)close()}
  p.once('error',stop);p.once('exit',stop);p.stdin.on('error',stop)
  createInterface({input:p.stdout}).on('line',line=>{if(p===ch&&wait)wait(line.trim())})
 }
 async function sample(limit,now=Date.now){
  const a=probe(limit)
  if(a.reason)return a
  if(wait)throw Error('读取器繁忙')
  if(!ch)try{prepare();open()}catch{return {reason:'reader'}}
  const reply=await new Promise(resolve=>{
   const timeout=setTimeout(close,1800)
   wait=value=>{clearTimeout(timeout);wait=null;resolve(value)}
   ch.stdin.write('check\r\n')
  })
  return finish(a,reply,limit,now)
 }
 return {sample,close}
}
module.exports={prepare,read,reader,probe,sha}
