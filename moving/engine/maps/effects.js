import {T} from './art.js'
import {esc} from './draw.js'

export const titles={scrape:'剐蹭',impact:'撞击',fall:'重摔',break:'碎裂'}
const marks=[],sparks=[]
const projected=new T.Vector3()
let noise=null,lastRub=-1,lastBang=-1

// 短促的滤波噪声模拟摩擦纹理。撞击和落地另叠加快速下滑的低音。
export function playContact(ctx,reason,intensity=1){
 if(!ctx||ctx.state!=='running')return
 const rub=reason==='rub',t=ctx.currentTime
 if(rub&&t-lastRub<.079||!rub&&t-lastBang<.047)return
 if(rub)lastRub=t
 else lastBang=t
 const duration=rub?.142:reason==='break'?.26:.135
 if(!noise){
 noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.36),ctx.sampleRate)
 const buf=noise.getChannelData(0)
 for(let i=0;i<buf.length;i++)buf[i]=2*Math.random()-1
 }
 function envelope(source,peak,delay,length){
 const gain=ctx.createGain(),a=t+delay
 gain.gain.setValueAtTime(.0001,a)
 gain.gain.exponentialRampToValueAtTime(peak,a+.006)
 gain.gain.exponentialRampToValueAtTime(.0001,a+length)
 source.connect(gain);gain.connect(ctx.destination)
 }
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 source.buffer=noise
 filter.type='bandpass';filter.Q.value=rub?1.5:.8
 filter.frequency.value=rub?1400+900*Math.random():reason==='break'?4600:reason==='fall'?440:900
 source.connect(filter);envelope(filter,rub?.18+.16*intensity:.33,0,duration)
 source.start(t,Math.random()*.06,duration)
 if(rub)return
 for(const [freq,delay] of (reason==='break'?[[1710,0],[2430,.036],[1280,.08],[3670,.135]]:[[reason==='fall'?119:195,0],[371,.019]])){
 const osc=ctx.createOscillator(),a=t+delay
 osc.frequency.setValueAtTime(freq,a)
 osc.frequency.exponentialRampToValueAtTime(freq*(reason==='break'?.91:.25),a+.15)
 envelope(osc,freq>280?.053:.195,delay,.23)
 osc.start(a);osc.stop(a+.24)
 }
}
export function clearEffects(){
 for(const list of [marks,sparks])for(const f of list)f.el.remove()
 marks.length=sparks.length=0
}
function spawn(list,cls,o,p,duration){
 const el=document.createElement('div')
 el.className=cls
 document.body.appendChild(el)
 const f={el,o,x:p.x,y:p.y,z:p.z,ground:o.ground,age:0,duration}
 list.push(f)
 return f
}
export function damageMark(o,event){
 const {reason,cost}=event
 if(!cost)return
 const p=o.b.translation()
 const recent=marks.find(m=>m.o===o&&m.reason===reason&&m.age<.58)
 const f=recent||spawn(marks,'wearMark',o,p,1.16)
 if(!recent){
 f.reason=reason;f.amount=0
 const close=marks.filter(m=>m!==f&&Math.hypot(m.x-p.x,m.z-p.z)<3)
 f.slot=[0,1,2,3].find(i=>!close.some(m=>m.slot===i))??0
 }
 f.amount+=cost;f.age=0;f.x=p.x;f.y=p.y+o.h*.5+.36;f.z=p.z
 f.el.innerHTML='<span>'+esc(o.name)+' · '+titles[reason]+'</span><b>−'+f.amount+'</b>'
}
export function burst(o,point,force,glass=false){
 const n=glass?21:force?11:5
 for(let j=0;j<n;j++){
 const f=spawn(sparks,'wearSpark',o,point,.18+Math.random()*.19)
 const angle=-.24-Math.random()*2.67
 const v=(force?195:124)*(.54+Math.random()*.65)
 f.dx=v*Math.cos(angle);f.dy=v*Math.sin(angle)
 if(glass){f.el.style.clipPath='polygon(0 0,100% 30%,40% 100%)';f.el.style.height='11px';f.duration+=.22}
 f.el.style.background=glass?['#5af5ff','#fff','#219dd5'][j%3]:j%3?'#ffda46':'#fffde5'
 f.el.style.width=(force?11:7)+'px'
 }
}
export function drawEffects(dt,visible,cam,host){
 for(const list of [marks,sparks])for(let i=list.length-1;i>=0;i--){
 const f=list[i],el=f.el
 f.age+=dt
 if(f.age>=f.duration){el.remove();list.splice(i,1);continue}
 el.hidden=!visible(f,f.ground)
 if(el.hidden)continue
 const q=projected.set(f.x*2,f.y*2,f.z*2).project(cam)
 let x=(1+q.x)*host.clientWidth/2,y=host.offsetTop+(1-q.y)*host.clientHeight/2
 const t=f.age/f.duration
 if(list===marks){
 x=Math.min(innerWidth-80,Math.max(80,x))
 y=Math.max(48,y-49-f.slot*38-41*t)
 el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%) scale('+(1+.18*Math.sin(Math.min(1,t*6)*Math.PI))+')'
 }else{
 x+=f.dx*f.age;y+=f.dy*f.age+200*f.age*f.age
 el.style.transform='translate('+x+'px,'+y+'px) rotate('+Math.atan2(f.dy+400*f.age,f.dx)+'rad)'
 }
 el.style.opacity=Math.min(1,(1-t)*(list===marks?4:1.8))
 }
}
