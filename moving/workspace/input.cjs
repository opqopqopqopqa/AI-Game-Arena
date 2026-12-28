'use strict'
const fs=require('node:fs')
const fields=['x','z','use','lock','jump','charge'],keys=[...fields,'spin']
const header=['tick',...[1,2].flatMap(i=>fields.map(k=>'p'+i+'_'+k))].join(',')
const flags=fields.slice(2)
function fail(message,playerId=null,field=null,tick=null){
 throw Object.assign(new Error(message),{playerId,field,tick})
}
function actions(pair,tick){
 if(!Array.isArray(pair)||pair.length!==2)fail('动作必须为长度为 2 的数组',null,'actions',tick)
 return pair.map((q,i)=>{
  const id='P'+(i+1),err=(k,msg)=>fail(id+'.'+k+' '+msg,id,k,tick)
  if(!q||typeof q!=='object'||Array.isArray(q))err('action','必须为对象')
  for(const k of Object.keys(q))if(!keys.includes(k))err(k,'未知字段')
  const v={x:0,z:0,use:false,lock:false,jump:false,charge:false,spin:0,...q}
  for(const k of ['x','z'])if(!Number.isFinite(v[k])||Math.abs(v[k])>1)err(k,'须为 -1 至 1 的有限数值，收到 '+String(v[k]))
  if(Math.hypot(v.x,v.z)>1+1e-12)err('x,z','向量长度超过 1')
  for(const k of flags)if(typeof v[k]!=='boolean')err(k,'必须为布尔值')
  if(![-1,0,1].includes(v.spin))err('spin','仅支持 -1、0、1')
  return v
 })
}
const extended=header+',p1_spin,p2_spin'
function parse(file,steps,allowShort=false){
 return parseText(fs.readFileSync(file,'utf8'),steps,allowShort)
}
function parseText(text,steps,allowShort=false){
 const lines=text.replace(/^\ufeff/,'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/)
 const first=lines.shift(),more=first===extended
 if(!more&&first!==header)fail('CSV 为空或表头不匹配',null,'header',1)
 if(lines.length>18000)fail('回放超过 18000 步',null,'tick',18001)
 const rows=lines.map((line,i)=>{
  const t=i+1,a=line.split(',')
  if(a.length!==(more?15:13))fail('第 '+t+' 步列数不符',null,'columns',t)
  if(a[0]!==String(t))fail('回放步号不连续，应为 '+t+'，收到 '+a[0],null,'tick',t)
  return actions([1,7].map((j,index)=>{
   const v={}
   for(const [k,f] of keys.entries()){
    if(f==='spin'&&!more)continue
    const s=a[k===6?13+index:j+k]
    if(flags.includes(f)?! /^(0|1)$/.test(s):! /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))fail('第 '+t+' 步非法值 '+s,'P'+(index+1),f,t)
    v[f]=flags.includes(f)?s==='1':Number(s)
   }
   return v
  }),t)
 })
 if(!rows.length||!allowShort&&rows.length<steps)fail('回放缺少第 '+(rows.length+1)+' 步',null,'tick',rows.length+1)
 return rows
}
function csv(rows,offset=0,extendedMode=false){
 const more=extendedMode||rows.some(pair=>pair.some(a=>a.spin))
 return [more?extended:header,...rows.map((pair,i)=>[offset+i+1,...pair.flatMap(v=>fields.map(f=>+v[f])),...(more?pair.map(v=>v.spin):[])].join(','))].join('\n')+'\n'
}
module.exports={actions,parseText,parse,csv,fail}
