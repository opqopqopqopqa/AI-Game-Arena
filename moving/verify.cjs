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
