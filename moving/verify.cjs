'use strict'
// Read-only checks. No contestant or practice code is evaluated.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {gunzipSync}=require('node:zlib')
const bytes=name=>fs.readFileSync(path.join(__dirname,name))
const read=name=>bytes(name).toString('utf8')
const sha=data=>createHash('sha256').update(data).digest('hex')
const engine=bytes('workspace/engine.cjs')
assert.equal(sha(engine),'dc337d73a31948f47bcc142c8d1a63b4e3e84dc577407ad248f55f735127fbc0')
const kit=require('./competition/create-room.cjs').checkedFiles()
const seatRoot='template/选手工作区/'
assert.deepEqual(kit.get(seatRoot+'kit/engine.cjs'),engine)
assert.deepEqual(kit.get(seatRoot+'bot.cjs'),kit.get(seatRoot+'kit/bot.example.cjs'))
assert.equal(sha(kit.get(seatRoot+'参赛须知.md')),'cb8186f43b39fe454c1fd41693d1dc1d40b9c2a1806af22d0b879ddb88479972')
assert.equal(sha(kit.get(seatRoot+'本场任务.md')),'c3192b312fb95ebc032a14ef0866cbbb3daa7cf199f4f6102fba60e51e2f531b')
assert.equal([...kit.keys()].filter(name=>name.startsWith('template/')).length,40)
for(let i=1;i<=8;i++){
 const id='0'+i, file='prompts/'+id+'.txt', prompt=kit.get(file).toString('utf8')
 assert(prompt.includes('你的参赛身份是 '+id+' 号选手'))
 assert(prompt.includes(i===5?'./runtime/node.exe runtime/enter.cjs':'node "{{START_CJS}}"'))
 assert(read('docs/CHALLENGE.md').includes('../competition/'+file))
}
console.log('OK  original event documents / 8 start prompts / timer & submission kit')
const quick=require('./competition/quick-room.cjs')
const portable=kit.get('prompts/05.txt')
assert.equal(sha(portable),'0f39fec6cc45121f125a332d4705db027764ded54792b51c532faf63e1624139')
const prompt=require('./competition/create-room.cjs').independentPrompt(kit)
assert.equal(prompt,portable.toString('utf8').replace('你的参赛身份是 05 号选手「Opus 5.6」。','你的参赛身份是独立参赛选手。'))
assert.equal(sha(bytes('competition/runtime/node.exe')),quick.nodeHash)
assert.equal(sha(bytes('competition/runtime/NODE-LICENSE.txt')),quick.licenseHash)
assert.equal(bytes('../一键开赛.exe').subarray(0,2).toString(),'MZ')
assert.equal(sha(bytes('bots/05-opus/bot.cjs')),'ec1ad8dbff440fb9b43fca092aee09a2928fefe12109978705ce56b3bfe0b16e')
console.log('OK  one-click launcher / portable runtime / exactly one identity change / original Opus')
const payload=(f,key)=>{
 const src=read(f).trim(),marker='window.'+key+'='
 const start=src.indexOf(marker)
 assert(start>=0&&src.endsWith(';'),f)
 return JSON.parse(src.slice(start+marker.length,-1))
}
const lab=payload('viewer/practice.bundle.js','movingLab')
const partners=payload('viewer/partners.bundle.js','movingPartners')
assert.deepEqual(lab.contestants,partners.contestants)
assert(lab.framework.includes(engine.toString().trim()))
assert.equal(lab.contestants.starter,read('workspace/starter.cjs').replace(/\r\n/g,'\n'))
const dirs=fs.readdirSync(path.join(__dirname,'bots')).filter(x=>/^0[1-8]-/.test(x)).sort()
assert.equal(dirs.length,8)
dirs.forEach((name,i)=>{
 const dir='bots/'+name+'/',data=bytes(dir+'bot.cjs'),note=JSON.parse(read(dir+'submission.json'))
 assert.equal(+note.id,i+1)
 assert.equal(sha(data),note.sha256,name)
 assert.equal(data.length,note.bytes,name)
 assert.equal(sha(lab.contestants[i+1]),sha(data.toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')),name)
 for(const file of ['assets/portraits/'+name+'.png','assets/models/'+name+'.glb'])assert(bytes(file).length>0,file)
})
console.log('OK  engine v1.5.1 / 8 submissions / browser & partner programs')
for(const tag of ['courtyard','museum-coast-ice']){
 const pack=payload('viewer/'+tag+'.scene.js','movingScene')
 assert.equal(pack.body.match(/data-stage=/g)?.length,4)
 assert(gunzipSync(Buffer.from(pack.code,'base64')).length>1000000)
}
for(const m of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)){
 if(!m[1].startsWith('#')&&!/^https?:/.test(m[1]))assert(bytes(m[1]).length,m[1])
}
const table=payload('viewer/event-scores.js','eventScores')
assert.equal(table.length,8)
const rows=read('results/rounds.csv').trim().split(/\r?\n/).slice(1)
for(const line of rows){
 const [round,name,,...scores]=line.split(',')
 assert.deepEqual(table.find(x=>x.name===name).rounds[+round-1],scores.slice(0,4).map(Number))
}
console.log('OK  offline scenes / lobby / event table')
require('./tournament/score.cjs')
