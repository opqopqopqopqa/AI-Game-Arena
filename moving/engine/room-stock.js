// Coordinates and dimensions use the same 25 cm grid as the collision engine.
// slot, room, x, y, width, depth, height, support height, four choices
import {gallery,winter} from './show-stock.js'
const home=[
 [201,2,17,35,3,3,6,0,'落地扇 9 280 fan|客厅阅读灯! 13 720 lamp|鹤望兰 22 520 plant|吉他与琴架! 6 1700 guitar'],
 [202,2,17,65,5,3,4,0,'藤编休闲椅 17 530 chair|窗边唱片架 39 1600 shelf|儿童摇椅 14 460 chair|软垫脚凳 9 320 pouf'],
 [203,2,28.5,45.35,2,2,1.25,1.8,'糖果碟! 2 150 fruit|紫砂茶壶! 3 900 teapot|复古胶片机! 2 1300 camera|掌机手柄 1 460 pad'],
 [204,2,32,67,4,3,3,0,'客厅小书架 38 780 shelf|懒人坐垫 7 210 pouf|玩具收纳篮 11 290 basket|木质矮柜 45 950 drawer'],
 [205,1,23,11,3,3,2.6,0,'橡木床头柜 22 600 drawer|药品收纳柜 16 350 drawer|藤编床头桌 8 330 drawer|花梨木小柜 33 1200 drawer'],
 [206,1,23.5,11.5,2,2,1.8,2.6,'老照片相框! 2 360 portrait|青瓷床头灯! 4 750 lamp|听戏收音机 3 310 radio|双铃闹钟 2 230 alarm'],
 [207,1,35,27,4,3,4.3,0,'老式缝纫机 41 980 sewing|老人房靠背椅 18 380 chair|旧式座扇 12 270 fan|藤编针线篮 7 330 basket'],
 [208,3,52.8,12,3,3,4,0,'榉木餐椅 13 410 chair|皮面餐椅 21 750 chair|藤背餐椅 8 270 chair|儿童高脚椅 14 530 chair'],
 [209,3,56,17,2,2,1.65,3,'餐桌果盘! 4 160 fruit|景德镇茶壶! 3 1250 teapot|餐桌保温锅 6 320 cooker|玻璃糖罐! 2 260 pot'],
 [210,3,65,10.5,5,3,4.4,0,'胡桃木餐边柜 63 1580 drawer|小酒车 28 980 cart|酒瓶展示架! 46 1750 shelf|碗碟收纳架 32 700 shelf'],
 [211,4,77.4,10.8,2,2,1.7,3.6,'电饭煲 6 390 cooker|电水壶 2 230 teapot|水果榨汁机! 4 620 blender|烤面包机 5 360 toaster'],
 [212,4,75,27,4,3,4.1,0,'蔬菜小推车 18 350 cart|厨房置物架 33 710 shelf|米面储物桶 37 420 barrel|橱边碗柜 58 1450 drawer'],
 [213,4,93,27,4,4,3,0,'厨房菜篮 8 130 produce|铸铁汤锅 28 680 cooker|双层蒸笼 11 340 steamer|腌菜坛! 39 500 pot'],
 [214,4,94,11,3,3,5.9,0,'家用饮水机 25 690 water|高脚圆凳 8 280 stool|香草盆栽 7 260 plant|金属锅架 34 730 shelf'],
 [215,5,90,34.5,3,3,3,0,'换洗衣物篮 8 210 basket|搪瓷洗脸盆 5 240 basin|浴室木凳 10 270 stool|洗浴套装 6 400 bottles'],
 [216,5,80.8,47.1,3,3,3.4,0,'木质泡脚桶 12 360 tub|衣物脱水桶 22 520 barrel|洗衣液套装 9 230 bottles|浴巾篮 6 180 basket'],
 [217,5,93.7,46.5,3,3,5,0,'浴巾架 8 290 rail|洗浴小推车 17 430 cart|浴室高柜 38 940 drawer|喜阴龟背竹 15 330 plant'],
 [218,5,86.75,47.75,4,2,2.5,0,'防滑浴凳 4 120 stool|木盆与水瓢 7 210 tub|毛巾叠 3 160 linen|浴室香氛瓶! 3 630 bottles'],
 [219,6,78.5,52.3,3,3,3,0,'便携工具篮 14 310 tools|家用针线盒 4 220 basket|备用电线盘 16 440 spool|应急手提灯! 5 350 lantern'],
 [220,6,73.3,68.35,3,3,4,0,'折叠梯 11 340 ladder|旧画册 24 260 books|家用吸尘器 10 780 vacuum|换季毯子 5 200 linen'],
 [221,7,44,52.4,4,3,6.8,0,'木质落地衣架 14 620 coat|双杆挂衣架 19 550 rail|玄关穿衣镜! 23 1100 mirror|玄关盆景 26 480 plant'],
 [222,7,66.5,52.5,4,3,3.7,0,'双层鞋架 19 390 shoes|长柄伞桶 6 270 umbrella|玄关换鞋凳 13 280 stool|玄关抽屉柜 38 850 drawer'],
 [223,8,44,31.5,4,3,4,0,'浇花水壶 6 150 watering|盆栽金桔 26 610 plant|竹编园艺筐 9 270 basket|工具手推车 25 510 cart'],
 [224,8,66,46.9,3,3,3.5,0,'庭院风灯! 4 480 lantern|石雕坐凳 57 680 stool|露营炭炉 18 590 grill|陶制水缸! 41 810 pot'],
 [225,41,54,11,3,3,2.6,0,'主卧床头柜 19 650 drawer|梳妆储物柜 27 900 drawer|皮面床头柜 15 480 drawer|樱桃木矮柜 39 1430 drawer'],
 [226,41,54.5,11.45,2,2,2,2.6,'薄荷绿闹钟 2 230 alarm|婚照相框! 3 480 portrait|怀旧台灯! 4 520 lamp|珐琅首饰盒 4 1400 jewel'],
 [227,41,45,24,5,3,6.7,0,'卧室挂衣架 12 510 rail|实木衣帽架 20 900 coat|全身镜! 29 1100 mirror|卧室躺椅 29 850 chair'],
 [228,42,82.45,17.45,4,4,4.6,0,'人体工学椅 24 1680 office|书房转椅 15 450 office|红木书椅 33 1200 chair|软垫扶手椅 18 700 chair'],
 [229,43,73.8,41,3,3,5,0,'走廊琴架和吉他! 7 1580 guitar|落地绿萝 13 300 plant|走廊置物架 34 690 shelf|电动落地扇 10 370 fan'],
 [230,43,94.2,41,3,3,4,0,'二楼行李箱 16 600 suitcase|过道脏衣篓 6 220 basket|黄铜壁炉灯! 9 740 lantern|旧玩具小车 14 460 cart']
]
const tower=[
 [301,1,49,39,4,3,3.9,0,'红色缆绳盘 35 860 spool|渔网线轮 22 510 spool|旧木酒桶 49 710 barrel|维修工具箱 26 910 tools'],
 [302,1,54.8,38.5,4,4,4.1,0,'船用铆钉桶 62 850 barrel|汽笛气瓶 25 620 tank|码头手灯! 7 720 lantern|救生圈 6 310 buoy'],
 [303,1,39.7,47.8,3,3,4.6,0,'水肺气瓶 24 920 tank|仓库手推车 29 810 cart|充电检修灯 12 540 lantern|浮漂木桶 19 410 barrel'],
 [304,1,64.45,57.35,4,4,4,0,'铁锚 76 1380 anchor|橙色救生浮圈 6 360 buoy|旧缆绳卷 31 580 spool|黄铜潜水盔! 27 2450 helmet'],
 [305,1,55.6,63.6,3,3,3.2,0,'船工工具筐 18 570 tools|码头鱼篓 7 220 fish|备用信号灯! 6 680 lantern|甲板洗刷桶 9 290 tub'],
 [306,11,56.7,40,3,3,3.2,0,'守塔人炖锅 14 420 cooker|珐琅烧水壶 4 340 teapot|热汤保温桶 9 250 barrel|水手菜篮 5 180 produce'],
 [307,11,65.6,48.5,3,3,5,0,'水手外套架 16 680 coat|船用挂巾架 12 450 rail|航海长靴架 23 470 shoes|清洁工具架 29 620 shelf'],
 [308,11,39.8,57.5,3,3,4.6,0,'海风落地扇 18 540 fan|守塔人吉他! 5 1890 guitar|复古阅读灯! 8 750 lamp|旧船椅 21 640 chair'],
 [309,11,50.75,57,4,3,2.4,0,'水手脚凳 11 320 pouf|海港收音机 8 850 radio|航海周刊 15 230 books|针织毯 4 290 linen'],
 [310,11,58.8,63,3,3,3,0,'渔夫晚餐篮 8 310 fish|备用煤油灯! 6 620 lantern|水手茶具! 4 830 teapot|软木矮凳 8 430 stool'],
 [311,25,53.2,39,4,3,4.3,0,'航海书架 42 1450 shelf|旧衣物柜 61 1310 drawer|手摇缝纫机 39 920 sewing|实木挂衣架 22 610 rail'],
 [312,25,53.6,46.5,3,3,2.6,0,'船舱床头柜 22 720 drawer|松木床头柜 12 460 drawer|防潮收纳柜 24 610 drawer|黄铜抽屉柜 46 1350 drawer'],
 [313,25,54.1,47,2,2,2,2.6,'值班闹钟 3 750 alarm|老船长肖像! 2 980 portrait|航海油灯! 4 810 lantern|袖珍指南针 2 1600 compass'],
 [314,25,44,56.8,3,3,4.1,0,'制图高凳 12 360 stool|海图室木椅 19 790 chair|制图转椅 23 980 office|航线图纸筒 11 1390 charts'],
 [315,25,49.1,65.1,3,3,3.5,0,'古海图纸筒 14 1850 charts|黄铜望远镜! 8 2400 scope|守塔人相机! 5 1800 camera|观星天球仪! 24 2180 globe'],
 [316,38,47.8,41.3,3,3,4.1,0,'镀金船钟 28 2500 bell|黄铜灯笼! 11 1300 lantern|船首迷你锚 38 1180 anchor|天文仪器架 23 1700 scope'],
 [317,38,57.6,41,3,3,3.2,0,'航路指南针 9 1600 compass|玻璃星盘! 7 2300 globe|航海重锤钟 19 1350 alarm|远洋金章 11 2800 jewel'],
 [318,38,65,47.5,3,3,3.7,0,'铜制深潜头盔 35 2850 helmet|古航道灯! 14 1700 lantern|黄铜船舵 33 1900 wheel|珍藏潜水气瓶 26 1300 tank'],
 [319,38,41.5,57.3,3,3,3.9,0,'沉船舵轮 39 2450 wheel|海兽图卷 16 1600 charts|黄金地球仪! 29 3900 globe|老式航海钟 18 1450 clock'],
 [320,38,56.9,63.9,3,3,3.5,0,'灯塔纪念铜铃 28 1550 bell|海盗航海志 23 1750 books|王室金冠盒 16 3100 jewel|象牙观星镜! 14 3000 scope']
]
export function furnishSlots(stage,map,seed){
 const slots=new Map()
 const sparse=new Set()
 if(stage===4){
  const pairs=[[501,502],[503,504],[505,506],[507,508],[509,510],[511,512],[515,517,519],[516,518,520]]
  let state=(seed^0x41c6ce57)>>>0
  // Mix neighbouring competition seeds before choosing the first snow-lane display.
  state=Math.imul(state^(state>>>16),0x7feb352d)
  state=Math.imul(state^(state>>>15),0x846ca68b)
  state=(state^(state>>>16))>>>0
  for(const choices of pairs){
   state=(Math.imul(1664525,state)+1013904223)>>>0
   sparse.add(choices[Math.floor(state/4294967296*choices.length)])
  }
  sparse.add(513);sparse.add(514)
 }
 for(const [id,room,x,y,w,d,h,lift,variants] of [null,home,gallery,tower,winter][stage]){
  const floor=map.floors.find(f=>f.objects.some(r=>r.id==='rm_'+String(room).padStart(3,'0')))
  if(stage===4&&!sparse.has(id))continue
  if(!floor)throw Error('无法定位货位 '+id)
  const mask=Array.from({length:w*d},(_,i)=>[i%w,Math.floor(i/w)])
  if(!Number.isInteger(w)||!Number.isInteger(d))throw Error('非整格碰撞 '+id)
  const o={id:'blk_'+id,x,y,w,d,height:h,lift,mask,type:'block',movable:true,deliver:true,turn:0,style:'custom',surface:[205,225,312].includes(id)}
  if(stage!==1)o.cells=mask.filter(([i,j])=>!(i%2||j%2)).map(([i,j])=>[i/2,j/2])
  floor.objects.push(o)
  slots.set(id,{room,variants})
 }
 return slots
}
