#!/usr/bin/env node
'use strict'
const fs=require('node:fs'), path=require('node:path'), {spawnSync}=require('node:child_process')
const {parseArgs}=require('node:util')
const root=__dirname
function main(){
 const {values:o}=parseArgs({options:{
   seed:{type:'string',default:'2026'},level:{type:'string',default:'all'},
   seconds:{type:'string',default:'300'},bot:{type:'string',default:'starter'},
   help:{type:'boolean'}
 }})
 if(o.help)return console.log('node challenge.cjs --seed 2026 --level all --seconds 300 --bot starter\n--bot starter | 01 … 08 | ./my-bot.cjs\n--level all | 1 … 4   --seconds 1 … 300   --seed 0 … 4294967295')
 if(!/^\d{1,10}$/.test(o.seed)||Number(o.seed)>4294967295)throw Error('种子必须为 0 至 4294967295 的整数')
 if(!/^(all|[1-4])$/.test(o.level))throw Error('关卡应为 1 至 4 或 all')
 if(!/^\d{1,3}$/.test(o.seconds)||+o.seconds<1||+o.seconds>300)throw Error('时长必须为 1 至 300 整秒')
 const scope=path.join(root,'workspace'),seed=Number(o.seed)
 let file=path.resolve(o.bot),id='custom'
 if(o.bot==='starter'){file=path.join(scope,'starter.cjs');id='starter'}
 if(/^0?[1-8]$/.test(o.bot)){
   id=o.bot.padStart(2,'0')
   const botDir=fs.readdirSync(path.join(root,'bots')).find(x=>x.startsWith(id+'-'))
   file=path.join(root,'bots',botDir,'bot.cjs')
 }
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()||!file.endsWith('.cjs'))throw Error('未找到 .cjs 程序，请检查 --bot')
 const dir=path.join(root,'runs',[seed,id,Date.now(),require('node:crypto').randomUUID().slice(0,6)].join('-'))
 fs.mkdirSync(path.dirname(dir),{recursive:true})
 const tmp=path.join(root,'runs','.tmp');fs.mkdirSync(tmp,{recursive:true})
 const cp=spawnSync(process.execPath,[path.join(scope,'simulate.cjs'),'--ai',file,'--seed',String(seed),'--level',o.level,'--seconds',String(+o.seconds),'--jobs','1','--out',dir],{
   cwd:scope,env:{...process.env,TEMP:tmp,TMP:tmp,TMPDIR:tmp},stdio:'inherit'})
 if(cp.error)throw cp.error
 let total=0,count=0,exported=0
 for(const level of [1,2,3,4]){
   const folder=path.join(dir,String(seed),'level'+level)
   const report=path.join(folder,'report.json')
   if(!fs.existsSync(report))continue
   const data=JSON.parse(fs.readFileSync(report,'utf8'))
   if(!['complete','short'].includes(data.status)||!data.ticks)continue
   const csv=fs.readFileSync(path.join(folder,'inputs.csv'),'utf8')
   const pack={format:'moving-1',version:'1.5.1',level,seed,score:data.score,ticks:data.ticks,bot:id,csv,seconds:+o.seconds,player:id==='custom'?path.basename(file,'.cjs'):id,entry:id==='custom'?'custom-'+require('node:crypto').createHash('sha256').update(fs.readFileSync(file,'utf8')).digest('hex').slice(0,12):id}
   const replay=path.join(dir,'L'+level+'.moving.json')
   fs.writeFileSync(replay,JSON.stringify(pack));exported++
   console.log('第 '+level+' 关 · '+data.score+' 分 · '+replay)
   if(data.status==='complete'){total+=data.score;count++}
 }
 if(count===4&&+o.seconds===300)console.log('四关练习合计',total)
 console.log('打开 index.html，进入「打开回放」，导入对应关卡的 .moving.json。')
 if(cp.status!==0||exported!==(o.level==='all'?4:1))throw Error('模拟未全部完成，请检查 '+dir)
}
try{main()}catch(e){console.error(e.message);process.exitCode=1}
