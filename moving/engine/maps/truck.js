import {T,B,C,group,ring} from './art.js'
import {RISE,RUN,CAB,RAIL,END,SIDE,BACK,ROOF} from './engine/loading.js'
const dark=0x143345,teal=0x06796e,green=0x0a9982,mint=0x5ce6bd,cream=0xfff1c2,white=0xfffbed,amber=0xffb334,orange=0xf26a26,ink=0x10262f,tire=0x182733,iron=0x48616e,alloy=0xacc3c7,red=0xe84b30,glass=0x244c61
const pair=[-1,1],pi=Math.PI
const bar=(g,x,y,z,w,h,d,c,r=0)=>B(g,x,y,z,w,h,d,c,r)
function wheel(g,x,z,s){
 const a=group(g,x,.637-2*RISE,z)
 const hub=(r,d,depth,c,n=28)=>{const q=C(a,0,0,s*depth,r,d,c,r,n);q.rotation.x=pi/2;return q}
 hub(.632,.38,0,tire)
 hub(.598,.453,0,ink)
 hub(.53,.49,0,tire)
 hub(.398,.053,.248,alloy)
 hub(.33,.066,.258,iron)
 hub(.197,.081,.286,cream)
 hub(.099,.067,.299,teal,8)
 for(let i=0;i<8;i++){
 const f=pi*i/4
 const nut=C(a,Math.sin(f)*.251,Math.cos(f)*.251,.302*s,.034,.037,i%2?ink:alloy,.034,6)
 nut.rotation.x=pi/2
 }
 for(let i=0;i<20;i++){
 const f=pi*i/10
 B(a,Math.sin(f)*.629,Math.cos(f)*.629,0,.088,.016,.338,0x2b3d45).rotation.z=-f
 }
}
// Local parcel logo printed on the cab roof. It remains legible in plan view.
function parcel(g,x,y,z,sc){
 const p=group(g,x,y,z)
 p.scale.setScalar(sc)
 const cv=document.createElement('canvas');cv.width=cv.height=256
 const c=cv.getContext('2d')
 const shape=(pts,color)=>{c.fillStyle=color;c.beginPath();for(const v of pts)c.lineTo(...v);c.closePath();c.fill()}
 shape([[20,66],[128,12],[236,66],[236,189],[128,244],[20,189]],'#113b40')
 shape([[34,69],[128,23],[222,69],[128,116]],'#ffdf95')
 shape([[34,84],[121,128],[121,223],[34,179]],'#ffb226')
 shape([[222,84],[135,128],[135,223],[222,179]],'#ed7430')
 shape([[69,52],[95,39],[189,86],[189,139],[164,152],[164,101]],'#fff9d9')
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,alphaTest:.48}))
 m.rotation.x=-pi/2;p.add(m)
}
function cabin(a,x,d){
 const p=group(a,x,0,0),r=Math.min(2.27,d/2-.21)
 // Rounded cab-over motor cover and two-tone metalwork.
 bar(p,-.12,.689-RISE,0,3.39,1.04,2*r-.29,dark,.163)
 bar(p,-.122,1.196,0,3.46,1.326,r*2,green,.206)
 bar(p,.934,1.378,0,1.56,.883,r*2-.072,teal,.16)
 bar(p,-.231,2.344,0,2.975,1.61,2*r-.086,cream,.186)
 bar(p,-.238,2.379,0,3.036,1.17,2*r+.012,glass,.178)
 bar(p,-.173,3.008,0,3.41,.273,2*r+.143,teal,.117)
 bar(p,-.159,3.185,0,3.334,.274,2*r+.106,cream,.126)
 bar(p,-.181,3.309,0,3.114,.172,2*r-.163,0xffce66,.08)
 bar(p,-.211,3.39,0,2.793,.079,2*r-.487,amber,.037)
 parcel(p,-.205,3.435,0,1.96)
 for(const s of pair){
 // Window posts, door seam, small step, mirror, and recessed hand pull.
 for(const u of [-1.59,-.95,1.136]){
 bar(p,u,2.35,r*s,.138,1.218,.087,cream,.025)
 }
 bar(p,-.146,1.734,r*s,2.812,.113,.103,cream,.026)
 bar(p,-1.244,1.418,r*s,.925,.402,.069,teal,.031)
 bar(p,-1.188,1.498,(r+.041)*s,.474,.099,.071,dark,.026)
 bar(p,-1.17,1.527,(r+.086)*s,.31,.043,.03,alloy,.011)
 for(const u of [-.5,-.29])bar(p,u,2.451,(r+.011)*s,u===-.5?.093:.036,.721,.021,0x669cb0).rotation.z=-.442
 bar(p,.918,2.377,(r+.086)*s,.115,.105,.407,dark,.018)
 bar(p,.976,2.397,(r+.221)*s,.203,.474,.14,ink,.054)
 bar(p,.876,2.397,(r+.224)*s,.025,.348,.127,alloy,.009)
 bar(p,-1.223,.344,(r-.018)*s,1.084,.178,.284,iron,.041)
 bar(p,-1.221,.401,(r+.119)*s,.991,.074,.045,alloy)
 bar(p,.339,1.325-2*RISE,(r-.021)*s,1.724,.164,.253,teal,.064)
 bar(p,.348,1.403-2*RISE,(r+.021)*s,1.703,.051,.193,amber)
 wheel(p,.341,s*(r-.108),s)
 for(const u of [-1.322,-1.092])bar(p,u,3.447,.76*s,.091,.043,.446,cream,.018)
 // Amber warning beacons
 C(p,1.003,3.432,s*(r-.467),.227,.123,iron)
 C(p,1.003,3.564,s*(r-.467),.174,.202,orange,.147)
 C(p,1.003,ROOF-.014,s*(r-.467),.14,.052,0xffe397)
 // Split front windshield and wipers
 bar(p,1.288,2.014,s*.882,.074,.067,1.481,ink,.018).rotation.x=s*.145
 bar(p,1.684,1.117,s*(r-.554),.125,.543,.813,dark,.058)
 bar(p,1.769,1.155,s*(r-.546),.078,.321,.646,white,.037)
 bar(p,1.775,.909,s*(r-.546),.061,.117,.606,amber,.016)
 }
 bar(p,1.272,2.356,0,.076,1.125,.108,cream,.022)
 bar(p,1.718,1.21,0,.107,.756,2.09,ink,.041)
 for(let j=0;j<4;j++)bar(p,1.789,.995+j*.135,0,.055,.049,1.932,alloy)
 bar(p,1.675,.604,0,.456,.352,r*2+.042,dark,.084)
 bar(p,1.89,.605,0,.139,.232,1.039,amber,.029)
 for(const s of pair)bar(p,1.905,.626,s*(r-.48),.069,.13,.612,cream,.023)
}
export function truck(root,w,d){
 const lift=2*RISE,a=group(root,0,lift,0)
 // Low-floor freight bed. All rails sit outside the scoring rectangle.
 const right=w/2,left=-right,near=-d/2,far=d/2
 const n=Math.round(w/.57),edge=far+RAIL/2
 bar(a,0,-.055,0,w,.196,d,teal)
 bar(a,0,-.098,far+.116,w,.145,.24,dark)
 for(let i=0;i<n;i++)bar(a,(i+.5)*w/n-right,.064,0,w/n-.013,.056,d,i%2?0x23b686:0x29bf8e)
 for(const s of pair){
 bar(a,s*(right-.233),.098,0,.081,.015,d-.346,cream)
 bar(a,0,.098,s*(far-.215),w-.41,.015,.077,cream)
 for(const t of pair){
 const u=s*(right-.535),v=t*(far-.516)
 bar(a,u,.123,t*(far-.216),.786,.027,.14,white)
 bar(a,s*(right-.232),.123,v,.134,.027,.746,white)
 }
 }
 // Delivery icon and side entry arrows
 ring(a,0,.127,.034,1.014,.05,white).rotation.x=pi*.5
 B(a,-.288,.128,.17,.612,.036,.16,white).rotation.y=-.76
 B(a,.213,.128,.021,1.074,.036,.157,white).rotation.y=.77
 for(const s of pair)for(const x of [-2.78,2.78])for(let j=0;j<2;j++){
 B(a,x+s*.228,.132,-1.154+j*.62,.592,.031,.147,cream).rotation.y=s*.62
 }
 // Lowered side gate with hinges, antislip ribs and warning stripes.
 const run=2*RUN,gate=group(a,0,0,near)
 gate.rotation.x=-Math.atan2(lift,run)
 gate.scale.z=Math.hypot(lift,run)/1.032
 bar(gate,0,.061,-.515,w,.098,1.032,iron,.031)
 for(let j=0;j<5;j++)bar(gate,0,.118,-.155-.155*j,w-.596,.032,.059,alloy)
 for(const s of pair){
 bar(gate,s*(right-.138),.119,-.514,.267,.064,1.022,amber)
 for(let j=0;j<3;j++)bar(gate,s*(right-.139),.156,-.155-.332*j,.246,.023,.164,ink).rotation.y=-s*.37
 }
 for(let j=0;j<9;j++)bar(gate,(j-4)*w/9,.121,-.964,w/9-.109,.061,.122,j%2?dark:amber)
 for(let j=0;j<4;j++)C(a,(j-1.5)*w*.243,.102,near,.083,.534,teal).rotation.z=pi/2
 // Far side board and chassis. Tyres meet ground and stay out of the open approach.
 bar(a,0,.787,edge-.139,w+.149,1.197,.321,teal,.064)
 bar(a,0,SIDE-.067,edge-.139,w+.181,.134,.451,cream,.035)
 bar(a,0,1.202,edge+.048,w,.11,.052,amber)
 for(const x of [left+1.136,left+2.59,right-1.361]){
 wheel(a,x,far+.394,1)
 bar(a,x,1.346-lift,far+.351,1.464,.15,.584,green,.064)
 }
 for(let j=0;j<4;j++){
 const x=left+.231+(w-.462)*j/3
 bar(a,x,.849,far+.405,.129,1.109,.125,alloy,.031)
 bar(a,x,1.252,far+.48,.201,.218,.093,dark,.019)
 bar(a,x,1.264,far+.54,.135,.074,.046,cream)
 }
 bar(a,.408,.661,far+.363,w*.34,.691,.358,iron,.075)
 bar(a,.398,.65,far+.554,w*.309,.48,.067,dark,.025)
 for(let j=0;j<5;j++)bar(a,.404+(j-2)*.494,.606,far+.607,.317,.149,.041,j%2?red:cream)
 // Closed rear tailgate and cab bulkhead
 for(const s of pair){
 const x=s*(right+END/2)
 bar(a,x,BACK/2,0,END,BACK,d,dark,.055)
 const panels=Math.round(d/1.33)
 for(let i=0;i<panels;i++){
 const z=near+(i+.5)*d/panels
 bar(a,x,.942,z,END+.02,1.455,d/panels-.085,green,.041)
 bar(a,x,1.147,z,END+.05,.172,d/panels-.089,cream)
 }
 bar(a,x,BACK-.015,0,END+.082,.112,d+.042,amber,.026)
 bar(a,x,1.358,near,.314,.857,.164,dark,.038)
 for(let j=0;j<3;j++)bar(a,x,.999+j*.299,near-.093,.264,.132,.05,amber)
 }
 for(const s of pair){
 bar(a,left-.331,.52,s*(far-.454),.12,.65,.448,ink,.03)
 bar(a,left-.402,.614,s*(far-.454),.06,.238,.349,red,.02)
 bar(a,left-.402,.353,s*(far-.454),.06,.134,.349,amber,.018)
 }
 cabin(a,right+CAB*.5,d)
}

