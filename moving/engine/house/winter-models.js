// Only non-AI exhibits and supplementary winter props are dispatched here.
function type(o){
 if(!o.winterDisplay)return o.art
 const n=o.name
 for(const [pat,key] of [
 [/巨龙/,'dragon'],[/天鹅|白鹭/,'swan'],[/羽毛/,'feather'],[/鲸尾/,'whale'],[/北极熊/,'bear'],[/海豹|海象/,'seal'],[/猛犸/,'mammoth'],[/雪狮|冰原狼|雪貂/,'wolf'],
 [/雪屋/,'igloo'],[/冰宫|城堡/,'castle'],[/企鹅|海雀/,'penguin'],[/雪兔/,'rabbit'],[/雪鸮/,'owl'],[/奖杯|水晶杯|银杯|金杯/,'trophy'],[/奖牌|徽章/,'medal'],
 [/冰灯|灯阵|灯笼|灯座/,'iceLamp'],[/花瓶|冰瓶/,'frostVase'],[/莲台/,'frostLotus'],[/雪花|星芒/,'snowflake'],[/彗星|流星/,'comet'],[/月牙/,'moon'],[/雪峰/,'crystal'],[/雪人/,'snowman'],[/火炬/,'flame'],[/日晷/,'dial'],[/领奖台/,'podium'],[/宝鼎|花盆/,'frostPot'],[/热可可/,'mug'],[/冰鞋收纳/,'skates'],[/纪念冰晶/,'snowglobe'],[/雪橇/,'sled'],[/备用灯泡/,'bulbs'],[/棉花糖/,'sweets'],[/咖啡豆/,'beans']
 ])if(pat.test(n))return key
 return ''
}
export function winterModel(a,o){
 const {b,c,s,hoop,disk,rod,face,cut,crystal,pedestal,bloom,ink,dark,cream,red,blue,gold,honey,teal,green,oak,bronze,silver,white,ice,sky,coral,plum,violet,pink,mint,sea}=a
 const k=type(o),pi=Math.PI,both=[-1,1],hue=[sky,mint,violet,sea][o.kg%4]
 const rim=(y,r,t,col)=>hoop(0,y,0,r,t,col,pi/2)
 const plinth=()=>{
  disk(.044,.477,.087,0x21679b,.477,12);disk(.106,.463,.042,ice,.451,12)
  disk(.153,.454,.061,0xbbf6ff,.415,12,.76);rim(.135,.451,.016,white)
 }
 const flake=(x,y,z,r,col,angle=0)=>{
  for(let j=0;j<6;j++){
   const t=j*pi/3+angle,X=Math.cos(t)*r,Y=Math.sin(t)*r
   rod(x,y,z,x+X,y+Y,z,.059*r,col,.036*r,6)
   for(const u of [-1,1])rod(x+X*.55,y+Y*.55,z,x+X*.75-Y*.22*u,y+Y*.75+X*.22*u,z,.04*r,col,.036*r,5)
  }
  cut(x,y,z,.19*r,.19*r,.13*r,white)
 }
 const star=(x,y,z,r,col)=>{
  for(let j=0;j<5;j++){
   const t=pi*.4*j
   rod(x,y,z,x+r*Math.sin(t),y+r*Math.cos(t),z,r*.39,col,.003,5)
  }
 }
 const tree=(x,y,z,h,frost=false)=>{
  c(x,y+h*.18,z,.067*h,.35*h,bronze)
  for(let j=0;j<3;j++){
   const r=h*(.325-j*.059),v=y+h*(.408+.193*j)
   c(x,v,z,.018*h,h*.386,frost?sky:teal,r,8)
   c(x,v+h*.065,z,.003*h,h*.301,white,r*.81,8)
   for(let i=0;i<5;i++){const t=i*2*pi/5+j*.17;cut(x+r*.88*Math.sin(t),v-.134*h,z+r*.88*Math.cos(t),.032*h,.044*h,.031*h,(i+j)%2?red:gold)}
  }
  star(x,y+h*1.038,z,.099*h,honey)
 }
 const eyes=(x,y,z,r,t=.024)=>{for(const u of both)s(x+u*r,y,z,t,t*1.23,t,ink)}
 const color=/蓝/.test(o.name)?blue:/红/.test(o.name)?red:[red,teal,violet,blue][o.kg%4]
 switch(k){
 case 'dragon':{
  disk(.049,.487,.093,blue,.475,16);disk(.119,.469,.076,ice,.461,16,.77)
  const nodes=[[-.45,.369,.183,.011],[-.39,.273,-.009,.052],[-.293,.296,-.186,.085],[-.167,.414,-.145,.129],[-.012,.425,.08,.139],[.135,.411,.136,.119],[.228,.545,.011,.093],[.25,.706,-.113,.091],[.235,.827,-.054,.098]]
  for(let i=1;i<nodes.length;i++){
   const [x,y,z,r]=nodes[i-1],[u,v,w,t]=nodes[i]
   rod(x,y,z,u,v,w,r,i%2?sky:sea,t,8)
   cut(u,v,w,t,t,t,ice,1)
   rod(u,v+t*.54,w,u-.039,v+t*1.91,w-.015,t*.49,white,.003,5)
  }
  for(const d of both){
   // Three fluted, crystalline wing vanes on either side of the spine.
   for(let j=0;j<3;j++){
    const x=-.265+.104*j,y=.66+.086*j,z=.27+.06*j
    rod(-.039,.436,.02,x,y,z*d,.094,j%2?sky:ice,.009,5)
    rod(-.033,.471,.02,x,y,z*d,.025,white,.009,6)
   }
   for(const x of [-.157,.122]){
    rod(x,.386,.01,x-.031,.218,d*.224,.056,sea,.039)
    cut(x-.006,.19,d*.253,.069,.046,.065,white)
   }
   rod(.209,.863,-.045,.14,.995,d*.139,.031,gold,.002)
  }
  cut(.259,.833,.025,.127,.113,.161,sky,1)
  cut(.33,.783,.131,.129,.061,.128,ice,1);cut(.337,.744,.128,.105,.023,.103,blue)
  for(const d of both){
   cut(.277+d*.072,.852,.131-d*.044,.023,.034,.031,honey,1)
   rod(.318+d*.049,.784,.213,.376+d*.067,.719,.338,.01,white,.003)
  }
  break
 }
 case 'swan':case 'feather':{
  plinth()
  if(k==='feather'){
   for(let i=0;i<10;i++){
    const x=-.254+i*.055,y=.268+i*.068
    for(const u of both)cut(x+u*.094,y-u*.022,0,.16,.063,.079,u>0?sky:ice,1).rotation.z=.91*u
   }
   rod(-.343,.167,0,.298,.997,0,.02,white);break
  }
  cut(-.085,.398,0,.303,.212,.243,ice,1)
  for(const d of both)for(let j=0;j<4;j++)cut(-.124-.042*j,.469+.039*j,.176*d,.105,.207,.062,j%2?white:sky,1).rotation.z=.76
  const neck=[[.095,.398],[.22,.538],[.188,.68],[.135,.82],[.194,.924],[.299,.904]]
  for(let i=1;i<neck.length;i++){
   const [x,y]=neck[i-1],[X,Y]=neck[i];rod(x,y,0,X,Y,0,.056,white);cut(X,Y,0,.064,.066,.069,white,1)
  }
  cut(.286,.912,0,.109,.084,.08,white,1);rod(.331,.906,0,.477,.863,0,.047,gold,.006,5)
  for(const u of both)s(.319,.929,u*.074,.017,.019,.019,ink)
  break
 }
 case 'whale':
  plinth();rod(0,.191,0,0,.664,-.1,.19,sea,.107,7)
  for(const d of both)cut(d*.216,.728,-.072,.285,.133,.174,ice,1).rotation.z=d*.49
  for(let i=-2;i<=2;i++)crystal(.141*i,.18,.214,.11+.048*Math.abs(i),.057,sky,i*.033,0)
  break
 case 'wolf':case 'deer':case 'bear':case 'mammoth':{
  const deer=k==='deer',m=k==='mammoth',bear=k==='bear',lion=o.name.includes('雪狮'),hide=deer?oak:m?sky:bear?white:ice
  if(!deer)plinth()
  const foot=deer?.018:.17
  for(const u of both)for(const v of both){
   const x=u*.186,z=v*.171
   rod(x,.493,z,x,.228,z,deer?.044:.095,hide,deer?.041:.074,7)
   cut(x,.21,z,deer?.054:.098,.066,deer?.069:.12,deer?bronze:sea,1)
   if(deer)rod(x,foot,z,x,.23,z,.039,bronze)
  }
  cut(-.042,.524,0,.346,.239,.252,hide,1)
  cut(-.372,.579,0,.097,.092,.07,white)
  const headY=deer?.821:.672
  if(deer)rod(.15,.505,0,.216,.836,0,.102,oak)
  if(lion)cut(.219,.64,0,.263,.26,.288,violet,1)
  cut(.217,headY,.058,.205,.191,.221,hide,1)
  cut(.333,headY-.037,.156,.143,.089,.13,deer?cream:ice,1)
  for(const d of both){
   if(m)cut(.155,.679,d*.23,.145,.17,.071,sea,1)
   else if(k==='wolf')rod(.164,.764,.127*d,.101,.973,.162*d,.083,sky,.006,4)
   else cut(.159,headY+.136,d*.133,.078,.096,.054,deer?oak:sky,1)
   if(deer){
    rod(.177,.928,.089*d,.08,1.154,.211*d,.026,bronze)
    rod(.116,1.065,.176*d,.201,1.147,.277*d,.022,bronze)
   }
   if(m){
    rod(.37,.606,.14+d*.089,.485,.473,.147+d*.092,.036,white,.027)
    rod(.485,.473,.147+d*.092,.55,.581,.161+d*.092,.027,white,.004)
   }
  }
  if(m){rod(.374,.63,.137,.473,.304,.183,.069,sky,.045);rod(.473,.304,.183,.543,.329,.19,.044,sky,.031)}
  else s(.428,headY-.013,.219,.039,.033,.038,deer?red:dark)
  for(const d of both)s(.341+d*.048,headY+.041,.174-d*.08,.022,.025,.022,dark)
  if(deer)hoop(.197,.687,0,.112,.031,red,pi/2)
  break
 }
 case 'seal':
  plinth();cut(0,.425,-.064,.293,.232,.313,sky,1);cut(0,.675,.116,.237,.221,.211,ice,1)
  for(const d of both){cut(d*.25,.331,.184,.226,.071,.12,sea,1).rotation.z=-d*.32;cut(d*.072,.623,.297,.093,.064,.054,white,1)
   if(o.name.includes('海象'))rod(d*.086,.583,.321,d*.086,.373,.374,.035,white,.006)}
  eyes(0,.714,.311,.08);s(0,.677,.341,.041,.037,.029,ink);break
 case 'igloo':case 'castle':{
  plinth()
  if(k==='igloo'){
   for(let j=0;j<4;j++)disk(.255+j*.133,.39-j*j*.015,.121,j%2?ice:white,.38-(j+1)*(j+1)*.015,12)
   b(0,.281,.349,.263,.239,.223,ice,.067);b(0,.252,.467,.163,.176,.022,sea,.071)
  }else{
   b(0,.367,0,.594,.405,.542,sky,.022)
   for(let j=0;j<5;j++){
    const x=j?j%2?.265:-.265:0,z=j?j>2?.22:-.22:0,h=j?.508:.778
    c(x,.172+h*.5,z,.116,h,j?ice:white,.122,8)
    c(x,.236+h,z,.008,.274,j%2?violet:sea,.162,8)
    for(const v of [-1,1])b(x,.009+h,z+v*.116,.041,.111,.019,blue,.009)
   }
   b(0,.331,.284,.152,.29,.039,blue,.019);face(0,.46,.286,.076,.037,blue);star(0,.559,.315,.069,honey)
  }break
 }
 case 'penguin':case 'rabbit':case 'owl':{
  plinth()
  const rabbit=k==='rabbit',owl=k==='owl',family=o.name.includes('家族')||o.name.includes('群')
  const body=rabbit?white:owl?ice:blue
  for(const j of family?[-1,0,1]:[0]){
   const x=j*.272,h=j?.661:1,z=j?.087:0
   cut(x,.17+.263*h,z,.225*h,.289*h,.201*h,body,1);cut(x,.175+.241*h,z+.151*h,.161*h,.213*h,.082*h,white,1)
   cut(x,.17+.581*h,z,.216*h,.201*h,.2*h,body,1)
   for(const d of both){
    cut(x+d*.208*h,.17+.287*h,z,.068*h,.157*h,.074*h,owl?sky:body,1).rotation.z=d*.371
    cut(x+d*.088*h,.171+.027*h,z+.087*h,.079*h,.043*h,.113*h,rabbit?mint:gold,1)
    if(rabbit){
     cut(x+d*.086,.92,z,.061,.205,.062,white,1).rotation.z=-d*.2
     cut(x+d*.086,.949,z+.041,.033,.126,.029,pink,1).rotation.z=-d*.2
    }
    if(!rabbit)s(x+d*.081*h,.17+.613*h,z+.161*h,.089*h,.086*h,.054*h,white)
   }
   eyes(x,.17+.619*h,z+.214*h,.08*h,.023*h)
   rod(x,.17+.548*h,z+.169*h,x,.17+.514*h,z+.28*h,.046*h,rabbit?pink:gold,.001,5)
   if(!owl)hoop(x,.17+.444*h,z,.185*h,.032*h,j?gold:red,pi/2)
  }break
 }
 case 'snowman':
  for(let j=0;j<3;j++)s(0,.217+j*.29,0,.318-.052*j,.246-.038*j,.317-.05*j,white)
  rim(.641,.201,.049,red);b(.125,.493,.231,.087,.26,.076,red,.024).rotation.z=.232
  disk(.937,.229,.053,dark);disk(1.011,.158,.156,dark);disk(.985,.161,.046,red)
  eyes(0,.833,.184,.073,.024);rod(0,.789,.169,.072,.778,.356,.052,0xff8a18,.004)
  for(const d of both)rod(.149*d,.41,0,.414*d,.648,.082,.021,bronze)
  break
 case 'tree':tree(0,0,0,1,true);break
 case 'snowglobe':
  disk(.116,.387,.229,ink,.339);disk(.225,.391,.059,red);tree(0,.241,0,.565)
  s(0,.542,0,.435,.416,.427,ice,.36)
  for(let j=0;j<9;j++)s(.31*Math.cos(j*2.4),.389+j*.043,.27*Math.sin(j*2.4),.026,.026,.026,white)
  break
 case 'frostLotus':plinth();bloom(.369,sky,ice);break
 case 'crystal':case 'flame':
  plinth()
  if(k==='flame'){disk(.381,.072,.403,sea,.162);disk(.57,.241,.083,ice)}
  for(let j=0;j<7;j++){
   const t=j*pi/3,x=j===6?0:Math.cos(t),z=j===6?0:Math.sin(t),r=k==='flame'?.111:.233
   crystal(x*r,k==='flame'?.61:.154,z*r,(k==='flame'?.5:1)*(j===6?.796:.437+j%3*.121),j===6?.148:.099,[sky,violet,ice][j%3],x*.146,z*.146)
  }break
 case 'snowflake':case 'moon':case 'comet':case 'dial':{
  plinth();disk(.326,.034,.361,sea)
  if(k==='moon'){
   for(let j=0;j<11;j++){
    const t=1.128+j*.403
    cut(Math.cos(t)*.302,.628+Math.sin(t)*.317,0,.033+.09*Math.sin(j*pi/10),.118,.074,ice,1)
   }
   star(.135,.622,.094,.151,honey)
  }else if(k==='comet'){star(-.12,.526,.08,.258,honey);for(let j=-1;j<2;j++)rod(0,.597,0,.421,.853+j*.117,0,.064,ice,.007,6)}
  else{flake(0,.619,.041,.391,ice,pi/6);hoop(0,.624,0,.41,.024,k==='dial'?gold:sky)}
  break
 }
 case 'iceLamp':
  plinth();disk(.5,.287,.544,honey,.298,8);disk(.512,.35,.567,ice,.354,8,.53)
  for(let j=0;j<8;j++)c(.338*Math.sin(j*pi/4),.512,.338*Math.cos(j*pi/4),.023,.584,sea)
  disk(.812,.411,.174,sky,.146,8);disk(.933,.062,.122,gold);flake(0,.515,.358,.148,white);break
 case 'frostVase':case 'frostPot':
  plinth();cut(0,.484,0,.357,.314,.359,hue,1);disk(.764,.171,.208,ice,k==='frostPot'?.312:.128,10)
  disk(.884,k==='frostPot'?.344:.196,.045,sea);rim(.443,.339,.021,white);break
 case 'trophy':case 'crown':case 'medal':case 'podium':
  pedestal()
  if(k==='crown'){
   disk(.34,.311,.408,gold,.357,12)
   for(let j=0;j<8;j++){
    const x=.33*Math.cos(pi*j/4),z=.33*Math.sin(pi*j/4)
    c(x,.655,z,.004,.388,ice,.138,4);cut(x,.866,z,.054,.08,.056,honey)
    cut(x*1.04,.396,z*1.04,.066,.089,.063,j%2?red:blue)
   }
  }else if(k==='medal'){
   for(const d of both)rod(.26*d,.911,0,0,.499,0,.07,d>0?red:blue)
   face(0,.438,.019,.295,.142,gold);face(0,.438,.092,.25,.033,honey);star(0,.461,.123,.172,bronze)
  }else if(k==='podium'){
   for(let i=-1;i<2;i++)b(.31*i,.151+(i?.161:.295),0,.294,i?.322:.59,.443,i?sky:ice);star(0,.492,.23,.123,gold)
  }else{
   disk(.368,.067,.446,gold);disk(.674,.112,.369,ice,.313,12);rim(.864,.313,.026,gold)
   for(const d of both)hoop(d*.29,.669,0,.137,.037,gold)
   star(0,.681,.229,.115,honey)
  }break
 default:return snowGear(a,o,k,color)
 }
 return true
}
function snowGear(a,o,k,color){
 const {b,c,s,hoop,disk,rod,face,cut,ink,dark,cream,red,blue,gold,honey,teal,oak,bronze,silver,white,ice,sky,coral,pink}=a
 const both=[-1,1],pi=Math.PI
 switch(k){
 case 'sled':case 'mobile':{
  for(const d of both){
   b(0,.103,.257*d,.941,.068,.079,red,.028)
   rod(.404,.103,.257*d,.558,.219,.257*d,.035,red)
   for(const x of [-.302,.302])b(x,.291,.257*d,.062,.333,.062,ink)
  }
  for(let i=-2;i<=2;i++)b(0,.463,i*.133,.875,.093,.108,oak,.023)
  if(k==='mobile'){
   b(-.139,.592,0,.612,.202,.571,dark,.085);b(.296,.642,0,.357,.317,.607,color,.093)
   b(.22,.867,0,.051,.246,.529,ice,.025).rotation.z=.31
   rod(.024,.823,-.343,.024,.823,.343,.031,ink);b(.455,.663,0,.117,.125,.27,honey)
  }else{
   for(const d of both)rod(-.346,.398,d*.263,-.37,.858,d*.263,.032,red)
   b(-.369,.79,0,.073,.167,.607,oak,.032);b(0,.553,0,.591,.115,.558,color,.046)
  }
  break
 }
 case 'pack':
  b(0,.466,0,.786,.857,.59,color,.193);b(0,.321,.247,.628,.423,.296,ink,.104)
  for(const x of [-.223,.223])b(x,.706,.274,.081,.31,.099,cream,.024)
  hoop(0,.889,0,.109,.032,ink);b(0,.484,.398,.452,.035,.027,gold);break
 case 'skis':case 'board':{
  b(0,.101,0,.933,.187,.552,oak,.057)
  for(const d of both){
   const x=d*.161
   b(x,.595,0,.229,.941,.147,d<0?color:sky,.067).rotation.z=-.144*d
   for(let i=0;i<2;i++)b(x,.513+i*.195,.071,.216,.067,.103,ink,.021)
   b(x*1.24,.928,.072,.205,.049,.031,cream)
   rod(.424*d,.121,0,.307*d,.936,0,.016,ink);c(.307*d,.924,0,.032,.141,red)
  }break
 }
 case 'tube':
  hoop(0,.461,0,.321,.159,red,-.51);hoop(0,.474,0,.335,.036,cream,-.51)
  for(const x of [-.302,.302])b(x,.47,.177,.158,.081,.058,ink,.028);break
 case 'boots':case 'skates':
  for(const d of both){
   const x=d*.217
   if(k==='skates'){b(x,.094,0,.069,.146,.768,silver,.028);b(x,.17,0,.077,.081,.613,ink)}
   b(x,.247,.026,.381,.154,.8,ink,.059);b(x,.443,.044,.368,.316,.772,color,.133)
   b(x,.699,-.12,.371,.51,.433,color,.093);b(x,.951,-.127,.389,.104,.454,white,.044)
   for(let j=0;j<3;j++)b(x,.694+j*.089,.104,.282,.04,.063,cream,.018)
  }break
 case 'curling':
  disk(.297,.368,.538,silver,.478);disk(.573,.482,.177,ink,.421);disk(.7,.367,.132,color,.306)
  b(-.198,.815,0,.093,.223,.146,color,.031);b(0,.928,0,.54,.123,.157,color,.045)
  hoop(0,.568,0,.453,.038,silver,pi/2);break
 case 'helmetSport':
  s(0,.556,0,.391,.406,.395,color);b(0,.342,.222,.639,.398,.347,ink,.132)
  for(const y of [.216,.311,.406,.505])b(0,y,.414,.571,.024,.037,silver)
  for(const x of [-.236,0,.236])b(x,.371,.428,.022,.362,.031,silver)
  b(0,.619,.287,.708,.141,.284,color,.052);for(const x of [-.124,.124])b(x,.938,0,.053,.047,.192,ink,.019);break
 case 'puck':case 'cones':
  for(const d of [-1,0,1]){
   const x=d*.311,y=d?.076:.302,z=d?.161:-.071
   if(k==='cones'){b(x,y,z,.316,.104,.307,red);c(x,y+.344,z,.021,.63,red,.151);c(x,y+.345,z,.071,.122,white,.104)}
   else for(let j=0;j<(d?3:5);j++){c(x,.078+j*.143,z,.15,.128,ink);c(x,.101+j*.143,z,.152,.023,j===2?coral:cream)}
  }break
 case 'present':case 'bulbs':case 'sweets':case 'beans':case 'mug':case 'heater':case 'cocoa':case 'gondola':break
 default:return false
 }
 if(k==='present'){
  for(const i of [-1,0,1]){
   const x=.296*i,y=i?.554:.946,z=i?.153:-.047
   b(x,y/2,z,.374,y,.51,i?teal:red,.043);b(x,y/2,z,.071,y+.018,.524,gold);b(x,y*.81,z,.397,.074,.534,gold)
   for(const d of both)hoop(x+d*.059,y+.055,z,.063,.018,honey)
  }
 }else if(['mug','sweets','beans'].includes(k)){
  disk(.366,.316,.703,red,.384);disk(.713,.368,.034,bronze);hoop(.348,.446,0,.19,.057,red);face(0,.394,.349,.15,.026,cream)
  for(let j=0;j<7;j++)s(.21*Math.cos(j),.79,.21*Math.sin(j),.097,.115,.103,k==='beans'?bronze:j%2?white:pink)
  rod(0,.719,0,.22,1,0,.033,oak)
 }else if(k==='cocoa'||k==='heater'){
  disk(.166,.38,.321,ink);disk(.542,.353,.552,k==='heater'?red:teal)
  disk(.849,.387,.097,ink,.321);disk(.934,.149,.082,gold)
  if(k==='heater'){b(0,.548,.283,.441,.346,.221,honey,.085);for(let j=-2;j<=2;j++)b(j*.088,.541,.394,.018,.357,.025,ink)}
  else {b(0,.442,.357,.156,.104,.236,gold);b(0,.522,.443,.067,.126,.078,red);hoop(.045,.689,.334,.091,.023,cream)}
 }else if(k==='bulbs'){
  b(0,.289,0,.91,.564,.681,oak,.056)
  for(const x of [-.259,0,.259])for(const z of [-.147,.147]){c(x,.61,z,.068,.221,silver);s(x,.767,z,.125,.156,.122,honey)}
 }else if(k==='gondola'){
  b(0,.381,0,.921,.661,.734,red,.149);b(0,.509,0,.936,.286,.754,ice,.104)
  b(0,.736,0,.947,.094,.749,ink,.038);b(0,.844,0,.068,.212,.061,ink)
  rod(-.464,.969,0,.464,.969,0,.033,silver)
  for(const x of [-.312,0,.312])b(x,.53,0,.041,.362,.779,ink)
 }
 return true
}
