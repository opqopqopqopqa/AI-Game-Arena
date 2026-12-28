import {limits} from './rules.js'
import {cells,edges,hit,span,line,windows} from './model.js'
export const esc=a=>String(a).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const paint=(c,k)=>{const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));return 'rgb('+rgb.map(n=>Math.round(k>0?n+(255-n)*k:n*(1+k))).join(',')+')'}
const box=(x,y,w,h,fill,r=0,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`
const path=(d,c,w=.065,more='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`
const group=(x,y,s,a=0,more='')=>`<g transform="translate(${x} ${y}) rotate(${a})" ${more}>${s}</g>`
const text=(x,y,str,size=.52,c='#334e4a',bold=600)=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${bold}" fill="${c}" text-anchor="middle" dominant-baseline="central">${esc(str)}</text>`
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
export function art(o){
 const {w,d,color:c,style:t,turn:r}=o,k=paint(c,-.36),l=paint(c,.38),b=paint(c,.18),a=r%2?d:w,h=r%2?w:d
 if(o.mask.length!==w*d||t==='custom'){
 let s='',map=new Set(o.mask.map(String))
 for(const [x,y] of o.mask){
 s+=box(x,y,1,1,c,0,'stroke="#fff" stroke-width=".02"')
 for(const [dx,dy,u,v,X,Y] of [[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]])if(!map.has([x+dx,y+dy].join()))s+=path(`M${x+u} ${y+v}L${x+X} ${y+Y}`,k,.075)
 }
 return s
 }
 let s=box(.04,.04,a-.08,h-.08,k,.16)+box(.09,.09,a-.18,h-.25,c,.12)
 if(t==='sofa'){
 const n=Math.max(1,Math.round(a/1.6)),W=(a-.78)/n
 for(let i=0;i<n;i++)s+=box(.4+i*W,h*.29,W-.04,h*.57,b,.1)
 s+=box(.19,.09,a-.38,h*.24,l,.11)+box(.09,.25,.32,h-.44,paint(c,.25),.09)+box(a-.41,.25,.32,h-.44,paint(c,.25),.09)
 }else if(t==='bed'){
 s+=box(.15,.22,a-.3,h-.54,paint(c,.82),.11)
 for(let i=0;i<2;i++)s+=box(.22+i*(a-.34)/2,.29,(a-.5)/2,.2*h,'#fffdf6',.09)
 s+=box(.14,h*.34,a-.28,h*.57,b,.08)+box(.14,h*.32,a-.28,h*.116,l,.07)
 }else if(t==='table'||t==='shelf'){
 s+=box(.11,.11,a-.22,h-.32,b,.09)
 if(t==='table')s+=box(a*.18,h*.29,a*.64,h*.37,l,.06)+circle(a*.5,h*.48,.27,'#fff6d5')+circle(a*.5,h*.48,.18,'#51987e')+circle(a*.55,h*.43,.085,'#84b788')
 else for(let i=1;i<Math.round(a);i++)s+=path(`M${i} .15V${h-.2}`,k,.04)
 }else if(t==='washer'){
 const R=Math.min(a,h)*.3
 s+=box(.12,.12,a-.24,h-.34,paint(c,.76),.09)+circle(a/2,h*.53,R,k)+circle(a/2,h*.53,R*.76,l)+circle(a/2,h*.53,R*.59,'#517b8b')+circle(a*.76,.24,.078,k)
 }else if(t==='tv'){
 s+=box(.1,.1,a-.2,h-.25,'#263b49',.08)+box(.22,.17,a-.44,h-.5,paint(c,-.17),.04)+box(a*.27,h-.25,a*.46,.16,'#344a56',.06)
 }else if(t==='stove'){
 s+=box(.11,.12,a-.22,h-.32,l,.06)
 for(const x of [.29,.71])for(const y of [.29,.66])s+=circle(a*x,h*y,Math.min(h,a)*.162,k)+circle(a*x,h*y,Math.min(h,a)*.09,l)
 }else s+=box(a*.4,.09,a*.2,h-.25,l,.02)+path(`M.15 ${h/2}H${a-.15}`,k,.04)
 return group(w/2,d/2,group(-a/2,-h/2,s),90*r)
}
export const thumb=o=>`<svg viewBox="-.08 -.08 ${o.w+.16} ${o.d+.16}" width="53" height="30">${art(o)}</svg>`
export function stair(o,ghost=false){
 if(o.platform)return box(o.x,o.y,o.w,o.d,'#438e82',.05)
 const {x,y,w,d,dir}=o,a=dir%2?d:w,b=dir%2?w:d
 let s=box(0,0,a,b,ghost?'#607b79':'#e2bd88',.08,'stroke="#8e7759" stroke-width=".07"')
 for(let i=1;i<o.steps;i++)s+=path(`M.04 ${b*i/o.steps}H${a-.04}`,ghost?'#abc4be':'#b58e5d',.052)
 s+=path(`M${a*.5} ${b*.83}V${b*.18}m-.25 .29l.25 -.29 .25 .29`,'#fff',.14)
 if(o.slide){
 s=box(0,0,a,b,'#277c96',.11)+box(.15,0,a-.3,b,'#48bbca',.08)
 for(const k of [.22,.48,.74])s+=path(`M${a*.27} ${b*k}l${a*.23} ${b*.075} ${a*.23} -${b*.075}`,'#efffff',.14)
 }
 return group(x+w/2,y+d/2,group(-a/2,-b/2,s),dir*90)
}
export function wallArt(o){
 const n=o.len,rot=o.axis==='x'?0:90
 let s=''
 if(o.type==='wall')s=path('M0 0H'+n,'#324b4e',.269)+path('M0 -.055H'+n,'#486065',.088)
 if(o.type==='window'){
 const c={sealed:'#688093',glass:'#168cbb',open:'#138d74'}[o.mode]
 s=box(0,-.164,n,.328,'#fff')+box(0,-.108,n,.216,o.mode==='open'?'#e5fbf0':'#98dff5')
 for(const i of [-.145,.145])s+=path(`M.02 ${i}H${n-.02}`,c,.066,o.mode==='open'?'stroke-dasharray=".18 .15"':'')
 for(let i=0;i<=n;i++)s+=path(`M${i} -.154V.154`,c,i===0||i===n?.105:.045)
 if(o.mode==='sealed')s+=path(`M0 0H${n}`,c,.085)
 }
 if(o.type==='door'){
 for(const x of [0,n])s+=box(x-.073,-.17,.146,.34,'#365154')
 s+=path(`M.13 0H${n-.13}`,'#9a7c58',.055,'stroke-dasharray=".14 .14"')
 const l=Math.min(.87,n*.42)
 s+=path(`M0 0V-${l}M${n} 0v-${l}`,'#ae8961',.092)+path(`M0 -${l}Q${l} -${l} ${l} 0M${n} -${l}q-${l} 0 -${l} ${l}`,'#a5886a',.042)
 }
 return group(o.x,o.y,s,rot)
}
export function floorArt(m,index,z,low=false,names=false){
 const f=m.floors[index],objects=f.objects
 const steps=m.floors[0].objects.filter(o=>o.type==='stair')
 const rooms=objects.filter(o=>o.type==='room')
 let s=`<path fill="#fffef7" d="${f.tiles.map(([x,y])=>'M'+x+' '+y+'h1v1h-1Z').join('')}"/>`
 const clip=low?'lowerTiles':'solidTiles'
 s+=`<defs><clipPath id="${clip}"><path d="${f.tiles.map(([x,y])=>'M'+x+' '+y+'h1v1h-1Z').join('')}"/></clipPath></defs>`
 for(const o of rooms){
 const c=o.friction<30?'#c7ecfa':o.color
 s+=box(o.x,o.y,o.w,o.d,c,0,'fill-opacity=".12" stroke="#546f664a" stroke-width=".04" stroke-dasharray=".14 .11"')
 s+=box(o.x,o.y,o.w,o.d,c,0,`fill-opacity=".92" clip-path="url(#${clip})"`)
 }
 if(!index)s+=`<path fill="#cde4cb" d="${m.yard.map(([x,y])=>'M'+x+' '+y+'h1v1h-1Z').join('')}"/>`
 s+=box(0,0,m.width,m.depth,'url(#grid)')
 for(const o of steps)s+=stair(o,!!index)
 for(const o of objects)if(o.type==='block')s+=group(o.x,o.y,art(o)+(o.padded&&o.movable?o.mask.map(([x,y])=>box(x+.04,y+.04,.92,.92,'none',.1,'stroke="#f4ae2c" stroke-width=".093" stroke-dasharray=".21 .1"')).join(''):''))
 const walls=edges(f)
 for(const {o,i} of walls.values())if(o.type==='wall')s+=wallArt({...o,x:o.x+(o.axis==='x'?i:0),y:o.y+(o.axis==='y'?i:0),len:1})
 for(const o of objects)if(o.type==='door'||o.type==='window')s+=wallArt(o)
 if(!low){
 for(const o of objects)if(o.type==='block'&&(names||o.style==='custom')){
 const str=(o.movable?'':'▣ ')+o.name,sz=Math.min(.63,Math.max(.42,12/z)),w=(str.length+.7)*sz
 const [x,y]=o.mask.reduce((a,b)=>Math.hypot(b[0]+.5-o.w/2,b[1]+.5-o.d/2)<Math.hypot(a[0]+.5-o.w/2,a[1]+.5-o.d/2)?b:a)
 s+=group(o.x+(o.mask.length===o.w*o.d?o.w/2:x+.5),o.y+(o.mask.length===o.w*o.d?o.d/2:y+.5),box(-w/2,-sz*.72,w,sz*1.44,'#25413ee6',.17)+text(0,0,str,sz,'white',500))
 }
 const obstacles=objects.filter(o=>['block','truck','p1','p2'].includes(o.type)).concat(steps)
 for(const o of rooms){
 const sz=Math.min(.66,Math.max(.49,13/z),o.w/(o.name.length+1),o.d*.6),w=(o.name.length+.8)*sz
 let best=-Infinity,pos
 for(const [a,b] of cells(o.w,o.d)){
 const x=o.x+Math.min(o.w-w/2,Math.max(w/2,a+.5)),y=o.y+b+.5
 let score=-Math.abs(x-o.x-o.w*.5)-Math.abs(y-o.y-o.d*.5)
 for(const k of obstacles)if([x,x-w*.44,x+w*.44].some(t=>hit(k,t,y)))score-=200
 if(score>best){best=score;pos=[x,y]}
 }
 if(pos)s+=group(...pos,box(-w/2,-sz*.74,w,sz*1.48,'#ffffffb8',.21)+text(0,0,o.name,sz,'#465b55',650))
 }
 }
 return s
}
export function highlight(o,z){
 const [w,d]=span(o),b=line(o)?.27:.1,a=2/z,c='#047d68'
 let s=box(o.x-b,o.y-b,w+b*2,d+b*2,'#24bf8e15',.06,`stroke="${c}" stroke-width="${a}"`)
 for(const x of [o.x-b,o.x+w+b])for(const y of [o.y-b,o.y+d+b])s+=box(x-3.4/z,y-3.4/z,6.8/z,6.8/z,'#fff',.05,`stroke="${c}" stroke-width="${a*.85}"`)
 return s
}
export function markers(m,index,z){
 let s=''
 for(const a of m.floors[index].objects)if(a.type==='truck'){
 const w=a.dir%2?a.d:a.w,d=a.dir%2?a.w:a.d,t='#21545e'
 let truck=box(0,0,w,d,'#6fb2a4',.13)+box(.22,.19,w-.44,d-.5,'#b5e2cf',.1)
 for(let i=1;i<d;i++)truck+=path(`M.27 ${i}H${w-.27}`,'#95cdbb',.04)
 for(const x of [0,w-.25])truck+=box(x,0,.25,d,t,.07)
 truck+=box(0,d-.35,w,.35,t,.06)+box(w*.23,d-.58,w*.54,.47,'#397585',.1)
 for(const x of [.26,w-.78])truck+=box(x,d-.35,.52,.21,'#ffad5a',.035)
 truck+=path(`M.3 0H${w-.3}`,'#107362',.1,'stroke-dasharray=".29 .19"')
 truck+=path(`M${w/2} -.3v1.45l-.42 -.43m.42 .43l.42 -.43`,'#107362',.19)
 s+=group(a.x+a.w/2,a.y+a.d/2,group(-w/2,-d/2,truck),90*a.dir)
 s+=text(a.x+a.w/2,a.y+a.d/2,'装车区',Math.min(.72,a.w*.27),'#225f52',700)
 }else if(a.type==='p1'||a.type==='p2'){
 const c=a.type==='p1'?'#de672d':'#266bb2'
 s+=group(a.x+1,a.y+1,circle(0,0,.94,'#fff')+circle(0,0,.81,c)+text(0,-.02,a.type.toUpperCase(),.64,'white',800))
 }
 return s
}
export function boundary(m,z,show){
 if(!m.bounds&&!show)return ''
 const {x,y,w,d}=limits(m)
 return `<path fill="#596f7630" fill-rule="evenodd" d="M0 0h${m.width}v${m.depth}H0Z M${x} ${y}h${w}v${d}h-${w}Z"/>`+box(x,y,w,d,'none',0,`stroke="${show?'#d06933':'#568178'}" stroke-width="${1.6/z}" stroke-dasharray=".28 .2"`)
}
export function base(m,z){
 let s=`<defs><pattern id="grid" patternUnits="userSpaceOnUse" width="1" height="1"><path d="M0 1V0H1" stroke="#526f74" stroke-opacity=".22" stroke-width="${1.25/z}" fill="none"/></pattern></defs>`
 s+=box(.12,.2,m.width,m.depth,'#ccd9d37a',.14)+box(0,0,m.width,m.depth,'#fcfdfc',.09,`stroke="#c8d8d4" stroke-width="${1/z}"`)
 for(let i=0;i<=m.width;i+=z<13?5:2)s+=text(i,-.69,i,10/z,'#728984',500)
 for(let i=0;i<=m.depth;i+=z<13?5:2)s+=text(-.76,i,i,10/z,'#728984',500)
 return s
}
