'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const snapshot=require('./snapshot.cjs'),{sha}=snapshot
const room=path.resolve(__dirname,'../选手工作区')
const work=path.join(__dirname,'本场记录'),final=path.join(__dirname,'最终提交')
const file=name=>path.join(work,name)
const history=file('备份')
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const fmt=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const tick = 60000
const openMinute = 120, endMinute = 150
const checkpoints=[...new Set([...Array.from({length:Math.floor((endMinute-1)/10)},(_,i)=>(i+1)*10),openMinute,endMinute-1])].sort((a,b)=>a-b)
const note=path.join(room,'时间提醒.txt')
function nextAt(s,now=Date.now()){
 return checkpoints.map(m=>s.start+m*tick).find(t=>t>now&&t<s.end)??s.end
}
function clock(ms){
 const n=Math.ceil(Math.max(0,ms)/1000)
 return Math.floor(n/60)+' 分 '+String(n%60).padStart(2,'0')+' 秒'
}
function warn(e){
 try{fs.appendFileSync(file('timer-error.txt'),fmt(Date.now())+' '+e.message+'\n')}catch{}
}
function put(f,value,exclusive=false){
 const tmp=f+'.'+crypto.randomUUID()+'.tmp'
 const content=typeof value==='object'&&!Buffer.isBuffer(value)?JSON.stringify(value,null,2)+'\n':value
 try{
  fs.writeFileSync(tmp,content,{flag:'wx',flush:true})
  if(exclusive)fs.linkSync(tmp,f)
  else fs.renameSync(tmp,f)
  return true
 }catch(e){if(exclusive&&e.code==='EEXIST')return false;throw e}
 finally{try{fs.unlinkSync(tmp)}catch{}}
}
function session(){return fs.existsSync(file('start.json'))?json(file('start.json')):null}
function frozen(){return fs.existsSync(file('frozen.json'))?json(file('frozen.json')):null}
const reasonText={'not-file':'不是普通文件',missing:'文件缺失',empty:'文件为空',late:'文件在截止后发生变化',writing:'写入句柄未关闭',changed:'读取期间文件变化',unavailable:'文件暂不可读',reader:'只读组件不可用'}
function start(){
 if(session())return
 const now=Date.now()
 snapshot.prepare()
 const first=snapshot.read(Infinity,Date.now)
 if(!first.data)throw Error('无法读取初始 bot.cjs，'+reasonText[first.reason])
 const s={id:crypto.randomUUID(),start:now,open:now+openMinute*tick,end:now+endMinute*tick,initial:first.data}
 if(first.data.observedAt>=s.end)throw Error('开赛准备超时')
 fs.mkdirSync(history,{recursive:true})
 put(file('start.json'),s,true)
}
function valid(x,s,backup=true){
 if(!x||!Number.isSafeInteger(x.mtime)||!Number.isSafeInteger(x.observedAt)||x.observedAt<s.start||
  (backup&&x.observedAt>s.end)||!Number.isSafeInteger(x.bytes)||x.bytes<1||typeof x.data!=='string')return false
 // Keep NTFS timestamps exact through publication. mtime is for display only.
 const cutoff=BigInt(s.end)*1000000n
 if(!/^-?\d{1,22}$/.test(x.mtimeNs)||!/^-?\d{1,22}$/.test(x.ctimeNs)||
    BigInt(x.mtimeNs)>cutoff||BigInt(x.ctimeNs)>cutoff||Number(BigInt(x.mtimeNs)/1000000n)!==x.mtime)return false
 const b=Buffer.from(x.data,'base64')
 return b.length===x.bytes&&b.toString('base64')===x.data&&sha(b)===x.sha256
}
const version=x=>x.observedAt+'-'+x.sha256+'.json'
function backup(s,sample=snapshot.read(s.end,Date.now)){
 const x=sample.data
 if(!valid(x,s)||Date.now()>=s.end||frozen())return false
 fs.mkdirSync(history,{recursive:true})
 put(path.join(history,version(x)),{...x,sessionId:s.id},true)
 // last.json is only a convenience mirror. Recovery checks immutable versions first.
 let previous
 try{previous=json(file('last.json'))}catch{}
 if(!previous||!valid(previous,s)||previous.observedAt<=x.observedAt)put(file('last.json'),{...x,sessionId:s.id})
 return true
}
function latest(s){
 let names=[]
 try{names=fs.readdirSync(history).filter(n=>/^\d+-[0-9a-f]{64}\.json$/.test(n)).sort((a,b)=>parseInt(b)-parseInt(a))}catch(e){warn(e)}
 let mirror=null,skipped=0
 try{const x=json(file('last.json'));if(x.sessionId===s.id&&valid(x,s))mirror=x}catch{}
 for(const n of names){
  try{
   if(mirror&&mirror.observedAt>parseInt(n))break
   const x=json(path.join(history,n))
   if(x.sessionId===s.id&&valid(x,s)&&version(x)===n)return {x,source:'备份/'+n,skipped}
  }catch{}
  skipped++
 }
 if(mirror)return {x:mirror,source:'last.json',skipped}
 if(valid(s.initial,s))return {x:s.initial,source:'start.json',skipped}
 throw Error('没有可核验的截止前备份，请主办方保留现场。')
}
function state(s,now){
 if(!s)return '尚未开赛。收到开赛指令后运行 node start.cjs。'
 const left='距强制交卷 '+clock(s.end-now)
 if(now>=s.end)return endMinute+' 分钟已到，停止修改。'
 if(now<s.open)return '暂不能交卷。距允许交卷 '+clock(s.open-now)+'，'+left+'。'
 return '现在可以主动交卷，'+left+'。'
}
function freeze(s,now,sample){
 const existing=frozen()
 if(existing)return existing
 if(now<s.open)throw Error(state(s,now))
 let current=sample||snapshot.read(s.end,Date.now)
 // A manual read may straddle the deadline. Never accept a post-deadline write.
 if(now<s.end&&Date.now()>=s.end)current=snapshot.read(s.end,Date.now)
 const when=Date.now(),forced=when>=s.end
 if(!current.data&&!forced)throw Error('未交卷，'+reasonText[current.reason]+'。请保存后重试。')
 const fallback=!current.data
 const {x,source,skipped}=fallback?latest(s):{x:current.data,source:'bot.cjs',skipped:0}
 if(!valid(x,s,fallback))throw Error('候选文件校验失败')
 const r={...x,sessionId:s.id,start:s.start,open:s.open,deadline:s.end,submitted:forced?s.end:when,recorded:when,
  mode:forced?endMinute+' 分钟强制交卷':'主动交卷',fallback,fallbackReason:fallback?current.reason:null,source,skipped}
 put(file('frozen.json'),r,true)
 return frozen()
}
function publish(s,r){
 if(r.sessionId!==s.id||r.deadline!==s.end||r.start!==s.start||r.open!==s.open||!(r.submitted>=s.open&&r.submitted<=s.end)||
    !valid(r,s,r.fallback))throw Error('冻结记录校验失败，须由主办方核对。')
 fs.mkdirSync(final,{recursive:true})
 const {data,...receipt}=r,target=path.join(final,'bot.cjs'),record=path.join(final,'收卷回执.json')
 if(!fs.existsSync(target))put(target,Buffer.from(data,'base64'),true)
 if(sha(fs.readFileSync(target))!==r.sha256)throw Error('收卷文件与冻结记录不符，请主办方核对。')
 if(!fs.existsSync(record))put(record,{...receipt,time:fmt(r.submitted)},true)
 const copy=json(record)
 if(!Object.entries(receipt).every(([k,v])=>Object.is(v,copy[k])))throw Error('收卷回执与冻结记录不符，请主办方核对。')
 return r.mode+'完成。收卷时间 '+fmt(r.submitted)+'，距截止 '+clock(r.deadline-r.submitted)+'。\nSHA-256 '+r.sha256+
  (r.fallback?'\n'+reasonText[r.fallbackReason]+'，已使用截止前备份 '+r.source+'。':'')+'\n已锁定提交，请停止修改。'
}
function reminders(s,now){
 const list=[]
 for(const m of checkpoints){
  if(now<s.start+m*tick)break
  const text='[第 '+m+' 分钟] '+state(s,s.start+m*tick),marker=file('minute-'+m+'.txt')
  try{if(!fs.existsSync(marker))put(marker,text,true)}catch(e){warn(e)}
  list.push(text)
 }
 return list
}
function update(s,mode='',sample=null){
 if(!s)return {text:state(null),done:false,list:[],eligible:false}
 const now=Date.now(),eligible=now>=s.open
 let r=frozen()
 if(!r&&(now>=s.end||(mode==='confirm'&&eligible)))r=freeze(s,now,sample)
 if(r){
  const text=publish(s,r)
  return {text,done:true,eligible:true,list:reminders(s,r.submitted)}
 }
 const text='开赛 '+fmt(s.start)+' ｜ 允许交卷 '+fmt(s.open)+' ｜ 截止 '+fmt(s.end)+'\n'+state(s,now)
 return {text,done:false,eligible,list:reminders(s,now)}
}
const roles=['guard','sentinel']
const lockPath=role=>file(role+'.pid')
const beatPath=role=>file(role==='guard'?'heartbeat':'heartbeat-sentinel')
function pidOf(role){try{return Number(fs.readFileSync(lockPath(role),'utf8'))}catch{return 0}}
function running(pid){
 if(!Number.isSafeInteger(pid)||pid<1)return false
 try{process.kill(pid,0);return true}catch{return false}
}
function alive(s,role){
 try{
  const pid=pidOf(role),beat=json(beatPath(role)),age=Date.now()-beat.at
  return beat.id===s.id&&beat.role===role&&pid===beat.pid&&age>=0&&age<3500&&running(pid)
 }catch{return false}
}
function spawnRole(role){
 const p=spawn(process.execPath,[__filename,role],{cwd:__dirname,detached:true,windowsHide:true,stdio:'ignore'})
 p.on('error',warn);p.unref()
}
function claim(s,role){
 const lock=lockPath(role)
 if(fs.existsSync(lock)){
  const prev=pidOf(role)
  if(alive(s,role))return false
  // A competing process may just have linked its PID and not yet its first beat.
  if(running(prev)&&Date.now()-fs.statSync(lock).mtimeMs<3500)return false
  if(pidOf(role)!==prev||alive(s,role))return false
  try{fs.unlinkSync(lock)}catch{return false}
 }
 return put(lock,String(process.pid),true)
}
async function writeNote(info,s){
 const text=info.done?info.text:info.text+'\n\n'+info.list.join('\n')+'\n'
 for(const ms of (info.done?[0,40,100,250,500,1000]:[0])){
  if(ms)await delay(ms)
  try{
   if(!info.done&&(Date.now()>=s.end||frozen()))return
   put(note,text);return
  }catch(e){if(ms===1000||!info.done)warn(e)}
 }
}
async function guard(role='guard'){
 const s=session(),primary=role==='guard',peer=primary?'sentinel':'guard'
 if(!s||!claim(s,role))return
 const reader=snapshot.reader()
 let second=-1,lastMark=0,lastStamp='',lastHash='',beat=-Infinity,launch=Date.now()+700,lastAudit=0,dirty=true,watcher
 const mine=()=>pidOf(role)===process.pid
 try{
  if(primary)try{
   watcher=fs.watch(room,(_,name)=>{if(!name||name.toLowerCase()==='bot.cjs')dirty=true})
   watcher.on('error',warn)
  }catch(e){warn(e)}
  for(;;){
   if(!mine())return
   try{
    const now=Date.now()
    if(now-beat>=800){
     put(beatPath(role),{id:s.id,role,pid:process.pid,at:now})
     beat=now
    }
    if(frozen()||now>=s.end){
     // The second process also reconciles interrupted publication, without a status query.
     if(!primary&&!frozen()&&now<s.end+120&&alive(s,peer)){await delay(25);continue}
     const current=frozen()?null:await reader.sample(s.end,Date.now)
     if(!mine())return
     const info=update(s,'',current?.reason==='reader'?null:current)
     if(info.done){await writeNote(info,s);break}
    }
    if(now>=launch){
     if(!alive(s,peer)){spawnRole(peer);launch=now+1000}
     else launch=now+250
    }
    if(primary){
     const probe=snapshot.probe(s.end)
     if(!probe.reason&&(dirty||probe.stamp!==lastStamp||now-lastAudit>=30000)){
      dirty=false
      const q=await reader.sample(s.end,Date.now)
      if(!mine())return
      if(q.data){
       if(q.stamp!==lastStamp||q.data.sha256!==lastHash){
        if(backup(s,q)){lastStamp=q.stamp;lastHash=q.data.sha256}
       }
       lastAudit=now
      }else{
       dirty=true
       if(q.reason==='reader'&&now-lastAudit>=5000){warn(Error(reasonText.reader));lastAudit=now}
      }
     }
     const at=Date.now()
     if(at>=s.end||frozen())continue
     if(Math.floor(at/1000)!==second||at>=lastMark){
      const info=update(s)
      await writeNote(info,s)
      if(info.done)break
      second=Math.floor(at/1000);lastMark=nextAt(s,at)
     }
    }else if(now>=s.end-5000&&!lastStamp){
     // Warm up the independent reader before the final boundary.
     await reader.sample(s.end,Date.now);lastStamp='ready'
    }
   }catch(e){warn(e);await delay(180)}
   const now=Date.now()
   await delay(Math.max(2,Math.min(primary?80:180,nextAt(s,now)-now,s.end-now)))
  }
 }finally{
  watcher?.close();reader.close()
  try{if(mine())fs.unlinkSync(lockPath(role))}catch{}
 }
}
async function ensure(s){
 if(!s||frozen())return
 for(const role of roles)if(!alive(s,role))spawnRole(role)
 for(let i=0;i<80;i++){
  if(frozen()||roles.every(role=>alive(s,role)))return
  if(i===35)for(const role of roles)if(!alive(s,role))spawnRole(role)
  await delay(50)
 }
 throw Error('监考或备用进程未就绪，请主办方立即打开计时看板。原开赛时间不变。')
}
async function supervise(s){
 while(!frozen()){
  try{await ensure(s)}catch(e){warn(e)}
  if(Date.now()>=s.end)break
  await delay(500)
 }
 update(s)
}
async function standby(){
 const ready=path.join(__dirname,'standby.json')
 try{if(running(json(ready).pid))return}catch{}
 const expires=Date.now()+2*60*60*1000
 put(ready,{pid:process.pid,expires:fmt(expires)})
 try{
  while(!session()&&Date.now()<expires)await delay(250)
  if(session())await supervise(session())
 }finally{try{if(json(ready).pid===process.pid)fs.unlinkSync(ready)}catch{}}
}
async function watch(){
 let count=0,prev=''
 for(;;){
  const s=session(),info=update(s)
  if(info.list.length>count){console.log('\n\u0007'+info.list.slice(count).join('\n'));count=info.list.length}
  if(info.done){console.log('\n'+info.text);break}
  if(s)await ensure(s)
  if(prev!==info.text){
   if(!prev||!s||!prev.includes('截止'))console.log('\n'+info.text.split('\n')[0])
   if(s)process.stdout.write('\r'+info.text.split('\n')[1].padEnd(70))
   prev=info.text
  }
  await delay(s?Math.max(5,Math.min(250,nextAt(s)-Date.now())):250)
 }
}
async function main(mode='status'){
 if(mode==='standby')return standby()
 if(roles.includes(mode))return guard(mode)
 if(mode==='watch')return watch()
 if(!['start','status','submit','confirm','backup'].includes(mode))throw Error('用法：node match.cjs start | status | next | watch | backup | submit | confirm')
 if(mode==='start')start()
 const s=session()
 if(!s){console.log(state(s));return 2}
 const info=update(s,mode)
 if(!info.done)await ensure(s)
 const seen=file('displayed.json')
 let n=0
 try{n=json(seen).count}catch{}
 if(info.list.length>n){console.log(info.list.slice(n).join('\n'));try{put(seen,{count:info.list.length})}catch(e){warn(e)}}
 console.log(info.text)
 if(info.done)return ['status','confirm','submit'].includes(mode)?0:2
 if(mode==='confirm')return 3
 if(mode==='submit'){
  if(!info.eligible)return 3
  console.log('尚未锁定。确认放弃剩余时间并立即交卷，请运行 node match.cjs confirm。')
 }
 if(mode==='backup'){
  const q=snapshot.read(s.end,Date.now)
  if(!backup(s,q))throw Error('未确认备份，'+(reasonText[q.reason]||'已到期或锁定')+'。')
  const x=json(path.join(history,version(q.data)))
  if(!valid(x,s)||x.sessionId!==s.id||x.sha256!==q.data.sha256)throw Error('备份读回校验失败。')
  console.log('备份已核验，未交卷。SHA-256 '+x.sha256)
 }
 return 0
}
module.exports={main,session,update,frozen,nextAt,ensure}
if(require.main===module)main(process.argv[2]).then(code=>{process.exitCode=code||0}).catch(e=>{console.error(e.message);process.exitCode=1})

