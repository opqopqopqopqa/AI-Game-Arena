import {B,C,S,T,ring,group,batch} from './art.js'
const navy=0x1b374c,ink=0x142332,teal=0x23978b,red=0xda4931,amber=0xf7a935,gold=0xe5aa4e,cream=0xffefd0,oak=0xd48b4b,walnut=0x83452b,brass=0xb57232,blue=0x3984b5,mint=0x82d5be,steel=0xb1c8cf,white=0xfff9ea,leaf=0x638e43
const pi=Math.PI,up=new T.Vector3(0,1,0)
const colors=[teal,red,amber,blue,cream]
function motif(o){
 const n=o.name
 if(!o.art)return ''
 if(o.art==='finish'||o.art==='half'||o.art==='ice')return ''
 if(+o.id?.slice(-3)>=201||o.art==='plates')return o.art
 for(const [pat,key] of [
 [/望远镜|观星镜/,'scope'],[/铜钟|航海钟|座钟/,'clock'],[/座扇/,'fan'],[/工具|修补|维修/,'tools'],[/衣物箱|毛毯|旅行箱|行李箱|制服|拉杆箱|收纳袋|护具|化妆旅行/,'suitcase'],[/灯罩/,'orb'],[/铜锭|砝码|配重/,'ingots'],[/锚链/,'anchor'],[/缆绳|电缆/,'spool'],[/气瓶/,'tank'],[/油桶|油壶/,'barrel'],[/电池|电源/,'battery'],[/相机|胶片机/,'camera'],[/唱片柜/,'shelf'],[/缝纫机/,'sewing'],[/水壶|烧水壶/,'teapot'],[/蔬菜|菜篮/,'produce'],[/石锅|火锅|炖锅|铸铁烤盘/,'cooker'],[/面包机/,'toaster'],[/料理机/,'blender'],[/手表|怀表|星盘匣|金币|勋章|纪念章|银币|罗盘/,'compass'],[/地图|航线图|绘图|测绘|测角/,'charts'],[/地球仪|浑天仪|星象仪/,'globe'],[/旧书|书箱|资料|画册|海图集|档案|明信片/,'books'],[/红酒|陈年酒|玻璃酒具/,'wine'],[/唱片箱/,'records'],[/气象|探测器|测深仪|对讲机|收音机|录音机|影音主机|通讯台/,'radio'],[/主机|工作站/,'pc'],[/唱机/,'disc'],[/酒柜/,'shelf'],[/陶盆|绿萝/,'plant'],[/斗柜/,'drawer'],[/奖杯|银杯|冠军水晶杯|金杯/,'cup'],[/手柄|游戏卡匣|遥控器/,'pad'],[/急灯|铜灯|航标灯|引航灯/,'lantern'],[/友谊|暖宝宝|帆布袋|围巾/,'linen']
 ])if(pat.test(n))return key
 return o.art
}
export function objectModel(p,o,color){
 const kind=motif(o)
 if(o.id==='blk_228'&&['chair','office'].includes(kind))p.rotation.y=pi
 if(['ice','plant','pot','vase','orb','frame','lamp','basket','washer','cold','oven','safe',''].includes(kind))return false
 const b=(...s)=>B(p,...s),c=(...s)=>C(p,...s),s=(...v)=>S(p,...v)
 const circle=(x,y,z,r,t,col,rx=0)=>{const q=ring(p,x,y,z,r,t,col);q.rotation.x=rx;return q}
 const disc=(y,r,h,col,top=r)=>c(0,y,0,top,h,col,r)
 const shaft=(r,col,x,y,z,u,v,w)=>{
  const d=new T.Vector3(u-x,v-y,w-z)
  const m=c((x+u)/2,(y+v)/2,(z+w)/2,r,d.length(),col,r,12)
  m.quaternion.setFromUnitVectors(up,d.normalize());return m
 }
 const face=(x,y,z,r,d,col)=>shaft(r,col,x,y,z-d/2,x,y,z+d/2)
 const corners=(dx,dz,fn)=>{for(const x of [-dx,dx])for(const z of [-dz,dz])fn(x,z)}
 const legs=(h=.5)=>corners(.35,.34,(x,z)=>shaft(.042,walnut,x*1.16,0,z*1.16,x,h,z))
 const wheel=(x,y,z,r)=>{face(x,y,z,r,.09,ink);face(x,y,z+.048,r*.55,.016,steel)}
 function bottle(x,y,z,h,r,col){
  c(x,y+h*.33,z,r,h*.65,col);c(x,y+h*.715,z,r*.43,h*.14,col,r)
  c(x,y+h*.865,z,r*.42,h*.19,col);c(x,y+h*.96,z,r*.52,h*.08,gold)
  c(x,y+h*.37,z,r*1.02,h*.22,cream)
 }
 function fruit(y){
  for(let i=0;i<7;i++){
   const x=Math.cos(pi*i/3)*(i===6?0:.265),z=Math.sin(pi*i/3)*(i===6?0:.265),t=y+(i===6?.13:0)
   s(x,t,z,.14,.16,.14,[red,amber,leaf][i%3])
   b(x+.04,t+.14,z,.105,.05,.057,leaf,.018).rotation.z=.6
  }
 }
 switch(kind){
 case 'plates':
  b(0,.073,0,.97,.144,.85,walnut,.044)
  for(const x of [-.259,.259])for(let j=0;j<5;j++){
   const y=.214+j*.148
   c(x,y,0,.214,.139,cream,.132)
   c(x,y+.067,0,.218,.022,blue)
   c(x,y+.081,0,.187,.016,white)
  }
  for(const z of [-.408,.408])b(0,.22,z,.937,.18,.055,oak)
  break
 case 'chair': case 'office': case 'stool':{
  const swivel=kind==='office',low=kind==='stool',h=low?.84:.45
  if(swivel){
   for(let j=0;j<5;j++){
    const x=.385*Math.cos(1.257*j),z=.385*Math.sin(1.257*j)
    shaft(.041,ink,0,.16,0,x,.09,z);wheel(x,.065,z,.066)
   }disc(.3,.085,.33,steel)
  }else legs(h)
  if(low){disc(.885,.48,.19,oak);disc(.972,.45,.055,color);break}
  const frame=swivel?ink:walnut
  b(0,h,0,.94,.1,.88,frame,.045);b(0,h+.07,.04,.9,.11,.74,color,.05)
  for(const x of [-.38,.38]){
   b(x,.72,-.38,.071,.53,.076,frame)
   if(swivel){b(x,.58,.08,.06,.22,.052,ink);b(x,.69,.06,.095,.06,.45,ink,.02)}
  }
  b(0,.89,-.39,.9,.21,.13,swivel?color:oak,.05)
  if(swivel)b(0,.715,-.35,.78,.25,.16,navy,.07)
  else for(let j=-2;j<=2;j++)b(j*.13,.69,-.38,.05,.25,.054,oak)
  break
 }
 case 'pouf':
  disc(.16,.37,.28,walnut);s(0,.48,0,.5,.46,.5,color);circle(0,.55,0,.477,.021,cream,pi/2);s(0,.865,0,.36,.123,.36,color);disc(.986,.065,.026,cream);break
 case 'drawer': case 'shelf': case 'shoes': case 'records':{
  const cabinet=kind==='drawer'
  corners(.4,.36,(x,z)=>c(x,.09,z,.051,.18,walnut))
  for(const x of [-.44,.44])b(x,.54,0,.08,.8,.83,walnut,.018)
  for(const y of [.16,.54,.95])b(0,y,0,.99,.095,.93,oak,.024)
  if(!cabinet){
   for(let j=-1;j<=1;j++)b(.133*j,1.016,.06,.096,.049,.406,[red,mint,cream][j+1],.012)
  }
  if(cabinet){
   for(let j=0;j<2;j++){
    b(0,.35+j*.39,0,.82,.34,.81,j?oak:0xc27a41,.014)
    b(0,.35+j*.39,.43,.24,.054,.083,gold,.014)
   }
  }else if(kind==='shoes'){
   for(const y of [.24,.625])for(let i=0;i<4;i++){
    let x=-.32+.21*i,k=i<2?red:teal
    b(x,y,.05,.17,.055,.63,cream,.02);s(x,y+.07,.08,.085,.082,.302,k);b(x,y+.116,-.14,.155,.18,.227,k,.04)
   }
  }else{
   for(let j=0;j<2;j++)for(let i=0;i<6;i++){
    const h=.198+.04*((i+j)%4),x=-.318+.127*i
    b(x,.22+j*.37+h/2,.132,.105,h,.5,colors[(i+3*j)%5]);b(x,.28+j*.37,.39,.082,.022,.012,cream)
   }
  }
  break
 }
 case 'books':case 'linen':{
  for(let i=0;i<4;i++){
   const q=group(p,0,.125+.247*i,0);q.rotation.y=[.06,-.08,.11,-.14][i]
   if(kind==='books'){
    B(q,0,0,0,.846,.16,.72,cream,.02)
    for(const t of [-.098,.098])B(q,0,t,0,.88,.044,.79,colors[i],.012)
    B(q,-.417,0,0,.074,.215,.788,colors[i],.025)
    B(q,.04,.124,0,.36,.009,.18,gold)
    B(q,.22,0,.37,.09,.034,.16,red)
   }else{
    B(q,0,0,0,.865,.245,.83,[cream,mint,cream,color][i],.113)
    B(q,.245,.003,0,.066,.25,.84,white,.029)
   }
  }break
 }
 case 'coat':{
  disc(.047,.36,.093,walnut);disc(.14,.22,.13,oak,.1);disc(.559,.052,.84,walnut);s(0,.963,0,.085,.046,.085,gold)
  for(const sign of [-1,1]){
   shaft(.035,oak,0,.702,0,sign*.4,.91,0)
   s(sign*.4,.916,0,.055,.033,.055,walnut)
   shaft(.033,oak,0,.59,0,0,.77,sign*.36)
   b(sign*.262,.583,0,.28,.45,.3,sign>0?teal:red,.08)
   b(sign*.28,.793,0,.306,.087,.34,cream,.038)
   b(sign*.366,.581,.144,.09,.46,.079,amber,.04)
  }
  b(0,.6,.325,.37,.19,.08,walnut,.043);circle(0,.705,.325,.099,.019,oak)
  break
 }
 case 'rail':{
  for(const x of [-.44,.44]){
   b(x,.065,0,.089,.086,.82,walnut,.03);c(x,.52,0,.032,.923,steel)
   for(const z of [-.32,.32])wheel(x,.046,z,.049)
  }
  shaft(.036,oak,-.5,.954,0,.5,.954,0)
  for(let j=0;j<5;j++){
   const x=-.324+j*.161,y=.52+j%2*.07
   circle(x,.915,0,.045,.014,gold)
   for(const d of [-1,1])shaft(.017,oak,x,.88,0,x,.794,d*.29)
   b(x,y,0,.127,(.79-y)*2,.53,colors[j],.043)
   for(const z of [-.328,.328])b(x,.685,z,.125,.21,.175,colors[j],.034).rotation.x=z*1.28
   b(x,y,.27,.1,.33,.024,white)
  }
  break
 }
 case 'mirror':case 'portrait':
  b(0,.487,0,.966,.979,.143,walnut,.069).rotation.x=-.13
  b(0,.493,.068,.858,.89,.034,gold,.016).rotation.x=-.13
  b(0,.494,.084,.78,.805,.04,kind==='mirror'?0xa3daec:0x68b4b9,.018).rotation.x=-.13
  if(kind==='portrait'){s(0,.392,.153,.25,.214,.045,teal);s(0,.64,.138,.185,.175,.051,cream);s(0,.766,.1,.2,.088,.065,walnut)}
  else b(-.15,.55,.125,.1,.55,.019,white).rotation.z=-.42
  for(const x of [-.34,.34])shaft(.041,walnut,x,.024,-.425,x,.65,-.05)
  b(0,.047,.12,.99,.081,.47,oak);break
 case 'alarm': case 'clock':{
  const q=group(p,0,.478,0);q.rotation.x=-.51
  const axis=(z,r,d,col)=>C(q,0,0,z,r,d,col,r,32).rotation.x=pi/2
  axis(0,.405,.373,kind==='alarm'?(o.name.includes('薄荷')?teal:o.name.includes('值班')?blue:red):walnut);axis(.19,.38,.052,gold);axis(.219,.338,.028,cream)
  for(let j=0;j<12;j++){const t=j*pi/6;B(q,.285*Math.sin(t),.285*Math.cos(t),.24,.022,j%3?.045:.082,.013,ink).rotation.z=-t}
  B(q,-.07,.056,.256,.04,.224,.024,ink).rotation.z=.9
  B(q,.094,.08,.261,.027,.269,.018,ink).rotation.z=-.89
  axis(.267,.039,.043,red)
  for(const k of [-1,1]){
   shaft(.04,brass,k*.16,.22,0,k*.276,.027,.084)
   if(kind==='alarm'){
    shaft(.025,gold,k*.17,.76,-.06,k*.34,.91,-.08)
    const cap=group(p,k*.306,.853,-.064);cap.rotation.z=-k*.55
    C(cap,0,0,0,.095,.14,gold,.183);S(cap,0,.058,0,.111,.05,.109,amber)
   }
  }
  if(kind==='clock')b(0,.074,0,.95,.147,.687,walnut,.05)
  else b(0,.936,-.094,.21,.045,.086,gold,.023)
  break
 }
 case 'fan':{
  disc(.062,.342,.115,teal);disc(.278,.05,.46,steel);face(0,.634,-.176,.142,.371,teal)
  const rotor=group(p,0,.635,.046);rotor.rotation.x=-.28
  for(let j=0;j<4;j++){
   const q=group(rotor);q.rotation.z=j*pi/2+.25
   S(q,.086,.176,.05,.144,.206,.046,j%2?teal:mint).rotation.z=.4
  }
  ring(rotor,0,0,.067,.359,.031,cream);ring(rotor,0,0,.12,.308,.015,steel)
  for(let j=0;j<6;j++)B(rotor,0,0,.134,.013,.69,.015,steel).rotation.z=pi*j/6
  S(rotor,0,0,.138,.094,.094,.067,amber);break
 }
 case 'guitar':
  for(const k of [-1,1])shaft(.032,ink,0,.3,-.14,k*.316,.033,.142)
  s(0,.236,0,.386,.226,.17,oak);s(0,.414,0,.286,.142,.156,oak)
  b(0,.69,0,.103,.53,.126,walnut);b(0,.931,0,.169,.133,.154,oak,.036)
  face(0,.337,.155,.099,.047,ink);b(0,.162,.159,.233,.042,.043,walnut)
  for(let j=-1;j<=1;j++)b(j*.027,.555,.173,.008,.772,.012,cream)
  for(let j=0;j<3;j++)b(0,.894+j*.038,0,.238,.015,.05,gold)
  break
 case 'sewing':
  b(0,.079,0,.979,.159,.785,oak,.041);b(0,.176,0,.89,.075,.568,ink,.027)
  b(.252,.478,0,.197,.64,.364,navy,.078);b(-.01,.722,0,.747,.213,.356,navy,.093)
  b(-.294,.61,0,.201,.353,.32,navy,.073);c(-.294,.341,0,.022,.251,steel)
  b(-.28,.247,0,.137,.052,.21,steel);circle(.394,.679,0,.201,.031,gold).rotation.y=pi/2
  c(.052,.91,0,.086,.161,red);c(.052,.993,0,.105,.02,cream);b(-.04,.731,.18,.446,.048,.024,gold);break
 case 'cart':case 'ladder':
  for(const x of [-.389,.389])for(const z of [-.32,.32]){
   if(kind==='cart')wheel(x,.077,z,.079)
   shaft(.027,steel,x,.08,z,x,.959,z*.88)
  }
  if(kind==='cart'){
   for(const y of [.19,.6])b(0,y,0,.961,.109,.823,teal,.038)
   for(let j=-1;j<=1;j++)b(j*.25,.374,0,.228,.327,.552,colors[j+1],.023)
   if(o.name.includes('蔬菜'))fruit(.742)
   else for(let j=-1;j<=1;j++)bottle(j*.24,.654,0,.339,.104,colors[j+1])
   shaft(.038,ink,-.44,.952,-.3,.44,.952,-.3)
  }else for(let i=0;i<5;i++)b(0,.12+i*.207,i===4?0:.308,.907,.078,i===4?.72:.219,i===4?red:amber,.026)
  break
 default:return accessories(p,o,color,kind,{b,c,s,circle,disc,shaft,face,corners,bottle,fruit})
 }
 batch(p);return true
}
function accessories(p,o,color,kind,h){
 const {b,c,s,circle,disc,shaft,face,corners,bottle,fruit}=h
 switch(kind){
 case 'watering':
  c(-.087,.321,0,.304,.622,teal,.307);c(-.087,.634,0,.298,.034,navy)
  circle(-.084,.668,0,.294,.034,teal)
  circle(-.339,.392,0,.136,.029,teal)
  shaft(.072,teal,.096,.145,0,.421,.717,0)
  c(.415,.724,0,.117,.087,amber,.061).rotation.z=-.49;break
 case 'teapot':
  disc(.125,.299,.198,navy);s(0,.415,0,.353,.369,.385,color)
  circle(-.289,.454,0,.177,.04,oak)
  shaft(.062,gold,.209,.32,0,.441,.681,0);c(.428,.712,0,.076,.078,brass,.055)
  disc(.734,.225,.081,gold,.155);s(0,.833,0,.089,.086,.085,walnut)
  break
 case 'cooker':case 'steamer':case 'grill':{
  const grill=kind==='grill',clay=kind==='steamer'
  if(grill)corners(.244,.244,(x,z)=>shaft(.034,ink,x,.476,z,x*1.32,.014,z*1.32))
  disc(grill?.575:.396,.373,grill?.31:.705,clay?oak:grill?navy:red,.417)
  for(let k of [-1,1])b(k*.44,.567,0,.112,.131,.27,ink,.037)
  disc(.745,.442,.071,clay?walnut:steel)
  if(grill){
   disc(.779,.419,.03,ink)
   for(let j=-3;j<4;j++)b(j*.111,.816,0,.021,.025,2*Math.sqrt(.165-(j*.111)**2),steel)
   for(let j=0;j<3;j++)s(j*.137-.143,.876,.071,.052,.053,.23,0xe76734).rotation.y=.44
  }else if(clay){
   for(const y of [.146,.369,.586,.83])disc(y,.434,.048,walnut)
   disc(.865,.394,.091,cream);for(let j=-1;j<2;j++)s(j*.214,.93,0,.099,.068,.112,white)
  }else{
   disc(.84,.419,.128,cream,.258);disc(.932,.111,.105,ink);disc(.98,.137,.046,walnut)
  }break
 }
 case 'fruit':case 'produce':case 'basin':case 'tub':case 'fish':{
  const shallow=kind==='fruit'||kind==='basin',base=shallow?.47:.706,metal=kind==='basin'
  disc(base/2,.318,base,metal?cream:oak,.47);disc(base,.439,.019,metal?mint:walnut)
  circle(0,base,0,.455,.034,metal?blue:gold,pi/2)
  if(!shallow)circle(0,.17,0,.354,.021,navy,pi/2)
  if(kind==='fruit'||kind==='produce')fruit(base+.041)
  else if(kind==='fish'){
   for(let j=-1;j<=1;j++){
    const z=.168*j
    s(.027,.77,z,.275,.116,.079,j?blue:mint)
    c(-.261,.77,z,.105,.151,steel,.012).rotation.z=pi/2
    s(.183,.851,z,.028,.028,.026,ink)
   }
  }else if(metal){
   b(-.118,.67,.083,.49,.24,.296,teal,.107);b(-.11,.7,.097,.129,.251,.312,cream,.043)
   s(.179,.697,-.096,.134,.153,.143,amber)
  }else{c(.135,.789,.062,.153,.165,oak);shaft(.034,walnut,.135,.795,.066,-.303,.959,-.178)}
  break
 }
 case 'wine': case 'bottles': case 'battery':case 'tools':case 'ingots':case 'crate':{
  const tool=kind==='tools',k=tool?red:kind==='battery'?ink:walnut
  if(kind==='battery'){
   b(0,.41,0,.967,.81,.835,navy,.069);b(0,.805,0,.991,.11,.875,ink,.026)
   for(const x of [-.31,.31])c(x,.909,0,.094,.152,x<0?red:steel)
   b(0,.46,.433,.55,.278,.045,amber);b(0,.46,.463,.23,.061,.02,ink);b(0,.46,.463,.058,.213,.02,ink);break
  }
  const height=tool?.515:.391
  b(0,.048,0,.955,.094,.824,k)
  for(const t of [-1,1]){
   b(t*.451,height/2,0,.071,height,.85,k,.019)
   for(let j=0;j<2;j++)b(0,height*(.27+j*.523),t*.408,.919,height*.36,.059,tool?k:oak,.019)
  }
  if(tool){
   for(const t of [-1,1])b(t*.42,.69,0,.07,.431,.177,red,.02)
   shaft(.054,ink,-.459,.885,0,.459,.885,0)
   for(let j=-1;j<=1;j++){shaft(.033,steel,j*.184,.21,.244,j*.253,.73,.232);b(j*.245,.679,.226,.137,.214,.099,colors[j+1],.031)}
   b(.064,.72,-.198,.441,.152,.16,steel,.019);b(.071,.459,-.188,.069,.426,.086,oak)
  }else if(kind==='bottles'||kind==='wine'){
   for(let i=-1;i<=1;i++)for(const z of [-.139,.14])bottle(i*.265,.106,z,.877-Math.abs(i)*.187,.107,kind==='wine'?0x4e201f:colors[i+1])
  }else if(kind==='ingots'){
   for(let j=0;j<3;j++)for(const z of [-.157,.157])b(0,.21+j*.259,z,.731,.25,.288,brass,.038)
  }else{
   for(let i=0;i<3;i++){b(-.267+i*.27,.464,.028,.24,.68,.55,[amber,cream,color][i],.034).rotation.z=.084}
   for(let i=0;i<2;i++)b(0,.86+i*.087,0,.903,.085,.279,i?walnut:oak,.019).rotation.y=i?.48:-.46
  }
  break
 }
 case 'suitcase':case 'case':{
  const hard=kind==='case',base=hard?0x344f60:color
  b(0,.412,0,.953,.742,.763,base,.135)
  b(0,.411,0,.973,.775,.066,hard?gold:ink,.022)
  for(const x of [-.363,.363]){
   if(!hard)face(x,.074,.251,.073,.15,ink)
   b(x,.671,.34,.087,.124,.126,gold,.026)
   b(x,.171,.336,.088,.089,.122,steel,.026)
   c(x*.54,.861,0,.029,.229,steel)
  }
  b(0,.968,0,.469,.065,.119,ink,.03)
  for(const x of [-.26,-.13,0,.13,.26])b(x,.424,.377,.047,.465,.039,hard?steel:cream,.019)
  b(.191,.593,.406,.181,.149,.018,amber,.009).rotation.z=-.21
  break
 }
 case 'jewel':{
  b(0,.237,.049,.926,.462,.779,0x8c3034,.096);b(0,.462,.049,.934,.053,.795,gold,.024)
  b(0,.496,.05,.823,.058,.694,0x682245,.022)
  b(0,.733,-.376,.911,.575,.105,0x97273a,.049).rotation.x=-.229
  b(0,.746,-.319,.77,.403,.041,gold,.018).rotation.x=-.229
  for(let j=-1;j<=1;j++){
   c(j*.242,.625,0,.136,.206,gold,.012,7)
   c(j*.242,.758,0,.065,.09,[teal,red,blue][j+1],.133,7)
  }break
 }
 case 'camera':case 'radio':case 'pad':case 'pc':case 'disc':{
  if(kind==='pad'){
   for(const x of [-.313,.313])s(x,.426,.053,.183,.407,.392,navy)
   b(0,.48,-.129,.768,.568,.589,navy,.144)
   b(-.29,.856,-.079,.21,.113,.069,cream);b(-.29,.855,-.079,.069,.117,.219,cream)
   for(let j=0;j<4;j++)c(.288+Math.cos(j*pi/2)*.092,.86,-.079+Math.sin(j*pi/2)*.092,.049,.135,colors[j])
   break
  }
  if(kind==='pc'){b(0,.47,0,.904,.94,.891,navy,.07);disc(.959,.27,.046,ink);circle(0,.99,0,.23,.025,mint,pi/2);b(0,.55,.466,.612,.073,.046,teal);break}
  if(kind==='disc'){b(0,.271,0,.96,.535,.906,walnut,.09);disc(.651,.383,.225,ink);disc(.8,.118,.065,amber);shaft(.033,steel,.344,.933,-.373,.199,.869,.084);break}
  if(kind==='camera'){
   b(0,.422,-.106,.961,.75,.564,navy,.097);b(0,.748,-.1,.965,.116,.576,steel,.039);b(0,.839,-.091,.323,.25,.342,ink,.046)
   face(.094,.398,.249,.268,.31,ink);face(.094,.398,.399,.228,.117,steel);face(.094,.398,.46,.188,.071,blue)
   c(-.318,.867,-.125,.106,.118,red);s(.047,.49,.486,.043,.052,.02,mint)
  }else{
   b(0,.37,0,.946,.739,.67,color,.099)
   for(const x of [-.251,.251]){
    face(x,.295,.337,.174,.094,ink);face(x,.295,.382,.107,.038,steel);face(x,.295,.408,.071,.027,navy)
    c(x,.823,0,.031,.253,ink)
   }
   b(0,.949,0,.565,.077,.104,ink,.03);b(-.048,.596,.334,.567,.095,.037,cream);b(.088,.6,.37,.018,.081,.015,red);c(.385,.764,0,.072,.087,cream)
  }break
 }
 case 'toaster':case 'blender':case 'water':case 'vacuum':{
  if(kind==='toaster'){
   b(0,.363,0,.949,.687,.821,red,.172)
   for(const z of [-.176,.176]){
    b(0,.692,z,.751,.049,.201,ink,.022);b(0,.752,z,.626,.418,.132,oak,.06)
    b(0,.827,z,.558,.239,.139,cream,.056)
   }
   face(.28,.338,.408,.094,.09,steel)
  }else if(kind==='vacuum'){
   s(0,.22,.098,.377,.214,.385,teal);face(0,.173,.35,.171,.079,ink)
   shaft(.045,steel,.116,.281,0,.312,.923,-.312);b(.32,.935,-.315,.249,.083,.126,ink)
   circle(-.15,.538,0,.314,.047,navy)
  }else{
   const water=kind==='water',y=water?.574:.349
   b(0,y/2,0,.78,y,.738,water?cream:red,.084)
   if(water)b(0,.352,.332,.541,.255,.156,navy,.036)
   disc((y+.925)/2,.294,.925-y,water?blue:mint,.383);disc(.945,.385,.077,water?blue:ink)
   if(!water)circle(.311,.658,.03,.146,.036,ink)
  }break
 }
 case 'barrel':case 'spool':case 'tank':{
  if(kind==='spool'){
   for(const y of [.064,.936])disc(y,.487,.127,oak)
   disc(.5,.284,.83,ink)
   for(let j=0;j<6;j++)circle(0,.157+j*.136,0,.333,.077,j%2?red:0xb03d29,pi/2)
   disc(.983,.137,.053,ink)
  }else if(kind==='tank'){
   for(const x of [-.214,.214]){
    c(x,.435,0,.199,.765,amber);s(x,.81,0,.193,.095,.19,amber);c(x,.933,0,.062,.139,steel)
    for(const y of [.193,.665])c(x,y,0,.212,.066,navy)
   }
   b(0,.934,0,.486,.054,.081,ink)
  }else{
   const k=o.name.includes('油')?red:oak
   disc(.248,.379,.49,k,.469);disc(.737,.469,.499,k,.38)
   for(const y of [.112,.493,.88])disc(y,y===.493?.48:.416,.082,navy)
   disc(.985,.365,.025,walnut);c(.148,1,.034,.058,.032,gold)
  }break
 }
 case 'lantern':
  disc(.097,.412,.179,navy,.348);disc(.428,.284,.536,0xffe397);disc(.74,.423,.17,red,.186)
  for(const x of [-.321,.321])c(x,.441,0,.035,.59,ink)
  circle(0,.842,0,.14,.021,gold);disc(.825,.184,.061,navy);break
 case 'umbrella':case 'charts':{
  disc(.278,.335,.551,kind==='charts'?walnut:teal,.405);disc(.553,.419,.067,gold)
  for(let j=0;j<5;j++){
   const a=j*1.257,x=Math.cos(a)*.228,z=Math.sin(a)*.228
   c(x,.688,z,.109,.488,kind==='charts'?cream:colors[j])
   c(x,.889,z,.111,.046,kind==='charts'?red:cream)
   if(kind==='charts')c(x,.934,z,.072,.015,walnut)
   else circle(x,.948,z,.057,.021,walnut)
  }break
 }
 default:return nautical(p,o,color,kind,h)
 }
 batch(p);return true
}
function nautical(p,o,color,kind,{b,c,s,circle,disc,shaft,face,corners,bottle,fruit}){
 switch(kind){
 case 'buoy':{
  const q=group(p,0,.49,0);q.rotation.x=-.615
  ring(q,0,0,0,.354,.133,0xf9561b)
  ring(q,0,0,0,.49,.012,cream)
  for(let i=0;i<4;i++){
   const t=i*pi/2+pi/4
   C(q,.354*Math.cos(t),.354*Math.sin(t),0,.14,.149,white,.14,20).rotation.z=t
  }
  b(0,.047,.124,.604,.087,.373,walnut,.039);break
 }
 case 'anchor':{
  circle(0,.866,0,.107,.035,navy);b(0,.456,0,.091,.693,.156,navy,.038)
  b(0,.674,0,.63,.082,.144,brass,.031)
  for(const k of [-1,1]){
   shaft(.067,navy,0,.096,0,.268*k,.207,0);shaft(.056,navy,.268*k,.207,0,.387*k,.395,0)
   c(.375*k,.393,0,.006,.194,navy,.12,4).rotation.z=-.35*k
  }
  b(0,.047,0,.635,.094,.504,walnut,.03);break
 }
 case 'wheel':{
  const q=group(p,0,.522,0);q.rotation.x=-.294
  ring(q,0,0,0,.329,.044,walnut);ring(q,0,0,.043,.322,.014,gold)
  for(let j=0;j<8;j++){
   const t=j*pi/4
   C(q,.227*Math.cos(t),.227*Math.sin(t),0,.024,.449,oak).rotation.z=t-pi/2
   S(q,.442*Math.cos(t),.442*Math.sin(t),0,.04,.04,.05,walnut)
  }
  face(0,.532,0,.103,.163,gold);face(0,.532,.084,.063,.052,brass)
  b(0,.062,0,.725,.124,.386,walnut,.027);break
 }
 case 'helmet':
  disc(.092,.491,.178,brass,.399);disc(.188,.404,.096,gold)
  s(0,.533,0,.416,.409,.391,brass)
  face(0,.538,.32,.264,.18,gold);face(0,.538,.42,.214,.071,navy)
  for(const x of [-.12,0,.12]){
   b(x,.538,.464,.019,x?.322:.418,.021,gold)
   b(0,.538+x,.464,x?.322:.418,.018,.021,gold)
  }
  for(const k of [-1,1]){
   shaft(.155,gold,k*.333,.571,0,k*.442,.571,0)
   shaft(.115,ink,k*.442,.571,0,k*.457,.571,0)
  }
  circle(0,.944,0,.069,.022,gold);disc(.914,.227,.071,gold);break
 case 'globe':{
  disc(.065,.385,.115,walnut,.264);disc(.159,.072,.129,gold)
  const q=group(p,0,.568,0);q.rotation.z=.36
  S(q,0,0,0,.351,.351,.351,blue)
  for(let j=0;j<8;j++){
   const t=j*2.4,y=j%2?.109:-.117
   S(q,.31*Math.cos(t),y,.31*Math.sin(t),.134,.139,.069,[leaf,mint,amber][j%3]).rotation.y=pi/2-t
  }
  ring(q,0,0,0,.41,.021,gold);ring(q,0,0,0,.357,.012,cream).rotation.x=pi/2
  C(q,0,0,0,.022,.885,gold);break
 }
 case 'scope':
  for(let j=0;j<3;j++)shaft(.031,walnut,0,.616,0,.426*Math.sin(2.094*j),.024,.426*Math.cos(2.094*j))
  disc(.581,.087,.145,gold)
  for(let j=0;j<4;j++)shaft(.062+j*.029,j%2?brass:navy,-.417+j*.2,.541+j*.098,0,-.214+j*.2,.642+j*.098,0)
  shaft(.164,gold,.339,.911,0,.401,.945,0);shaft(.124,blue,.403,.944,0,.414,.951,0)
  break
 case 'compass':{
  disc(.28,.439,.519,brass);disc(.526,.477,.139,gold)
  disc(.617,.389,.074,navy);circle(0,.664,0,.281,.012,mint,pi/2)
  for(let i=0;i<12;i++){
   const t=i*pi/6
   b(.318*Math.sin(t),.68,.318*Math.cos(t),.027,.045,i%3?.043:.109,cream).rotation.y=t
  }
  for(const d of [-1,1]){
   const q=group(p,0,.733,0);q.rotation.y=.641
   C(q,0,0,d*.139,.001,.317,d===1?red:cream,.101,4).rotation.x=d*pi/2
  }
  disc(.824,.067,.143,gold);circle(0,.808,-.394,.14,.046,gold)
  break
 }
 case 'cup':case 'bell':{
  const bell=kind==='bell',metal=bell?gold:0x89dae4
  disc(.065,.337,.129,walnut);disc(.168,.23,.088,brass);disc(.332,.071,.351,gold)
  disc(.516,bell?.393:.133,.338,metal,bell?.219:.299)
  disc(.726,bell?.225:.294,.157,metal,bell?.104:.316)
  disc(bell?.348:.812,bell?.442:.331,.074,gold)
  if(bell)circle(0,.872,0,.096,.037,brass)
  else for(const k of [-1,1])circle(k*.305,.662,0,.146,.039,gold)
  break
 }
 default:throw Error('缺少货物造型 '+kind+' '+o.name)
 }
 batch(p);return true
}
