import {mountProp} from './collection.js'
import {B,C,S,group,mark,batch,ring} from './art.js'
const cream=0xfff6da,teal=0x166d79,navy=0x183952,gold=0xf0af40
import {mountExhibit} from './exhibits.js'
const dark='#153553',paper='#fff8e1'
function badge(p,s,h,w,d,x=0,z=0){mark(p,s,x,h+.012,z,w,d,paper,dark)}
export function furnish(p,o,n){
 const w=o.w/2,d=o.d/2,h=o.height/2,i=Number(o.id.slice(-3))
 if(o.airbag){
 B(p,0,.071,0,w,.143,d,0x254355,.066)
 B(p,0,h*.43,0,w-.32,h*.71,d-.32,0xcd4325,.21)
 B(p,0,h*.73,0,w-1.14,h*.57,d-1.14,cream,.17)
 for(const u of [-1,1])for(const rotate of [false,true]){
  const q=group(p);if(rotate)q.rotation.y=Math.PI/2
  const z=u*(w/2-.537)
  B(q,0,h*.61,z,w-.4,h*.83,.915,0xff7422,.255)
  for(const x of [-.35,-.19,.19,.35]){
   B(q,x*w,h*.62,z,.315,h*.856,.94,cream,.137)
   B(q,x*w,h*.51,z+u*.486,.414,.143,.066,0x243852,.028)
  }
  for(const x of [-1,1])B(q,x*w*.081,h*.533,z+u*.474,.27,.161,.052,0xffc941,.02).rotation.z=-x*.65
 }
 for(const [j,r] of [1.37,1.066,.744,.47,.214].entries())C(p,0,h+.018+j*.006,0,r*w/4,.013,j%2?cream:0xf45724,r*w/4,48)
 batch(p)
 return
 }
 if(n===3&&mountProp(p,o))return
 if(n===2)return mountExhibit(p,o)
 if(n===4&&i<=54){
 const id=o.name.match(/AI-(\d)/)?.[1]
 const color=id?[0x15abc8,0x4186ed,0x7969cb,0x2da797][(+id-1)%4]:i===33?0x237bc5:i<33?0x3a74a5:0x299bb9
 B(p,0,.169,0,w,.336,d,color,.08)
 B(p,0,h/2+.17,0,w-.066,h-.34,d-.066,0xb5f3ff,.112,.67,.1)
 B(p,0,h*.54,0,w*.63,h*.66,d*.63,color,.1)
 B(p,0,h-.037,0,w-.16,.071,d-.16,0xe0fbff,.024)
 const label=id?'AI-'+id:i<=32?'◆':i===33?'龙 · 96 kg':o.name.replace(/冰雕|微缩|水晶|箱|家族/g,'').replace(/[AB]$/,'').slice(0,3)
 const tw=w*.8
 badge(p,label,h,tw,Math.min(1.08,d*.74))
 const front=mark(p,label,0,Math.min(h-.26,1.01),d/2+.01,tw,.44,paper,dark)
 front.rotation.x=0
 return
 }
 const tag=o.name.replace(/古董|精密|备用|值班室|王室|耐摔|箱|海景|灯塔|双开门/g,'').slice(0,4)
 const color=!o.movable?0x566878:o.fragile?0x218e9b:o.kg>55?0xbc5b3f:o.value>=4000?0xb97c2d:0xc08a51
 B(p,0,h/2,0,w,h,d,color,.063)
 for(const t of [-1,1]){
 B(p,t*(w/2-.17),h*.5,0,.15,h+.008,d+.009,navy,.013)
 B(p,0,h*.5,t*(d/2-.046),w*.32,.083,.116,cream,.029)
 B(p,0,h*(t>0?.88:.12),0,w+.01,.091,d+.015,o.value>=4000?gold:0xffc774)
 }
 badge(p,tag,h,Math.min(w-.51,2.7),Math.min(.87,d-.23))
 if(o.fragile)mark(p,'!',0,h+.012,d*.37,.38,.32,paper,'#d94635')
 batch(p)
}
