'use strict'
// Organizer entry. Never starts a match, never imports the participant's program.
const timer=require('./timer.cjs'),fs=require('node:fs'),path=require('node:path'),{sha}=require('./snapshot.cjs')
async function run(){
 const s=timer.session()
 if(!s){console.log('本目录尚未开赛，未启动计时。');return 2}
 const state=timer.update(s)
 if(!state.done){
  await timer.ensure(s)
  const fresh=timer.update(s)
  if(!fresh.done){console.log(fresh.text+'\n本场监考及备用进程已就绪，尚未收卷。');return 2}
 }
 const dir=path.join(__dirname,'最终提交')
 const rec=JSON.parse(fs.readFileSync(path.join(dir,'收卷回执.json'),'utf8'))
 const bytes=fs.readFileSync(path.join(dir,'bot.cjs'))
 const lock=timer.frozen()
 if(rec.sessionId!==s.id||rec.start!==s.start||rec.deadline!==s.end||rec.open!==s.open||
    rec.sha256!==sha(bytes)||rec.bytes!==bytes.length||!Buffer.from(lock.data,'base64').equals(bytes)||
    (rec.submitted===s.end?rec.mode!=='150 分钟强制交卷':rec.mode!=='主动交卷'))throw Error('本场、回执与文件不一致，请保留现场。')
 console.log('核验通过。冻结记录、收卷回执和最终文件一致。\n'+rec.mode+'  '+new Date(rec.submitted).toLocaleString('zh-CN',{hour12:false})+
 '\nSHA-256 '+rec.sha256+'\n来源 '+rec.source+'\n'+path.join(dir,'bot.cjs'))
 if(rec.fallback)console.log('注意：已回退，原因 '+rec.fallbackReason+'，请主办方复核。')
 return 0
}
run().then(code=>{process.exitCode=code}).catch(e=>{console.error('核验失败。'+e.message);process.exitCode=1})
