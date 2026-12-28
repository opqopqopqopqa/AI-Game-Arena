// Satellite pieces for the six halls. None of the original non-convex silhouettes are replaced.
export function galleryModel(a,o){
 const {b,c,s,hoop,disk,rod,face,cut,crystal,bloom,pedestal,ink,dark,cream,red,blue,gold,honey,teal,green,oak,bronze,silver,white,ice,sea,coral,plum,violet,pink,mint}=a
 const sides=[-1,1],pi=Math.PI
 const tripod=()=>{for(let j=0;j<3;j++){let v=2*pi*j/3;rod(0,.555,0,.35*Math.sin(v),.032,.35*Math.cos(v),.033,oak)}}
 const base=()=>{b(0,.056,0,.86,.112,.57,ink,.036);b(0,.118,0,.777,.039,.513,gold,.013)}
 const rim=(r,h,t,k)=>hoop(0,h,0,r,t,k,pi/2)
 switch(o.art){
 case 'orrery':case 'sundial':{
  pedestal();disk(.31,.058,.417,bronze);disk(.226,.213,.13,bronze,.062)
  if(o.art==='sundial'){
   disk(.422,.472,.1,gold);disk(.481,.431,.023,teal)
   for(let i=0;i<16;i++)b(Math.sin(i*pi/8)*.364,.505,Math.cos(i*pi/8)*.364,.019,.039,.089,honey).rotation.y=i*pi/8
   rod(0,.492,.213,0,.938,-.146,.142,gold,.007,3)
  }else{
   s(0,.626,0,.151,.151,.151,honey)
   for(let i=0;i<3;i++){
    const r=.245+.092*i,t=i*2.44
    hoop(0,.615,0,r,.013,gold,1.24).rotation.y=t
    s(r*Math.cos(t),.618,-r*Math.sin(t),.068,.068,.068,[teal,red,blue][i])
   }
   cut(0,.933,0,.036,.093,.036,gold)
  }break
 }
 case 'portal':case 'jade':{
  base()
  const jade=o.art==='jade'
  hoop(0,.56,0,.323,jade?.112:.043,jade?teal:coral,-.21)
  hoop(0,.56,0,.43,.021,gold,-.21)
  if(jade){
   hoop(0,.56,0,.211,.019,gold,-.21)
   for(let i=0;i<8;i++){const t=pi*i/4;cut(.313*Math.cos(t),.56+.31*Math.sin(t),.106-.064*Math.sin(t),.04,.052,.028,i%2?mint:honey)}
   cut(0,.547,0,.092,.14,.066,gold,1)
  }else{
   hoop(0,.551,0,.334,.045,sea,.41).rotation.y=.693
   hoop(0,.57,0,.262,.04,gold,-.29).rotation.y=-.78
   cut(0,.56,0,.125,.144,.125,plum,1)
  }break
 }
 case 'mineral':{
  pedestal()
  const k=o.name.includes('孔雀')?teal:o.name.includes('紫')?violet:blue
  crystal(0,.13,0,.839,.178,k,.027,-.061)
  for(let j=0;j<7;j++){
   const t=j*2*pi/7,x=Math.cos(t),z=Math.sin(t)
   crystal(x*.212,.128,z*.218,.357+.24*(j%3)/2,.112,[k,mint,sea][j%3],x*.152,z*.152)
  }break
 }
 case 'rocket':{
  pedestal();disk(.569,.148,.551,cream,.136);disk(.897,.138,.214,red,.008);disk(.312,.107,.178,ink)
  disk(.468,.157,.072,red);face(0,.681,.134,.094,.047,gold);face(0,.681,.166,.069,.038,blue)
  for(let j=0;j<3;j++){const x=Math.cos(j*2.094),z=Math.sin(j*2.094)
   rod(x*.28,.168,z*.28,x*.134,.492,z*.134,.084,red,.028,4);c(x*.286,.147,z*.286,.081,.042,dark)}
  break
 }
 case 'snowglobe':{
  pedestal();disk(.232,.346,.154,bronze,.325)
  b(0,.403,0,.377,.231,.317,cream)
  for(const x of [-.164,-.056,.056,.164])c(x,.433,.176,.023,.24,gold)
  b(0,.551,0,.455,.074,.403,cream);s(0,.587,0,.15,.154,.144,teal)
  s(0,.576,0,.431,.419,.431,ice,.35)
  break
 }
 case 'dome':{
  b(0,.074,0,.981,.143,.741,ink,.052);b(0,.173,0,.914,.062,.727,cream)
  b(0,.415,-.072,.825,.485,.487,oak,.012)
  for(let i=-2;i<=2;i++){const x=.176*i;c(x,.427,.246,.048,.455,cream);c(x,.229,.246,.065,.079,gold);c(x,.621,.246,.065,.056,gold)}
  b(0,.676,0,.96,.105,.733,cream,.033);s(0,.725,0,.302,.285,.288,teal);rim(.297,.764,.022,gold);disk(1,.038,.114,gold)
  break
 }
 case 'easel':{
  tripod()
  for(const x of [-.199,.199])rod(x*1.48,.013,.22,x*.42,.947,-.023,.027,oak)
  b(0,.555,.044,.786,.691,.085,bronze,.033);b(0,.562,.094,.697,.597,.025,cream)
  b(0,.559,.117,.632,.526,.031,teal)
  face(.114,.683,.143,.103,.033,honey);b(0,.386,.161,.636,.178,.021,sea)
  for(const t of [-1,1])b(t*.127,.481,.185,.23,.23,.021,t>0?coral:gold).rotation.z=pi/4
  b(0,.222,.121,.905,.061,.218,oak,.027);break
 }
 case 'fanart':{
  base();disk(.242,.061,.245,bronze)
  for(let i=-8;i<=8;i++){
   const t=i*.14
   rod(0,.267,0,.453*Math.sin(t),.267+.453*Math.cos(t),0,.016,gold)
   b(.331*Math.sin(t),.267+.331*Math.cos(t),.029,.069,.248,.059,i%2?red:coral,.008).rotation.z=-t
   cut(.357*Math.sin(t),.267+.357*Math.cos(t),.071,.022,.021,.021,i%3?cream:honey)
  }
  face(0,.24,.057,.065,.068,gold);break
 }
 case 'movie':{
  tripod();b(0,.575,0,.566,.276,.326,ink,.048)
  rod(.276,.58,0,.469,.58,0,.086,gold,.154)
  for(const x of [-.166,.166]){
   face(x,.829,0,.157,.213,bronze);face(x,.829,.11,.136,.021,gold)
   for(let i=0;i<5;i++)face(x+Math.cos(i*1.257)*.082,.829+Math.sin(i*1.257)*.082,.131,.033,.019,ink)
  }
  b(0,.57,.164,.221,.111,.018,cream);break
 }
 case 'lips':
  disk(.156,.053,.311,gold);disk(.041,.298,.078,ink)
  s(0,.361,.048,.467,.149,.292,red)
  for(const x of [-.197,.197])s(x,.528,-.158,.273,.18,.132,coral).rotation.z=-x
  break
 case 'gram':{
  for(let j=0;j<3;j++)b(0,.05+j*.092,0,.848-j%2*.09,.097,.632-j%2*.074,j===1?bronze:oak,.025)
  c(-.113,.307,.07,.217,.052,ink);c(-.113,.339,.07,.065,.022,red)
  rod(.26,.27,-.192,.26,.647,-.192,.043,bronze)
  rod(.27,.64,-.19,.065,.675,-.055,.062,gold,.117)
  rod(.065,.675,-.055,-.139,.794,.182,.112,gold,.293,12)
  rod(-.139,.794,.182,-.162,.806,.204,.311,honey,.299,12)
  rod(-.162,.806,.204,-.17,.81,.216,.253,bronze,.242,12)
  rod(-.173,.811,.217,-.191,.82,.235,.096,ink)
  break
 }
 case 'harp':
  base();rod(-.328,.141,0,.251,.904,0,.088,oak,.035)
  rod(.252,.111,0,.252,.97,0,.05,gold)
  for(let i=0;i<8;i++){
   const x=-.26+i*.062
   rod(x,.234+i*.075,0,x,.908-.09*Math.sin(i*.49),0,.009,i%3?cream:red)
  }
  for(let i=0;i<9;i++)rod(-.305+i*.063,.91-.09*Math.sin(i*.47),0,-.242+i*.063,.91-.09*Math.sin((i+1)*.47),0,.039,oak)
  s(.251,.953,0,.079,.07,.079,gold);break
 case 'drum':
  disk(.444,.396,.642,red);for(const y of [.139,.748])disk(y,.443,.081,oak)
  disk(.789,.402,.028,cream)
  for(let j=0;j<12;j++)rod(.409*Math.sin(j*.524),j%2?.168:.724,.409*Math.cos(j*.524),.409*Math.sin((j+1)*.524),j%2?.724:.168,.409*Math.cos((j+1)*.524),.014,gold)
  for(const k of sides){rod(k*.314,.838,-.21,-k*.251,.876,.293,.018,bronze);s(-k*.251,.876,.293,.038,.038,.038,oak)}
  break
 case 'metro':
  base();disk(.523,.473,.787,bronze,.109,4).rotation.y=pi/4;rod(0,.26,.289,.259,.904,.219,.022,gold);face(0,.265,.316,.067,.039,ink);break
 case 'mask':case 'pharaoh':{
  const king=o.art==='pharaoh';base();disk(.372,.056,.534,bronze)
  for(let j=-6;j<=6;j++){
   const t=j*.235
   b(.358*Math.sin(t),.584+.314*Math.cos(t),-.068,.097,.252,.214,j%2?gold:king?blue:red,.031).rotation.z=-t
  }
  for(const k of sides)b(k*.28,.391,0,.172,.467,.175,king?blue:red,.054).rotation.z=k*.19
  cut(0,.552,.086,.303,.356,.256,gold,1)
  for(const k of sides){s(k*.114,.593,.31,.071,.031,.027,ink).rotation.z=k*.183;b(k*.119,.658,.299,.154,.021,.032,bronze).rotation.z=.12*k}
  cut(0,.527,.357,.055,.085,.083,honey)
  b(0,.421,.31,.139,.023,.028,red)
  if(king){b(0,.255,.14,.086,.201,.109,blue);cut(0,.862,.24,.063,.105,.091,teal)}
  break
 }
 case 'pyramid':
  base();for(let i=0;i<7;i++)b(0,.191+i*.106,0,.895-.116*i,.113,.895-.116*i,i%2?oak:gold,.01)
  disk(.954,.135,.171,honey,.004,4).rotation.y=pi/4;break
 case 'scarab':case 'falcon':{
  pedestal();disk(.331,.052,.398,gold)
  for(const k of sides)for(let j=0;j<5;j++)petalWing(k,j)
  function petalWing(k,j){cut(k*(.235+j*.039),.493+j*.055,0,.081,.259,.069,[gold,teal,blue,gold,teal][j],1).rotation.z=-k*.785}
  cut(0,.561,.081,.168,.291,.137,teal,1);cut(0,.779,.103,.134,.139,.141,gold,1)
  if(o.art==='falcon')rod(0,.772,.184,0,.721,.333,.073,honey,.003)
  else rim(.16,.529,.021,gold)
  for(const k of sides)s(k*.063,.807,.206,.019,.021,.021,ink)
  break
 }
 case 'ding':
  for(let j=0;j<3;j++)c(.245*Math.cos(j*2.094),.218,.245*Math.sin(j*2.094),.063,.424,bronze,.044)
  disk(.519,.242,.446,teal,.397);disk(.725,.421,.073,gold);disk(.761,.344,.01,ink)
  for(const x of [-.277,.277])hoop(x,.808,0,.104,.031,bronze)
  for(let j=0;j<10;j++)cut(.343*Math.sin(j*.628),.583,.343*Math.cos(j*.628),.055,.099,.056,gold)
  break
 case 'lotus':pedestal();bloom(.329,mint,cream);break
 case 'pagoda':
  base()
  for(let j=0;j<3;j++){
   const w=.35-.057*j,y=.234+j*.243
   b(0,y,0,w*1.38,.213,w*1.38,red)
   for(let i=-1;i<=1;i++)b(i*w*.396,y,w*.702,w*.217,.104,.021,honey)
   disk(y+.158,w*1.514,.172,j%2?teal:ink,w*.677,4).rotation.y=pi/4
   for(const x of sides)for(const z of sides)cut(x*w,y+.101,z*w,.031,.081,.031,gold)
  }
  disk(.962,.051,.14,gold,.015);break
 case 'palaceLamp':
  base();disk(.444,.029,.702,bronze)
  disk(.479,.271,.443,coral,.334,8);for(let i=0;i<8;i++)rod(.267*Math.cos(.785*i),.251,.267*Math.sin(.785*i),.33*Math.cos(.785*i),.712,.33*Math.sin(.785*i),.018,gold)
  disk(.792,.431,.195,ink,.142,8);disk(.921,.072,.089,gold);break
 case 'stamp':
  b(0,.346,0,.588,.694,.606,teal,.057);b(0,.69,0,.724,.099,.659,gold)
  s(0,.803,0,.316,.214,.304,red);face(0,.452,.31,.144,.064,honey);b(0,.208,.309,.337,.068,.04,ink)
  rod(.288,.396,0,.47,.683,0,.033,ink);s(.47,.683,0,.064,.064,.064,red);break
 default:return false
 }
 return true
}
