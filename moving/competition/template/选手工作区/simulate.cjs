'use strict'
const timer=require('../计时与收卷/timer.cjs')
const path=require('node:path')
const {spawn}=require('node:child_process')
async function run(){
 process.chdir(__dirname)
 const firstRun=!timer.session()&&process.argv.slice(2).some(v=>v==='--ai'||v==='--replay')
 if(firstRun)console.log('首次调用模拟器，自动启动本场计时与收卷。')
 if(await timer.main(firstRun?'start':'status')!==0||timer.frozen()){
  console.log('请在开赛后、交卷前进行本地测试。')
  process.exitCode=2
  return
 }
 const s=timer.session()
 let n=timer.update(s).list.length
 const sim=spawn(process.execPath,[path.join(__dirname,'kit','simulate.cjs'),...process.argv.slice(2)],{stdio:'inherit'})
 let checking=false
 const monitor=setInterval(()=>{
  try{
  const info=timer.update(s)
  if(info.list.length>n){console.log(info.list.slice(n).join('\n'));n=info.list.length}
  if(info.done){console.log(info.text);clearInterval(monitor)}
  else if(!checking){checking=true;timer.ensure(s).catch(e=>console.error(e.message)).finally(()=>{checking=false})}
  }catch(e){console.error(e.message)}
 },1000)
 const exit=await new Promise((resolve,reject)=>{
  sim.on('error',reject);sim.on('close',code=>resolve(code??1))
 }).finally(()=>clearInterval(monitor))
 console.log(timer.update(s).text)
 process.exitCode=exit
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
