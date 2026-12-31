'use strict'
const {advance}=require('./internal/session.cjs')
const {parseText}=require('./input.cjs')
exports.createReader=async function createReader(level=3,seed=2026,csv=''){
 if(![1,2,3,4].includes(level)||!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('关卡或种子无效')
 if(typeof csv!=='string'||(!/[\r\n]/.test(csv)&&/\.csv\s*$/i.test(csv)))throw new TypeError("createReader 第三个参数需要 CSV 文本。若传入了文件路径，请先用 fs.readFileSync(csvPath, 'utf8') 读取内容。")
 const frames=csv?parseText(csv,0):[]
 const g=await require('./engine.cjs').open(level,seed)
 const map=g.map()
 let events=[]
 let n=0,done=false,closed=false
 const check=()=>{if(closed)throw Error('已关闭')}
 return Object.freeze({
  getMapInfo(){check();return g.map()},
  getGameState(){check();return {...g.state(),gameEvents:structuredClone(events)}},
  next(){check();if(done||n>=frames.length)return false;const f=advance(g,map,frames[n++]);done=f.finished;events=f.events;return true},
  close(){if(!closed){closed=true;g.close()}}
 })
}
