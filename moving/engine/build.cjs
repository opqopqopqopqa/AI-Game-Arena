// 1.4.0 physical solver + trace hooks; reproduce the two 1.5.1 event corrections after bundling.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const speed=path.join(__dirname,'speed-v2'), dest=path.resolve(__dirname,'../workspace')
const esbuild=require('esbuild'),deps=path.resolve(require.resolve('esbuild'),'../../..')
const read=name=>fs.readFileSync(path.join(speed,name),'utf8').replaceAll('\r','')
const hash=x=>crypto.createHash('sha256').update(x).digest('hex')
const patch=(name,source)=>{
 let txt=source.replaceAll('\r','')
 function edit(a,b){if(!txt.includes(a))throw Error('missing '+name+' '+a);txt=txt.replace(a,b)}
 if(name==='arena.js'){
  edit('this.mask(o);support(o);this.notify(\'grab\',o)',"o._quiet=false;o._memo=null;this.mask(o);support(o);this.notify('grab',o)")
  edit('o.ground=groundHeight(this,o)',`// Require a stable, freely resting body on an unchanging floor.
 o._asleep=!o.animal&&!o.grips.length&&!o.leaving&&!o.pitching&&!o.terrain&&!o.stepLift&&o.b.isSleeping()
 if(o._asleep&&o._quiet)continue
 o._quiet=false;o._memo=null
 o.ground=groundHeight(this,o)`)
  edit('grip.walls=[]\n for(const {wall} of this.solids){',`grip.walls=[]
 const at=o.c.translation()
 if(o._probeRadius==null){
  const h=o.animal?{x:o.r,y:o.h/2,z:o.r}:o.c.halfExtents()
  o._probeRadius=Math.hypot(h.x,h.y,h.z)+.065
 }
 for(const {wall} of this.solids){
  const b=wall._probe,r=o._probeRadius
  if(b&&(Math.abs(at.y-b.y)>b.h+r||Math.abs(at.x-b.x)>b.w+r||Math.abs(at.z-b.z)>b.d+r))continue`)
  edit("if(o.state!=='floor')continue\n support(o)","if(o.state!=='floor')continue\n if(o._quiet&&o.b.isSleeping())continue\n o._quiet=false;o._memo=null\n support(o)")
  edit("this.notify('hit',o)}",`this.notify('hit',o)}
 if(o._asleep&&o._floorOnly&&o.state==='floor'&&!o.pending&&!o.under&&!o.followThrow&&o.b.isSleeping()&&o.prev.x===0&&o.prev.y===0&&o.prev.z===0&&o.supportImpulse>0&&o.dampingScale===(o.clearance<.015?o.groundGrip:1)){
  o._quiet=true
 }`)
  if(txt.includes('chute.ramp.contactCollider')){
   edit('if(chute&&!o.grips.length&&o.parts.some',`if(chute&&!o.grips.length&&Math.abs(at.x-chute.cx)<chute.wide+o.w+o.d+o.h+.5&&Math.abs(at.z-chute.cz)<chute.len+o.w+o.d+o.h+.5&&o.parts.some`)
   edit('const u=o.b.linvel(),sn=this.level','o._asleep=false;const u=o.b.linvel(),sn=this.level')
  }
 }
 if(name==='wear.js'){
  edit(`const items=game.items.filter(o=>o.state==='floor')
 const byShape=new Map(items.flatMap(o=>o.parts.map(c=>[c.handle,o])))
 const wallIndex=new Map(game.solids.map((b,i)=>[b.wall.handle,i]))`,`const items=game.items
 if(!this.byShape){
  this.byShape=new Map(items.flatMap(o=>o.parts.map(c=>[c.handle,o])))
  this.baseFloors=new Set(game.floors.map(c=>c.handle))
  for(const [handle,tag] of game.fixedTags)if(tag.type==='fixedFurniture')this.baseFloors.add(handle)
  this.wallCount=-1
 }
 if(this.wallCount!==game.solids.length){
  this.wallCount=game.solids.length
  this.wallIndex=new Map(game.solids.map((b,i)=>[b.wall.handle,i]))
 }
 const byShape=this.byShape,wallIndex=this.wallIndex`)
  edit('o.here=o.b.translation()',`if(o.state!=='floor')continue
 if(o._quiet){
  if(o.b.isSleeping()){
   let unchanged=true,index=0
   for(const part of o.parts)game.world.contactPairsWith(part,c=>{
    if(o._deps[index++]!==c.handle)unchanged=false
    if(!this.baseFloors.has(c.handle)&&!byShape.get(c.handle)?.b.isSleeping())unchanged=false
   })
   if(index!==o._deps.length)unchanged=false
   if(unchanged)continue
  }
  o._quiet=false;o._memo=null
 }
 o._floorOnly=true
 if(!o._deps)o._deps=[]
 o._deps.length=0
 o.here=o.b.translation()`)
  edit('let press=0,n=null,p=null',`o._deps.push(c.handle)
 if(!this.baseFloors.has(c.handle)&&!byShape.get(c.handle)?.b.isSleeping())o._floorOnly=false
 let press=0,n=null,p=null`)
  edit('if(press<=0||!n)return','if(press<=0||!n)return\n if(Math.abs(n.y)<=.25||byShape.get(c.handle)?.spring)o._floorOnly=false')
  edit('const other=byShape.get(c.handle)\n if(other){',"const other=byShape.get(c.handle)\n if(other?.state==='floor'){")
 }
 if(name==='survey-api.js'){
  edit('map:()=>structuredClone(map),state:()=>structuredClone(snapshot()),','internal:snapshot,map:()=>structuredClone(map),state:()=>structuredClone(snapshot()),')
  edit('for(const q of g.items)(q.animal?animals:items).push(itemInfo(g,q,last,lookup))',`for(const q of g.items){
   if(q._quiet&&q._memo){items.push(q._memo);continue}
   const info=itemInfo(g,q,last,lookup)
   if(q._quiet)q._memo=info
   if(q.animal)animals.push(info);else items.push(info)
  }`)

 }
 if(name==='locomotion.js'){
  edit('const c=p.b.collider(0),s=p.b.linvel()',`const c=p.b.collider(0),s=p.b.linvel(),pos=p.b.translation()`)
  edit('const at=o.b.translation(),near=.35+.5*len(o.w,o.d)+.65','const at=o._quiet?o.here:o.b.translation(),near=o._near??(o._near=.35+.5*len(o.w,o.d)+.65)')
  edit('const h=floor.contactCollider',`if(!stair&&floor._box){
   const b=floor._box
   if(Math.abs(pos.x-b.x)>b.w+.55||Math.abs(pos.z-b.z)>b.d+.55||pos.y>b.hi+.8||pos.y<b.lo-.8)continue
  }
  const h=floor.contactCollider`)
 }
 if(name==='geometry-api.js'){
  edit('const row={id:\'solid-\'',`if(rect.shape==='box'){
   const sn=Math.abs(Math.sin(rect.yaw)),cs=Math.abs(Math.cos(rect.yaw))
   c._probe={...rect.center,h:rect.height/2,w:(cs*rect.width+sn*rect.depth)/2,d:(cs*rect.depth+sn*rect.width)/2}
  }
  const row={id:'solid-'`)
  edit('const surface={id:',`if(a.shape==='box'&&a.yaw===0||a.shape==='cylinder')c._box={x:a.center.x,z:a.center.z,w:a.radius??a.width/2,d:a.radius??a.depth/2,lo:a.bottomY,hi:a.topY}
  else if(a.shape==='convexHull')c._box={x:a.center.x,z:a.center.z,w:Math.max(...a.vertices.map(p=>Math.abs(p.x-a.center.x))),d:Math.max(...a.vertices.map(p=>Math.abs(p.z-a.center.z))),lo:a.bottomY,hi:a.topY}
  const surface={id:`)
 }
 if(name==='clutter.js'){
  edit("if(o.state!=='floor')continue\n  const u=o.b.linvel()","if(o.state!=='floor'||o._quiet&&o.b.isSleeping())continue\n  const u=o.b.linvel()")
  edit('const active=[]','const active=[],atFeet=g.ps.map(p=>p.b.translation())')
  edit('const a=p.b.translation(),u=p.b.linvel(),dy=a.y-.62-q.y','const a=atFeet[p.i],dy=a.y-.62-q.y')
  edit('if(Math.hypot(u.x,u.z)<.2&&','const u=p.b.linvel()\n   if(Math.hypot(u.x,u.z)<.2&&')
 }
 if(name==='wear.js'||name==='fall.js'){
  txt=txt.replaceAll("game.ps.find(a=>a.b.collider(0).handle===c.handle)","game._playerIndex.get(c.handle)")
 }
 if(name==='arena.js'){
  edit('this.observer=observe(this)','this._playerIndex=new Map(this.ps.map(p=>[p.b.collider(0).handle,p]));this.observer=observe(this)')
 }
 if(name==='fall.js'){
  edit("game.items.find(o=>o.state==='floor'&&o.parts.some(part=>part.handle===c.handle))","(game.wear.byShape.get(c.handle)?.state==='floor'?game.wear.byShape.get(c.handle):null)")
 }
 return txt
}
function instrument(file,source){
 let txt=source
 function hook(a,b){
  if(txt.split(a).length!==2)throw Error('unmatched '+file+' '+a)
  txt=txt.replace(a,b)
 }
 if(file==='bridge.js'){
  txt="import {diagnostics} from './collision.js'\n"+txt
  hook('open(level,seed)','open(level,seed,log=null)')
  hook('const isPlayer=g.ps','g._trace?.event(k,o,extra)\n  const isPlayer=g.ps')
  hook('const world=g.world','const trace=log?diagnostics(g,log):null\n const world=g.world')
  hook('tick++;events=[]','tick++;events=[];if(trace)g._trace=trace.begin(tick)')
  hook('return {state,events,finished:', 'return {state,events,...(trace?{collisions:trace.result()}:{}),finished:')
 }
 if(file==='survey-api.js')hook('const registry=new Map()', 'const registry=g._registry=new Map()')
 if(file==='arena.js')hook('this.world.step()','this._trace?.before()\n this.world.step()')
 if(file==='wear.js'){
  hook('if(press<=0||!n)return','if(press<=0||!n)return\n game._trace?.touch(o,c,p===o.here?null:p,press,n)')
  hook('const offTable=o.perched','const offTable=o.perched,raw=dv')
  hook('if(o.grips.length)o.perched=false','game._trace?.decide(o,dv,dy,offTable,raw)\n if(o.grips.length)o.perched=false')
 }
 return txt
}
async function build(){
 const result=await esbuild.build({write:false,metafile:true,stdin:{contents:instrument('bridge.js',read('bridge.js')),resolveDir:speed,sourcefile:'bridge.js'},
  nodePaths:[deps],bundle:true,format:'cjs',platform:'browser',charset:'utf8',target:'node22',minify:true,outfile:path.join(dest,'engine.cjs'),
  plugins:[{name:'observe',setup(b){
   b.onResolve({filter:/^\.\/collision\.js$/},()=>({path:path.join(__dirname,'collision.js')}))
   b.onLoad({filter:/[\\/]engine[\\/][^\\/]+\.js$/},({path:p})=>{
    const file=path.basename(p)
    return {contents:instrument(file,patch(file,fs.readFileSync(p,'utf8'))),loader:'js'}
   })
  }}]})

 let packed=result.outputFiles[0].text
 const original=hash(packed)
 if(original!=='305fb2a4933f900d55206bbaba7374206032e13d0e8e7701591215623c76eff3' && !process.argv.includes('--custom'))throw Error('Unexpected base engine. Use npm ci, check line endings or build --custom for a fork.')
 for(const [a,b] of [
  [
    "if(!B||e===\"drop\"||e===\"grab\")return;",
    "if(!B||e===\"drop\")return;if(e===\"grab\"){const a=Y.grips.at(-1).p;w(\"grab\",nQ(a.i),Y.kind,a.b.translation(),E??\"unknown\");return}"
  ],
  [
    "let N=S.attach,q=S.release;return S.attach=function(e){let Y=e.p.grip,r=N.call(this,e);return e.p.grip===e&&Y!==e&&w(\"grab\",nQ(e.p.i),e.o.kind,e.p.b.translation(),E??\"unknown\"),r},S.release=",
    "let q=S.release;return S.release="
  ]
]){
   if(packed.split(a).length!==2)throw Error('Unexpected event adapter: check bridge.js and esbuild version')
   packed=packed.replace(a,b)
 }
 const exact=hash(packed)==='dc337d73a31948f47bcc142c8d1a63b4e3e84dc577407ad248f55f735127fbc0'
 if(!exact&&!process.argv.includes('--custom'))throw Error('1.5.1 integrity check failed')
 const file=path.join(dest,'engine.cjs')
 if(process.argv.includes('--check')){
  if(!fs.readFileSync(file).equals(Buffer.from(packed)))throw Error('workspace/engine.cjs differs')
 }else fs.writeFileSync(file,packed)
 console.log(exact?'v1.5.1 verified':'Custom engine',hash(packed))
}
build().catch(e=>{console.error(e);process.exitCode=1})
