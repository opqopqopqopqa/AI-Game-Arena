import {placeModel} from './collection.js'
import {group,B,C,S,ring,leafPot,batch,mark} from './art.js'
const oak=0xb46b39,walnut=0x663828,light=0xe5ab66,gold=0xf7b34a,ivory=0xfff4d9,ink=0x243649,blue=0x49aab3,milk=0xfdf7ee,steel=0x9eb7bc,iron=0x39485a,jade=0x2e9786,red=0xd35232
export function furnish(parent,o){
 if(placeModel(parent,o))return parent
 const {w,d,height:h,turn:t,name:n}=o
 const mount=group(parent);mount.scale.setScalar(.5)
 const a=group(mount)
 if(o.mask.length!==w*d){
 for(const [x,z] of o.mask)B(a,x+.5-w/2,h/2,z+.5-d/2,1,h,1,o.color,.025)
 return a
 }
 a.rotation.y=-t*Math.PI/2
 if(n.includes('三人沙发'))a.rotation.y=Math.PI*.5
 if(n.includes('洗手台'))a.rotation.y=Math.PI
 a.scale.set(t%2?d:w,h,t%2?w:d)
 const b=(...r)=>B(a,...r),c=(...r)=>C(a,...r)
 const feet=(H=.68,X=.396,Z=.37,mat=walnut)=>{for(const x of [-X,X])for(const z of [-Z,Z])b(x,H/2,z,.075,H,.104,mat,.017)}
 const face=(x,y,z,r,w,color)=>{const f=c(x,y,z,r,w,color);f.rotation.x=Math.PI/2;return f}
 const screen=(x,w,z=.1,y=.615,H=.72)=>{
 b(x,.047,z,w*.65,.087,.644,iron,.036);b(x,y*.62,z,w*.088,y,.157,ink)
 b(x,y,z,w,H,.173,ink,.028)
 b(x,y,z+.091,w*.91,H*.86,.028,0x237483,.012)
 b(x-w*.20,y+.014,z+.11,w*.113,H*.72,.008,0x64c3c6).rotation.z=-.32
 b(x+w*.35,y-H*.46,z+.108,.024,.022,.014,0x89fb7d)
 }
 if(n.includes('电视柜')){
 feet(.17);b(0,.514,0,1,.73,.995,walnut,.034)
 for(const x of [-.328,0,.328]){b(x,.513,.5,.317,.626,.017,oak);b(x,.61,.522,.083,.046,.038,gold)}
 b(0,.922,0,1,.154,1,light,.023)
 }else if(n.includes('台灯')){
 c(0,.063,0,.36,.126,walnut);c(0,.46,0,.046,.86,gold);c(0,.79,0,.255,.405,0xffd37c,.46)
 }else if(n.includes('茶杯')){
 c(0,.34,0,.324,.67,ivory,.238);c(0,.68,0,.279,.022,walnut);ring(a,.3,.36,0,.158,.04,ivory)
 }else if(n.includes('遥控器')){
 b(0,.28,0,.72,.46,.97,ink,.115);for(const z of [-.31,-.1,.11,.32])b(0,.54,z,.38,.091,.119,z<-.25?red:steel,.035)
 }else if(n.includes('沙发')){
 feet(.22)
 b(0,.28,0,.996,.32,.96,0x18685e,.063)
 b(0,.665,-.397,.99,.66,.206,jade,.075)
 for(const x of [-.456,.456])b(x,.494,.015,.089,.568,.95,jade,.045)
 for(const x of [-.274,0,.274]){
 b(x,.466,.085,.265,.18,.747,0x55bca4,.043)
 b(x,.746,-.285,.269,.459,.21,0x4ab69b,.052).rotation.x=-.12
 }
 for(const x of [-.33,.33])b(x,.687,.015,.132,.34,.24,x<0?gold:ivory,.055).rotation.z=x
 }else if(n.includes('茶几')){
 feet(.86,.39,.39,0x86513a)
 b(0,.186,0,.855,.068,.86,oak,.025)
 b(-.145,.27,.07,.391,.07,.291,blue)
 b(0,.932,0,1,.125,1,0x83d9dd,.049,.71,.1)
 for(const x of [-.48,.48])b(x,.907,0,.035,.074,1,walnut)
 }else if(n.includes('液晶电视'))screen(0,.99,0,.545,.904)
 else if(n.includes('双联')){for(const x of [-.25,.25])screen(x,.48,0,.596,.782)}
 else if(n.includes('音响')){
 b(0,.498,0,.968,.99,.99,ink,.065)
 for(const z of [.505,-.505])for(const y of [.29,.72]){face(0,y,z,.343,.033,iron).scale.z=.44;face(0,y,z*1.046,.218,.032,0x142534).scale.z=.44}
 c(0,1,0,.22,.023,iron)
 }else if(n.includes('花瓶')){
 c(0,.085,0,.316,.145,0x1f5ba6);S(a,0,.385,0,.449,.347,.449,0x2a70bd)
 c(0,.772,0,.212,.365,0x2862ac,.273)
 for(const [y,r] of [[.33,.445],[.435,.448],[.79,.234],[.968,.265]])c(0,y,0,r,.049,ivory)
 c(0,.994,0,.198,.008,ink)
 }else if(n.includes('人床')){
 const hue=n.includes('双')?0x598999:0xe58b58
 b(0,.294,0,1,.41,.989,oak,.045);b(0,.606,-.445,1,.781,.102,walnut,.025)
 b(0,.556,.026,.956,.283,.917,ivory,.067)
 b(0,.749,.165,.987,.257,.657,hue,.056)
 b(0,.833,-.124,.988,.108,.144,0xffedc0,.043)
 for(const x of [-.222,.222])b(x,.792,-.281,.406,.21,.194,milk,.065)
 b(0,.877,.379,.983,.012,.05,0xf8cf87)
 }else if(n.includes('衣柜')||n.includes('冰箱')){
 const cold=n.includes('冰箱')
 b(0,.5,-.024,.997,1,.939,cold?steel:walnut,.044)
 for(const i of [-1,1]){
 b(i*.248,.495,.456,.48,.926,.088,cold?0xe0ecea:oak,.016)
 if(!cold)b(i*.248,.536,.503,.376,.754,.012,0xc37c49)
 b(i*.055,.522,.53,.027,.26,.054,cold?iron:gold,.009)
 }
 if(cold)b(-.24,.649,.508,.21,.185,.018,ink)
 else b(0,.991,0,1,.039,1,oak,.013)
 }else if(n.includes('镜台')){
 feet(.48);b(0,.474,0,.99,.17,.9,oak,.028);b(0,.539,0,1,.062,1,ivory,.019)
 const mirror=face(0,.782,-.31,.22,.112,light);mirror.scale.x=1.18
 face(0,.783,-.24,.196,.037,0xa9e1e6).scale.x=1.18
 for(const x of [-.341,.324])c(x,.64,.1,.061,.14,x>0?red:jade)
 }else if(n.includes('餐桌')||n.includes('电脑桌')){
 feet(.852)
 b(0,.912,0,.998,.17,.995,n.includes('电脑')?light:oak,.03)
 for(const z of [-.235,0,.235])b(0,.998,z,.949,.007,.008,0x9d5a34)
 if(n.includes('餐桌'))b(0,1,0,.237,.011,.99,0xb53b2e)
 else b(.288,.59,0,.33,.53,.883,walnut,.02)
 }else if(n.includes('圆桌')){
 c(0,.076,0,.32,.15,iron);c(0,.493,0,.094,.836,ink);c(0,.92,0,.5,.142,oak)
 ring(a,0,.996,0,.42,.012,light).rotation.x=Math.PI/2
 }else if(n.includes('滚筒')||n.includes('烘干')){
 b(0,.498,0,.983,.99,.983,n.includes('滚筒')?milk:steel,.054)
 b(.2,.873,.491,.43,.093,.015,ink);face(-.284,.871,.514,.087,.049,iron)
 face(0,.41,.498,.353,.056,iron);face(0,.41,.533,.283,.027,0x142a39);face(0,.423,.55,.216,.018,0x477d99)
 b(-.114,.44,.566,.039,.24,.018,0x92cedc).rotation.z=-.48
 }else if(n.includes('灶台')||n.includes('橱柜')||n.includes('洗手台')){
 b(0,.43,0,1,.86,.978,walnut)
 for(const x of [-.245,.245]){b(x,.43,.488,.471,.719,.047,oak);b(x,.698,.515,.145,.048,.024,gold)}
 b(0,.913,0,1,.17,1,ivory,.023)
 if(n.includes('灶台')){
 b(0,1,0,.89,.03,.725,iron)
 for(const x of [-.205,.205]){c(x,1.035,0,.124,.055,ink).scale.z=2;ring(a,x,1.068,0,.085,.012,0x859393).rotation.x=Math.PI/2}
 }
 if(n.includes('洗手台')){b(0,1,0,.693,.061,.669,0x9ccacc,.029);b(0,1.12,-.378,.055,.226,.088,steel)}
 }else if(n.includes('浴缸')){
 b(0,.38,0,.992,.756,.99,milk,.12)
 b(0,.764,0,.89,.095,.882,0x74d4dd,.046,.9,.1)
 for(const x of [-.448,.448]){b(x,.883,0,.106,.204,.99,milk,.052);b(0,.88,x,.917,.207,.101,milk,.049)}
 b(0,.93,-.39,.085,.192,.169,steel,.039)
 }else if(n.includes('微波炉')){
 b(0,.498,0,1,.987,1,steel,.048);b(-.097,.509,.493,.71,.756,.045,ink,.022)
 b(-.1,.51,.519,.592,.578,.011,0x355263)
 for(const y of [.31,.68])face(.359,y,.515,.073,.041,iron)
 }else if(n.includes('咖啡机')){
 b(0,.48,-.21,.8,.95,.578,iron,.084);b(0,.81,0,.963,.357,1,red,.051)
 b(0,.091,0,.873,.154,.955,steel,.053);c(0,.308,.214,.129,.263,ivory).scale.z=1.58;c(0,.604,.223,.071,.092,ink)
 }else if(n.includes('盆栽'))leafPot(a)
 else if(n.includes('烧烤')){
 feet(.598);b(0,.6,0,.958,.276,.955,iron,.07)
 for(let i=0;i<9;i++)b(i*.096-.384,.764,0,.025,.039,.862,steel)
 b(0,.851,-.41,.97,.292,.145,red,.044)
 }else if(n.includes('保险')){
 b(0,.5,0,.99,.977,.98,iron,.046);b(0,.5,.488,.867,.805,.053,steel,.039);face(0,.5,.534,.184,.086,gold)
 b(0,.996,0,.31,.016,.093,gold)
 }else if(n.includes('游戏机')||n.includes('主机')){
 b(0,.492,0,.99,.977,.974,0x202e41,.043)
 for(const x of [-.236,.202]){
 face(x,.544,.477,.178,.036,0x18536b)
 b(x,.983,0,.187,.017,.613,0x3f536a)
 }
 b(-.425,.669,.5,.022,.466,.02,0x44eee0)
 }else if(n.includes('打印机')){
 b(0,.427,0,.956,.774,.967,steel,.042);b(0,.848,0,.99,.198,.99,ivory,.033)
 b(0,.726,.491,.765,.132,.046,ink);b(0,.977,0,.65,.024,.657,milk)
 }else{
 const cloth=/棉被|衣物/.test(n),paper=cloth?0x5c9da1:0xde904b
 b(0,.487,0,.984,.968,.989,paper,.043);b(0,.931,0,1,.138,1,cloth?0x78c1bd:light,.033)
 b(0,.504,0,.167,1.016,1.014,0xffdb91,.019)
 b(-.289,.566,.493,.281,.247,.02,ivory)
 mark(a,n.replace(/箱|客厅|二楼/g,'').slice(-2),.214,1.019,.104,.37,.404,ivory,o.fragile?'#bd442a':'#216a64')
 }
 batch(a)
 return a
}
