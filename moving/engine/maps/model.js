export const colors=['#74b9a3','#84b9da','#ecaa59','#ec8d78','#ac9bd8','#a5bc6c','#859aab']
export const roomColors=['#d9eee2','#dbeaf6','#f9e9cd','#fae0d9','#e7e1f5','#e8efcf','#e0e7ea']
export const templates=[
 ['sofa','沙发',4,2,2,0,90,1800],['table','餐桌',4,2,1.6,2,38,680],
 ['bed','双人床',4,5,1.4,4,85,1200],['tv','电视机',3,1,2.2,1,22,1050],
 ['washer','洗衣机',2,2,2,1,65,880],['stove','炉灶',3,2,1.8,6,0,0],
 ['shelf','橱柜',3,1,3.4,2,0,0],['crate','纸箱',2,2,1.5,3,8,200],
 ['custom','自定义物块',3,2,2,0,30,300]]
export const windows={'glass':'可打碎玻璃','sealed':'封闭窗','open':'敞开窗'}
export const tools={select:'选择',wall:'墙壁',door:'门口',window:'窗户',floor:'地板',room:'房间',block:'物块',stair:'楼梯',hand:'平移',erase:'橡皮擦'}
export const kinds={...tools,...Object.fromEntries(templates.map(([id,label])=>[id,label]))}
export const line=o=>['door','wall','window'].includes(o.type)
export const cells=(w,d)=>Array.from({length:w*d},(_,i)=>[i%w,Math.floor(i/w)])
export const uid=()=>crypto.randomUUID()
export const fresh=(name='未命名地图',w=30,d=22)=>({format:'MoverMap/2',seconds:120,bounds:null,yard:[],name,width:w,depth:d,metresPerCell:.5,storyHeight:7,floors:[0,1].map(()=>({tiles:[],objects:[]}))})
export function piece(f,x,y,w,d){
 const [style,name,a,b,height,k,kg,value]=templates.find(t=>t[0]===f)||templates.at(-1)
 w=w||a;d=d||b
 return {id:uid(),type:'block',name,style,x,y,w,d,height,color:colors[k],mask:cells(w,d),movable:!!kg,kg:kg||40,value,deliver:!!kg,fragile:style==='tv',turn:0}
}
export function addFloor(f,x,y,w,d,remove=false){
 const map=new Map(f.tiles.map(p=>[p.join(),p]))
 for(const [dx,dy] of cells(w,d)){
 const p=[x+dx,y+dy]
 if(remove)map.delete(p.join());else map.set(p.join(),p)
 }
 f.tiles=Array.from(map.values())
}
export function segment(type,x,y,axis,len,mode='glass'){
 return {type,x,y,axis,len,id:uid(),...(type==='window'?{mode,sill:2,height:3}:type==='door'?{height:5}:{})}
}
export function demo(){
 const m=fresh('晴湾小屋',30,30),[f,s]=m.floors
 const room=(name,x,y,w,d,c)=>({type:'room',name,id:uid(),x,y,w,d,color:roomColors[c],friction:100})
 const wall=(...args)=>segment('wall',...args),win=(...args)=>segment('window',...args),door=(...args)=>segment('door',...args)
 const shell=(x,y,w,d)=>[wall(x,y,'x',w),wall(x,y+d,'x',w),wall(x,y,'y',d),wall(x+w,y,'y',d)]
 addFloor(f,3,2,24,18)
 f.objects.push(room('卧室',3,2,9,9,4),room('厨房',12,2,8,9,0),room('洗衣房',20,2,7,9,1),room('客厅',3,11,17,9,2),room('楼梯间',20,11,7,9,6),
 ...shell(3,2,24,18),wall(12,2,'y',9),wall(20,2,'y',18),wall(3,11,'x',24),
 win(5,2,'x',4),win(14,2,'x',4,'open'),win(22,2,'x',3,'sealed'),win(3,5,'y',3),win(3,14,'y',4,'open'),win(5,20,'x',4),win(27,6,'y',3,'sealed'),win(27,14,'y',3),
 door(9,11,'x',2),door(13,11,'x',3),door(21,11,'x',2),door(20,14,'y',3),door(12,20,'x',4),
 piece('bed',4,3),piece('shelf',9,3,2,1),piece('stove',13,3),piece('shelf',16,3),piece('washer',21,3),piece('crate',24,3),piece('sofa',5,13,5,2),piece('tv',6,18),piece('table',16,12,3,3),
 {id:uid(),type:'stair',x:23,y:12,w:3,d:7,dir:0,steps:14})
 m.yard=cells(26,9).map(([x,y])=>[x+2,y+20])
 m.bounds={x:1,y:1,w:28,d:28}
 f.objects.push({type:'p1',id:uid(),x:13,y:15,w:2,d:2},{type:'p2',id:uid(),x:10,y:15,w:2,d:2},
 {type:'truck',id:uid(),x:10,y:22,w:9,d:6,dir:0},piece('crate',13,17))
 addFloor(s,3,2,24,9);addFloor(s,20,11,7,9);addFloor(s,3,11,8,9)
 s.objects.push(room('书房',3,2,8,9,1),room('走廊',11,2,16,9,2),room('客卧',3,11,8,9,3),room('楼梯间',20,11,7,9,6),
 ...shell(3,2,24,9),wall(11,2,'y',18),wall(3,11,'y',9),wall(3,20,'x',8),wall(20,11,'y',9),wall(27,11,'y',9),wall(20,20,'x',7),door(11,8,'y',2),door(7,11,'x',2),door(22,11,'x',4),win(5,2,'x',4),win(14,2,'x',5),win(3,14,'y',3,'open'),win(5,20,'x',4,'sealed'),piece('bed',4,14),piece('shelf',4,3,5,1),piece('crate',17,3))
 const t=piece('custom',13,5,5,4);t.name='T 形展台';t.mask=t.mask.filter(([i,j])=>!j||i===2);t.color=colors[3];t.kg=78;t.value=2400;s.objects.push(t)
 return m
}
export const rect=(x,y,w,d)=>({x,y,w,d})
export const span=o=>line(o)?[o.axis==='x'?o.len:0,o.axis==='y'?o.len:0]:[o.w,o.d]
export function inMap(m,o){
 const [w,d]=span(o)
 return [o.x,o.y,w,d].every(v=>Number.isInteger(v)&&v>=0)&&o.x+w<=m.width&&o.y+d<=m.depth
}
export function edgeKey(o,i=0){return [o.axis,o.x+(o.axis==='x'?i:0),o.y+(o.axis==='y'?i:0)].join()}
export function edges(f){
 const result=new Map()
 for(const o of f.objects.filter(line).sort((a,b)=>+(b.type==='wall')-+(a.type==='wall')))for(let i=0;i<o.len;i++)result.set(edgeKey(o,i),{o,i})
 return result
}
export function hit(o,x,y){
 if(line(o))return o.axis==='x'?Math.abs(y-o.y)<.27&&x>=o.x&&x<=o.x+o.len:Math.abs(x-o.x)<.27&&y>=o.y&&y<=o.y+o.len
 if(x<o.x||y<o.y||x>=o.x+o.w||y>=o.y+o.d)return false
 return o.type!=='block'||o.mask.some(([a,b])=>a===Math.floor(x)-o.x&&b===Math.floor(y)-o.y)
}
export function rotate(o){
 if(line(o)){o.axis=o.axis==='x'?'y':'x';return}
 if(o.type==='block'){o.mask=o.mask.map(([x,y])=>[o.d-1-y,x]);o.turn=(o.turn+1)%4}
 if(o.type==='stair'||o.type==='truck')o.dir=(o.dir+1)%4
 ;[o.w,o.d]=[o.d,o.w]
}
export function resize(o,w,d){
 if(o.type==='block'){
 o.mask=o.mask.length===o.w*o.d?cells(w,d):o.mask.filter(([x,y])=>x<w&&y<d)
 if(!o.mask.length)o.mask=[[0,0]]
 }
 o.w=w;o.d=d
}
export function validate(m){
 const int=(n,a=0,b=96)=>Number.isInteger(n)&&n>=a&&n<=b
 const uniq=new Set(),name=n=>typeof n==='string'&&n.trim()&&n.length<=36
 const good=(a,b,c)=>Number.isFinite(a)&&a>=b&&a<=c,need=v=>{if(!v)throw Error('地图格式或尺寸无效')}
 if(m.format==='MoverMap/1'){m.format='MoverMap/2';m.seconds=120;m.yard=[];m.bounds=null}
 need(int(m.seconds,0,3600))
 need(m.format==='MoverMap/2'&&int(m.width,6)&&int(m.depth,6)&&m.metresPerCell===.5&&m.storyHeight===7&&name(m.name)&&Array.isArray(m.floors)&&m.floors.length===2)
 const pairs=(a,w,d)=>Array.isArray(a)&&a.length<=w*d&&a.every(p=>Array.isArray(p)&&p.length===2&&int(p[0],0,w-1)&&int(p[1],0,d-1))&&new Set(a.map(String)).size===a.length
 need(pairs(m.yard,m.width,m.depth))
 if(m.bounds!==null)need(int(m.bounds.w,2)&&int(m.bounds.d,2)&&inMap(m,{...m.bounds,type:'bounds'}))
 const unique=new Set()
 let total=0
 for(const [index,f] of m.floors.entries()){
 need(pairs(f.tiles,m.width,m.depth)&&Array.isArray(f.objects)&&f.objects.length<=5000)
 for(const o of f.objects){
 need(typeof o.id==='string'&&/^[\w-]{1,64}$/.test(o.id)&&!uniq.has(o.id)&&inMap(m,o));uniq.add(o.id)
 for(const k of ['glove','skates','padded','slide'])if(k in o)need(typeof o[k]==='boolean')
 if(line(o)){
 need(int(o.len,1)&&['x','y'].includes(o.axis))
 if(o.type!=='wall')need(int(o.height,1,7))
 if(o.type==='window')need(Object.hasOwn(windows,o.mode)&&int(o.sill,0,6)&&o.sill+o.height<=7)
 continue
 }
 need(int(o.w,1)&&int(o.d,1))
 if(['p1','p2','truck'].includes(o.type)){
 need(!unique.has(o.type));unique.add(o.type)
 if(o.type==='truck')need(!index&&int(o.dir,0,3)&&o.w>=2&&o.d>=2)
 else need(o.w===2&&o.d===2)
 continue
 }
 if(o.type==='stair'){need(index===0&&int(o.steps,2,48)&&int(o.dir,0,3));continue}
 need(['room','block'].includes(o.type)&&name(o.name)&&/^#[0-9a-f]{6}$/i.test(o.color))
 if(o.type==='room'){need(int(o.friction,0,100));continue}
 need(templates.some(p=>p[0]===o.style)&&int(o.turn,0,3)&&good(o.height,.2,7)&&pairs(o.mask,o.w,o.d)&&o.mask.length&&int(o.kg,1,5000)&&int(o.value,0,999999)&&[o.movable,o.deliver,o.fragile].every(v=>typeof v==='boolean')&&(!o.deliver||o.movable))
 total+=o.mask.length;need(total<=50000)
 }
 }
 return m
}
