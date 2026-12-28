const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict')
const esbuild=require('esbuild')
const deps=path.resolve(require.resolve('esbuild'),'../../..')
process.chdir(__dirname)
const levels=['庭院家庭房','奇形怪状博物馆','海滨螺旋灯塔','冰雪大世界']
const list='<h3>切换关卡 <span>重新开局</span></h3><div id="stages">'+levels.map((s,i)=>'<button data-stage="'+(i+1)+'"><b>0'+(i+1)+'</b>'+s+'</button>').join('')+'</div>'
const css=`
.left,.right{max-height:calc(100vh - 166px);overflow:auto;scrollbar-width:thin;scrollbar-color:#719e9a transparent}
.left .card{flex-shrink:0}
.left h3 span{font-size:10px;color:#abdad5}
#stages{display:grid;gap:4px}
#stages button{display:flex;align-items:center;gap:9px;white-space:nowrap;font-size:13px;padding:8px 9px;text-align:left}
#stages button b{font:700 12px monospace;color:#a7d7ca}
#stages button.on,#stages button.on b{color:#163c3b;background:#ffd16b}
#stages button:disabled{cursor:default}
@media(max-height:850px),(max-width:1130px){#stages button{font-size:12px;padding:6px;gap:6px}.left{gap:8px}.left .card{padding:10px}.left h3{margin-bottom:6px}.left{max-height:calc(100vh - 151px)}}
@media(max-height:720px){.left,.right{top:70px;max-height:calc(100vh - 125px)}}
`
function pack(base,first){
 const dir=path.resolve(first?'house':'maps')
 const js=esbuild.buildSync({absWorkingDir:dir,nodePaths:[deps],entryPoints:['play.js'],loader:{'.glb':'binary','.gz':'binary'},bundle:true,minify:true,write:false,legalComments:'inline',target:'es2021'}).outputFiles[0].text
 const src=fs.readFileSync(path.join(dir,'home.html'),'utf8').replace('/*GAME*/',()=>js.replaceAll('</script','<\\/script')).replace('</body>',()=>'<script type="text/plain">'+fs.readFileSync(path.join(dir,'engine/THIRD-PARTY.txt'),'utf8')+'</script></body>')
 const [before,after]=src.split('<script>')
 const cut=after.indexOf('</script>')
 assert(cut>1000000)
 let body=before.split(/<body[^>]*>/)[1]
 const style=before.split('<style>')[1].split('</style>')[0]
 const code=after.slice(0,cut)
 const credits=after.slice(cut+9).split('</body>')[0]
 if(first){
 body=body.replace('<div class="left">','<div class="left"><section class="card">'+list+'</section>')
 body=body.replace('刷新前请导出保存','刷新或切关前请导出保存')
 }else{
 body=body.replace(/<h3>切换关卡[\s\S]*?<\/div>/,list)
 const decoded=code.replace(/\\u([\da-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))
 assert(decoded.includes('灯塔'))
 }
 assert.equal(body.match(/data-stage=/g).length,4)
 const bytes=zlib.gzipSync(code,{level:6})
 console.log(base,bytes.length)
 return {style:style+'\n'+fs.readFileSync(path.resolve(__dirname,'../viewer/match.css'),'utf8'),body:body+credits,code:bytes.toString('base64')}
}
const out=path.resolve(__dirname,'../viewer')
fs.mkdirSync(out,{recursive:true})
// Local script tags also work when a player opens index.html without an HTTP server.
for(const [name,caption,first] of [['courtyard','庭院家庭房',true],['museum-coast-ice','博物馆、灯塔、冰场',false]]){
 const scene=pack(caption,first)
 fs.writeFileSync(path.join(out,name+'.scene.js'),'window.movingScene='+JSON.stringify(scene)+';\n')
}
const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI 搬家大作战 · 正式赛四关</title><style>body{background:#163f40;color:white}</style><body><script>('+launch.toString()+')('+JSON.stringify(css).replace(/<\/script/gi,'<\\/script')+')</script></body></html>'
fs.writeFileSync(path.resolve(__dirname,'../play.html'),html)
async function launch(css){
 const id=location.hash.slice(1)||'01'
 const first=!/^(0[234]s?|duo)$/.test(id)
 const part=first?'courtyard':'museum-coast-ice'
 const notice=document.createElement('p')
 notice.textContent='正在加载场景…'
 notice.style.cssText='font:16px system-ui;text-align:center;margin-top:32vh'
 document.body.append(notice)
 const loader=document.createElement('script')
 loader.src='viewer/'+part+'.scene.js'
 try{
  await new Promise((resolve,reject)=>{
   loader.onload=resolve;loader.onerror=reject;document.head.append(loader)
  })
  if(!window.movingScene)throw Error('Empty scene')
 }catch{
  notice.textContent='场景没有载入。请完整解压项目，并保留 viewer 文件夹，再打开 index.html。'
  return
 }
 const selected=window.movingScene
 delete window.movingScene
 loader.remove()
 const style=document.createElement('style')
 style.textContent=selected.style+css
 document.head.append(style)
 document.body.innerHTML=selected.body
 const buttons=document.querySelectorAll('[data-stage]')
 const index=first?1:id==='duo'?3:Number(id[1])
 if(parent!==window)parent.postMessage({type:'scene',level:index,seed:Number(new URLSearchParams(location.search).get('seed')||2026)},'*')
 const active=buttons[index-1]
 active.classList.add('on')
 active.setAttribute('aria-current','page')
 active.disabled=true
 if(first){
 document.title='庭院家庭房 · AI 搬家大作战'
 window.addEventListener('hashchange',()=>location.reload())
 for(const el of buttons)el.onclick=()=>{location.hash='0'+el.dataset.stage}
 }
 try{
 const compressed=Uint8Array.fromBase64?Uint8Array.fromBase64(selected.code):Uint8Array.from(atob(selected.code),c=>c.charCodeAt(0))
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const script=document.createElement('script')
 script.textContent=await new Response(stream).text()
 document.body.append(script)
 script.remove()
 }catch(err){document.getElementById('load').textContent='未能载入关卡，请使用新版 Chrome 或 Edge 打开。'+err.message}
}
