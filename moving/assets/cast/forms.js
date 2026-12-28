// Hand-built voxel parts in 7 cm design units. Local +X is screen-right in front view.
import * as T from 'three'
import {group,box as b,finish,U} from './look'
export const roster=[
 ['Astra','GPT Astra','贵族怪盗','astra','#14755a'],
 ['Sol','GPT Sol','见习怪盗','sol','#209965'],
 ['DeepSeek','DeepSeek','海洋怪盗','deepseek','#3055c4'],
 ['Opus','Claude Opus 5.6','白衣魔术师','opus56','#be571c'],
 ['Neon','Gemini Neon','月夜猫贼','neon','#7043c5'],
 ['Kimi','Kimi 3.2 Flash','月光假面怪盗','kimi','#505ebb'],
 ['豆包','豆包','轻功女侠','doubao','#a35028'],
 ['MiniMax','MiniMax M4','片场怪盗','minimax','#c6466a']
]
const W=0xfffaf5,pearl=0xfff1db,skin=0xffdcc2,blush=0xff9fa8,gold=0xffc14d,butter=0xffdd88,berry=0xcd626b,ink=0x24263e,ice=0xddecff
const both=[-1,1],pi=Math.PI
// hair, second tone, ends, highlight, left eye, right eye, expression line, fringe silhouette
const colors=[
 [0xc4e8d8,0x94ceba,0x7cbaa9,0xe3f8e8,0x18754e,0x18754e,0x185b49,[3.26,3.65,4.12,3.5,3.05,2.45]],
 null,
 [0x214beb,0x1434bb,0x13d7fa,0x4f87ff,0x1778d9,0x1778d9,0x162e82,[2.57,3.43,4.09,3.54,3.08,2.78]],
 [0xff923f,0xed6329,0xffb051,0xffba6a,0xb65b18,0xb65b18,0x793b26,[2.39,3.63,4.28,3.79,3.53,2.92]],
 [0x3644cd,0x6132c6,0xf04f9f,0x6873fb,0xf5ac22,0xec3d88,0x422471,[2.35,3.12,3.92,3.22,3.54,2.57]],
 [0xe1e6ff,0xb3c9fd,0x80c3fc,0xfafaff,0x6254c9,0x6254c9,0x424389,[2.64,3.24,3.02,3.38,3.21,2.7]],
 [0x653e36,0x492d2c,0x764239,0x985b46,0x613b32,0x613b32,0x452c2c,[2.36,3.13,3.6,4.09,4.44,3.46]],
 [0xff9a6a,0xf97069,0xf65278,0xffc188,0xd24455,0xd24455,0x922d4c,[2.57,3.3,3.92,3.22,3.94,2.88]]
]
function node(p,n,x=0,y=0,z=0,a=0){const g=group(p,n);g.position.set(x*U,y*U,z*U);g.rotation.z=a;return g}
function pair(p,c,x,y,z,w,h,d,r=0){for(const s of both)b(p,c,s*x,y,z,w,h,d,r*s)}
function gem(p,c,x,y,z,w=.56){b(p,c,x,y,z,w,w,.16,pi/4)}
function star(p,c,x,y,z,w=1){b(p,c,x,y,z,w*.31,w,.125);b(p,c,x,y,z+.008,w,w*.31,.126);gem(p,c,x,y,z+.03,w*.48)}
function bow(p,x,y,z,col,mid,w=1,a=0){
 const g=node(p,'Ribbon',x,y,z,a);g.scale.setScalar(w)
 pair(g,col,.49,0,0,.73,.61,.32,.21);b(g,mid,0,0,.1,.38,.41,.35)
}
function pin(p,x,y,z){
 b(p,W,x,y,z,1.59,1.04,.21);b(p,W,x,y,z+.001,1.06,1.56,.215)
 b(p,0x14835c,x,y,z+.13,1.34,.8,.18);b(p,0x14835c,x,y,z+.14,.8,1.34,.182)
 b(p,W,x,y,z+.28,.53,.53,.14)
}
function hat(p,s,band,rim){
 const g=node(p,'TopHat',s*2.06,6.67,1.29,-s*.31)
 b(g,rim,0,0,0,4.19,.26,3.64)
 b(g,W,0,.165,0,4.08,.16,3.52)
 b(g,W,0,1.19,0,2.93,2.01,2.72)
 b(g,butter,0,2.15,0,3.14,.16,2.91)
 b(g,W,0,2.27,0,3.18,.136,2.96)
 b(g,band,0,.56,0,3.06,.62,2.86)
 b(g,gold,0,.927,0,3.04,.106,2.82)
 bow(g,s*.97,.59,1.62,band,gold,.72,-s*.15)
}
function baseHead(o,id){
 const h=o.head,[main,shade,tip,hi,L,R,line,fringe]=colors[id]
 o.irises=[L,R];o.ink=line;o.patch=id===2&&o.dressed
 b(h,skin,0,2.46,.59,6,4.92,5.82)
 pair(h,blush,2.5,.5,3.507,1,1,.034)
 b(h,main,0,4.95,.12,7.97,2.14,6.28)
 b(h,main,0,6.38,.12,6.14,.77,5.29)
 b(h,id===6?shade:main,0,2.68,-2.37,7.09,4.68,2.17)
 b(h,main,0,4.56,-2.91,7.69,2.68,1.06)
 for(let i=0;i<6;i++){
  const y=fringe[i]
  b(h,main,i-2.5,(6+y)/2,3.37,1.002,6-y,.59)
 }
 for(const s of both){
  const bob=id===6,low=bob?(s===1?.42:.09):id===7?.07:id===3?.28:.56
  b(h,main,s*3.48,(4.8+low)/2,-.1,1.03,4.8-low,5.64)
  b(h,s===1&&bob?shade:main,s*3.32,(5.31+low)/2,2.915,.71,5.31-low,.58)
  if(!bob)b(h,(id===2||id===4||id===7)?shade:main,s*3.51,1.37,2.19,.96,1.57,1.02)
 }
 b(h,hi,-1.82,5.33,3.673,1.51,.25,.035)
 b(h,hi,-.69,5.33,3.674,.38,.25,.036)
 b(h,hi,-3.51,5.13,2.95,.71,.25,.68)
 // Sol 12 face placement
 for(const mood of ['open','tight','happy']){
  const g=o['face_'+mood]=node(h,'face_'+mood)
  for(const s of both){
   if(s===1&&o.patch)continue
   const iris=s===1?R:L
   if(mood==='open'){
    b(g,iris,1.5*s,2,3.572,1,2,.101)
    b(g,W,s*1.27,2.645,3.64,.384,.39,.06)
   }else if(mood==='tight')b(g,line,s*1.5,1.88,3.575,1.57,.48,.094)
   else{
    b(g,line,s*1.5,2.4,3.575,1.6,.59,.117)
    for(const k of both)b(g,line,s*1.5+k*.525,1.792,3.575,.55,.63,.111)
   }
  }
  if(mood==='happy')b(g,0xd9535f,0,.547,3.567,1.13,.68,.092)
  else b(g,berry,0,.552,3.571,mood==='open'?.874:1.02,mood==='open'?.243:.21,.107)
 }
}
function longHair(o,id){
 const [c,d,tip,hi]=colors[id],g=o.back=node(o.head,'Hair',0,2.83,-2.97)
 const end=id===3?d:tip,blend=id===2?0x178df9:id===4?0x9e3acb:id===5?0x9faef4:d
 b(g,c,0,-.81,-.34,7.62,2.94,1.94)
 b(g,c,0,-2.57,-.42,6.91,2.57,1.7)
 b(g,blend,0,-4.28,-.57,6.12,1.65,1.47)
 b(g,end,0,-5.43,-.42,5.21,.99,1.22)
 for(const s of both){
  let lock=o.locks[s===1?1:0]=node(g,s===1?'LockL':'LockR',s*3.21,-.18,.05)
  if(id===3){
   b(lock,c,0,-1.89,.07,1.51,4.5,1.85);b(lock,c,s*.316,-4.33,-.09,1.46,2.47,1.67)
   b(lock,d,s*.485,-5.77,-.14,1.28,1.1,1.37);b(lock,tip,s*.85,-5.99,-.18,.74,.73,1.58)
   b(lock,hi,s*.81,-3.36,-.06,.23,2.6,1.1)
  }else{
   b(lock,c,s*.1,-1.42,.5,1.78,3.22,2.43)
   b(lock,c,s*.64,-2.26,.46,1.48,1.94,2.21)
   b(lock,blend,s*.38,-3.52,.49,1.55,1.92,2.04)
   b(lock,blend,s*1.008,-4.31,.17,1.21,1.49,2.15)
   b(lock,end,s*.937,-5.32,.071,1.44,1.088,1.99)
   b(lock,end,s*.46,-6.055,.4,1.38,.864,1.57)
   b(lock,end,-s*.13,-6.23,.49,.65,.59,1.34)
   b(lock,hi,s*1.153,-2.37,1.635,.431,.36,.14)
   if(id===0||id===5){
    b(lock,hi,-s*.33,-3.74,-.72,.47,1.72,.45)
    b(lock,d,s*1.22,-4.64,-1.019,.71,.49,.31)
   }
  }
  b(g,blend,s*1.31,-3.71,-1.184,.75,2.09,.4)
  b(g,id===3?0xff7b31:c,s*1.64,-1.56,-1.406,.68,3.11,.33)
 }
}
function moon(g,x,y,z,c,w=1){
 const h=node(g,'Moon',x,y,z,.18);h.scale.setScalar(w)
 b(h,c,-.28,0,0,.29,.75,.12);pairY(.07,.39,.62,.22);pairY(.31,.485,.19,.16)
 function pairY(u,v,l,k){for(let s of both)b(h,c,u,s*v,.001,l,k,.121)}
}
function details(o,id){
 const h=o.head,D=o.dressed,[c,d,tip,hi]=colors[id]
 if(![6,7].includes(id))longHair(o,id)
 if(id===0){
  if(D)hat(h,1,0x11553c,0x19533d)
  else {b(h,c,.05,7.07,.3,.66,.78,.66);b(h,c,-.48,7.655,.3,1.55,.5,.66);b(h,c,-1.02,7.29,.3,.54,.56,.65)}
  const ribbon=node(h,'HairBow',-3.53,3.86,3.47,-.38)
  b(ribbon,0x136248,0,-.19,0,1.54,1.18,.85)
  b(ribbon,0x0c6344,-.52,-1.48,-.28,.675,1.77,.815,-.25)
  b(ribbon,0x237852,.312,-1.42,.092,.665,1.61,.65,.12)
  pin(h,-2.64,4.56,4.11)
  pair(h,d,3.179,.32,2.87,.54,.93,.65)
 }
 if(id===2){
  const navy=0x19266f
  if(D){
   const cap=node(h,'SailorCap',-1.72,6.62,1.08,.214)
   b(cap,navy,0,0,0,4.31,.79,3.89);b(cap,0x203dad,0,.51,0,4.96,.67,3.99)
   b(cap,navy,0,.925,0,3.78,.38,3.38)
   b(cap,pearl,0,.13,1.69,4.91,.35,1.04);b(cap,gold,-.36,.15,2.26,.72,.631,.17);b(cap,navy,-.36,.15,2.37,.406,.326,.117)
   bow(h,-3.51,5.03,3.748,pearl,gold,1.17,.38)
   b(h,navy,-.103,3.619,3.794,3.92,.166,.126,-.612)
   b(h,navy,2.802,2.82,3.711,2.415,.166,.132,.398)
   const pat=node(h,'EyePatch',1.501,2.034,3.893,-.072)
   b(pat,gold,0,0,0,1.89,1.63,.193);b(pat,gold,0,0,.002,1.35,2.031,.197)
   b(pat,0x141739,0,0,.098,1.775,1.51,.179);b(pat,0x141739,0,.012,.101,1.213,1.89,.182)
   b(pat,0x2e396b,-.3,.51,.208,.89,.097,.056)
  }
  const w=node(h,'WhalePin',2.129,4.773,3.843,.21)
  b(w,W,0,0,0,1.696,1.021,.23);b(w,W,0,-.42,.003,1.089,.47,.246);b(w,0x167eef,0,.538,.061,.971,.354,.222);b(w,0x126df1,0,.166,.127,1.508,.586,.132)
  b(w,0x1c87fc,.835,.412,.086,.69,.34,.22);b(w,0x13d5ff,1.067,.66,.07,.37,.32,.24)
  b(w,ink,-.45,.089,.22,.165,.165,.09)
  for(let s of both){
   b(h,0x1570ef,4.232*s,2.278,.76,1.56,1.07,1.094,s*.243)
   b(h,tip,4.38*s,2.114,1.113,1.42,.602,.63,s*.234)
   b(h,0x14abf7,5.179*s,2.683,.743,.67,.42,1.01,s*.333)
   b(h,0x1576fa,3.412*s,.56,2.75,.705,1.054,1.08);b(h,tip,3.396*s,-.113,2.826,.688,.624,.912)
  }
  star(h,0xff9136,-3.373,.74,3.454,1.03)
  const curl=node(h,'Curl',-.14,6.519,2.491)
  b(curl,c,0,.759,0,.66,1.811,.671);b(curl,c,.474,1.778,0,1.451,.65,.674)
  b(curl,c,1.513,2.06,0,1.473,.571,.681);b(curl,c,2.31,1.716,0,.589,.724,.676)
  let t=o.tail=node(o.body,'Fluke',1.307,3.27,-2.12)
  b(t,c,.85,.12,-2.36,1.35,1.28,4.96);b(t,c,2.27,.191,-4.15,2.18,1.497,1.43)
  b(t,c,3.681,.856,-4.18,1.381,2.199,1.36);b(t,ice,3.61,.814,-3.471,.651,1.52,.091)
  for(const s of both){b(t,c,3.721+s*.658,2.089,-4.22,1.93,1.14,1.251,s*.488);b(t,c,3.721+s*1.537,2.845,-4.22,.865,.723,1.197);b(t,ice,3.721+s*.732,1.909,-3.58,1.693,.442,.137,s*.488)}
 }
 if(id===3){
  if(D)hat(h,-1,0xd85218,0xf79334)
  b(h,0x14604c,0,4.385,3.715,5.87,.691,.153)
  pair(h,0x115043,3.461,4.401,2.612,.989,.68,1.39)
  star(h,gold,-.04,4.388,3.881,.59)
  const flower=node(h,'Sunburst',2.594,4.374,3.935,-.08)
  for(let k=0;k<4;k++)b(flower,pearl,0,0,.003*k,.426,1.994,.187,k*pi/4)
  for(let k=0;k<4;k++)b(flower,0xff6e20,0,0,.129+.004*k,.238,1.771,.17,k*pi/4)
  b(flower,gold,0,0,.28,.329,.329,.151)
  for(let i=0;i<4;i++)b(h,i%2?d:tip,3.43+(i%2)*.21,3.87-.587*i,2.832,.696,.717,1.159,.34*(i%2?1:-1))
  let stream=o.stream=node(h,'Silk',3.776,2.14,-.048)
  b(stream,0x0d5448,.694,-.08,-.66,1.967,.532,1.052,-.116);b(stream,0x136451,1.78,-.53,-1.08,1.19,.478,1.104,-.48)
  b(stream,0x1f745e,.884,-.941,-1.24,2.191,.473,.894,-.55)
  gem(h,gold,3.301,.214,2.74,.516)
 }

 if(id===4){
  for(let s of both){
   const ear=node(h,'CatEar',s*2.59,5.59,.72,-s*.307)
   b(ear,c,0,.873,0,2.223,1.616,1.73);b(ear,c,0,1.919,0,1.485,.822,1.563)
   b(ear,tip,0,2.501,0,.784,.718,1.369);b(ear,0xffb2da,0,1.63,.832,.805,1.076,.189)
   b(ear,W,0,1.11,.946,1.381,.681,.218)
   b(h,d,4.046*s,3.61,-1.4,1.788,1.894,2);b(h,0x8633d3,4.57*s,3.526,-1.25,1.13,1.099,2.096)
   b(h,0x8636cf,s*3.406,1.447,2.96,.86,1.536,1.035)
   b(h,tip,s*3.39,.158,2.903,.787,1.203,1.015)
   b(h,s===1?0x18e2eb:0xffb849,s*3.185,1.022,3.524,.168,1.954,.116)
  }
  b(h,gold,3.867,6.652,1.895,.684,.632,.712);b(h,ink,3.867,6.52,2.27,.12,.281,.071)
  b(h,c,.054,6.982,.634,.552,1.221,.632);b(h,c,.716,7.624,.634,1.75,.511,.618);b(h,c,1.582,7.301,.634,.436,.478,.601)
  const badge=node(h,'Prism',2.332,4.646,3.853,.204)
  star(badge,W,0,0,.02,2.02)
  for(let [s,t,col] of [[-1,1,0x5de8f5],[1,1,0x65a5ff],[1,-1,0xf483de],[-1,-1,0xffcf5a]]){
   b(badge,col,s*.144,t*.143,.176,.41,.41,.104);b(badge,col,s*.487,t*.084,.183,.406,.18,.121);b(badge,col,s*.074,t*.474,.174,.17,.402,.122)
  }
  gem(badge,W,0,0,.202,.313)
  let t=o.tail=node(o.body,'CatTail',1.17,2.8,-2.16)
  b(t,c,.46,.04,-1.756,1.31,1.143,3.723);b(t,c,2.361,0,-3.86,3.32,1.39,1.61)
  b(t,d,4.271,.62,-3.872,1.99,1.72,1.769,.415);b(t,0xa53bcd,5.156,1.971,-3.71,1.916,1.967,1.908)
  b(t,tip,5.176,3.531,-3.595,1.871,1.371,1.883)
  b(t,tip,4.517,4.596,-3.64,1.813,1.037,1.518,-.312)
  b(t,0xff88c7,3.641,4.795,-3.604,.889,.732,1.121)
 }
 if(id===5){
  const crown=node(h,'Tiara',0,6.31,1.937)
  b(crown,0x939ed7,0,.211,0,4.33,.501,.978)
  b(crown,W,0,.253,.492,4.29,.216,.121)
  for(let s of both){
   gem(crown,0xb9c8ee,s*1.358,.662,0,.935);gem(crown,0x9299d5,s*1.785,1.075,0,.512)
   gem(crown,ice,s*1.377,.696,.221,.518)
   b(h,d,3.432*s,.412,2.86,.77,1.421,.887)
   b(h,tip,3.515*s,-.414,2.711,.631,.577,.868)
  }
  gem(crown,0x879ee8,0,.903,0,1.696);gem(crown,W,0,.892,.126,1.384);gem(crown,0x3958cf,0,.89,.26,1.05)
  b(crown,0x96ebff,-.151,1.07,.387,.258,.244,.12)
  star(crown,0x5975dc,0,2.161,.024,.864)
  let k=node(h,'K_Pin',2.398,4.605,3.836,.19)
  b(k,0x1d2036,0,0,0,1.573,1.577,.343)
  b(k,W,-.305,0,.235,.222,1.031,.144)
  for(let s of both)b(k,W,.052,s*.205,.239,.691,.212,.14,s*.858)
  b(k,0x43bbff,.507,.487,.219,.29,.29,.158)
  star(h,butter,-3.51,.49,3.386,.761);moon(h,3.416,.503,3.413,W,.82)
 }
 if(id===6){
  b(h,c,0,1.182,-1.957,7.63,2.641,2.48)
  for(const s of both){
   b(h,c,s*3.81,3.062,.117,1.014,3.973,4.711)
   b(h,d,s*3.523,.68,.236,.958,1.163,4.945)
   b(h,d,3.266*s,.322,2.28,.633,.554,1.227)
  }
  b(h,c,-3.24,2.184,3.188,.63,3.36,.662)
  b(h,skin,3.272,1.46,3.133,.537,1.074,.286)
  b(h,d,1.375,5.187,3.72,.235,1.499,.13,-.402)
  b(h,d,1.737,6.197,2.29,.236,.9,1.938)
  b(h,d,1.28,6.748,.3,.246,.087,2.589)
  b(h,hi,-2.554,4.973,3.7,1.197,.218,.072)
  const brooch=node(h,'Bean',-2.31,6.211,2.591,.31)
  b(brooch,0xff721c,0,0,0,1.413,.711,.84);b(brooch,0xff731c,-.119,.289,-.029,.958,.476,.75)
  b(brooch,pearl,.336,.04,.445,.539,.44,.134);b(brooch,pearl,.089,.195,.444,.376,.249,.133)
 }
 if(id===7){
  for(let s of both){
   b(h,c,3.731*s,2.266,0,1.304,3.194,4.9);b(h,d,3.84*s,1.084,-.192,1.596,1.241,4.806)
   b(h,d,4.366*s,1.746,.2,1.158,.606,2.741,s*.282)
   b(h,tip,3.502*s,.061,-.374,1.289,1.177,4.514)
   b(h,tip,4.153*s,-.24,-.42,1.067,.542,3.477,s*.217)
   b(h,hi,3.755*s,3.738,2.547,.986,.208,.264)
   b(h,0xffc46f,3.31*s,.427,3.295,.499,.615,.251)
   b(h,d,3.31*s,.427,3.432,.228,.294,.133)
  }
  b(h,d,0,.692,-2.438,6.844,1.579,2.145);b(h,tip,0,-.234,-2.609,6.23,.692,1.634)
  let cap=node(h,'Beret',0,6.108,.21,.052)
  b(cap,0xea4b72,.018,-.046,.421,7.735,.462,6.429)
  b(cap,W,.087,.573,0,8.293,1.107,6.376)
  b(cap,W,.156,1.248,0,6.86,.784,5.541)
  b(cap,pearl,.226,1.692,0,4.71,.346,4.232)
  b(cap,0xfbb3be,0,-.211,3.684,5.931,.219,1.068)
  b(cap,0xf66b83,0,-.349,3.79,5.878,.14,.998)
  for(let i=0;i<5;i++)b(cap,0xf33c69,(i-2)*.29,.62,3.236,.17,[.344,.708,1.078,.666,.407][i],.183)
  bow(h,-3.316,5.304,3.88,0xe83c63,0xffb8b1,1.033,-.404)
 }
}

// Tailored clothing, all using Sol's arm and foot pivots.
function uniform(o,i){
 const g=o.body,D=o.dressed
 const emerald=0x145b43,night=0x1c2043,sea=0x233da9,tangerine=0xe45e1d,indigo=0x3a3775,pink=0xf75e9a,rose=0xe75370,cocoa=0x572e25,orange=0xc95122
 // vest, lower garment, cuffs, sleeve, glove, socks, boots, shoe accents
 const kit=[
 [emerald,W,emerald,W,W,W,emerald,butter],
 null,
 [W,sea,gold,sea,W,W,0x1c2774,gold],
 [W,W,tangerine,W,W,W,0xf0ccb0,0xc86928],
 [night,night,0x8344b3,night,0x2b1c52,night,night,W],
 [indigo,indigo,0xacc2ff,0xc2d7ff,W,W,indigo,0x9dbaf8],
 [0xffdfa3,cocoa,orange,0xffdb9e,cocoa,0x6d382b,0x522e24,0xf48738],
 [0xd0936d,0xc88c6d,rose,W,W,W,0xf66884,W]
 ][i]
 let [vest,lower,cuff,sleeve,glove,socks,boot,accent]=kit
 if(!D){
  vest=[0x53bc9d,0,W,0xffdfb5,0x292755,0xf2f5ff,0xffe1bc,0xff8596][i]
  lower=[W,0,0x142867,0xbb5625,0x202244,indigo,cocoa,W][i]
  sleeve=vest;glove=skin
 }
 b(g,vest,0,4.021,-.49,4,2.012,2.983)
 const shorts=i===3||i===4||i===6||(!D&&i===2)
 if(shorts){
  pair(g,lower,1.12,2.511,-.51,2.184,1.189,3.27)
  pair(g,i===6?0x783c27:cuff,1.126,2.034,-.51,2.197,.147,3.323)
 }else{
  b(g,lower,0,2.677,-.486,4.855,.889,3.56)
  b(g,lower,0,2.274,-.493,5.503,.563,4.012)
  b(g,cuff,0,2.206,-.493,5.528,.157,4.036)
 }
 b(g,D&&i===6?cocoa:cuff,0,3.116,-.471,4.082,.23,3.129)
 if(!D)b(g,W,0,4.043,1.021,1.366,1.768,.067)
 if(D&&[0,2,3,5,7].includes(i)){
  const cape=o.cape=node(g,'Cape',0,4.879,-1.812)
  const outer=[emerald,null,sea,W,night,0x94acf0,null,W][i],inner=[0x347b5e,null,W,tangerine,null,indigo,null,rose][i]
  for(let s of both){
   const side=node(cape,'Panel',s*1.916,-.016,0,s*(i===2?.31:.272))
   b(side,outer,0,-1.506,0,1.665,3.281,.277)
   b(side,inner,0,-1.556,.142,1.45,3.039,.077)
   b(side,i===7?rose:butter,0,-3.135,.004,1.754,.137,.359)
   if(i!==2)b(side,outer,0,-3.397,0,1.053,.431,.254)
  }
 }
 if(D)switch(i){
 case 0:
  pair(g,W,.679,4.347,1.097,.483,1.554,.129,-.648)
  b(g,emerald,0,4.596,1.242,.338,.847,.134)
  gem(g,butter,0,4.663,1.369,.299)
  for(let y of [3.445,3.914])pair(g,butter,.351,y,1.112,.202,.201,.118)
  pair(g,emerald,1.885,2.942,1.396,1.438,.515,.177,-.402)
  break
 case 2:
  b(g,sea,.949,4.553,1.089,2.213,.934,.245)
  b(g,night,0,4.38,1.253,.876,1.182,.175)
  bow(g,0,4.541,1.431,sea,gold,.918)
  for(let y of [3.505,3.856])b(g,gold,0,y,1.174,1.1,.119,.126)
  b(g,W,-1.327,2.837,1.426,2.232,.409,.205,.206)
  break
 case 3:
  pair(g,0xe7bc87,.728,4.246,1.085,.113,1.911,.126,-.574)
  b(g,tangerine,0,4.273,1.173,.648,1.057,.157);bow(g,0,4.588,1.301,0xf37b26,gold,.916)
  for(let x of [0,1])b(g,gold,-.136,3.423+.377*x,1.119,.199,.199,.108)
  b(g,tangerine,1.373,4.039,1.083,.486,.217,.181)
  gem(g,gold,1.677,2.903,1.188,.425)
  break
 case 4:
  b(g,W,0,4.032,1.107,1.923,1.941,.148)
  pair(g,0x8642b1,1.185,4.13,1.224,.431,1.639,.15,-.398)
  b(g,pink,0,4.768,-.436,4.615,.542,3.742)
  b(g,0xfc4092,-.135,4.516,1.503,3.061,.323,.156,-.113)
  b(g,gold,0,3.114,1.199,.543,.41,.129)
  b(g,night,0,3.114,1.271,.269,.211,.047)
  const scarf=o.stream||node(g,'Scarf',-1.84,4.65,-.712)
  o.scarf=scarf
  b(scarf,0xea3681,-1.449,-.326,-.923,3.218,.842,.576,.226)
  b(scarf,0xc22a96,-3.414,-.576,-1.106,1.692,.805,.559,-.212)
  break
 case 5:
  b(g,ice,0,4.599,-.442,4.679,.648,3.529)
  pair(g,0xadc9ff,1.148,4.373,1.397,2.301,.706,.221,-.191)
  moon(g,0,4.395,1.641,0xfff3c4,.932)
  for(let j=0;j<3;j++)b(g,W,0,3.35+j*.302,1.105,.155,.156,.103)
  for(let j=-2;j<=2;j++)if(j===0)gem(g,W,0,2.518,1.611,.436);else moon(g,j*.805,2.529,1.61,ice,.366)
  break
 case 6:
  b(g,orange,0,4.143,1.037,.124,1.805,.123,-.245)
  for(let j=0;j<3;j++){
   b(g,0xa83f19,(j-1)*.135,3.73+.465*j,1.148,.772,.122,.142)
   b(g,gold,.257+(j-1)*.135,3.731+.465*j,1.222,.131,.177,.103)
  }
  b(g,cocoa,0,3.23,-.452,4.136,.542,3.169)
  pair(g,orange,1.219,2.747,1.287,1.743,.981,.181,.227)
  pair(g,butter,1.306,2.352,1.403,1.761,.104,.108,.227)
  gem(g,0xf3832c,1.319,3.15,1.38,.456)
  const sash=o.sash=node(g,'Sash',1.912,3.154,-.707)
  b(sash,orange,1.494,-.351,-.394,3.236,.607,.441,-.204)
  b(sash,0xf6842a,3.614,-.58,-.754,1.666,.497,.492,.206)
  b(sash,0xf77a28,1.748,-1.128,-.189,3.741,.456,.382,-.434)
  break
 case 7:
  for(let s of both){
   b(g,W,s*1.639,4.001,1.153,.836,2.023,.331)
   b(g,rose,s*1.093,4.192,1.34,.443,1.754,.259,-s*.352)
   b(g,0xf7b884,s*1.312,2.563,1.547,.123,.961,.107)
  }
  b(g,0xfec7a4,0,2.667,1.566,4.744,.112,.099)
  b(g,W,0,4.59,1.064,1.132,.745,.12)
  b(g,0xff88a6,-.161,4.013,1.542,.28,2.588,.178,-.744)
  b(g,ink,-1.743,2.777,1.663,1.253,.754,.292)
  for(let n=0;n<3;n++)b(g,W,-2.153+n*.407,2.94,1.837,.182,.237,.076,-.25)
  gem(g,butter,.336,3.131,1.284,.319)
  break
 }
 for(let s of both){
  const arm=s===1?o.armA:o.armB,f=s===1?o.footA:o.footB,m=arm.hand=node(arm,'Hand')
  b(arm,sleeve,0,-.198,0,1.017,1.284,1.044)
  b(m,glove,0,0,0,1.055,.934,1.089)
  if(D){b(m,cuff,0,.388,0,1.116,.224,1.136);b(m,glove,-s*.389,.015,.326,.369,.523,.553)}
  b(f,i===4&&s>0?W:socks,0,-.643,.006,.947,1.361,1.043)
  if(i===4)b(f,s===1?pink:gold,0,-.356,0,.991,.169,1.087)
  b(f,boot,0,-1.484,.495,1.097,.947,2.094)
  b(f,i===4||i===7?W:i===6?0x391f1d:boot,0,-1.901,.498,1.126,.199,2.114)
  if(D){b(f,accent,0,-1.287,1.581,.619,.217,.124);if(i!==6)b(f,boot,0,-1.289,1.659,.312,.089,.067)}
 }
}
export function buildCast(id,dressed){
 const root=new T.Group();root.name=roster[id][3]
 const body=node(root,'body'),head=node(root,'head',0,5,-.5)
 const o={root,body,head,dressed,locks:[],extras:true}
 for(const s of both){const k=s>0?'A':'B';o['foot'+k]=node(root,'foot'+k,s*1.5,2,-.5);o['arm'+k]=node(body,'arm'+k,s*2.5,4.5,-.5)}
 baseHead(o,id);details(o,id);uniform(o,id);finish(root)
 return o
}
export function animateExtras(o,{t,ap,run,step,lift,shake,upAir,down}){
 const u=ap?0:Math.sin(3*t),k=ap?0:Math.sin(3.7*t+.45)
 if(o.back){
  o.back.rotation.x=ap?.036:.087+run*.126+lift*.052+u*.022+upAir*.177-down*.18
  o.back.rotation.z=step*.035+u*.02
  o.locks.forEach((a,j)=>{a.rotation.z=(j?1:-1)*(.038+.048*k+.061*lift+.061*upAir)+step*.035})
 }
 if(o.tail){
  o.tail.rotation.z=.049*u+.062*step+upAir*.138
  o.tail.rotation.y=-.085-.086*k-.072*step
  o.tail.rotation.x=u*.051+.026*step+.077*upAir
 }
 if(o.stream)o.stream.rotation.z=k*.095+.187*lift
 if(o.scarf)o.scarf.rotation.z=.029-u*.097-lift*.198
 if(o.sash)o.sash.rotation.z=k*.104+lift*.189
}

